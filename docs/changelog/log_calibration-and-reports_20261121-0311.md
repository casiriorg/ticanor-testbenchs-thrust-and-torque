# Calibration and reports (2026-11-21 03:11)

Six fixes to the calibration workflow and recording reports, all raised in one review pass.

- **Calibration points lost on tab switch**: the in-progress capture table (`points`, the
  selected channel, the pending mass) lived in `useState` inside `DeviceView`'s `Calibration`
  component, so switching tabs unmounted it and threw the work away. Moved it into
  `benchStore` as `calibrationDraft`, kept in `localStorage` (`stores/benchStore.ts`), so it
  survives navigating away and back. The already-applied scale/offset was never at risk here;
  that is written to the device's EEPROM as soon as "Apply and save to board" is pressed, and
  applying now also clears the draft, since it has done its job.
- **Calibration points lost when the computer sleeps**: same root cause, different trigger.
  On Windows, locking/sleeping the screen can make the webview lose its GPU context badly
  enough to reload the page on resume, which wipes all in-memory JS state the same way closing
  the app would. Storing the draft in `localStorage` (not just the in-memory store) means it
  survives that reload too, not just a tab switch.
- **"Calibration arm (mm)" wouldn't take decimals**: `NumberField` was a plain
  `<input type="number">`, which in Chromium only accepts "." as the decimal separator
  regardless of OS locale. On a Spanish Windows layout the numpad's decimal key sends ","
  instead (it follows the regional number format, not the physical key), so every decimal
  keystroke was silently rejected. `NumberField` (`components/Fields.tsx`) is now a
  locale-tolerant text input that accepts either "," or "." and normalizes to a number as you
  type. Also changed the default torque arm from 100.0 mm to 30.2 mm
  (`config/defaults.json`, `mockBackend.ts`).
- **Current on-device calibration not shown while calibrating**: the device's stored
  scale/offset/calibration date were already fetched at connect time (the handshake reads
  every channel before the UI shows anything) and already shown in the Channels table, just
  not inside the Calibration section itself, where it's easy to forget what you're about to
  overwrite. Added a "Current on device" line there showing the selected channel's applied
  scale, offset and calibration date (or "nominal" if never calibrated).
- **No exact value/time on hover in Recordings**: `LineChart`'s uPlot legend (the row that
  tracks the value under the cursor) was gated behind `lines.length > 1`, so a chart with a
  single series — every Recordings chart, and any Monitor chart with no safety/cell-max line
  configured — never showed it. Now always on.
- **PDF export had no charts and little detail**: `buildRecordingPdf` was deliberately
  text-only. It now also takes each channel's already-rendered chart (read straight off its
  on-screen `<canvas>` via `toDataURL`, not redrawn) and embeds it as an image
  (`utils/pdf.ts`, `addImage`), and the header now includes ESC, battery and test-condition
  fields (operator, ambient temperature, altitude) that were captured in the setup but never
  printed.
- **Verification**: ran the Vite dev server against `mockBackend` under a scratch Playwright
  install. Confirmed the default arm is 30.2, that typing "45,7" lands on 45.7, that 3
  captured points survive a tab switch and a full page reload, that the "Current on device"
  line shows, that hovering a Recordings chart shows "x: 0.225 thrust: 392.218"-style values,
  and that the exported PDF is a valid `%PDF-` file with embedded image XObjects and the new
  ESC/Battery text. `tsc --noEmit` and `vite build` both pass clean.
