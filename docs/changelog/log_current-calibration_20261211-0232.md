# PM03D current: no field calibration, negative readings clamp to zero

The manual described calibrating the PM03D's voltage and current against a multimeter and
a clamp meter, but that was never implemented and is impractical on this bench: there is no
fixed reference load to calibrate against. The PM03D's voltage and current already use a
fixed, datasheet-derived nominal scale (shunt resistance and the chip's own LSB), the same
approach a flight controller's power module uses with no field calibration.

- `app/crates/tb-core/src/domain.rs`: `ChannelDescriptor::to_engineering()` now clamps the
  current channel to zero when the converted value would be negative. With nothing
  connected, or with a floating/uncalibrated shunt input, the ADC can read a small negative
  value that has no physical meaning on a bench with no regenerative current path; it now
  reads as "no load" instead of a confusing negative number.
- `docs/manual/src/c2_3.js`: the "Calibrar tensión, corriente y velocidad" section is now
  "Calibrar velocidad", with a new paragraph explaining why the PM03D's voltage and current
  are not field-calibrated and that a negative current reading is clamped, not an error.
  Removed the voltage/current bullets; the maintenance-trigger table no longer calls for
  "electrical calibration" when the PM03D is moved.
- `docs/manual/src/c2_4.js`: dropped the stray reference to voltage/current calibration in
  the troubleshooting table.
