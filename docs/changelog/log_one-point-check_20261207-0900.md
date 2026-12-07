# One-point check

"Check point..." on each load-cell card in Monitor (and in Device, which
shows the last result per channel): hangs a known mass, averages the
reading over the calibration capture window, and compares it with the
mass's reference, without touching the channel's calibration. Refused
while armed, same as taring and calibrating.

- Core: `calibration::check_point()`/`CheckPointResult`; `Bench::check_point()`
  logs to `<data>/logs/checks.csv` when nothing is recording, or as a
  `check_point` recording event otherwise, and keeps the last result per
  channel in `BenchSnapshot`.
- The pass/fail tolerance is `max(settings.check_tolerance_pct, the
  channel's own non-linearity)`, per `docs/calibration.md`;
  `apply_calibration()` now also writes each channel's non-linearity to
  settings so later checks can use it.
- UI: `components/CheckPointDialog.tsx`, the Monitor card's new "Check
  point..." button, and a last-check line in Device's calibration panel.
