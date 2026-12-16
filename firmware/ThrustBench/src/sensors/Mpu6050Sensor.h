// Accelerometer unit on the I2C bus shared with the PM03D (J5 at 0x68, J6 at
// 0x69 with AD0 high): an MPU6050 (GY-521), or an MPU9250/MPU9255 (GY-91,
// same accelerometer register map, read here with its magnetometer left
// untouched). `Mpu6050Unit` owns one chip: it identifies which of the three
// it is from the WHO_AM_I register and configures the widest accelerometer
// bandwidth each supports, then reads all three axes in a single bounded
// I2C burst per `poll()` call (never blocks waiting for a fixed sample
// rate; see "MPU6050 accelerometers" in docs/changelog/v1.3.0.md for why
// direct register polling was chosen over draining the chip's FIFO).
// `Mpu6050AxisChannel` adapts one axis to the Sensor interface.
//
// The MPU6050's accelerometer samples internally at a fixed 1 kHz no matter
// how its filter is configured, so 500 Hz is a hard ceiling for it: a real
// vibration above that aliases into a lower, misleading frequency instead
// of just being attenuated. The MPU9250/9255 can be configured to bypass
// its digital filter for a ~1 kHz-wide accelerometer output at a 4 kHz
// internal rate, which is what makes it usable up to the 800 Hz region;
// see "Accelerometer bandwidth and GY-91 support" in docs/changelog/v1.3.4.md.
#pragma once

#include <stdint.h>

#include "../config/ConfigStore.h"
#include "Sensor.h"

namespace tb {

// Which chip answered the WHO_AM_I probe. `Unknown` only while a unit has
// not completed its init sequence yet (not present, or about to retry).
enum class AccelChip : uint8_t { Unknown, Mpu6050, Mpu9250, Mpu9255 };

class Mpu6050Unit {
 public:
  Mpu6050Unit(uint8_t i2cAddr, const uint8_t* enabledFlag) : addr_(i2cAddr), enabledFlag_(enabledFlag) {}

  void begin();

  // At most one bounded I2C transaction (a 6-byte burst read, or a short
  // init write/probe while not yet ready). Call every main loop pass.
  void poll();

  bool present() const { return ready_; }
  AccelChip chip() const { return chip_; }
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
  AccelChip chip_ = AccelChip::Unknown;
  uint32_t lastAttemptMs_ = 0;
  uint32_t lastReadUs_ = 0;
  // Minimum microseconds between reads: 1000 (1 kHz) for the MPU6050, whose
  // accelerometer never samples faster than that internally regardless of
  // polling speed; shorter for the MPU9250/9255 once its wider, faster path
  // is configured. Set once identification completes.
  uint32_t pollIntervalUs_ = 1000;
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
