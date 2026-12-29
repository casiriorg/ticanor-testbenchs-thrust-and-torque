# Fix close-confirm wording and a duplicate entry in the test profile picker

- **Close confirmation claimed a recording was running when it was not.** Armed (PWM
  output on) and recording are independent states (a PWM profile can be armed with no
  recording going), but `benchStore.ts`'s close guard always showed the combined
  "armed or a recording is running... the recording will be saved" message whenever
  either was true. It now checks armed and recording separately and picks the matching
  wording: `confirm.closeWhileArmed`, `confirm.closeWhileRecording`, or (only when both
  are actually true) `confirm.closeWhileActive`.
- **The first and last entries in the test profile picker could be the same profile.**
  Root cause: `ProfilePanel`'s Edit button opened a selected built-in template directly
  as the draft. tb-core generates templates on the fly, there is no template file to
  overwrite, so saving without renaming it created a *saved* profile under the template's
  exact name, a second entry with an identical display name. Saved profiles are listed
  alphabetically after the six templates, so a copy of the first template's name could
  easily sort to the very end, with the user's own distinctly-named profiles in between,
  exactly as reported. Fixed by giving the Monitor's Edit button the same "open a renamed
  copy" treatment `SettingsView`'s profile library already had for templates: editing a
  template now pre-fills the name as "Copy of {name}", while editing an already-saved
  profile still opens it in place under its own name.
  - This only prevents new duplicates; an existing one already saved to disk (if the
    template was edited and saved before this fix) still needs a manual rename or delete
    from Settings > Test profiles.
- Added a dedicated "new profile" button (`PlusIcon`, new) next to Edit in the Monitor's
  picker, so starting a blank profile no longer requires first picking some other profile
  to use as a base (same as `SettingsView`'s profile library already offered). A true
  extra item inside the native `<select>` itself cannot carry its own icon (`<option>`
  has no room for one), so this is a button beside the dropdown rather than a trailing
  entry inside its list.

New i18n: `confirm.closeWhileArmed`, `confirm.closeWhileRecording` (`closeWhileActive`'s
wording was also tightened from "armed or recording" to "armed and recording", since it
now only fires when both are genuinely true).
