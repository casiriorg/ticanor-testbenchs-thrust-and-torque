# Device view: save-to-board affordance next to the load cell table, and a save-confirmation bugfix

Enabled/gain/invert for a load cell channel were already being saved to the board's EEPROM
by the existing "Save to board" button, but that button had moved to the bottom of the
Output/Safety split done in a previous change, far from the load cell table it also
affects, making the save hard to find and easy to forget.

- `app/src/views/DeviceView.tsx`: added a small row under the "Celdas de carga" table with
  a hint explaining that enabled/gain/invert take effect immediately but are lost on reset
  until saved, plus its own "Save to board" button that reuses the existing
  `useBoardParams` state shared with the Output/Safety sections (same dirty flag, same
  save call), rather than duplicating the save logic.
- Fixed a latent bug in the existing save button (`BoardFooter`): because
  `api.saveDeviceConfig()` resolves to `void`, the old
  `run(...).then((ok) => ok !== undefined && ...)` check was always false, so the "Saved to
  the board's EEPROM" confirmation message never actually appeared on success. Both save
  buttons now resolve to an explicit `true` on success so the confirmation shows.
- New i18n key `device.channelsSaveHint` (`en.json`/`es.json`).
