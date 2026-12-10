#include "ThrottleController.h"

#include <Arduino.h>

#include "../config/Defaults.h"

namespace tb {

using proto::ActuatorState;
using proto::EstopCause;

void ThrottleController::begin(uint32_t nowMs) {
  lastHostMs_ = nowMs;
  lastUpdateMs_ = nowMs;
  for (uint8_t i = 0; i < kOutputCount; ++i) {
    out_[i].lastSampleMs = nowMs;
  }
  pwm_[0]->begin(config_.pwmFreqHz);
  pwm_[1]->begin(config_.pwmFreqHz);
  forceZero(ActuatorState::Disarmed, EstopCause::None);
}

void ThrottleController::writeOutput(uint8_t index) {
  PwmOutput& pwm = *pwm_[index];
  if (state_ != ActuatorState::Armed && config_.disarmedOutput == 1) {
    pwm.disable();
    return;
  }
  const uint32_t span = static_cast<uint32_t>(config_.pwmMaxUs - config_.pwmMinUs);
  const uint16_t us = static_cast<uint16_t>(
      config_.pwmMinUs + (span * out_[index].current) / proto::kThrottleFull);
  pwm.setPulseUs(us);
}

void ThrottleController::forceZero(ActuatorState next, EstopCause cause) {
  state_ = next;
  if (next == ActuatorState::EStop) {
    cause_ = cause;
  } else if (next == ActuatorState::Disarmed) {
    cause_ = EstopCause::None;
  }
  for (uint8_t i = 0; i < kOutputCount; ++i) {
    out_[i].target = 0;
    out_[i].current = 0;
    out_[i].slewRemainder = 0;
    out_[i].samplePending = true;
    writeOutput(i);
  }
}

void ThrottleController::update(uint32_t nowMs) {
  const uint32_t elapsedMs = nowMs - lastUpdateMs_;
  if (elapsedMs == 0) {
    return;
  }
  lastUpdateMs_ = nowMs;
  if (state_ != ActuatorState::Armed) {
    return;
  }

  // Watchdog: the host must keep talking while the motor may be spinning.
  if (nowMs - lastHostMs_ > config_.watchdogMs) {
    if (watchdogTrips_ != 0xFF) {
      ++watchdogTrips_;
    }
    forceZero(ActuatorState::Failsafe, EstopCause::None);
    return;
  }

  for (uint8_t i = 0; i < kOutputCount; ++i) {
    Output& o = out_[i];
    if (o.current == o.target) {
      continue;
    }
    if (o.target < o.current || config_.slewPerSec == 0) {
      o.current = o.target;  // reductions are never delayed
      o.slewRemainder = 0;
    } else {
      // Integer rise-rate limiter; the remainder carries sub-unit steps over.
      const uint32_t budget = static_cast<uint32_t>(config_.slewPerSec) * elapsedMs + o.slewRemainder;
      const uint32_t step = budget / 1000UL;
      o.slewRemainder = budget % 1000UL;
      const uint32_t next = static_cast<uint32_t>(o.current) + step;
      o.current = next >= o.target ? o.target : static_cast<uint16_t>(next);
    }
    writeOutput(i);
  }
}

bool ThrottleController::arm(uint32_t nowMs) {
  if (state_ != ActuatorState::Disarmed) {
    return false;
  }
  lastHostMs_ = nowMs;
  forceZero(ActuatorState::Armed, EstopCause::None);
  return true;
}

void ThrottleController::disarm() {
  // An emergency stop stays latched until it is explicitly cleared.
  if (state_ == ActuatorState::EStop) {
    return;
  }
  forceZero(ActuatorState::Disarmed, EstopCause::None);
}

void ThrottleController::estop(EstopCause cause) { forceZero(ActuatorState::EStop, cause); }

bool ThrottleController::clearEstop() {
  if (state_ != ActuatorState::EStop) {
    return false;
  }
  forceZero(ActuatorState::Disarmed, EstopCause::None);
  return true;
}

bool ThrottleController::setTarget(uint16_t throttle, uint8_t index) {
  if (index >= kOutputCount || state_ != ActuatorState::Armed || throttle > proto::kThrottleFull) {
    return false;
  }
  out_[index].target = throttle > config_.throttleMax ? config_.throttleMax : throttle;
  return true;
}

bool ThrottleController::applyConfig() {
  if (state_ == ActuatorState::Armed) {
    return false;
  }
  pwm_[0]->setFrequency(config_.pwmFreqHz);
  pwm_[1]->setFrequency(config_.pwmFreqHz);
  writeOutput(0);
  writeOutput(1);
  return true;
}

bool ThrottleController::pollSample(uint32_t nowMs, uint8_t index, Sample& out) {
  Output& o = out_[index];
  const bool periodic =
      state_ == ActuatorState::Armed && nowMs - o.lastSampleMs >= defaults::kThrottleSamplePeriodMs;
  if (!o.samplePending && !periodic) {
    return false;
  }
  o.samplePending = false;
  o.lastSampleMs = nowMs;
  out.timeUs = micros();
  out.channel = index == 0 ? channel::kThrottle : channel::kThrottle2;
  out.value = o.current;
  return true;
}

bool ThrottleChannel::poll(Sample& out) { return controller_.pollSample(millis(), index_, out); }

void ThrottleChannel::describe(ChannelInfo& info) const {
  info.id = channelId();
  info.sensorType = static_cast<uint8_t>(proto::SensorType::ThrottleCommand);
  info.unit = static_cast<uint8_t>(proto::Unit::ThrottleFraction);
  info.flags = proto::kChanEnabled | proto::kChanCalibrated;
  info.rateHz = static_cast<uint16_t>(1000 / defaults::kThrottleSamplePeriodMs);
  info.gain = 0;
  info.offset = 0;
  info.scale = static_cast<float>(proto::kThrottleFull);
  info.calTime = 0;
  setChannelName(info, index_ == 0 ? "throttle" : "thrott2");
}

}  // namespace tb
