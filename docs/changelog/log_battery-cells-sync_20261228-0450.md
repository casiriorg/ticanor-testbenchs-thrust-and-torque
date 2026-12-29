# Battery cell count: manual dropdown, shared with chemistry

Follow-up to `log_battery-type-sync_20261228-0425.md`: the cell count
needed the same treatment as the chemistry it sits next to.

## The bug being fixed

The voltage card used to only ever guess the series cell count from
voltage (`round(voltage / nominal_cell_voltage)`). Near a pack's low
end this rounds to the wrong series count outright, not just an
imprecise percentage: a 6S LiPo sagging to, say, 16 V rounds to 4S
(16 / 3.7 ~= 4.3), and the percentage is then computed as if 16 V were
spread over 4 cells instead of 6, reading as nearly full when the pack
is in fact almost empty. The fix is not a better formula (no formula
disambiguates this from voltage alone); it is to stop guessing once a
real cell count is known.

## What changed

- `useBatteryType` (`stores/batteryType.ts`) now also holds `cells:
  number | null` (`null` = not set, keep guessing), persisted the same
  way as chemistry and shared with `SetupForm`'s own cell count field.
- `estimateBattery` uses that value directly when set, instead of the
  voltage-based guess.
- The read-only "6S" badge in the voltage card is now a dropdown (same
  minimal style as the battery type one, moved down next to it), with
  an "Auto" option to go back to guessing. Its choices come from the
  same `setup_options.battery_cells` catalog `SetupForm` uses, so the
  two lists cannot drift apart.
- Picking a cell count on the card seeds a new recording's setup
  dialog, exactly like chemistry; picking one in the setup dialog
  updates the card too. Both dropdowns lock together while a recording
  is in progress.

## Files

`stores/batteryType.ts`, `views/LiveView.tsx`, `components/SetupForm.tsx`,
`styles.css`, `i18n/en.json`, `i18n/es.json`.
