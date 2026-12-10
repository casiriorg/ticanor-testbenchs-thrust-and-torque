# Remove the MAVLink throttle mode

The experimental MAVLink/PX4 actuator-test driver is dropped from v1.3: the board PWM mode and manual
mode cover the bench's needs, and the driver had never been run against real flight-control hardware.

- Core: deleted `actuators/mavlink.rs`; removed `DriverKind::Mavlink`, the `PortRole::FlightController`
  USB-port role, and `usb_ids.flight_controller` from `defaults.json`/`defaults.rs`. `driver_options()`
  and `DriverDialog` now only ever offer the acquisition board and manual mode.
- UI: `DriverDialog.tsx`, `types.ts`, `mockBackend.ts`, `en.json` and `es.json` have no remaining
  mention of a flight controller.
- Docs: `docs/architecture.md` and `app/CLAUDE.md` describe only the two remaining drivers.
