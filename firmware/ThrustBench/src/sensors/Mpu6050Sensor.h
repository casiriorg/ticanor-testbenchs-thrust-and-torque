// MPU6050 accelerometer (GY-521), up to two units sharing the I2C bus with
// the PM03D (J5 at 0x68, J6 at 0x69 with AD0 high). `Mpu6050Unit` owns one
// chip: it reads all three axes in a single bounded I2C burst per `poll()`
// call (never blocks waiting for a fixed sample rate; see
// docs/pending/mpu6050-vibration.md for why direct register polling was
// chosen over draining the chip's FIFO). `Mpu6050AxisChannel` adapts one
// axis to the Sensor interface.
#pragma once

#include <stdint.h>

#include "../config/ConfigStore.h"
#include "Sensor.h"

namespace tb {

class Mpu6050Unit {
 public:
  Mpu6050Unit(uint8_t i2cAddr, const uint8_t* enabledFlag) : addr_(i2cAddr), enabledFlag_(enabledFlag) {}

  void begin();

  // At most one bounded I2C transaction (a 6-byte burst read, or a short
  // init write while not yet ready). Call every main loop pass.
  void poll();

  bool present() const { return ready_; }
  int16_t x() const { return x_; }
  int16_t y() const { return y_; }
  int16_t z() const { return z_; }
  // Bumped once per completed burst read; each axis channel compares this
  // against the id of the reading it last emitted, so all three can detect
  // and emit the same reading independently without a destructive flag.
  uint32_t sampleId() const { return sampleId_; }
  uint32_t timeUs() const { return timeUs_; }

 private:
  uint8_t addr_;
  const uint8_t* enabledFlag_;
  bool ready_ = false;
  bool configured_ = false;
  uint32_t lastAttemptMs_ = 0;
  uint32_t lastReadUs_ = 0;
  int16_t x_ = 0;
  int16_t y_ = 0;
  int16_t z_ = 0;
  uint32_t sampleId_ = 0;
  uint32_t timeUs_ = 0;
};

class Mpu6050AxisChannel : public Sensor {
 public:
  enum class Axis : uint8_t { kX, kY, kZ };

  Mpu6050AxisChannel(uint8_t channelId, Axis axis, Mpu6050Unit& unit) : id_(channelId), axis_(axis), unit_(unit) {}

  void begin() override {}
  void applyConfig() override {}
  bool poll(Sample& out) override;
  void describe(ChannelInfo& info) const override;
  uint8_t channelId() const override { return id_; }

 private:
  uint8_t id_;
  Axis axis_;
  Mpu6050Unit& unit_;
  uint32_t lastSampleId_ = 0;
};

}  // namespace tb
