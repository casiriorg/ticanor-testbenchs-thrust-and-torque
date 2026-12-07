# Electrical protection trips, buzzer and stop-loop sense

- Firmware: a new `EstopCause` (none, command, over_current, under_voltage,
  stop_loop, pm_lost) is latched by `ThrottleController::estop()` and
  reported in Status. `DeviceApp` checks the PM03D readings every loop pass
  against `CurrentMaxMa`/`CurrentTripMs` and `VoltageMinMv` (1 s filter), and
  latches `pm_lost` if the module answered at arming time and stops
  answering for more than 500 ms while armed. Absent at arming, arming is
  still allowed (the app warns separately).
- `hal/Buzzer`: non-blocking patterns (two beeps on arm, one on disarm, a
  2 s tone on any emergency stop, long beeps in failsafe) driven from
  `BuzzerPin` (255 = none, the state of every board before the next
  revision). A new `Beep` command lets the host play a generic pattern (the
  throttle-profile countdown will use it).
- Stop-loop sense: `EStopSensePin`/`EStopSenseActive`, debounced 5 ms. An
  open loop latches an emergency stop immediately and blocks both arming and
  clearing the stop until the loop reads closed again (otherwise clearing
  would just be re-latched on the next loop pass). `Status` reports the loop
  state so the app can show "physical stop pressed".
- App: the arm dialog and Monitor show the physical-stop procedure from
  `docs/safety.md`; the safety bar shows the specific cause of a latched
  stop (over-current, under-voltage, stop loop, power module lost) instead
  of just "emergency stop".
- `firmware/host_sim`: a simulated INA226 (`TB_SIM_NO_PM=1` to simulate no
  module, `TB_SIM_ESTOP_LEVEL` to fix the stop-sense pin's level) so
  `firmware_sim` can exercise all of this against the real firmware code.
