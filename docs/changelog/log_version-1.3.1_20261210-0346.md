# Version 1.3.1 and manual update

Patch release: no firmware or protocol behavior changed, only the application's UI/UX
batch and close-button fixes already logged in `log_ui-fixes_20261208-1200.md` and
`log_close-button-i18n_20261208-1600.md`. This entry covers the version bump and the
manual edition that documents those changes.

- Bumped the version everywhere it is hand-maintained: `app/Cargo.toml`'s
  `workspace.package.version`, `app/package.json` (and its lockfile, via `npm version
  --no-git-tag-version`), `app/src-tauri/tauri.conf.json`, firmware
  `firmware/ThrustBench/src/app/Version.h`, the mock backend's reported
  `app_version`/firmware string, and `README.md`.
- Regenerated the manual (`docs/manual/src/run3.sh`) as edition 1.3.1: added a revision
  row to the document control table and to the "cambios hasta la versión" table, updated
  the title page and every "versión 1.3" mention that refers to the current software, and
  described two changes that actually affect what the manual's text says the interface
  does: the Monitor view's live spectrum (now automatic, every load-cell channel and
  accelerometer axis, not a thrust-only checkbox) in `c2_2.js`, and the load cell's
  capacity now being a number field next to the type dropdown instead of picked from a
  fixed profile list, in the "Valores nominales" calibration-prep bullet in `c2_3.js`.
  `ERRATA.md` stays empty: these are folded into the text directly rather than recorded
  as errata, since this edition is the first to describe them.
- `docs/pending/release-and-installers.md`: noted that `v1.3.1` exercised the existing
  `.github/workflows/release.yml` tag-triggered build again; the "to do" list (install
  testing, code signing, auto-update, a CH340 driver note in the installer) is otherwise
  unchanged by this release.
