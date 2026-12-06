# Over-current and under-voltage trips, and the buzzer

**Goal.** A firmware-level electrical protection that works even if the PC hangs, plus audible feedback. Target
version: 1.3 (firmware and app). The buzzer hardware arrives with the next board revision; the firmware supports it
from now on with a pin parameter.

## Firmware parameters (global scope 0xFF)

| Field | Id | Range | Default | Meaning |
|---|---|---|---|---|
| CurrentMaxMa | 11 | 0 to 200 000 | 35 000 | Trip level in mA; 0 = off. Default suits the 40 A reference ESC |
| CurrentTripMs | 12 | 10 to 2000 | 100 | Time above the level before tripping |
| VoltageMinMv | 13 | 0 to 60 000 | 0 | Under-voltage trip in mV (suggested 3300 × cells); 0 = off |
| BuzzerPin | 14 | free digital pin, 255 = none | 255 | Active buzzer through a transistor (D12 on the next board) |
| EStopSensePin | 15 | free digital pin, 255 = none | 255 | Stop-loop sense input (see `estop-sense.md`) |
| EStopSenseActive | 16 | 0 or 1 | 0 | Level that means "loop open" |
| PmI2cAddr | 17 | 0, 0x40 to 0x4F | 0 | PM03D address; 0 = scan |
| PmShuntMicroOhm | 18 | 1 to 100 000 | see `voltage-current.md` | Shunt for nominal current scale |

Ids are a proposal; if they change, update `docs/protocol.md`, `Protocol.h`, `ids.rs`, `Defaults.h`,
`defaults.json` and Annex A of the manual together.

## Trips

- **Over-current:** armed and current above `CurrentMaxMa` continuously for `CurrentTripMs` → latched emergency stop,
  cause `over_current`.
- **Under-voltage:** armed and voltage below `VoltageMinMv` continuously for 1 s → latched emergency stop, cause
  `under_voltage`. The 1 s filter ignores sag during accelerations.
- **Power module lost:** the PM03D answered at arming and has not answered for 500 ms while armed → latched
  emergency stop, cause `pm_lost`. If it was absent at arming, arming is allowed (the app warns that electrical
  protection is off).
- Status reports `estop_cause` (none, command, over_current, under_voltage, stop_loop, pm_lost) and the last current
  and voltage seen by the trip logic. The app shows the cause in the alarm and writes it as an event.

## PC layer

`SafetyLimits` gains `max_current_a` and `min_voltage_v` (Settings, arm dialog), checked on incoming samples like the
thrust and torque limits: cut and disarm. The firmware trip is the backstop; set the PC limit a little lower so the
PC normally acts first and logs a clear alarm.

## Buzzer patterns

| Event | Pattern |
|---|---|
| Armed | Two short beeps (100 ms on, 100 ms off) |
| Profile countdown | Three beeps, one per second, before the first segment |
| Emergency stop (any cause) | Continuous tone for 2 s |
| Failsafe (watchdog) | Long beeps (500 ms on, 500 ms off) until disarmed |
| Disarmed | One short beep |

Driven from the main loop with `millis()`, never blocking. Patterns are firmware-side so they work without the PC.

## Acceptance

Host simulator with a fake power monitor: each trip fires at the configured level and time, latches, reports its
cause, and does not fire while disarmed. On the bench, without propeller: lower `CurrentMaxMa` to a value reached at
low throttle and confirm the motor stops and the app shows "over-current".
