# Device settings form was missing the new global fields

`src-tauri/src/controllers/device.rs`'s `GLOBAL_FIELDS` table (the name <-> id
mapping the Device view's settings form reads and writes through) was never
updated when the electrical-protection, buzzer and stop-sense global fields
were added, so the app had no way to read or change them. Added those 8
entries plus the 5 new ones for RPM and the accelerometers, and the matching
rows and i18n labels in `DeviceView.tsx`/`en.json`/`es.json`.
