# Battery type shared between the voltage card and a recording's setup

## Consistency check (before writing any code)

Looked for every other place battery chemistry/type is configured in the
project, to decide whether sharing a value made sense:

- `crates/tb-core/src/recording/setup.rs`'s `BatterySpec.chemistry` (free
  text) is the only other place a "battery type" is recorded. Its UI
  options come from `setup_options.battery_chemistry` in
  `crates/tb-core/src/config/defaults.json`: `["LiPo", "Li-ion", "LiHV",
  "bench supply"]`. The card's own list (`lipo`/`liion`/`lifepo4`) did not
  match this at all: `LiFePO4` has no counterpart there, and `LiHV` was
  missing from the card.
- `AppSettings` (the board-level, persisted device settings) has no
  battery field anywhere; battery type is purely per-recording metadata,
  never anything safety-relevant (it never reaches `SafetySupervisor`,
  `max_throttle`, or any actuator/arming path). Sharing it between the
  card and the setup dialog has no safety implication, only a UX/data
  consistency one.
- The project already locks other descriptions of "what is on the bench
  or where its data goes" while a recording runs (`update_settings`
  refuses a safety-limit change while armed; `data_dir` cannot change
  while `recorder.is_some()`). Locking the card's battery type the same
  way while recording, as asked, fits this existing pattern rather than
  introducing a new one.

Conclusion: safe to share, and the card's own option list needed fixing
to actually match the recording's regardless, so this and the earlier
"add LiHV" request are the same fix.

## What changed

- `BATTERY_TYPES` (`views/LiveView.tsx`) now reads `LiPo` / `Li-ion` /
  `LiHV`, exactly `setup_options.battery_chemistry` minus `"bench
  supply"` (nothing to estimate cells or charge from a lab supply).
  `LiFePO4` is gone, since it had no equivalent on the recording side.
  `LiHV`'s range is 3.0-4.35 V/cell, nominal 3.8 V (a high-voltage LiPo
  charges to 4.35 V instead of 4.2 V).
- New `stores/batteryType.ts`: a tiny persisted (`localStorage`) store
  holding the current chemistry string, shared by the voltage card and
  `SetupForm`. Picking a type on the card seeds a new recording's setup
  dialog with that value (overriding only the `chemistry` field of
  whatever `SetupForm`'s own `lastSetup()` remembers); changing it inside
  the setup dialog also updates the card, so the two never drift apart.
- While a recording is in progress, the card's battery-type dropdown is
  disabled, with a tooltip explaining to finish the recording first.
- `mockBackend.ts`'s `battery_chemistry` list was only `["LiPo",
  "Li-ion"]`, missing `LiHV`/`bench supply` that the real `defaults.json`
  already has; fixed so `npm run dev` matches the real backend.

## Files

`stores/batteryType.ts` (new), `views/LiveView.tsx`, `components/SetupForm.tsx`,
`services/mockBackend.ts`, `styles.css` (`.battery-type-select:disabled`),
`i18n/en.json`, `i18n/es.json` (`live.batteryTypeLocked`, removed the now
unused `live.batteryTypeOption`).
