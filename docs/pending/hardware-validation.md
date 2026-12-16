# Hardware validation (do first)

Nothing in this repository has been validated on the physical bench yet. Work through this list in order, **without
a propeller** until step 12, and tick each box. The same checklist is in the README and in Annex D of the manual;
results go in the table at the end, which becomes the bench's acceptance record.

## Without battery

- [ ] 1. **Interface board.** Continuity of every connector pin to its Nano pin; no short between 5 V and GND; J7 pin 2
  open; stop button released = JP1 and JP2 closed, pressed = open.
- [ ] 2. **Flash and connect.** The application finds the board and shows firmware 1.3 and the channels: thrust,
  torque, RPM, acceleration (one or two units). If not: CH340 driver and the port list in the log.
- [ ] 3. **HX711 rate.** Record ten seconds; "Rate (Hz)" in Statistics about 80 per load cell (10 means RATE is low).
- [ ] 4. **Pin map.** Press on the thrust cell: only thrust moves (DT on D5, SCK on D4); press on the torque cell: only
  torque moves. Note the idle noise (standard deviation) of both.
- [ ] 5. **I2C bus.** Accelerometer values change when the head is tapped; the app's info tooltip on an
  acceleration channel names the chip it detected (MPU6050, or MPU9250/MPU9255 on a GY-91); the PM03D is reported
  absent (battery off) without disturbing the other channels.
- [ ] 6. **RPM sensor.** Pass the mark by hand: RPM channel reacts; the A3 diagnostic shows a clear swing.
- [ ] 7. **Loop timing.** `loop_max_us` well under 1000 with all sensors on; `tx_dropped` stays 0.
- [ ] 8. **ESC signal, no motor power.** Oscilloscope or servo tester on J8 pin 3: 1000 µs disarmed; pulse follows the
  slider when armed; back to 1000 µs on STOP, on unplugging USB (within 0.3 s plus ESC time) and on closing the app.
- [ ] 9. **Physical stop.** Armed at 10 %, press the button: J8 pin 3 goes low (no pulses). Disarm, twist free.

## With battery, no propeller

- [ ] 10. **PM03D.** Voltage within 1 % of a multimeter; current near zero at rest; the app no longer reports it absent.
- [ ] 11. **Motor.** Arm, 10 %, STOP. Then pull the USB cable at 10 %: the motor stops. Kill the application process at
  10 %: the motor stops. Press the physical stop at 10 %: the motor stops within about 0.3 s. Lower `CurrentMaxMa` to a
  value reached at low throttle: the over-current trip stops the motor and the app shows the cause. Restore it.
- [ ] 12. **Profile.** Run the "Warm-up" template up to 20 %: the throttle follows the plan, no `profile_rate_limited`
  event, Abort drops to zero at once.

## Calibration

- [ ] 13. **Base calibration** of both cells (`docs/calibration.md`); record R², non-linearity, hysteresis and the two
  cross-talk coefficients.
- [ ] 14. **Pivot friction.** Torque hysteresis with and without the motor mounted (`head-mechanics.md`).
- [ ] 15. **Resonance.** Tap the motor mount; note the peak in the thrust and acceleration spectra; keep test RPM away.
- [ ] 16. **Cable test** passed (`docs/cable-management.md`).

## Propeller (behind the cage)

- [ ] 17. **Cage** installed and clear of the moving assembly (`cage.md`).
- [ ] 18. **Low throttle.** Staircase with return to zero up to 30 %. Compare thrust with the manufacturer's table; check
  that Q against T is a straight line through the origin; check RPM against a handheld tachometer.

## Results

| Step | Date | Result | Notes |
|---|---|---|---|
| | | | |

Known software risks to watch during these steps:

- `SerialTransport` opens the port with a 5 ms read timeout; on Windows confirm reads do not stall.
- Automatic search tries the first CH340/FTDI port it sees. With several such devices plugged in, unplug the others
  (a port picker is pending in `analysis-extras.md`).
