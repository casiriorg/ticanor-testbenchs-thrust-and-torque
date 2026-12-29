# Distinct card/line colors for voltage, current and accelerometers

## Problem

`COLORS` (`views/LiveView.tsx`) only had entries for thrust, torque and
throttle. Every other channel (voltage, current, the six acceleration
axes) fell through to `undefined`, which meant: the card's top border
(`.readout`'s inline `borderColor`) fell back to the CSS default
`var(--accent)` teal, while the chart/spectrum line fell back to the
`?? "#9aa"` grey already in `LiveChart`/`LiveSpectrum`. Voltage, current
and every accelerometer axis all ended up with the same teal card border,
indistinguishable from each other and from the accent color itself.

## Fix

Added explicit entries: voltage and current (both electrical, same card
family) share one green (`#46a758`); every acceleration axis gets the
same muted grey (`#9aa`) already used for their data line, so their card
border now matches instead of defaulting to teal. Thrust, torque and
throttle are unchanged. Colors are literal hex, not CSS variables, same
as the existing entries: they feed uPlot's canvas `stroke`, which cannot
resolve `var(...)` (the root cause behind an earlier, unrelated chart bug
this session).

## Files

`views/LiveView.tsx` (`COLORS`).
