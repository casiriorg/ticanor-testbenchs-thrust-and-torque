// Pin map for the Arduino Nano (ATmega328P). Wiring is fixed at compile time;
// everything else is run-time configuration.
#pragma once

#include <stdint.h>

namespace tb {
namespace pins {

// HX711 #1: thrust load cell. Reference build; older docs swapped these two.
constexpr uint8_t kThrustDout = 5;
constexpr uint8_t kThrustSck = 4;

// HX711 #2: torque load cell.
constexpr uint8_t kTorqueDout = 6;
constexpr uint8_t kTorqueSck = 7;

// ESC1 signal. Must stay on D9: it is the Timer1 OC1A hardware PWM output,
// which keeps the pulse width exact even while interrupts are masked.
constexpr uint8_t kEscPwm = 9;

// ESC2 signal (optional second motor). Timer1 OC1B, same timer as D9.
constexpr uint8_t kEscPwm2 = 10;

// Infrared RPM pickup: digital pulse on INT0, analog level for diagnostics.
constexpr uint8_t kRpmSensor = 2;
constexpr uint8_t kIrAnalog = 17;  // A3

// A4/A5: I2C bus, shared by the MPU6050 accelerometer(s) and the PM03D power
// module.

// Reserved for the next board revision (docs/pending/estop-sense.md and
// docs/hardware.md); 255 in Defaults.h means "not wired" on this board.
constexpr uint8_t kEStopSense = 3;  // INT1, stop-loop sense input
constexpr uint8_t kBuzzer = 12;     // active 5 V buzzer through a transistor
constexpr uint8_t kRatePin = 8;     // HX711 RATE, only if a module exposes it

}  // namespace pins
}  // namespace tb
