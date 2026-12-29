# Fix a blank-screen crash when a test profile is emptied of segments

- Root cause: `ProfileEditor.tsx`'s `sampleForPreview()` indexed `p.segments[-1]` once the
  last segment was removed (`idx = p.segments.length - 1` with an empty array), throwing
  during render inside a `useMemo`. With no error boundary anywhere in the app, that
  unmounted the whole React tree, leaving a blank window. The backend already rejected an
  empty profile ("the profile has no segments") on validation, but that check runs
  asynchronously, after the synchronous render had already crashed.
- Fix: `removeSegment` now refuses to remove the last remaining segment (the trash button
  disables itself, with a tooltip explaining why), matching the backend's own invariant.
  `sampleForPreview` also got a defensive empty-array guard, so it degrades to a flat line
  instead of crashing if it is ever handed zero segments some other way.
- Added a general safety net for future cases of this shape: `ErrorBoundary`
  (`components/ErrorBoundary.tsx`), wrapped around the active view in `App.tsx` (not the
  whole app). If a view's render throws, only that tab shows a retry message; the safety
  bar and its STOP button, rendered outside the boundary, stay operable regardless of what
  the crashed view was doing.

New i18n: `profile.lastSegment`, `common.retry`, `common.viewCrashed`.
