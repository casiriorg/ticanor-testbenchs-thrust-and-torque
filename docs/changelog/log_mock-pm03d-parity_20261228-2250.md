# Mock backend: PM03D channels and setup catalog parity

`npm run dev` (the browser mock) had no voltage/current channels at all, so the
battery indicator, current tare and the Tyto CSV export's voltage/current
columns were impossible to exercise outside the real desktop app. The mock's
`setup_options` catalog had also drifted from the real one in several lists,
not just `battery_chemistry` (fixed earlier this session).

## What changed

- `mockBackend.ts`: added two channels, `V-228`/`I-228` (sensor types 32/33,
  named like the real PM03D firmware so `parsePowerMonitorName` and the
  battery-indicator code paths both exercise correctly), fed by `tick()` with
  a 6S pack sagging a little under the commanded throttle. `pm_present` is now
  `true` while connected.
- `setup_options.battery_cells`, `.propeller_material`, `.propeller_blades`
  and `.esc_protocol` now match `crates/tb-core/src/config/defaults.json`
  exactly (previously shorter lists in the mock only).

## Files

`services/mockBackend.ts`.
