// Simulated hardware behind the host Arduino API: two HX711 converters fed
// by a simple motor/propeller model that reacts to the ESC pulse width.
#if defined(_WIN32)
#include <fcntl.h>
#include <io.h>
#include <windows.h>
#else
#include <fcntl.h>
#include <unistd.h>
#endif
#include <stdio.h>

#include <chrono>
#include <cmath>
#include <random>

namespace {
// Avoids relying on M_PI, a POSIX/BSD extension that MinGW does not define
// by default.
constexpr double kPi = 3.14159265358979323846;
}  // namespace

#include "Arduino.h"
#include "EEPROM.h"
#include "Wire.h"

#include "../ThrustBench/src/config/BoardPins.h"
#include "../ThrustBench/src/config/Defaults.h"

extern uint16_t g_hostPwmPulseUs;  // written by PwmOutput.cpp

namespace {

using Clock = std::chrono::steady_clock;
const Clock::time_point g_start = Clock::now();

uint64_t nowUs64() {
  return std::chrono::duration_cast<std::chrono::microseconds>(Clock::now() - g_start).count();
}

std::mt19937 g_rng(12345);

// First-order motor model: thrust and torque follow throttle squared.
struct MotorModel {
  double level = 0.0;  // 0..1, lagged throttle
  uint64_t lastUs = 0;

  void advance(uint64_t nowUs) {
    const double pulse = g_hostPwmPulseUs;
    double target = (pulse - 1000.0) / 1000.0;
    target = target < 0.0 ? 0.0 : (target > 1.0 ? 1.0 : target);
    const double dt = (nowUs - lastUs) * 1e-6;
    lastUs = nowUs;
    const double tau = 0.08;  // seconds
    level += (target - level) * (1.0 - std::exp(-dt / tau));
  }
  double thrustNewton() const { return 30.0 * level * level; }
  double torqueNewtonMetre() const { return 0.5 * level * level; }
};

MotorModel g_motor;

// Behavioural HX711: a conversion every 12.5 ms (80 SPS), DOUT low when
// ready, data shifted out MSB first on SCK rising edges.
class Hx711Model {
 public:
  Hx711Model(uint8_t dout, uint8_t sck, int32_t offset, bool torque)
      : dout_(dout), sck_(sck), offset_(offset), torque_(torque) {}

  uint8_t dout() const { return dout_; }
  uint8_t sck() const { return sck_; }

  bool ready(uint64_t nowUs) const { return pulses_ == 0 && nowUs >= nextReadyUs_; }

  void onSck(uint8_t level, uint64_t nowUs) {
    if (level == HIGH && sckLevel_ == LOW) {
      if (pulses_ == 0) {
        if (nowUs < nextReadyUs_) {
          sckLevel_ = level;
          return;  // gain-select pulses after a read, or a spurious clock
        }
        latch(nowUs);
      }
      ++pulses_;
      if (pulses_ >= 25) {
        pulses_ = 0;
        nextReadyUs_ = nowUs + 12500;
      }
    }
    sckLevel_ = level;
  }

  int readDout(uint64_t nowUs) const {
    if (pulses_ >= 1 && pulses_ <= 24) {
      return (value_ >> (24 - pulses_)) & 1U;
    }
    return ready(nowUs) ? LOW : HIGH;
  }

 private:
  void latch(uint64_t nowUs) {
    g_motor.advance(nowUs);
    const double t = nowUs * 1e-6;
    std::normal_distribution<double> noise(0.0, 40.0);
    double counts = offset_ + noise(g_rng);
    if (torque_) {
      counts += g_motor.torqueNewtonMetre() * tb::defaults::kTorqueCountsPerNewtonMetre;
    } else {
      // A small 17 Hz ripple makes spectra non-trivial.
      const double ripple = 0.05 * g_motor.level * std::sin(2.0 * kPi * 17.0 * t);
      counts += (g_motor.thrustNewton() + ripple) * tb::defaults::kThrustCountsPerNewton;
    }
    value_ = static_cast<uint32_t>(static_cast<int32_t>(std::lround(counts))) & 0xFFFFFFU;
  }

