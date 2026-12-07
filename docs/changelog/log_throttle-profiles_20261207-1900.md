# Throttle test profiles (schema 2)

- Core: `profile.rs` rewritten for schema 2: segments (`transition`, `level`,
  `pause`, `ramp`), the symmetric power ease-in-out, peak-slope and `T_min`
  helpers, `Profile::validate` (every rule in the spec: ceiling, soft slope
  versus the safety rise limit, starts/ends at 0 %, pause only at 0 %,
  segment duration bounds, ESC2 mode gating), `Profile::eval` (per-tick
  ESC1/ESC2 fraction, segment index, measurement-window flag) and
  `measurement_windows()`. Schema 1 (`hold`/`ramp`) files are migrated on
  load (`parse_profile_file`): `ramp` stays `ramp`; `hold` at the same value
  becomes a `level`; `hold` at a new value becomes a minimum-duration eased
  transition plus a `level` for the rest.
- The three old built-ins are replaced by six templates (staircase with
  return to zero, continuous staircase, warm-up, slow ramp, eased step
  response, endurance hold), each a pure function expanding its documented
  parameters into ordinary segments.
- `services::bench`: a running profile now drives ESC2 too (`off`, `same`,
  `ratio`, `independent` modes), emits `segment_start`, `measure_start`,
  `measure_end`, `profile_end` and `profile_rate_limited` recording events
  (on top of the existing `profile_start`/`profile_abort`), and sends a
  3-beep countdown (best effort; a no-op on a board with no buzzer pin
  configured) before the first segment. Every existing abort path
  (`cut_throttle`, used by e-stop, dead-man, driver errors, disarm) now also
  zeros ESC2 and logs `profile_abort`, which it did not before for ESC2.
  Profiles are persisted as `<data>/profiles/*.json`
  (list/save/delete/validate Tauri commands added alongside the existing
  run/abort/builtins).
- `analysis::curves::plateaus_from_events` and the Python
  `profile_measurement_windows` pair up `measure_start`/`measure_end` events
  and use them as the curve's averaging windows directly (no extra settle
  discard on top, since the profile already waited out `discard_s`);
  `compute_curve`, `throttle_curve` and `tyto::export_tyto`'s steady variant
  all prefer them over the plateau-detection heuristic when a recording has
  any.
- UI: `components/ProfilePanel.tsx` (the "Test profile" card: template or
  saved profile picker, Edit/Run/Abort, running status with the current
  segment and a measurement-window indicator) and
  `components/ProfileEditor.tsx` (name, soft slope limit, end-at-zero, ESC2
  mode and ratio, a segment table with add/remove/reorder, and a preview
  chart). `mockBackend.ts` mirrors the engine (easing, validation,
  templates, playback) so the card and editor work under `npm run dev`.
- i18n: a new `profile.*` namespace, Spanish wording as given in the spec
  (Perfil de prueba, Transición, Nivel, Pausa, Rampa, Suavizado, Medir,
  Descarte, Límite suave).

Deviations, picked as the safer or simpler option where the spec allowed
room:
- The editor is a plain, functional table (add, remove, reorder, inline
  edit) rather than the richer mockup: no drag-to-edit on the chart, no undo
  stack, and no JSON import/export. Templates expand immediately with their
  documented default parameters (editable afterwards) rather than through a
  separate parameter sub-dialog.
- `SafetyLimits` has one `max_throttle`/`max_rise_per_s` shared by both
  outputs (as `services::bench` already did before this change); profile
  validation therefore checks ESC2 against the same ceiling as ESC1 rather
  than a second, independent device ceiling, which is not wired into the
  core.
- "Start recording with the profile" is not automated: the operator starts
  the recording first, same as the two built-ins worked before this change,
  since a recording needs setup metadata this call site does not have.
- Could not take the UI through an actual browser this session (no browser
  tool was available); `npm run build` and the mock backend's own logic
  were exercised instead. The card and editor should be clicked through in
  a real `npm run dev` session before relying on them.
