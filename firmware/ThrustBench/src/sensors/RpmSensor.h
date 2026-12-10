// Infrared RPM pickup (TCRT5000 or similar) on D2 (INT0). An interrupt times
// each pulse; `poll()` turns the period of the last revolution into RPM x10,
// debounced by a minimum valid period. `IrLevelChannel` is a low-rate,
// opt-in diagnostic that streams the raw analog level of A3 to help set the
// module's threshold; it is not meant to be recorded.
#pragma once

#include <stdint.h>

#include "../config/ConfigStore.h"
#include "Sensor.h"

namespace tb {

class RpmSensor : public Sensor {
 public:
  explicit RpmSensor(const GlobalConfig& global) : global_(global) {}

  void begin() override;
  void applyConfig() override {}
  bool poll(Sample& out) override;
  void describe(ChannelInfo& info) const override;
  uint8_t channelId() const override { return channel::kRpm; }

 private:
  const GlobalConfig& global_;
  uint32_t lastPulseUsSeen_ = 0;
  bool reportedStopped_ = true;
};

class IrLevelChannel : public Sensor {
 public:
  explicit IrLevelChannel(const GlobalConfig& global) : global_(global) {}

  void begin() override {}
  void applyConfig() override {}
  bool poll(Sample& out) override;
  void describe(ChannelInfo& info) const override;
  uint8_t channelId() const override { return channel::kIrLevel; }

 private:
  const GlobalConfig& global_;
  uint32_t lastSampleMs_ = 0;
};

}  // namespace tb
