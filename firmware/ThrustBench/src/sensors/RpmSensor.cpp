#include "RpmSensor.h"

#include <Arduino.h>

#include "../config/BoardPins.h"

namespace tb {
namespace {

// Written only from the ISR (and begin(), before interrupts are attached).
// Multi-byte, so every other access must briefly disable interrupts.
volatile uint32_t g_lastPulseUs = 0;
volatile uint32_t g_periodUs = 0;
volatile bool g_newPulse = false;
volatile uint32_t g_minPeriodUs = 3000;

void onPulse() {
  const uint32_t now = micros();
  const uint32_t dt = now - g_lastPulseUs;
  if (dt >= g_minPeriodUs) {
    g_periodUs = dt;
    g_lastPulseUs = now;
    g_newPulse = true;
  }
  // A pulse arriving too soon is treated as bounce/noise and dropped;
  // g_lastPulseUs is not updated, so the period is still measured between
  // two genuine edges.
}

}  // namespace

void RpmSensor::begin() {
  pinMode(pins::kRpmSensor, INPUT);
  g_minPeriodUs = global_.rpmMinPeriodUs;
  attachInterrupt(digitalPinToInterrupt(pins::kRpmSensor), onPulse, FALLING);
}

bool RpmSensor::poll(Sample& out) {
  g_minPeriodUs = global_.rpmMinPeriodUs;  // live-tunable; cheap to refresh

  uint32_t periodUs;
  uint32_t lastPulseUs;
  bool isNew;
  const uint8_t sreg = SREG;
  cli();
  isNew = g_newPulse;
  periodUs = g_periodUs;
  lastPulseUs = g_lastPulseUs;
  g_newPulse = false;
  SREG = sreg;

  if (isNew) {
    lastPulseUsSeen_ = lastPulseUs;
    reportedStopped_ = false;
    const uint8_t pulsesPerRev = global_.rpmPulsesPerRev == 0 ? 1 : global_.rpmPulsesPerRev;
    // RPM x10 = 60e6 * 10 / (periodUs * pulsesPerRev), rearranged to avoid
    // overflow (periodUs fits comfortably in 32 bits for any plausible RPM).
    const uint32_t rpmX10 = 600000000UL / (periodUs * static_cast<uint32_t>(pulsesPerRev));
    out.timeUs = lastPulseUs;
    out.channel = channel::kRpm;
    out.value = static_cast<int32_t>(rpmX10);
    return true;
  }
  // No pulse for a full second: the shaft has stopped. Report it once.
  if (!reportedStopped_ && lastPulseUsSeen_ != 0 && micros() - lastPulseUsSeen_ > 1000000UL) {
    reportedStopped_ = true;
    out.timeUs = micros();
    out.channel = channel::kRpm;
    out.value = 0;
    return true;
  }
  return false;
}

void RpmSensor::describe(ChannelInfo& info) const {
  info.id = channel::kRpm;
  info.sensorType = static_cast<uint8_t>(proto::SensorType::Rpm);
  info.unit = static_cast<uint8_t>(proto::Unit::Rpm);
  info.flags = proto::kChanEnabled | proto::kChanCalibrated;
  info.rateHz = 0;  // event driven: one sample per revolution (or per pulse)
  info.gain = 0;
  info.offset = 0;
  info.scale = 10.0f;  // raw is RPM x10
  info.calTime = 0;
  setChannelName(info, "rpm");
}

bool IrLevelChannel::poll(Sample& out) {
  if (!global_.irDiagnosticEnabled) {
    return false;
  }
  const uint32_t now = millis();
  if (now - lastSampleMs_ < 100) {
    return false;
  }
  lastSampleMs_ = now;
  out.timeUs = micros();
  out.channel = channel::kIrLevel;
  out.value = analogRead(pins::kIrAnalog);
  return true;
}

void IrLevelChannel::describe(ChannelInfo& info) const {
  info.id = channel::kIrLevel;
  info.sensorType = static_cast<uint8_t>(proto::SensorType::IrLevel);
  info.unit = static_cast<uint8_t>(proto::Unit::Counts);
  info.flags = global_.irDiagnosticEnabled ? proto::kChanEnabled : 0;
  info.rateHz = 10;
  info.gain = 0;
  info.offset = 0;
  info.scale = 1.0f;
  info.calTime = 0;
  setChannelName(info, "ir_level");
}

}  // namespace tb
