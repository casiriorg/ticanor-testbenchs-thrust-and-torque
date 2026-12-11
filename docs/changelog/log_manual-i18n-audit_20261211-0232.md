# Manual accuracy sweep and dead i18n key cleanup

Two audits run after the simulator removal and ESC calibration work, to catch anything
else the manual or the interface's translation files got wrong or left behind.

Manual (`docs/manual/src/*.js`):
- Annex A's firmware global-parameter table was missing five parameters that are already
  live in the "Salida" section of the Device view: `RpmPulsesPerRev`, `RpmMinPeriodUs`,
  `IrDiagnosticEnabled`, `Accel1Enabled`, `Accel2Enabled` (ids 19 to 23). Added their rows
  with the defaults from `firmware/ThrustBench/src/config/Defaults.h`.
- The "Dispositivo" view's description paragraph (`c2_2.js`) did not mention the new "ESC
  calibration" section; added a reference to it.
- The thrust and torque calibration examples quoted specific masses that no longer matched
  `app/crates/tb-core/src/config/defaults.json`'s suggested points (thrust: 0/500/1000/2000/
  3000 g; torque: 0/100/200/500 g). Updated the examples and the torque/force numbers
  computed from them to match.
- Everything else checked (UI labels and dialog wording against `es.json`, protocol ids
  against `Protocol.h`/`ids.rs`, firmware defaults, the Device view's section order, safety
  timers, Tyto export naming) was already consistent with the implementation.

i18n (`app/src/i18n/en.json`, `es.json`): the two files have an identical key set (no
missing translations in either direction), and no `t(...)` call anywhere in `app/src`
references a key that does not exist. Thirteen keys were defined but never read anywhere,
including through template-literal interpolation, and were removed from both files:
`common.yes`, `common.no`, `common.none`, `driver.change`, `driver.choose`, `lib.title`,
`rec.folder`, `setup.firmware`, `settings.about`, `throttle.profile`, `device.apply`,
`device.fit`, `device.geometry`. No unused React component was found; every export in
`app/src/components` and `app/src/views` is imported somewhere.
