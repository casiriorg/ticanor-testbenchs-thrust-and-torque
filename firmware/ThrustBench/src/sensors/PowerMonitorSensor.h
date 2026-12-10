// Battery voltage and current from a Holybro PM03D power module (INA226 or
// INA228) over I2C (A4/A5, shared with the MPU6050 accelerometers).
//
// `PowerMonitor` owns the bus state machine: it never spends more than one
// bounded I2C transaction per `poll()` call, so a missing or stuck module
// cannot stall the main loop. `PowerMonitorChannel` adapts its voltage and
// current readings to the `Sensor` interface, one instance per channel.
#pragma once

#include <stdint.h>

#include "../config/ConfigStore.h"
#include "Sensor.h"

namespace tb {

enum class PmChip : uint8_t { Unknown, Ina226, Ina228 };

class PowerMonitor {
 public:
  void begin();

  // Re-reads PmI2cAddr/PmShuntMicroOhm; starts a rescan if the module is not
  // already present (called at start-up and whenever arming is attempted
  // while the module has not been found).
  void applyConfig(const GlobalConfig& config);
  void rescanIfMissing();

  // At most one bounded I2C transaction. Call every main loop pass.
  void poll(uint32_t nowMs);

  bool present() const { return state_ == State::Ready; }
  PmChip chip() const { return chip_; }
  int32_t voltageRaw() const { return voltageRaw_; }
  int32_t currentRaw() const { return currentRaw_; }

  // Edge-triggered: true once per new reading, consumed by the channel
  // adapters below.
  bool takeVoltageReady() { return takeFlag(voltageReady_); }
  bool takeCurrentReady() { return takeFlag(currentReady_); }

 private:
  enum class State : uint8_t { ProbeAddress, IdentifyIna226Mfr, IdentifyIna226Die, IdentifyIna228Mfr,
                                IdentifyIna228Die, Ready, NotFound };

  static bool takeFlag(bool& flag) {
    const bool v = flag;
    flag = false;
    return v;
  }

  void startScan();
  void nextAddress();

  const GlobalConfig* config_ = nullptr;
  State state_ = State::NotFound;
  uint8_t scanAddr_ = 0x40;
  uint8_t foundAddr_ = 0;
  PmChip chip_ = PmChip::Unknown;
  uint32_t lastActionMs_ = 0;
  uint32_t lastReadMs_ = 0;
  bool readVoltageNext_ = true;
  int32_t voltageRaw_ = 0;
  int32_t currentRaw_ = 0;
  bool voltageReady_ = false;
  bool currentReady_ = false;
};

class PowerMonitorChannel : public Sensor {
 public:
  // `isCurrent` false = voltage channel (0x20), true = current channel (0x21).
  PowerMonitorChannel(uint8_t channelId, bool isCurrent, PowerMonitor& monitor, ChannelConfig& config)
      : id_(channelId), isCurrent_(isCurrent), monitor_(monitor), config_(config) {}

  void begin() override {}
  void applyConfig() override {}
  bool poll(Sample& out) override;
  void describe(ChannelInfo& info) const override;
  uint8_t channelId() const override { return id_; }

 private:
  uint8_t id_;
  bool isCurrent_;
  PowerMonitor& monitor_;
  ChannelConfig& config_;
};

}  // namespace tb
