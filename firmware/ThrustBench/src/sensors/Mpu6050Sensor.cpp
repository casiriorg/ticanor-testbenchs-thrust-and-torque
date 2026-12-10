#include "Mpu6050Sensor.h"

#include <Arduino.h>
#include <stdio.h>

#include "../hal/I2cBus.h"

namespace tb {
namespace {

constexpr uint8_t kRegPwrMgmt1 = 0x6B;
constexpr uint8_t kRegConfig = 0x1A;
constexpr uint8_t kRegAccelConfig = 0x1C;
constexpr uint8_t kRegAccelXoutH = 0x3B;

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
    const uint8_t wake = 0x00;
    const uint8_t dlpf = 0x03;    // ~44 Hz bandwidth; polling is not at a fixed rate anyway
    const uint8_t range8g = 0x10;  // AFS_SEL = 2 (+-8 g)
    i2c::writeRegister(addr_, kRegPwrMgmt1, &wake, 1);
    i2c::writeRegister(addr_, kRegConfig, &dlpf, 1);
    i2c::writeRegister(addr_, kRegAccelConfig, &range8g, 1);
    configured_ = true;
    ready_ = true;
    return;
  }

  // Targets about 1 kHz; see the file comment on why this polls registers
  // directly instead of draining the chip's FIFO.
  const uint32_t nowUs = micros();
  if (nowUs - lastReadUs_ < 1000) {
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
  // +-8 g range: 4096 counts/g (MPU6050 datasheet) / 9.80665 m/s^2 per g.
  info.scale = 4096.0f / 9.80665f;
  info.calTime = 0;
  const char* suffix = axis_ == Axis::kX ? "x" : axis_ == Axis::kY ? "y" : "z";
  char name[proto::kChannelNameLen + 1];
  snprintf(name, sizeof(name), "%s%s", id_ < channel::kAccel2X ? "acc1_" : "acc2_", suffix);
  setChannelName(info, name);
}

}  // namespace tb
