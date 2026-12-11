# Version 1.3.2

Patch release bundling the Monitor UI fixes, the PM03D current clamp and manual rewrite,
the device-view save affordance and bugfix, the simulator removal, the first version of
ESC calibration, and the manual/i18n audit, all logged separately above.

- Bumped the version everywhere it is hand-maintained: `app/Cargo.toml`'s
  `workspace.package.version` (and `app/Cargo.lock` via `cargo check`), `app/package.json`
  and `app/package-lock.json` (via `npm install --package-lock-only`),
  `app/src-tauri/tauri.conf.json`, firmware `firmware/ThrustBench/src/app/Version.h`, the
  mock backend's reported `app_version`/firmware string, and `README.md`.
- Regenerated the manual (`docs/manual/src/run3.sh`) as edition 1.3.2: added a revision row
  to the document control table and to the "cambios hasta la versión" table, and updated
  the title page and every "versión 1.3.1" mention that refers to the current software.
  `docs/manual/ERRATA.md` stays empty; `docs/manual/README.md` and
  `docs/manual/src/README.md` now point at the `v1.3.2` document filenames.
- `v1.3.1` (commit and tag) had not actually been pushed to `origin` yet; this release
  pushes both `v1.3.1` and `v1.3.2` together.
