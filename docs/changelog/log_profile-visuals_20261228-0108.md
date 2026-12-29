# Icon/color coding and drag-to-reorder for test profile segments

- Each segment kind (transition, level, pause, ramp) now has its own icon and accent
  color (`KIND_META` in `ProfileEditor.tsx`, reusing the existing `--accent`/`--ok`/
  `--muted`/`--warn` theme colors rather than adding new ones), shown both on the
  "add segment" buttons and on each table row (a colored left edge plus the icon next to
  the kind dropdown). The goal is to make the sequence of segment kinds readable at a
  glance down the list, as a second way to see the shape of the profile besides the chart.
  New icons: `TransitionIcon`, `LevelIcon`, `RampIcon` (`Pause` reuses the existing
  `PauseIcon`).
- Segment rows can now be reordered by dragging a handle (`GripIcon`, new), using the
  native HTML5 drag-and-drop API rather than adding a dependency. The existing ↑/↓ buttons
  stay, since drag-and-drop alone is not operable from the keyboard.

New i18n: `profile.dragToReorder`.
