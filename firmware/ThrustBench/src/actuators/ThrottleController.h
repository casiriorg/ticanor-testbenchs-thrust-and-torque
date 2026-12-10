// ESC throttle with the safety rules enforced on the device itself, so they
// hold even if the PC application hangs, crashes or the cable is pulled.
//
// State machine (shared by both outputs):
//   Disarmed --arm()--> Armed --disarm()--> Disarmed
//   Armed --host silent > watchdogMs--> Failsafe --disarm()--> Disarmed
//   any --estop()--> EStop --clearEstop()--> Disarmed
//
// Throttle is only ever non-zero in Armed. Leaving Armed forces both outputs
// to zero immediately, bypassing the rise-rate limit. Output 0 is ESC1 (D9,
// always present); output 1 is ESC2 (D10), independently targetable but
// governed by the same ceiling, rise limit and watchdog.
#pragma once

#include <stdint.h>

#include "../config/ConfigStore.h"
#include "../hal/PwmOutput.h"
#include "../protocol/Protocol.h"
#include "../sensors/Sensor.h"

namespace tb {

constexpr uint8_t kOutputCount = 2;

class ThrottleController {
 public:
  ThrottleController(PwmOutput& pwm1, PwmOutput& pwm2, const GlobalConfig& config)
      : config_(config) {
    pwm_[0] = &pwm1;
    pwm_[1] = &pwm2;
  }

  void begin(uint32_t nowMs);

  // Call every loop pass. Runs the watchdog and the rise-rate limiter.
  void update(uint32_t nowMs);

  // Any valid frame from the host counts as a sign of life.
  void notifyHostAlive(uint32_t nowMs) { lastHostMs_ = nowMs; }

  bool arm(uint32_t nowMs);
  void disarm();
  // `cause` is reported in Status; EStop::Command for the plain host command.
  void estop(proto::EstopCause cause = proto::EstopCause::Command);
  bool clearEstop();

  // Requests a throttle (0..kThrottleFull) for `index` (0 = ESC1, 1 = ESC2).
  // Rejected unless armed or `index` is out of range; values above the
  // configured ceiling are clamped. Returns false when rejected.
  bool setTarget(uint16_t throttle, uint8_t index);

  // Applies changed PWM settings. Only legal while not armed.
  bool applyConfig();

  proto::ActuatorState state() const { return state_; }
  proto::EstopCause cause() const { return cause_; }
  uint16_t throttle(uint8_t index) const { return out_[index & 1].current; }
  uint16_t pulseUs(uint8_t index) const { return pwm_[index & 1]->pulseUs(); }
  uint8_t watchdogTrips() const { return watchdogTrips_; }

  // Emits the applied throttle of `index` as a data channel: every
  // kThrottleSamplePeriodMs while armed and once on every state change, so
  // recordings carry the command on the same clock as the load cells.
  bool pollSample(uint32_t nowMs, uint8_t index, Sample& out);

 private:
  struct Output {
    uint16_t target = 0;
    uint16_t current = 0;
    uint32_t slewRemainder = 0;
    uint32_t lastSampleMs = 0;
    bool samplePending = true;
  };

  void writeOutput(uint8_t index);
  void forceZero(proto::ActuatorState next, proto::EstopCause cause);

  PwmOutput* pwm_[kOutputCount];
  const GlobalConfig& config_;
  proto::ActuatorState state_ = proto::ActuatorState::Disarmed;
  proto::EstopCause cause_ = proto::EstopCause::None;
  Output out_[kOutputCount];
  uint32_t lastHostMs_ = 0;
  uint32_t lastUpdateMs_ = 0;
  uint8_t watchdogTrips_ = 0;
};

// Adapter that exposes one output's applied throttle through the Sensor
// interface. `index` 0 is channel::kThrottle (ESC1), 1 is channel::kThrottle2.
class ThrottleChannel : public Sensor {
 public:
  ThrottleChannel(ThrottleController& controller, uint8_t index)
      : controller_(controller), index_(index) {}

  void begin() override {}
  void applyConfig() override {}
  bool poll(Sample& out) override;
  void describe(ChannelInfo& info) const override;
  uint8_t channelId() const override { return index_ == 0 ? channel::kThrottle : channel::kThrottle2; }

 private:
  ThrottleController& controller_;
  uint8_t index_;
};

}  // namespace tb