  uint8_t dout_;
  uint8_t sck_;
  int32_t offset_;
  bool torque_;
  uint8_t sckLevel_ = LOW;
  uint8_t pulses_ = 0;
  uint32_t value_ = 0;
  uint64_t nextReadyUs_ = 20000;
};

Hx711Model g_adcs[] = {
    Hx711Model(tb::pins::kThrustDout, tb::pins::kThrustSck, 84210, false),
    Hx711Model(tb::pins::kTorqueDout, tb::pins::kTorqueSck, -35120, true),
};

// ---- Simulated PM03D (INA226) on the I2C bus -------------------------------
// TB_SIM_NO_PM=1 simulates a bench with no power module connected (battery
// disconnected), so firmware_sim can exercise "arm without electrical
// protection" without a live hardware toggle.
constexpr uint8_t kSimPmAddr = 0x44;

bool simPmPresent() { return getenv("TB_SIM_NO_PM") == nullptr; }

bool simI2cProbe(uint8_t addr) {
  return addr == 0x68 || addr == 0x69 || (simPmPresent() && addr == kSimPmAddr);
}

// Simulated MPU6050s at the reference build's two addresses: gravity on Z
// plus a touch of throttle-linked vibration, enough to give the spectrum
// analysis something non-trivial to find. Answers WHO_AM_I (0x75) as a real
// MPU6050 (0x68) so Mpu6050Unit's chip identification resolves the same way
// it would on the reference hardware, not as an MPU9250/9255 (GY-91).
bool simMpuRead(uint8_t addr, uint8_t reg, uint8_t* out, uint8_t len) {
  if (addr != 0x68 && addr != 0x69) {
    return false;
  }
  if (reg == 0x75 && len == 1) {
    out[0] = 0x68;
    return true;
  }
  if (reg != 0x3B || len != 6) {
    return false;
  }
  g_motor.advance(nowUs64());
  const double vib = 400.0 * g_motor.level * std::sin(2.0 * kPi * 83.0 * nowUs64() * 1e-6);
  const int16_t x = static_cast<int16_t>(vib);
  const int16_t y = static_cast<int16_t>(-vib * 0.5);
  const int16_t z = static_cast<int16_t>(4096.0 + vib * 0.3);  // 1 g at rest, +-8 g range
  out[0] = static_cast<uint8_t>((x >> 8) & 0xFF);
  out[1] = static_cast<uint8_t>(x & 0xFF);
  out[2] = static_cast<uint8_t>((y >> 8) & 0xFF);
  out[3] = static_cast<uint8_t>(y & 0xFF);
  out[4] = static_cast<uint8_t>((z >> 8) & 0xFF);
  out[5] = static_cast<uint8_t>(z & 0xFF);
  return true;
}

bool simI2cRead(uint8_t addr, uint8_t reg, uint8_t* out, uint8_t len) {
  if (addr == 0x68 || addr == 0x69) {
    return simMpuRead(addr, reg, out, len);
  }
  if (!simPmPresent() || addr != kSimPmAddr) {
    return false;
  }
  if (reg == 0xFE && len == 2) {  // INA226 manufacturer id
    out[0] = 0x54;
    out[1] = 0x49;
    return true;
  }
  if (reg == 0xFF && len == 2) {  // INA226 die id
    out[0] = 0x22;
    out[1] = 0x60;
    return true;
  }
  if (reg == 0x02 && len == 2) {  // bus voltage, 1.25 mV/LSB
    const double busV = 22.2;     // a steady simulated 6S pack
    const int16_t raw = static_cast<int16_t>(busV / 0.00125);
    out[0] = static_cast<uint8_t>((raw >> 8) & 0xFF);
    out[1] = static_cast<uint8_t>(raw & 0xFF);
    return true;
  }
  if (reg == 0x01 && len == 2) {  // shunt voltage, 2.5 uV/LSB, 500 micro-ohm shunt
    g_motor.advance(nowUs64());
    const double currentA = 2.0 + 30.0 * g_motor.level * g_motor.level;
    const double shuntV = currentA * 0.0005;
    const int16_t raw = static_cast<int16_t>(shuntV / 2.5e-6);
    out[0] = static_cast<uint8_t>((raw >> 8) & 0xFF);
    out[1] = static_cast<uint8_t>(raw & 0xFF);
    return true;
  }
  return false;  // unmapped register: simulates a NACK or unsupported read
}

bool simI2cWrite(uint8_t addr, uint8_t /*reg*/, const uint8_t* /*value*/, uint8_t /*len*/) {
  if (addr == 0x68 || addr == 0x69) {
    return true;
  }
  return simPmPresent() && addr == kSimPmAddr;
}

}  // namespace

