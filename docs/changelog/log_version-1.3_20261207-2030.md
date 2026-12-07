# Version 1.3.0 and docs consistency pass

- Bumped the version everywhere it is hand-maintained: `app/Cargo.toml`'s
  `workspace.package.version` (both crates inherit it), `app/package.json`,
  `app/src-tauri/tauri.conf.json`, firmware `app/Version.h`, and the mock
  backend's reported `app_version`/`protocol_version` (the latter was still
  1, one behind the firmware's actual v2; now consistent).
- Checked `docs/protocol.md`, `docs/architecture.md`, `docs/hardware.md`,
  `README.md` and the manual's chapter sources (`docs/manual/src/c2_*.js`)
  against the current code: all already matched version 1.3 (no stray
  MAVLink or pre-v1.3 pin-map text found outside changelog history, which
  is meant to stay). The manual's description of throttle test profiles and
  the Tyto export matches this session's implementation closely.
- Found and fixed one real gap while cross-checking the manual against
  `services::bench`: the manual says `session.json` carries "el perfil
  ejecutado completo" (the full executed profile), but only a
  `profile_start` event with the profile's name was ever written. Added
  `SessionMeta.profile: Option<Profile>` and `Recorder::set_profile()`,
  called from `run_profile()` alongside the existing event.
- `docs/pending/README.md`'s "Version 1.3 (to implement now)" table now
  holds only `hardware-validation.md`, which needs the physical bench and
  cannot be done from here.

Operational note, not a code change: `firmware/host_sim`'s compiled test
binary must be rebuilt after any firmware source change, including a
version bump. A stale binary built earlier in this session caused one
spurious `firmware_sim` test failure (`real_firmware_persists_calibration_
in_eeprom`, a timeout); rebuilding fixed it and the full suite is green.
