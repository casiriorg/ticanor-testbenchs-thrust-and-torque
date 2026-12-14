// Sensor abstraction. To add a sensor (MPU6050, voltage divider, current
// sensor, RPM pickup): implement this interface in a new file under
// sensors/, give it a free channel id, and register one instance in
// app/DeviceApp.cpp. Nothing else in the firmware needs to change, and the
// desktop app discovers the new channel through the Channel descriptor.
#pragma once

#include <stdint.h>
#include <string.h>

#include "../protocol/Protocol.h"

namespace tb {

struct Sample {
  uint32_t timeUs;   // micros() when the measurement became available
  uint8_t channel;
  int32_t value;     // raw, uncalibrated
};

// Everything the host needs to interpret a channel (sent as Msg::Channel).
struct ChannelInfo {
  uint8_t id;
  uint8_t sensorType;
  uint8_t unit;
  uint8_t flags;
  uint16_t rateHz;
  uint8_t gain;
  int32_t offset;
  float scale;
  uint32_t calTime;
  char name[proto::kChannelNameLen];  // ASCII, zero padded
};

// Copies a channel name into the fixed-width, zero-padded wire field.
// Names of exactly kChannelNameLen characters are stored without terminator.
inline void setChannelName(ChannelInfo& info, const char* name) {
  size_t len = strlen(name);
  if (len > sizeof(info.name)) {
    len = sizeof(info.name);
  }
  memset(info.name, 0, sizeof(info.name));
  memcpy(info.name, name, len);
}

class Sensor {
 public:
  // One-time hardware setup; called once from DeviceApp's own begin().
  virtual void begin() = 0;

  // Re-reads the configuration after the host changed a parameter.
  virtual void applyConfig() = 0;

  // Must return immediately. Returns true when `out` holds a new sample.
  virtual bool poll(Sample& out) = 0;

  // Fills `info` with this channel's current descriptor, for Msg::Channel.
  virtual void describe(ChannelInfo& info) const = 0;

  // Stable channel id this sensor reports under (see the `channel` namespace).
  virtual uint8_t channelId() const = 0;
};

// Channel ids. Keep them stable: recordings reference them. Distinct from
// the sensor type (proto::SensorType): several channels can share a type
// (the two accelerometer units' axes), so the id is what tells them apart.
namespace channel {
constexpr uint8_t kThrust = 1;
constexpr uint8_t kTorque = 2;
constexpr uint8_t kVoltage = 3;
constexpr uint8_t kCurrent = 4;
constexpr uint8_t kRpm = 5;
constexpr uint8_t kIrLevel = 6;
constexpr uint8_t kAccel1X = 7;
constexpr uint8_t kAccel1Y = 8;
constexpr uint8_t kAccel1Z = 9;
constexpr uint8_t kAccel2X = 10;
constexpr uint8_t kAccel2Y = 11;
constexpr uint8_t kAccel2Z = 12;
constexpr uint8_t kThrottle = 16;
constexpr uint8_t kThrottle2 = 17;
}  // namespace channel

}  // namespace tb
