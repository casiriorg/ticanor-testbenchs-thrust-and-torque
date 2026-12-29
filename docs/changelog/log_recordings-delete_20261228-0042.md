# Delete a recording, and icon-only refresh/save-CSV in the library sidebar

- Added the ability to permanently delete a recording, requested alongside the icon
  conversion below:
  - `crates/tb-core/src/recording/library.rs`: `delete_recording(root, id)`, built on the
    same `recording_dir()` id-to-path resolution (and its path-traversal guard) every
    other recording function already uses, then `fs::remove_dir_all`. New test
    `delete_recording_removes_its_folder`.
  - `src-tauri/src/controllers/recording.rs`: new `delete_recording` command, registered
    in `main.rs`. Refuses the recording currently being written (`active_recording_id()`),
    since only `Bench` knows which one that is; `recording::delete_recording` itself has
    no notion of "active".
  - `Backend.deleteRecording` in both `tauriBackend.ts` and `mockBackend.ts`.
  - `RecordingsView.tsx`: a trash-icon button on each list item, disabled (with a tooltip
    explaining why) while that recording is the active one. Confirms first with
    `api.confirm()` (the native dialog already used for the close-while-active guard),
    since this cannot be undone; on success, drops it from `checked`/`selected`/`cache`
    and refreshes the list.
- The library sidebar's "Actualizar" and "Guardar CSV" buttons became icon-only
  (`RestartIcon`, `SaveIcon`, both already used elsewhere in this same view), with the
  text moved to `title`/`aria-label`, matching the icon-button treatment already given to
  the throttle panel and test-profile controls in earlier passes.

New icon: `TrashIcon` (`components/Icons.tsx`). New i18n keys: `lib.delete`,
`lib.deleteWhileRecording`, `confirm.deleteRecording`.
