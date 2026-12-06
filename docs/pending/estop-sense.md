# Stop-loop sense (firmware ready, hardware in the next board)

**Problem.** The physical stop opens the ESC signal lines in hardware. The firmware and the app do not know, so the
app keeps showing "armed" and, if the button is twisted free while armed, the pulses return at the commanded
throttle.

**Hardware (next board revision).** A sense line from the stop loop to D3 (INT1) that reads one level with the loop
closed and the other with it open, for example a third NC contact or an opto-isolated tap on the ESC1 loop. The
design is in the next-board notes; it must not load the ESC signal.

**Firmware (version 1.3).**

- Parameters `EStopSensePin` (255 = not wired, default) and `EStopSenseActive` (`safety-cutoffs-buzzer.md`).
- When wired: pin as input with pull-up, debounced 5 ms. Loop open → latched emergency stop, cause `stop_loop`.
  Arming is refused while the loop is open (Nack with a specific code).
- Status reports the loop state, so the app can show "physical stop pressed".

**App.** Shows the cause and a banner "Physical stop pressed: twist it free only after disarming". Without the sense
pin, the arm dialog and Monitor help show the manual rule from `docs/safety.md`.

**Acceptance.** Host simulator: toggling the sense input latches the stop and blocks arming. On the bench: pressing
the button with the sense line wired stops the motor and the app shows the cause within 100 ms.
