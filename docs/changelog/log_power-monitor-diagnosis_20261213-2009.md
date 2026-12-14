# PM03D: fixed a false INA226 identification, per-chip scale, and more diagnostics

A motor test at low throttle showed 0.00 A the whole time and a voltage reading far below a 6S pack's.
Investigating turned up a real identification bug, not just a wiring issue.

- `firmware/ThrustBench/src/sensors/PowerMonitorSensor.{h,cpp}`: the chip probe tried the INA226's
  manufacturer/die id registers (0xFE/0xFF) before the INA228's (0x3E/0x3F). On an INA228, 0xFE is an
  undefined register; reading it can echo back a value that looks like a match, so a real INA228 was
  identified as an INA226 and given the wrong (INA226-shaped) voltage/current scale. The probe order is
  now INA228 first (its id registers are unambiguous: the INA226 has nothing mapped there), and both id
  checks now reject a mismatch instead of accepting the chip unconditionally.
- Same files: once an INA228 is confirmed, `PowerMonitor::applyNominalScale()` reads its CONFIG register's
  ADCRANGE bit and sets the channel's nominal scale from the INA228's own LSBs (195.3125 uV/bit bus
  voltage; 312.5 or 78.125 nV/bit shunt voltage depending on ADCRANGE), instead of leaving it at the
  INA226-derived default. Only touches a channel that has never been calibrated (`calTime == 0`), same as
  every other nominal value on this bench.
- `app/crates/tb-core/src/domain.rs`: `ChannelDescriptor::to_engineering()` no longer clamps a negative
  current reading to zero. That clamp (added in `log_current-calibration_20261211-0232.md`) assumed a
  negative reading only ever meant sensor noise on an unloaded/floating shunt; it was never checked
  against a real load, and it was quietly hiding a possible reversed-shunt-polarity reading as "no load"
  instead of the signed value that would have revealed it.
- `app/src/stores/liveBuffer.ts`, `app/src/views/LiveView.tsx`: the live Monitor readout for the PM03D's
  voltage and current channels now also shows the raw device count underneath the value, so a scale or
  sign problem can be told apart from an actual zero reading without needing a recording.
- `docs/manual/src/c2_3.js`: updated the "Calibrar velocidad" paragraph to match (no more clamp-to-zero
  claim; mentions the new raw-count display). The built `.docx`/`.pdf` still need regenerating.

Firmware change verified against `firmware/host_sim` (`g++ -std=c++17 -Wall -Wextra`, clean) and
`TB_HOST_SIM=... cargo test -p tb-core --test firmware_sim` (unchanged, passing: the simulated module is a
real INA226, so this also checks the reordered probe still identifies it correctly). `cargo test -p
tb-core` (68 tests) and `npm run build` both pass. Not yet tested against the actual board.
