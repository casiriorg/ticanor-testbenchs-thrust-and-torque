# Prepare test profiles from Settings, without a connected device

- Until now, test profiles could only be created, edited or deleted from the Monitor's
  "Perfil de prueba" subsection, which does not render at all unless a device is
  connected (`LiveView.tsx` shows a "waiting for connection" placeholder otherwise). The
  underlying `Bench` methods (`builtin_profiles`, `list_profiles`, `save_profile`,
  `delete_profile`, `validate_profile`) never actually needed a connection: they only
  touch the profiles folder on disk and the already-loaded safety settings. ESC2
  availability in `validate_profile` already falls back to false with no device connected,
  so editing offline is already as conservative as it should be, no change needed there.
- Added a "Test profiles" section to `SettingsView.tsx` (`ProfileLibrarySection`) that
  lists built-in templates and saved profiles with Edit/Delete icon buttons and a "New
  profile" button, reusing the same `ProfileEditor` dialog the Monitor uses. Editing a
  template opens a copy (prefixed "Copy of...") rather than overwriting the template
  itself. Profiles saved here are picked up by the Monitor's own picker the next time a
  device is connected, since both read the same profiles folder.
- `ProfilePanel.tsx`'s `TEMPLATE_KEY` map (built-in template name to its i18n key) moved to
  `ProfileEditor.tsx` and is now exported, so both places that list templates stay in sync
  from one source instead of two copies of the same table.

New i18n: `profile.settingsTitle`, `profile.settingsInfo`, `profile.template`,
`profile.copyOf`, `profile.new`, `confirm.deleteProfile`.
