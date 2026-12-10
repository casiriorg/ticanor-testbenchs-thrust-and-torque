#include "Buzzer.h"

#include <Arduino.h>

namespace tb {

void Buzzer::applyConfig(uint8_t pin) {
  if (pin_ != 255 && pin_ != pin) {
    drive(false);
  }
  pin_ = pin;
  if (pin_ != 255) {
    pinMode(pin_, OUTPUT);
    digitalWrite(pin_, LOW);
  }
}

void Buzzer::drive(bool on) {
  if (pin_ != 255) {
    digitalWrite(pin_, on ? HIGH : LOW);
  }
}

void Buzzer::start(Mode mode, uint8_t count, uint16_t onMs, uint16_t offMs, uint32_t toneMs, uint32_t nowMs) {
  if (pin_ == 255) {
    return;
  }
  mode_ = mode;
  remaining_ = count;
  onMs_ = mode == Mode::Tone ? static_cast<uint16_t>(toneMs) : onMs;
  offMs_ = offMs;
  stepOn_ = true;
  drive(true);
  stepEndMs_ = nowMs + onMs_;
}

void Buzzer::armed() {
  start(Mode::Beeps, 2, 100, 100, 0, millis());
}

void Buzzer::disarmed() {
  start(Mode::Beeps, 1, 100, 0, 0, millis());
}

void Buzzer::estop() {
  start(Mode::Tone, 1, 0, 0, 2000, millis());
}

void Buzzer::failsafe() {
  start(Mode::Failsafe, 0, 500, 500, 0, millis());
}

void Buzzer::stopFailsafe() {
  if (mode_ == Mode::Failsafe) {
    mode_ = Mode::Idle;
    drive(false);
  }
}

void Buzzer::beep(uint8_t count, uint16_t onMs, uint16_t offMs) {
  start(Mode::Beeps, count, onMs, offMs, 0, millis());
}

void Buzzer::update(uint32_t nowMs) {
  if (pin_ == 255 || mode_ == Mode::Idle) {
    return;
  }
  if (static_cast<int32_t>(nowMs - stepEndMs_) < 0) {
    return;
  }
  if (mode_ == Mode::Tone) {
    mode_ = Mode::Idle;
    drive(false);
    return;
  }
  if (stepOn_) {
    stepOn_ = false;
    drive(false);
    if (mode_ == Mode::Beeps && remaining_ > 0) {
      --remaining_;
    }
    if (mode_ == Mode::Beeps && remaining_ == 0) {
      mode_ = Mode::Idle;
      return;
    }
    stepEndMs_ = nowMs + offMs_;
  } else {
    stepOn_ = true;
    drive(true);
    stepEndMs_ = nowMs + onMs_;
  }
}

}  // namespace tb
