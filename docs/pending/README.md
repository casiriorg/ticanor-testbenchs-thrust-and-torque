# Pending work

Each file is a specification for something agreed but not built yet. When a spec is implemented, move its lasting
content into the main docs, delete the spec here and update this table. Order reflects suggested priority.

## Version 1.3 (to implement now)

| Spec | Summary |
|---|---|
| [hardware-validation.md](hardware-validation.md) | First runs on the real bench; must be done before trusting anything |
| [voltage-current.md](voltage-current.md) | Battery voltage and current from the PM03D over I2C |
| [safety-cutoffs-buzzer.md](safety-cutoffs-buzzer.md) | Firmware over-current, under-voltage and power-module-lost trips; buzzer |
| [estop-sense.md](estop-sense.md) | Stop-loop sense input (firmware ready; hardware in the next board) |
| [mpu6050-vibration.md](mpu6050-vibration.md) | Accelerometers for imbalance and vibration |
| [rpm-sensor.md](rpm-sensor.md) | Infrared RPM pickup on D2 (analog diagnostic on A3) |
| [second-motor.md](second-motor.md) | Second PWM output on D10 (measurement unit later) |
| [throttle-profiles.md](throttle-profiles.md) | Eased test profiles with pauses and ramps, editor and Monitor panel |
| [one-point-check.md](one-point-check.md) | Check point function for the session's quick check |
| [crosstalk-calibration.md](crosstalk-calibration.md) | Thrust/torque cross-talk measured during calibration, optional correction |
| [tyto-export.md](tyto-export.md) | Export and import in the Tyto Robotics / RCbenchmark column layout |

## Later

| Spec | Summary |
|---|---|
| [cage.md](cage.md) | Propeller guard (PVC and steel mesh); hardware, build before propeller tests |
| [metal-parts.md](metal-parts.md) | Replace the ASA head parts with aluminium, starting with D |
| [head-mechanics.md](head-mechanics.md) | Shaft retention, two-way torque, pivot friction, cable clips |
| [esc-calibration.md](esc-calibration.md) | Guided ESC throttle-range calibration |
| [closed-loop-control.md](closed-loop-control.md) | Hold a thrust or RPM target |
| [analysis-extras.md](analysis-extras.md) | Order analysis, library management, parts catalogue, port picker |
| [release-and-installers.md](release-and-installers.md) | Windows installer, CI releases, signing |

The MAVLink (PX4) throttle mode was removed in version 1.3: the board PWM mode and the manual mode cover the bench's
use. Its code and spec are deleted; the decision is recorded in the changelog.
