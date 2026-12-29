# Low battery charge turns the voltage card red

## What changed

When the estimated charge (from `BatteryIndicator`) drops below 10%, the
voltage card's main reading (number and unit), the cell-count badge ("6S")
and the charge bar's fill all switch to the danger color instead of their
normal accent/ok colors.

The estimate (cell count and charge percentage) moved up from
`BatteryIndicator` into `Readout`, which now computes it once (via the new
`estimateBattery` helper) and passes it down, since both the main reading
and the indicator itself need to react to the same "low" condition.
`BatteryIndicator` is now a pure display component (`battery`, `typeKey`,
`onTypeChange` props); the battery-type selection itself still lives in
`Readout`'s own state, unchanged in behaviour.

## Files

`views/LiveView.tsx` (`estimateBattery`, `BATTERY_LOW_PCT`, `Readout`,
`BatteryIndicator`), `styles.css` (`.readout-value.danger`,
`.battery-cells.danger`, `.battery-bar.danger`).
