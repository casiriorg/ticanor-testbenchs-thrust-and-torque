# Hold/Run/Reset control for the Monitor charts

## What changed

New "Acquisition" card at the top of the Monitor screen's side column, right
above "Acelerador" (the throttle panel): the HOLD/RUN/RESET control common
to oscilloscopes, data loggers and chart recorders.

- **Hold**: freezes every readout, chart and spectrum (and the screen's own
  channel list) at its last drawn frame. It only pauses the periodic refresh
  this screen polls `liveBuffer` with; it does not pause what the board
  samples or a recording in progress, so nothing is lost, only the display
  stops scrolling.
- **Run**: resumes the refresh.
- **Reset**: clears the buffered history (`liveBuffer.clear()`, the same
  call `benchStore` already makes on reconnect) and resumes.

While held, the Hold button blinks (new `.icon-btn.hold-active`/`hold-blink`
keyframes) so the operator is never left looking at a frozen screen without
knowing it.

## How it is wired

`useTick` (`utils/hooks.ts`) takes an optional `paused` argument that skips
starting its interval. `LiveView` owns a `held` boolean and passes it down
to `Readout`, `LiveChart`, `LiveSpectrum` and its own channel-membership
tick, so all of them stop refreshing together.

## Files

`utils/hooks.ts`, `views/LiveView.tsx` (`AcquisitionControl`, `held` prop
threaded through `Readout`/`LiveChart`/`LiveSpectrum`/`LiveView`),
`styles.css`, `i18n/en.json`, `i18n/es.json` (`live.acquisition`,
`acquisitionInfo`, `hold`, `run`, `resetCharts`).
