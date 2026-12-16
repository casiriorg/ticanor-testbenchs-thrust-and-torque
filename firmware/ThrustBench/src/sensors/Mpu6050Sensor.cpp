#include "Mpu6050Sensor.h"

#include <Arduino.h>
#include <stdio.h>

#include "../hal/I2cBus.h"

namespace tb {
namespace {

constexpr uint8_t kRegWhoAmI = 0x75;
constexpr uint8_t kRegPwrMgmt1 = 0x6B;
constexpr uint8_t kRegConfig = 0x1A;        // MPU6050: accel + gyro DLPF
constexpr uint8_t kRegAccelConfig = 0x1C;   // full-scale range, shared layout across the family
constexpr uint8_t kRegAccelConfig2 = 0x1D;  // MPU9250/9255: accel-only DLPF and filter bypass
constexpr uint8_t kRegAccelXoutH = 0x3B;

constexpr uint8_t kWhoAmIMpu9250 = 0x71;
constexpr uint8_t kWhoAmIMpu9255 = 0x73;
// Anything else that answers the probe (the real MPU6050 id, 0x68, or a
// WHO_AM_I read that fails) is treated as an MPU6050: it is the sensor this
// bench shipped with, so an unrecognised reply should not stop it working.

int16_t be16(const uint8_t* b) { return static_cast<int16_t>((b[0] << 8) | b[1]); }

}  // namespace

void Mpu6050Unit::begin() { i2c::begin(400000); }

void Mpu6050Unit::poll() {
  if (*enabledFlag_ == 0) {
    ready_ = false;
    configured_ = false;
    return;
  }

  if (!configured_) {
    const uint32_t nowMs = millis();
    if (lastAttemptMs_ != 0 && nowMs - lastAttemptMs_ < 2000) {
      return;  // retry a missing/just-disabled unit every 2 s, not every pass
    }
    lastAttemptMs_ = nowMs;
    if (!i2c::probe(addr_)) {
      ready_ = false;
      return;
    }
    uint8_t who = 0;
    i2c::readRegister(addr_, kRegWhoAmI, &who, 1);
    chip_ = who == kWhoAmIMpu9250 ? AccelChip::Mpu9250 : who == kWhoAmIMpu9255 ? AccelChip::Mpu9255 : AccelChip::Mpu6050;

    const uint8_t wake = 0x00;
    const uint8_t range8g = 0x10;  // AFS_SEL = 2 (+-8 g); same bit layout on every chip in this family
    i2c::writeRegister(addr_, kRegPwrMgmt1, &wake, 1);
    i2c::writeRegister(addr_, kRegAccelConfig, &range8g, 1);
    if (chip_ == AccelChip::Mpu6050) {
      // Widest bandwidth this chip offers (DLPF_CFG = 0, ~260 Hz); its
      // accelerometer still only samples internally at 1 kHz, so 500 Hz
      // stays a hard ceiling regardless of this register.
      const uint8_t dlpf = 0x00;
      i2c::writeRegister(addr_, kRegConfig, &dlpf, 1);
      pollIntervalUs_ = 1000;
    } else {
      // accel_fchoice_b = 1 (bit 3) bypasses the accelerometer's digital
      // filter entirely: ~1046 Hz bandwidth at a 4 kHz internal rate,
      // instead of the <=460 Hz / 1 kHz path the A_DLPF_CFG bits give.
      const uint8_t accelConfig2 = 0x08;
      i2c::writeRegister(addr_, kRegAccelConfig2, &accelConfig2, 1);
      pollIntervalUs_ = 250;  // matches the 4 kHz accelerometer output rate
    }
    configured_ = true;
    ready_ = true;
    return;
  }

  // Rate-limited to pollIntervalUs_; see the file comment on why this polls
  // registers directly instead of draining the chip's FIFO. The achieved
  // rate follows the main loop, not this interval exactly: it is a floor,
  // not a guarantee (see docs/pending/hardware-validation.md).
  const uint32_t nowUs = micros();
  if (nowUs - lastReadUs_ < pollIntervalUs_) {
    return;
  }
  lastReadUs_ = nowUs;

  uint8_t buf[6];
  if (!i2c::readRegister(addr_, kRegAccelXoutH, buf, 6)) {
    ready_ = false;
    configured_ = false;  // re-run the init sequence once it answers again
    return;
  }
  x_ = be16(buf);
  y_ = be16(buf + 2);
  z_ = be16(buf + 4);
  timeUs_ = micros();
  ++sampleId_;
}

bool Mpu6050AxisChannel::poll(Sample& out) {
  if (!unit_.present() || unit_.sampleId() == lastSampleId_) {
    return false;
  }
  lastSampleId_ = unit_.sampleId();
  out.timeUs = unit_.timeUs();
  out.channel = id_;
  out.value = axis_ == Axis::kX ? unit_.x() : axis_ == Axis::kY ? unit_.y() : unit_.z();
  return true;
}

void Mpu6050AxisChannel::describe(ChannelInfo& info) const {
  info.id = id_;
  info.sensorType = static_cast<uint8_t>(axis_ == Axis::kX ? proto::SensorType::AccelX
                                         : axis_ == Axis::kY ? proto::SensorType::AccelY
                                                              : proto::SensorType::AccelZ);
  info.unit = static_cast<uint8_t>(proto::Unit::MetrePerSecondSquared);
  info.flags = unit_.present() ? proto::kChanEnabled : 0;
  info.rateHz = 0;  // polled as fast as the main loop allows, not a fixed rate
  info.gain = 0;
  info.offset = 0;
  // +-8 g range: 4096 counts/g / 9.80665 m/s^2 per g. Same ADC resolution and
  // AFS_SEL encoding on the MPU6050, MPU9250 and MPU9255.
  info.scale = 4096.0f / 9.80665f;
  info.calTime = 0;
  // A chip letter is appended only for a chip other than the MPU6050 this
  // bench shipped with (kChannelNameLen leaves one spare byte), so an
  // existing recording's or script's "acc1_x" column name is unaffected
  // unless a GY-91 (MPU9250/9255) is actually plugged in.
  const char* axisSuffix = axis_ == Axis::kX ? "x" : axis_ == Axis::kY ? "y" : "z";
  const char* chipSuffix = unit_.chip() == AccelChip::Mpu9250 ? "a" : unit_.chip() == AccelChip::Mpu9255 ? "b" : "";
  char name[proto::kChannelNameLen + 1];
  snprintf(name, sizeof(name), "%s%s%s", id_ < channel::kAccel2X ? "acc1_" : "acc2_", axisSuffix, chipSuffix);
  setChannelName(info, name);
}

}  // namespace tb
