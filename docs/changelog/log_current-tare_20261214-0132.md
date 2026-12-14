# Current can be tared, to zero out another load sharing the supply

Requested so a session can set a ground-zero baseline before a measurement that should not count whatever
else is drawing current from the same supply.

- `app/src/views/LiveView.tsx`: the Monitor view's tare button was only shown for load cells
  (`channel.sensor_type <= 3`). The backend already tares any channel generically: `Bench::tare()`
  (`app/crates/tb-core/src/services/bench.rs`) averages one second of raw counts and writes it as the
  channel's offset, and the firmware accepts an `Offset` write for any channel
  (`firmware/ThrustBench/src/app/CommandHandler.cpp`'s `writeChannelParam`). So the only change needed was
  letting the current channel (`sensor_type == 33`) reach that same button; the verify-point button stays
  load-cell only, since checking current against a reference has no equivalent of a known calibration mass.
- Like a load cell's tare, this is refused while armed and is not saved to the EEPROM: it resets to the
  last calibration's offset on reconnect, so it is meant to be taken fresh each session, right before the
  measurement it is zeroing for.
- `docs/manual/src/c2_3.js`'s "Tarar" section now mentions taring the current channel for this reason.
  The built `.docx`/`.pdf` still need regenerating; see `docs/manual/ERRATA.md`.
