# Throttle reset icon and a wider test-profile picker

Follow-up to `log_throttle-polish_20261227-2310.md`, from feedback on how that pass actually
rendered in the narrow side panel.

- The "Cero" button (sets the throttle to 0 % and aborts any running profile) moved from its
  own row below the setpoint slider to that slider's row, on its right, and turned into an
  icon-only button. It no longer uses the tare icon: a throttle zero is a control command
  (commands the PWM output), not a tare (which writes a sensor offset and is only allowed
  while disarmed, the opposite precondition), so sharing an icon with the real tare button
  was misleading. It now uses the existing `RestartIcon` instead, with the `button.warn`
  outline kept (`app/src/views/LiveView.tsx`, new `.row .slider { flex: 1 }` rule in
  `styles.css` so the slider still fills the remaining width next to the fixed-size button).
- Reworked "Perfil de prueba" (`ProfilePanel.tsx`): the heading and the Run/Abort button now
  sit in their own header row (`.panel-sub-head`, mirroring `.panel-head`), the same slot the
  throttle panel's own Arm/Disarm control uses next to its title. That freed the row below to
  give the profile `<select>` the width it needs, instead of a `SelectField`'s label, the
  select, the sparkline and the Run button all competing for space in one ~320 px-wide row:
  previously the label wrapped across three lines and the dropdown itself was squeezed down
  to a sliver, which is what prompted this change (screenshot showed "Escal…" instead of the
  full profile name). The description tooltip that used to live on the select's label now
  hangs off the new heading instead (`InfoTip` next to the `h4`).

UI-only, no Rust/firmware changes.
