# Close button: actual root cause, and untranslated channel names

Two fixes after the previous UI/UX batch didn't fully resolve the close button
(it still did not close the window in `npm run app:dev`).

- The previous fix added an explicit `getCurrentWindow().destroy()` call to
  `tauriBackend.ts`'s close guard, which was the right API (Tauri v2's
  `onCloseRequested` does not close the window by itself, and `close()` just
  re-emits the same event), but missed that `destroy()` requires the
  `core:window:allow-destroy` permission, which Tauri does not include in
  `core:window:default` or in the broader `core:default` set already granted
  in `src-tauri/capabilities/default.json`. Without it, the `invoke()` behind
  `destroy()` was rejected every time, silently: the call was not wrapped in
  a `try`/`catch`, so the rejection became an unhandled promise rejection
  inside the Tauri event callback and never surfaced anywhere. Added
  `core:window:allow-destroy` to `capabilities/default.json` (confirmed valid
  by Tauri's own build-time ACL check, i.e. `cargo check` on `src-tauri`) and
  wrapped the `destroy()` call in a `try`/`catch` that logs to the console,
  so a future regression here is at least visible instead of silent.
- Channel names reaching the UI ("thrust", "torque") were shown in English
  regardless of the selected language, even though translated strings for
  them already existed (`lib.thrust`, `lib.torque`, `lib.throttle`).
  `prettyChannelName()` (`utils/units.ts`) now looks up those three keys via
  the shared `i18n` instance before falling back to its capitalise/pattern
  heuristic. Channel names with no natural translation in every language
  (`rpm`, `ir_level`, `thrott2`, the accelerometer axes) are left as before,
  deliberately not forced through translation. Also applied
  `prettyChannelName()` to two spots the previous batch missed: the Device
  view's channel table name cell and its calibration channel picker, both of
  which were still showing the raw firmware name.
