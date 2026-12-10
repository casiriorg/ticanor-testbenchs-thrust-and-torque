# Pin map and defaults for v1.3

- `BoardPins.h`: swapped the thrust HX711 pins to match the reference build (`kThrustDout = 5`,
  `kThrustSck = 4`, previously the other way round). Removed the unused analog voltage/current
  sense pins (A0/A1): the PM03D over I2C replaces that plan. Documented the pins reserved for the
  next board revision (`kEStopSense` D3, `kBuzzer` D12, `kRatePin` D8) and the infrared RPM sensor's
  digital (D2) and analog (A3) pins.
- `Defaults.h` and `defaults.json`: the compiled-in and app-side nominal torque arm are now 30.5 mm
  (the BP1 head's CAD value), replacing 40 mm and 30.2 mm respectively, so both sides agree with the
  UI's "Apply nominal values" default.
