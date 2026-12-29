# Estimated battery cell count and charge level on the voltage card

## What changed

The Monitor voltage card (sensor type `voltage`, the PM03D's V channel) now
shows, below the main reading, an estimated series cell count ("6S"), a thin
charge-level bar with its percentage, an info tip explaining the estimate,
and a borderless battery-type dropdown (LiPo, Li-ion, LiFePO4) that only
feeds this calculation; it is never sent to the device or persisted.

Cell count is `round(voltage / nominal_cell_voltage)`, clamped to 1..14S.
Charge level is a linear interpolation of the per-cell voltage between the
chosen type's empty and full voltage. Both are explicitly approximate
(real discharge curves are not linear, and cutoffs vary by brand); the
purpose is only to help the operator judge whether the battery on the bench
has enough charge left for their test, not to replace a proper battery
checker.

Placed in the voltage card specifically because it is the one `Readout`
card with nothing else below the number: no safety/cell-max limits line
(those are load-cell only) and no tare/check buttons (voltage is not
tareable).

## Layout fix

The type dropdown sat inline with the cells/bar/percentage row; on a narrow
window the row ran out of space and the native select's own arrow rendered
past the card's right edge. Moved the dropdown to its own row below the
cells/bar/percentage/info-tip row, sized to its content (not stretched) and
capped at the card's width, so it never competes for space with the rest of
the indicator and can no longer overflow the card.

## Side fix

`channelDisplay` (`utils/units.ts`) had no case for the voltage (32) or
current (33) sensor types, so both fell through to the default branch with
an empty unit string; the voltage and current readouts showed a bare number
with no "V"/"A" suffix. Added explicit cases for both, needed anyway to
label the new indicator's own voltage value correctly.

## Files

`views/LiveView.tsx` (`BatteryIndicator`, `BATTERY_TYPES`, `VOLTAGE_SENSOR_TYPE`),
`utils/units.ts`, `styles.css` (`.battery-indicator` and related),
`i18n/en.json`, `i18n/es.json` (`live.batteryLevel`, `batteryEstimateTip`,
`batteryType`, `batteryTypeOption`).
