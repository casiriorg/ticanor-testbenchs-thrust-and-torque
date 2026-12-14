// Non-blocking driver for an active 5 V buzzer through a transistor. Patterns
// are timed from `millis()` in `update()`, called every main loop pass;
// nothing here ever delays. With `pin() == 255` every call is a no-op, which
// is the state of every board before the next hardware revision wires one.
#pragma once

#include <stdint.h>

namespace tb {

class Buzzer {
 public:
  // Sets the output pin (255 disables the buzzer); configures it as output.
  void applyConfig(uint8_t pin);

  // Fixed patterns (docs/safety.md).
  void armed();      // two short beeps
  void disarmed();   // one short beep
  void estop();      // continuous tone for 2 s
  void failsafe();   // long beeps until disarmed (call stopFailsafe() to end)
  void stopFailsafe();

  // Generic pattern for host-driven events (e.g. a profile countdown):
  // `count` beeps of `onMs` separated by `offMs`.
  void beep(uint8_t count, uint16_t onMs, uint16_t offMs);

  // Advances whichever pattern is running; must be called every loop pass.
  void update(uint32_t nowMs);

 private:
  enum class Mode : uint8_t { Idle, Beeps, Tone, Failsafe };

  void start(Mode mode, uint8_t count, uint16_t onMs, uint16_t offMs, uint32_t toneMs, uint32_t nowMs);
  void drive(bool on);

  uint8_t pin_ = 255;
  Mode mode_ = Mode::Idle;
  uint8_t remaining_ = 0;
  uint16_t onMs_ = 0;
  uint16_t offMs_ = 0;
  uint32_t stepEndMs_ = 0;
  bool stepOn_ = false;
};

}  // namespace tb
