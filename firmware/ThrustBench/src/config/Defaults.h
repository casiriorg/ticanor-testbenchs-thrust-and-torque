// Compiled-in defaults. Every value here can be changed at run time from the
// desktop app (Device > Configuration) and persisted to EEPROM; this file only
// decides what a factory-fresh or "Load defaults" board looks like.
//
// The desktop app keeps the matching defaults in
// app/crates/tb-core/src/config/defaults.json.
#pragma once

#include <stdint.h>

namespace tb {
namespace defaults {

// ---- Serial link ----------------------------------------------------------
// 500 kBd is exact on a 16 MHz ATmega328P (0 % baud error) and leaves room for
// the 1 kHz accelerometer stream planned for later.
constexpr uint32_t kBaudRate = 500000;

// ---- Load cells -----------------------------------------------------------
// Both cells default to the 10 kg rectangular (bar) strain-gauge cell.
constexpr float kLoadCellCapacityKg = 10.0f;
constexpr float kLoadCellSensitivityMvPerV = 1.0f;  // rated output at capacity
constexpr uint8_t kHx711Gain = 128;                  // HX711 channel A
constexpr uint8_t kHx711RateSps = 80;                // module strapped for 80 SPS
constexpr uint8_t kHx711RatePin = 255;               // 255 = RATE not wired

// Distance from the motor axis to the point where the torque rod pushes the
// torque cell. Only used to derive the nominal torque scale below. 30.5 mm is
// the BP1 head's CAD value (docs/hardware.md).
constexpr float kTorqueArmMm = 30.5f;

// Nominal scale derived from the HX711 transfer function:
//   counts = (mV/V) * 1e-3 * gain * 2^24
// At gain 128 a 1 mV/V cell at capacity gives about 2 147 484 counts.
// These are estimates so a new board shows plausible numbers; a real
// calibration with known weights replaces them (calTime becomes non-zero).
constexpr float kStandardGravity = 9.80665f;
constexpr float kCountsAtCapacity =
    kLoadCellSensitivityMvPerV * 1e-3f * static_cast<float>(kHx711Gain) * 16777216.0f;
constexpr float kThrustCountsPerNewton =
    kCountsAtCapacity / (kLoadCellCapacityKg * kStandardGravity);
constexpr float kTorqueCountsPerNewtonMetre =
    kThrustCountsPerNewton / (kTorqueArmMm * 1e-3f);

constexpr int32_t kLoadCellOffset = 0;
constexpr bool kLoadCellInvert = false;

// ---- Power monitor (Holybro PM03D, INA226/INA228 over I2C) ----------------
// Shunt resistance. 500 micro-ohm is the Holybro digital power module's
// value: the INA226's shunt ADC saturates at +-81.92 mV, and the module's
// datasheet figure of 164 A max current sensing (docs.px4.io, Holybro PM03D
// page) implies 0.08192 V / 164 A = 500 micro-ohm. Confirm against a clamp
// meter before trusting it; a real calibration overrides this nominal value
// exactly like the load cells.
constexpr uint32_t kPmShuntMicroOhm = 500;
// Nominal scale assuming an INA226 (bus voltage LSB 1.25 mV, shunt voltage
// LSB 2.5 uV). An INA228 board identifies itself over I2C and gets its own
// nominal scale instead (`PowerMonitor::applyNominalScale`, its LSBs are
// different), unless the channel has already been calibrated.
constexpr float kVoltageCountsPerVolt = 800.0f;             // 1 / 1.25 mV
constexpr float kCurrentCountsPerAmp =
    static_cast<float>(kPmShuntMicroOhm) * 0.4f;  // (R_shunt / 2.5 uV)

// ---- ESC output -----------------------------------------------------------
constexpr uint16_t kPwmMinUs = 1000;
constexpr uint16_t kPwmMaxUs = 2000;
constexpr uint16_t kPwmFreqHz = 50;
constexpr uint8_t kDisarmedOutput = 0;  // 0 = hold minimum pulse, 1 = no signal

// ---- Safety ---------------------------------------------------------------
// Host silence longer than this while armed drops the throttle to zero.
constexpr uint16_t kWatchdogMs = 300;
// Hard ceiling on commanded throttle (0..10000 = 0..100 %). Starts
// conservative on purpose: raise it deliberately from the app.
constexpr uint16_t kThrottleMax = 6000;
// Maximum rise rate in throttle units per second (5000 = 50 %/s).
// Reductions are always immediate.
constexpr uint16_t kSlewPerSec = 5000;

// ---- Electrical protection and the buzzer ----------------------------------
// Suits the 40 A reference ESC with margin; 0 disables a trip.
constexpr uint32_t kCurrentMaxMa = 35000;
constexpr uint16_t kCurrentTripMs = 100;
constexpr uint32_t kVoltageMinMv = 0;
constexpr uint8_t kBuzzerPin = 255;        // not wired on the reference board
constexpr uint8_t kEStopSensePin = 255;    // not wired; next board revision
constexpr uint8_t kEStopSenseActive = 0;
constexpr uint8_t kPmI2cAddr = 0;          // 0 = scan 0x40..0x4F

// ---- RPM and accelerometers ------------------------------------------------
constexpr uint8_t kRpmPulsesPerRev = 1;      // one reflective mark, the common case
constexpr uint32_t kRpmMinPeriodUs = 3000;   // debounce; ~20000 RPM at 1 mark/rev
constexpr uint8_t kIrDiagnosticEnabled = 0;  // off by default; not recorded
constexpr uint8_t kAccel1Enabled = 1;        // motor unit (J5), present in the reference build
constexpr uint8_t kAccel2Enabled = 0;        // frame unit (J6), optional

// ---- Reporting ------------------------------------------------------------
constexpr uint16_t kStatusPeriodMs = 100;
constexpr uint16_t kThrottleSamplePeriodMs = 20;

}  // namespace defaults
}  // namespace tb
