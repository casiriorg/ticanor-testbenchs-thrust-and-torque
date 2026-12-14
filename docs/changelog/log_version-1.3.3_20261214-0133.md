# Version 1.3.3

Patch release bundling the PM03D chip misidentification fix, the docs/i18n/dead-code audit, the brand
title and icon-rebuild fixes, and current tare, all logged separately above. Closes out the voltage and
current reading, layout, and base functionality fixes confirmed working on real hardware this cycle.

- Bumped the version everywhere it is hand-maintained: `app/Cargo.toml`'s `workspace.package.version`
  (and `app/Cargo.lock` via `cargo check`), `app/package.json` and `app/package-lock.json` (via
  `npm install`), `app/src-tauri/tauri.conf.json`, firmware `firmware/ThrustBench/src/app/Version.h`, the
  mock backend's reported `app_version`/firmware string, and `README.md`.
- Updated the manual's source (`docs/manual/src/c2_2.js`, `c2_3.js`) for the current-tare addition and
  the chip-identification fix, and added two rows to `docs/manual/ERRATA.md`: this environment has no
  LibreOffice (`soffice`), so the `.docx`/`.pdf` could not be regenerated and still read as edition 1.3.2.
