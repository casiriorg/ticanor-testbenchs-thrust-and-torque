# First version of guided ESC calibration

Implements `docs/pending/esc-calibration.md`'s goal (teach the ESC the exact pulse range
this board sends) with a UI-only guarded wizard instead of the dedicated firmware
calibration state the spec sketched, since the existing arm/throttle/disarm commands
already give every safety guarantee needed (ceiling, rise limit, watchdog, e-stop) without
new protocol surface.

- New `app/src/components/EscCalibrationDialog.tsx`: a four-step dialog (intro with a
  propeller-removed/area-clear confirmation checkbox, "signal at max, connect the battery
  and wait for the beeps", "signal at zero, wait for the final confirmation", done) that
  arms, calls `setThrottle` at the configured maximum and then at zero, and disarms,
  mirroring the AMPX-style max then zero sequence most ESCs expect. Cancelling or closing
  mid-sequence disarms first; the physical stop and the always-visible e-stop button work
  normally throughout, since they do not depend on this dialog's state.
- If the configured safety throttle ceiling is below 100 %, the intro step says so and the
  "at X %" step labels use the real ceiling instead of claiming 100 %, so the wizard never
  overstates what signal the ESC actually saw.
- Wired into `app/src/views/DeviceView.tsx` as a new "Calibración de ESC" section between
  Output and Safety, enabled only with "Acquisition board (PWM)" chosen as the throttle
  mode and the output disarmed.
- New i18n namespace `device.escCal.*` (`en.json`/`es.json`).
- `docs/manual/src/c2_3.js`: new "Calibrar el ESC" section describing the procedure and
  when it is needed (almost never, most ESCs ship calibrated to the 1000-2000 µs standard
  this board uses by default).
- Removed `docs/pending/esc-calibration.md` and its row in `docs/pending/README.md`, now
  that a first version is implemented.
