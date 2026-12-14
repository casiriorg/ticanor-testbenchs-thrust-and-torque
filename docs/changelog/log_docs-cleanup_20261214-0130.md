# Translation, dead-code and documentation audit

A general cleanup pass before the 1.3.3 release: untranslated errors, unused code, stale comments,
missing doc comments, and the README and `docs/pending/` falling behind what had already shipped.

- `app/src/services/backend.ts`'s `errorMessage()` always returned the backend's raw English `message`
  and never branched on `code`, even though `app/CLAUDE.md` documents `code` as what the UI should
  translate on. Added an `error.*` i18n namespace (`app/src/i18n/en.json`, `es.json`) with one key per
  `Error::code()` string from `app/crates/tb-core/src/error.rs`, and rewrote `errorMessage()` to look up
  `error.<code>` and prefix it onto the original message. `app/src/services/mockBackend.ts`'s
  `parseRcbenchmarkCsv()` had three stray `throw new Error(...)` calls that did not match the rest of the
  file's `throw { code, message }` shape; fixed to `code: "format"`.
- Removed dead code: `app/src/utils/theme.ts`'s unused `getTheme()`, and
  `firmware/ThrustBench/src/sensors/PowerMonitorSensor.h`'s `lastActionMs_` field, never read anywhere.
- Rewrote two comments that narrated a past bug instead of a standing invariant:
  `PowerMonitorSensor.cpp`'s probe-order comment, and `benchStore.ts`'s `CalibrationDraft` doc comment.
- Added Google-style doc comments where missing, matching each file's own existing depth: most of
  `app/crates/tb-core/src` and `firmware/ThrustBench/src`, plus `app/src/services/types.ts`,
  `app/src/utils/pdf.ts`, the four main views, a few components, and the `src-tauri` controller modules.
  No logic changes.
- Removed the raw-count diagnostic readout (`liveBuffer.ts`'s `rawLatest`/`rawRecent`, the matching
  `LiveView.tsx` line and `live.rawCount` i18n key) added while tracking down the PM03D chip
  misidentification in `log_power-monitor-diagnosis_20261213-2009.md`; that bug is now confirmed fixed on
  real hardware and the diagnostic is no longer needed.
- `README.md`: split the install/build/CI instructions out into a new `docs/install.md`, written for
  someone setting the project up for the first time (nvm/nvm-windows for Node.js, the Tauri platform
  prerequisites per OS, the Windows linker conflict). Added a numbered index, numbered every section,
  a badge row (CI status, version, license, and the Rust/Tauri/React/TypeScript/Arduino stack), and a new
  "Future work" section linking every live item in `docs/pending/`.
- `docs/pending/analysis-extras.md`, `head-mechanics.md`, `release-and-installers.md`: each still listed
  an item that had already shipped (the profile editor and efficiency metrics, the default torque arm
  length, and the application icon). Removed those bullets with a one-line note on what replaced them,
  per this directory's own "delete it once implemented" convention.
