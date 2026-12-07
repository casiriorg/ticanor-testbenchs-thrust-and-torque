# Tyto Robotics / RCbenchmark export and import

- Core: `analysis::tyto` builds the RCbenchmark column layout (headers kept
  in `defaults.json`'s `export_profiles.tyto`, not in code) in two variants:
  steady-state (one row per detected throttle plateau; a profile's own
  measurement windows would replace the plateau fallback once
  `docs/pending/throttle-profiles.md` is implemented) and continuous (one
  row per throttle sample, the rest interpolated onto it via a new
  `Series::interp`). Missing sources leave their cell empty, not zero.
  Applies the cross-talk correction when `settings.crosstalk.enabled`.
  `tyto_meta()` writes the `<name>_tyto_meta.txt` sidecar (motor, propeller,
  ESC, battery, ambient conditions, calibration dates) the database asks
  for when a test is added.
- `read_rcbenchmark_csv()` detects thrust (kgf/gf/N) and torque (N·m/N·mm)
  units from the header and returns the same `CurvePoint` shape the app
  already uses for a recording's own curve, so an imported file draws on
  the Comparison charts the same way.
- Recordings: "Tyto/RCbenchmark CSV..." export (steady or continuous) next
  to the existing CSV/PDF export. Comparison gained "Add external CSV...",
  listing each added file with a way to remove it.
- Python: `export_tyto()`/`read_rcbenchmark_csv()` in
  `thrustbench_analysis/tyto.py`, same column layout and unit handling.

Deviation: the exact RCbenchmark header strings are taken from the spec as
given, not confirmed against a real RCbenchmark export (none was available);
flagged for confirmation before relying on interoperability with a real
file. The device's own PWM pulse limits are not part of a recording, so
"ESC signal" always assumes the firmware's compiled default (1000 to
2000 us) rather than whatever the board was actually configured to.
