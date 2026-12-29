# Throttle panel polish: header arm control, zero/tare icon, profile subsection, Esc to stop

A batch of small UI/UX fixes to the Monitor screen's throttle ("Acelerador") and test-profile controls,
requested as a list of concrete annoyances rather than one feature.

- Replaced the plain "·" used as an inline separator with a vertical bar. For separators baked into an
  i18n string (`conn.connected`, `throttle.running`) the character itself was swapped for "|"; for
  separators composed in JSX (the applied/pulse readout, the ESC2 setpoint/applied line, the profile
  running status) a new `Sep` component (`app/src/components/Fields.tsx`) renders a small styled rule via
  a new `.sep` CSS class, instead of a typed character.
- Renamed the second throttle channel's labels from "ESC2 setpoint/applied" to "Throttle 2
  setpoint/applied" (`Consigna/Aplicado Acelerador 2` in Spanish), matching the main "Acelerador" /
  "Throttle" title. Left the more technical "ESC2 mode" fields in the profile editor dialog as they were;
  that is a separate, more advanced screen.
- Added `Escape` alongside `Space` as a global emergency-stop key in `SafetyBar.tsx`. Nothing in the app
  closes a dialog on Escape (`Dialog.tsx` has no such handler), so there was nothing to conflict with.
  Updated the STOP button's tooltip (`safety.estopHint`) to mention both keys.
- Moved the Arm/Disarm button out of the throttle panel's body and into the "Acelerador" `Section`'s
  `aside` (the same header-button slot already used elsewhere, e.g. `RecordingsView`'s spectrum-channel
  picker), so it sits next to the panel's title instead of above the sliders. Dropped the "…" from "Armar"
  and added a warning-triangle icon next to it, since arming is the one action in that panel worth calling
  out instead of hinting with ellipsis.
- The "Zero" button (sets the throttle to 0 % and aborts any running profile) now shows the tare icon with
  a cautionary outline (new `button.warn` CSS) and a tooltip spelling out what it does, since it was easy
  to confuse with a harmless reset.
- The "arm the output first" notice moved from a muted caption mid-panel to the bottom of the throttle
  panel, styled as the existing yellow `.notice` box used for the other safety call-outs, instead of
  looking like ordinary help text.
- Turned "Perfil de prueba" into its own subsection (`ProfilePanel.tsx`): a `.panel-sub` wrapper (ruled off
  from the sliders above it) groups the profile dropdown and its sparkline preview into one bordered
  picker, and the Edit/Run buttons became icon buttons (pencil / play), with Run picked out in accent
  color since it is the one action an operator comes to that row to take. `.panel-sub` itself had to be
  defined; `DeviceView.tsx`'s crosstalk sub-panel already used that class name but no rule for it existed,
  so it had been rendering unstyled.

UI-only: no Rust/firmware changes, and no change in safety behavior beyond the extra Escape shortcut
(which sends the same `estop()` command Space already does).