uint8_t TwoWire::endTransmission(bool /*stopBit*/) {
  if (txLen_ == 0) {
    return simI2cProbe(address_) ? 0 : 2;  // address-only probe
  }
  pendingReg_ = txBuf_[0];
  if (txLen_ == 1) {
    return simI2cProbe(address_) ? 0 : 2;  // set the register pointer for a read
  }
  return simI2cWrite(address_, pendingReg_, txBuf_ + 1, static_cast<uint8_t>(txLen_ - 1)) ? 0 : 2;
}

uint8_t TwoWire::requestFrom(uint8_t address, uint8_t len, bool /*stopBit*/) {
  if (len > sizeof(rxBuf_) || !simI2cRead(address, pendingReg_, rxBuf_, len)) {
    rxLen_ = 0;
    rxPos_ = 0;
    return 0;
  }
  rxLen_ = len;
  rxPos_ = 0;
  return len;
}

TwoWire Wire;

uint8_t g_hostSreg = 0;

namespace {
// Simulated infrared RPM pickup: one pulse per revolution, RPM tracking the
// motor model's level (0 to ~8000 RPM), fired inline from micros() since
// there is no real interrupt hardware on the host.
InterruptCallback g_rpmCallback = nullptr;
uint64_t g_lastPulseUs = 0;

void pollSimulatedRpmPulse(uint64_t nowUs) {
  if (g_rpmCallback == nullptr) {
    return;
  }
  g_motor.advance(nowUs);
  const double rpm = 8000.0 * g_motor.level;
  if (rpm < 1.0) {
    g_lastPulseUs = nowUs;  // stopped: the next pulse (if any) starts fresh
    return;
  }
  if (g_lastPulseUs == 0) {
    g_lastPulseUs = nowUs;
    return;
  }
  // The period is recomputed from the current RPM on every call, so a
  // pulse scheduled while spinning up is not stuck using a stale, much
  // longer period from when RPM last crossed the 1.0 threshold.
  const uint64_t period = static_cast<uint64_t>(60e6 / rpm);
  if (nowUs - g_lastPulseUs >= period) {
    // Advance the schedule before calling back: the callback calls micros()
    // itself, which must not re-trigger this same pulse re-entrantly.
    g_lastPulseUs = nowUs;
    g_rpmCallback();
  }
}
}  // namespace

int digitalPinToInterrupt(uint8_t pin) { return pin; }

void attachInterrupt(uint8_t interrupt, InterruptCallback callback, int /*mode*/) {
  if (interrupt == tb::pins::kRpmSensor) {
    g_rpmCallback = callback;
  }
}

void detachInterrupt(uint8_t interrupt) {
  if (interrupt == tb::pins::kRpmSensor) {
    g_rpmCallback = nullptr;
  }
}

uint32_t micros() {
  const uint64_t now = nowUs64();
  pollSimulatedRpmPulse(now);
  return static_cast<uint32_t>(now);
}
uint32_t millis() { return static_cast<uint32_t>(nowUs64() / 1000); }

