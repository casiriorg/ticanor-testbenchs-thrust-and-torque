# Light theme default (2026-12-05 03:57)

- **Default theme switched from dark to light**: a first launch with no stored preference
  (`tb-theme` in `localStorage`) now shows the light palette instead of dark. Changed the two
  fallback values in `utils/theme.ts` (`current`'s initial value and `readStored`'s fallback).
  Anyone who already picked a theme in Settings keeps that choice; this only changes what a
  fresh install starts with. Verified with `tsc --noEmit` and `vite build`, both clean.
