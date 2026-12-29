# Continuous/spectrum toggle for the Monitor charts

## What changed

The Monitor screen used to show a continuous chart for every channel, plus
a spectrum for load cells and acceleration axes right below, all at once.
Added a fourth button to the "Adquisición" card (spectrum icon, lights up
with the app's accent teal when active, same convention as other active
buttons) that switches every chart between continuous and spectrum view,
never both: one or the other, to keep the screen simpler.

Spectrum-eligible channel types (thrust/torque/force, acceleration axes,
and now also voltage and current, for ripple/PWM switching noise) show as
a spectrum when the toggle is on; everything else (throttle, RPM, IR
level) stays continuous either way, since a setpoint or a speed reading
has no spectrum worth looking at. A new `isSpectrumEligible` helper
replaces the old always-on `spectrumChannels` filter.

## Side fix

`LiveSpectrum`'s `SpectrumPanel` call passed `color={COLORS[channel.sensor_type]}`
with no fallback, unlike `LiveChart`'s `?? "#9aa"`; any channel missing from
the small `COLORS` map (load cell type 3, accelerometers, and now the newly
spectrum-eligible voltage/current) would get an undefined stroke color.
Added the same fallback, needed now that voltage/current can reach this
path for the first time.

## Files

`views/LiveView.tsx` (`isSpectrumEligible`, `AcquisitionControl`,
`LiveView`), `i18n/en.json`, `i18n/es.json` (`live.spectrumToggle`,
extended `acquisitionInfo`).