void pinMode(uint8_t, uint8_t) {}

void digitalWrite(uint8_t pin, uint8_t value) {
  const uint64_t now = nowUs64();
  for (Hx711Model& adc : g_adcs) {
    if (adc.sck() == pin) {
      adc.onSck(value, now);
    }
  }
}

int digitalRead(uint8_t pin) {
  const uint64_t now = nowUs64();
  for (const Hx711Model& adc : g_adcs) {
    if (adc.dout() == pin) {
      return adc.readDout(now);
    }
  }
  // Any other digital input (the stop-loop sense pin, in practice) reads the
  // level fixed by TB_SIM_ESTOP_LEVEL for the life of the process, 0 if unset.
  if (const char* level = getenv("TB_SIM_ESTOP_LEVEL")) {
    return level[0] == '1' ? HIGH : LOW;
  }
  return LOW;
}

int analogRead(uint8_t) { return static_cast<int>(g_rng() % 1024); }

// ---- Serial ---------------------------------------------------------------

HostSerial Serial;

void HostSerial::begin(uint32_t) {
#if defined(_WIN32)
  // The CRT's default text mode would translate 0x0A bytes in this binary
  // protocol into 0x0D 0x0A, corrupting the frames.
  _setmode(_fileno(stdin), _O_BINARY);
  _setmode(_fileno(stdout), _O_BINARY);
#else
  const int flags = fcntl(STDIN_FILENO, F_GETFL, 0);
  fcntl(STDIN_FILENO, F_SETFL, flags | O_NONBLOCK);
#endif
}

void HostSerial::fill() {
  if (head_ != tail_ || closed_) {
    return;
  }
#if defined(_WIN32)
  // The CRT has no O_NONBLOCK for pipes on Windows: peek first so a plain
  // _read() never blocks the simulation loop waiting for the next frame.
  DWORD avail = 0;
  if (!PeekNamedPipe(GetStdHandle(STD_INPUT_HANDLE), nullptr, 0, nullptr, &avail, nullptr)) {
    if (GetLastError() == ERROR_BROKEN_PIPE) {
      closed_ = true;  // host closed the pipe
    }
    return;
  }
  if (avail == 0) {
    return;
  }
  const unsigned int want = avail < sizeof(buf_) ? avail : static_cast<unsigned int>(sizeof(buf_));
  const int n = ::_read(0, buf_, want);
#else
  const ssize_t n = ::read(STDIN_FILENO, buf_, sizeof(buf_));
#endif
  if (n > 0) {
    head_ = 0;
    tail_ = static_cast<size_t>(n);
  } else if (n == 0) {
    closed_ = true;  // host closed the pipe
  }
}

int HostSerial::available() {
  fill();
  return static_cast<int>(tail_ - head_);
}

int HostSerial::read() {
  fill();
  return head_ < tail_ ? buf_[head_++] : -1;
}

size_t HostSerial::write(const uint8_t* data, size_t len) {
  size_t done = 0;
  while (done < len) {
    const ssize_t n = ::write(STDOUT_FILENO, data + done, len - done);
    if (n <= 0) {
      closed_ = true;
      break;
    }
    done += static_cast<size_t>(n);
  }
  return done;
}

// ---- EEPROM ---------------------------------------------------------------

HostEeprom EEPROM;

HostEeprom::HostEeprom() {
  memset(data_, 0xFF, sizeof(data_));
  if (const char* path = getenv("TB_EEPROM_FILE")) {
    if (FILE* f = fopen(path, "rb")) {
      const size_t n = fread(data_, 1, sizeof(data_), f);
      (void)n;
      fclose(f);
    }
  }
}

void HostEeprom::flush() {
  if (const char* path = getenv("TB_EEPROM_FILE")) {
    if (FILE* f = fopen(path, "wb")) {
      fwrite(data_, 1, sizeof(data_), f);
      fclose(f);
    }
  }
}
