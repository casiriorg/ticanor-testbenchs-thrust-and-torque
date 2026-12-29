# Polish pass on "Configurar perfil de prueba"

- **End-at-0% checkbox misaligned.** It was a bare `.row`, with no label line above it
  like its `.form-grid` neighbours (`TextField`/`NumberField`/`SelectField`) have, so its
  single row sat lower than theirs under `align-items: end`. Wrapped it in a `.field` with
  a blank label-line placeholder, matching their two-row (label, content) shape. A new
  `.field > .check` rule keeps the checkbox's own text at normal size/color instead of
  inheriting `.field`'s small, muted label styling.
- **Preview curve too thin and gray.** It was reusing the shared `LineChart`
  (canvas/uPlot), passed `color: "var(--accent)"`; canvas does not resolve CSS custom
  properties, so it silently fell back to a default thin gray stroke. Replaced it with a
  dedicated `ProfilePreviewChart` (plain SVG): a thicker accent-colored ESC1 curve with a
  soft fill underneath, ESC2 dashed in a second color when shown, and a marker at every
  segment boundary that shows its segment number on hover, so a point on the curve can be
  tied back to its row in the table. `sampleForPreview` now also returns those boundary
  points instead of discarding them after sampling.
- **Type column could grow taller than its row.** The kind icon and the `<select>` sat in
  a plain `.row`, whose default `flex-wrap: wrap` let the dropdown drop onto a second line
  in that narrow column. New `.seg-kind-cell` forces `flex-wrap: nowrap` instead.
- **Add-segment buttons' "+" looked like plain text.** Each button now shows its kind icon
  with a small round "+" badge overlaid (`.add-seg-icon`, pure CSS, no new icon assets)
  instead of a literal "+" character glued to the label text.
- **Numeric columns drifted from their header.** `.n` headers are right-aligned, but the
  `<input type="number">`s inside were left-aligned by default. Added
  `.table-wrap td.n input { text-align: right; }`.
- **Removed the per-row ↑/↓ buttons.** Reordering is now drag-only (the handle added in
  the previous pass); only the ✕ delete button remains per row. Note: this drops the one
  keyboard-operable way to reorder segments, since native drag-and-drop has none; flagged
  here in case that matters later.
- **"Within ceiling, ends at 0%, slope OK" message.** Was plain small green text; it is
  now a boxed `.notice.ok` (green left edge), the same treatment already used for the
  throttle panel's yellow warnings, just in the "good" color instead.

Dropped the now-unused `profile.moveUp`/`moveDown` i18n keys; reworded
`profile.addTransition`/`addLevel`/`addPause`/`addRamp` to drop their literal "+" prefix.
New i18n: `profile.previewLabel`, `profile.segmentN`.
