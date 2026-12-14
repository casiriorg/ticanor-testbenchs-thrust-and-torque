#include "DeviceApp.h"

#include <Arduino.h>

#include "../actuators/ThrottleController.h"
#include "../config/BoardPins.h"
#include "../config/ConfigStore.h"
#include "../config/Defaults.h"
#include "../hal/Buzzer.h"
#include "../hal/Hx711.h"
#include "../hal/PwmOutput.h"
#include "../protocol/FrameCodec.h"
#include "../sensors/LoadCellSensor.h"
#include "../sensors/Mpu6050Sensor.h"
#include "../sensors/PowerMonitorSensor.h"
#include "../sensors/RpmSensor.h"
#include "CommandHandler.h"

namespace tb {
namespace {

// All objects are statically allocated: the ATmega328P has 2 KB of RAM and
// no use for a heap.
ConfigStore g_config;

Hx711 g_thrustAdc(pins::kThrustDout, pins::kThrustSck);
Hx711 g_torqueAdc(pins::kTorqueDout, pins::kTorqueSck);
PwmOutput g_pwm1(PwmOutput::Channel::kA);
PwmOutput g_pwm2(PwmOutput::Channel::kB);

ThrottleController g_throttle(g_pwm1, g_pwm2, g_config.data().global);
PowerMonitor g_powerMonitor;
Buzzer g_buzzer;

LoadCellSensor g_thrust(channel::kThrust, "thrust", g_thrustAdc, g_config.data().channels[kCalThrust],
                        g_config.data().global);
LoadCellSensor g_torque(channel::kTorque, "torque", g_torqueAdc, g_config.data().channels[kCalTorque],
                        g_config.data().global);
PowerMonitorChannel g_voltage(channel::kVoltage, false, g_powerMonitor, g_config.data().channels[kCalVoltage]);
PowerMonitorChannel g_current(channel::kCurrent, true, g_powerMonitor, g_config.data().channels[kCalCurrent]);
ThrottleChannel g_throttleChannel(g_throttle, 0);
ThrottleChannel g_throttle2Channel(g_throttle, 1);
RpmSensor g_rpm(g_config.data().global);
IrLevelChannel g_irLevel(g_config.data().global);

Mpu6050Unit g_accel1(0x68, &g_config.data().global.accel1Enabled);
Mpu6050Unit g_accel2(0x69, &g_config.data().global.accel2Enabled);
Mpu6050AxisChannel g_accel1X(channel::kAccel1X, Mpu6050AxisChannel::Axis::kX, g_accel1);
Mpu6050AxisChannel g_accel1Y(channel::kAccel1Y, Mpu6050AxisChannel::Axis::kY, g_accel1);
Mpu6050AxisChannel g_accel1Z(channel::kAccel1Z, Mpu6050AxisChannel::Axis::kZ, g_accel1);
Mpu6050AxisChannel g_accel2X(channel::kAccel2X, Mpu6050AxisChannel::Axis::kX, g_accel2);
Mpu6050AxisChannel g_accel2Y(channel::kAccel2Y, Mpu6050AxisChannel::Axis::kY, g_accel2);
Mpu6050AxisChannel g_accel2Z(channel::kAccel2Z, Mpu6050AxisChannel::Axis::kZ, g_accel2);

// Register new sensors here. Order defines the descriptor index only.
Sensor* const g_sensors[] = {&g_thrust,   &g_torque,   &g_voltage,  &g_current,  &g_rpm,      &g_irLevel,
                             &g_accel1X,  &g_accel1Y,  &g_accel1Z,  &g_accel2X,  &g_accel2Y,  &g_accel2Z,
                             &g_throttleChannel, &g_throttle2Channel};
constexpr uint8_t kSensorCount = sizeof(g_sensors) / sizeof(g_sensors[0]);

proto::FrameWriter g_writer(Serial);
proto::FrameReader g_reader;
bool g_streaming = false;

uint32_t g_lastStatusMs = 0;
uint16_t g_loopMaxUs = 0;

// Stop-loop sense input, debounced. 255 (not wired) always reads "closed".
bool g_estopLoopOpenDebounced = false;
uint8_t g_estopRawStableLevel = 0;
uint32_t g_estopLevelSinceMs = 0;

bool estopLoopOpen() { return g_estopLoopOpenDebounced; }

void pollEstopSense(uint32_t nowMs) {
  const GlobalConfig& g = g_config.data().global;
  if (g.estopSensePin == 255) {
    g_estopLoopOpenDebounced = false;
    return;
  }
  const uint8_t level = static_cast<uint8_t>(digitalRead(g.estopSensePin));
  if (level != g_estopRawStableLevel) {
    g_estopRawStableLevel = level;
    g_estopLevelSinceMs = nowMs;
  } else if (nowMs - g_estopLevelSinceMs >= 5) {
    g_estopLoopOpenDebounced = (level == g.estopSenseActive);
  }
}

// Electrical protection: over-current, under-voltage and power-module-lost
// trips. Runs every loop pass; only ever acts while armed.
bool g_pmPresentAtArm = false;
proto::ActuatorState g_prevState = proto::ActuatorState::Disarmed;
uint32_t g_pmAbsentSinceMs = 0;
uint32_t g_overCurrentSinceMs = 0;
bool g_overCurrentActive = false;
uint32_t g_underVoltageSinceMs = 0;
bool g_underVoltageActive = false;
float g_lastVoltageV = 0.0f;
float g_lastCurrentA = 0.0f;

float engineeringValue(const ChannelConfig& c, int32_t raw) {
  return static_cast<float>(raw - c.offset) / c.scale;
}

void pollElectricalProtection(uint32_t nowMs) {
  const GlobalConfig& g = g_config.data().global;
  const bool armed = g_throttle.state() == proto::ActuatorState::Armed;

  if (armed && g_prevState != proto::ActuatorState::Armed) {
    g_pmPresentAtArm = g_powerMonitor.present();
    g_pmAbsentSinceMs = nowMs;
    g_overCurrentActive = false;
    g_underVoltageActive = false;
  }
  g_prevState = g_throttle.state();

  if (g_powerMonitor.present()) {
    g_lastVoltageV = engineeringValue(g_config.data().channels[kCalVoltage], g_powerMonitor.voltageRaw());
    g_lastCurrentA = engineeringValue(g_config.data().channels[kCalCurrent], g_powerMonitor.currentRaw());
    g_pmAbsentSinceMs = nowMs;
  } else if (armed && g_pmPresentAtArm && nowMs - g_pmAbsentSinceMs > 500) {
    g_throttle.estop(proto::EstopCause::PmLost);
    g_buzzer.estop();
    return;
  }

  if (!armed || !g_powerMonitor.present()) {
    g_overCurrentActive = false;
    g_underVoltageActive = false;
    return;
  }

  if (g.currentMaxMa != 0 && g_lastCurrentA * 1000.0f > static_cast<float>(g.currentMaxMa)) {
    if (!g_overCurrentActive) {
      g_overCurrentActive = true;
      g_overCurrentSinceMs = nowMs;
    } else if (nowMs - g_overCurrentSinceMs >= g.currentTripMs) {
      g_throttle.estop(proto::EstopCause::OverCurrent);
      g_buzzer.estop();
      return;
    }
  } else {
    g_overCurrentActive = false;
  }

  if (g.voltageMinMv != 0 && g_lastVoltageV * 1000.0f < static_cast<float>(g.voltageMinMv)) {
    if (!g_underVoltageActive) {
      g_underVoltageActive = true;
      g_underVoltageSinceMs = nowMs;
    } else if (nowMs - g_underVoltageSinceMs >= 1000) {
      g_throttle.estop(proto::EstopCause::UnderVoltage);
      g_buzzer.estop();
      return;
    }
  } else {
    g_underVoltageActive = false;
  }
}

// Bounds the time one loop pass spends on incoming bytes, so a flood of
// commands cannot starve the sensors.
constexpr uint8_t kMaxRxBytesPerPass = 24;

void applyConfig() {
  const GlobalConfig& g = g_config.data().global;
  if (g.ratePin != 255) {
    pinMode(g.ratePin, OUTPUT);
    digitalWrite(g.ratePin, g.rateSps == 80 ? HIGH : LOW);
  }
  if (g.estopSensePin != 255) {
    pinMode(g.estopSensePin, INPUT_PULLUP);
  }
  g_buzzer.applyConfig(g.buzzerPin);
  g_powerMonitor.applyConfig(g);
  for (uint8_t i = 0; i < kSensorCount; ++i) {
    g_sensors[i]->applyConfig();
  }
  g_throttle.applyConfig();
}

const DeviceContext g_context = {g_writer,  g_config,         g_throttle,   g_powerMonitor, g_buzzer,
                                 g_sensors, kSensorCount,      g_streaming,  &estopLoopOpen, &applyConfig};
CommandHandler g_commands(g_context);

void sendSample(const Sample& sample) {
  uint8_t p[10];
  proto::put32(p, sample.timeUs);
  p[4] = 1;  // samples in this frame
  p[5] = sample.channel;
  proto::put32(p + 6, static_cast<uint32_t>(sample.value));
  g_writer.send(proto::Msg::Data, p, sizeof(p), true);
}

void sendStatus(uint32_t nowMs) {
  uint8_t flags = 0;
  if (g_streaming) flags |= proto::kStatusStreaming;
  if (g_config.dirty()) flags |= proto::kStatusConfigDirty;
  if (g_config.defaultsLoadedAtBoot()) flags |= proto::kStatusDefaultsLoaded;
  if (g_writer.dropped() != 0) flags |= proto::kStatusTxOverflow;
  if (g_powerMonitor.present()) flags |= proto::kStatusPmPresent;
  if (g_estopLoopOpenDebounced) flags |= proto::kStatusEStopLoopOpen;

  uint8_t p[28];
  p[0] = static_cast<uint8_t>(g_throttle.state());
  p[1] = flags;
  proto::put16(p + 2, g_throttle.throttle(0));
  proto::put16(p + 4, g_throttle.pulseUs(0));
  proto::put16(p + 6, g_throttle.throttle(1));
  proto::put16(p + 8, g_throttle.pulseUs(1));
  proto::put16(p + 10, g_writer.dropped());
  proto::put16(p + 12, g_reader.errors());
  proto::put16(p + 14, g_loopMaxUs);
  p[16] = g_throttle.watchdogTrips();
  p[17] = static_cast<uint8_t>(g_throttle.cause());
  proto::put32(p + 18, nowMs);
  proto::put16(p + 22, static_cast<uint16_t>(g_lastVoltageV * 1000.0f));
  proto::put32(p + 24, static_cast<uint32_t>(g_lastCurrentA * 1000.0f));
  // Droppable: a full buffer must not stall the loop, and the next status
  // frame follows shortly.
  g_writer.send(proto::Msg::Status, p, sizeof(p), true);
  g_loopMaxUs = 0;
}

}  // namespace

void DeviceApp::setup() {
  Serial.begin(defaults::kBaudRate);
  g_config.begin();
  for (uint8_t i = 0; i < kSensorCount; ++i) {
    g_sensors[i]->begin();
  }
  g_powerMonitor.begin();
  g_accel1.begin();
  g_accel2.begin();
  // Starts disarmed, at the minimum pulse (or no signal, per configuration).
  g_throttle.begin(millis());
  applyConfig();
}

void DeviceApp::loop() {
  const uint32_t passStart = micros();
  const uint32_t nowMs = millis();

  // 1. Host commands. Any valid frame feeds the actuator watchdog.
  for (uint8_t n = 0; n < kMaxRxBytesPerPass && Serial.available() > 0; ++n) {
    if (g_reader.feed(static_cast<uint8_t>(Serial.read()))) {
      g_throttle.notifyHostAlive(nowMs);
      g_commands.handle(g_reader.type(), g_reader.seq(), g_reader.payload(),
                        g_reader.payloadLen(), nowMs);
    }
  }

  // 2. Actuator: watchdog and rise-rate limiter.
  g_throttle.update(nowMs);

  // 3. Power module, accelerometers, stop-loop sense and the trips that
  // depend on the power module.
  g_powerMonitor.poll(nowMs);
  g_powerMonitor.applyNominalScale(g_config.data().channels[kCalVoltage], g_config.data().channels[kCalCurrent]);
  g_accel1.poll();
  g_accel2.poll();
  pollEstopSense(nowMs);
  if (g_estopLoopOpenDebounced && g_throttle.state() != proto::ActuatorState::EStop) {
    g_throttle.estop(proto::EstopCause::StopLoop);
    g_buzzer.estop();
  }
  pollElectricalProtection(nowMs);

  if (g_throttle.state() == proto::ActuatorState::Failsafe) {
    g_buzzer.failsafe();
  } else {
    g_buzzer.stopFailsafe();
  }
  g_buzzer.update(nowMs);

  // 4. Sensors. Polled even when not streaming so converters keep running.
  Sample sample;
  for (uint8_t i = 0; i < kSensorCount; ++i) {
    if (g_sensors[i]->poll(sample) && g_streaming) {
      sendSample(sample);
    }
  }

  // 5. Periodic status.
  if (nowMs - g_lastStatusMs >= defaults::kStatusPeriodMs) {
    g_lastStatusMs = nowMs;
    sendStatus(nowMs);
  }

  const uint32_t passUs = micros() - passStart;
  if (passUs > g_loopMaxUs) {
    g_loopMaxUs = passUs > 0xFFFF ? 0xFFFF : static_cast<uint16_t>(passUs);
  }
}

}  // namespace tb
