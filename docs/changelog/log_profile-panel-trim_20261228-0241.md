# Trim the Monitor's profile panel, link its title to Settings

- Removed the "Delete profile" link from the Monitor's "Perfil de prueba" subsection.
  Listing and deleting saved profiles already lives in Settings' profile library (added
  two turns ago), so this was a second, redundant place to do the same thing, taking up
  space in an already dense sidebar panel.
- The subsection's own title is now a link to the Settings screen's profile library
  (a chevron after the text, `ChevronRightIcon`, new), so reaching the fuller
  create/edit/delete list no longer means leaving the Monitor, clicking the Settings tab,
  and scrolling to find it.
- That link needed a way to switch tabs from a component nested under `LiveView`, which
  `App.tsx`'s tab state (a local `useState`) could not reach without prop-drilling a
  callback down through several layers. Moved that state into its own tiny store,
  `stores/navStore.ts` (`useNav`), separate from `benchStore` (device/session state):
  any component can now call `useNav((s) => s.setView)` to switch tabs directly.

Dropped the now-unused `profile.deleteSaved` i18n key; added `profile.goToSettings`.
