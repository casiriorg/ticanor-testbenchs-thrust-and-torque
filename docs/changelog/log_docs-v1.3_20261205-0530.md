# Documentation package for version 1.3

Documentation written ahead of the version 1.3 code changes, so code and docs converge on the same version.

- **Pin map.** Thrust HX711 DT on D5 and SCK on D4 (reference build); infrared RPM on D2 (digital) and A3 (analog);
  MPU6050 and PM03D share I2C on A4/A5; ESC2 on D10; D3 (stop sense), D12 (buzzer) and D8 (RATE) reserved; A0/A1
  freed. `docs/hardware.md` rewritten with the interface-board schematic and connector table.
- **New docs.** `docs/bom.md` (parts list, including the 2 NC emergency stop), `docs/cable-management.md`.
- **Safety.** `docs/safety.md`: physical stop behaviour and rule (press, STOP in the app, disarm, then release),
  firmware over-current, under-voltage and power-module-lost trips, buzzer, profile abort rules; MAVLink removed.
- **Calibration.** `docs/calibration.md`: cross-talk measured during the base calibration with optional correction,
  voltage, current and RPM calibration, Check point function in the quick check.
- **Assembly.** Interface board steps, cage pointer and extended checks in `docs/assembly.md`.
- **Pending specs.** New: throttle profiles, safety cut-offs and buzzer, stop-loop sense, check point, cross-talk,
  Tyto/RCbenchmark export. Rewritten: voltage-current (PM03D over I2C), hardware-validation (checklist), cage (PVC
  and hexagonal mesh). Updated: MPU6050, RPM, second motor, head mechanics (pivot friction), analysis extras,
  releases. Deleted: mavlink-driver (mode removed in 1.3).
- **README.** Version 1.3 description, hardware validation checklist, schematic, throttle modes and profiles.
- **Figures.** New: dg_esquematico (and rotated copy), dg_perfil_ejemplo, dg_suavizado, dg_perfil_ui (concept),
  dg_diafonia, dg_cables, dg_jaula. Updated: dg_conexiones, dg_arquitectura, dg_energia, dg_estados, dg_capas,
  dg_surveying, ui_dialogs (MAVLink card removed). Sources in `docs/images/src/`.
- **Manual.** Spanish technical manual v1.3 (docx and PDF) replaces v1.1, with its generator in `docs/manual/src/`
  and an errata file.
