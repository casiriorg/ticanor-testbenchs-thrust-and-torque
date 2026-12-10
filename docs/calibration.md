# Calibration

Each load cell is calibrated with known masses. The application fits a straight line through several points and
stores the result on the board (EEPROM), with the date. Recordings keep the raw counts and the calibration used,
so data can be recalibrated later (`Channel.recalibrated` in the Python package). The Spanish manual
(`docs/manual/`, chapter 10) has the full procedure with figures.

## Calibration, tare and check

A channel's value is `(raw - offset) / scale`.

- **Scale** depends on the cell and on the whole load path (parts A to D, the M4 rod, the torque arm r). It does
  **not** depend on the motor and propeller mounted, whose weight is a constant preload.
- **Calibration** sets scale and offset with known masses and saves them to EEPROM.
- **Tare** sets only the offset, with the current load. It is applied in the board's working memory, not saved to
  EEPROM, so a reconnect brings back the calibration offset: tare every session.
- **Check** hangs one known mass and compares the reading with the reference (**Check point** in Monitor); nothing is changed.

So the routine is:

| Operation | Set-up | When |
|---|---|---|
| Base calibration | No motor, no propeller; head in its final configuration (torque cell side included) | First start; after changing or reprinting a cell, A, B, C, D, the rod or r; after moving the torque cell to the other face; after a knock; when a check fails; monthly |
| Quick check + tare | Motor and propeller of the test fitted | Start of each session; after changing motor or propeller; after transport |
| Tare | Test set-up, motor stopped, disarmed | Before each recording; after warm-up; when the app warns the tare is old |

Changing motor or propeller does not need a base calibration, as long as the torque cell is on the face that matches
the new rotation direction (`docs/assembly.md`, "Load cell orientation").

## Before a base calibration

- Set **local gravity** in Settings. Standard gravity (9.80665) is the default and can be off by up to 0.3 %.
  Compute yours from latitude φ and height h (m):
  `g ≈ 9.780318 (1 + 0.0053024 sin²φ − 0.0000058 sin²2φ) − 0.000003085 h`.
- Let the electronics warm up for ten minutes; load cells drift with temperature.
- Disarm and disconnect the battery. Calibration and tare are refused while armed.
- In Device, type the real torque arm (30.5 mm by design) next to "Apply nominal values" for the torque cell and
  apply them, so the live value is close while calibrating.

## Reference masses

Use calibrated weights or anything stable (bags of nuts or sand, water bottles), weighed on a reference scale of at
least 10 kg capacity (the bench's design value) and 1 g resolution, and labelled with the measured mass. Cover the
largest load of your tests with margin, staying below 80 % of the cell's capacity:

| Channel | Masses (example) |
|---|---|
| Thrust (10 kg cell) | 0, 1000, 2000, 4000, 6000, 8000 g |
| Torque (lever L = 100 mm) | 0, 100, 200, 500, 1000 g |

The points the application suggests are only a starting guide.

## Geometry (Settings, or the Calibration panel)

Every distance is a parameter, because the mechanical design can change.

- **Force ratio** (thrust): force on the cell divided by the weight applied. 1.0 when the mass pulls directly along
  the thrust axis. If you load through a lever, enter the lever ratio.
- **Calibration arm** (torque): distance L in mm from the motor axis to where the mass hangs, measured perpendicular
  to the force. Reference torque = mass × gravity × L.

## Horizontal-axis head (BP1)

On the BP1 head the motor axis is horizontal, which changes the set-ups. All left/right and clockwise statements
use the **front view**: standing on the propeller side, looking at the motor toward the boom. In the reference build
the rod is left of the motor axis and the boom right of it.

- **Torque is direct.** Use a rigid lever with two holes 5.6 mm apart that match the pair of M3 screws joining D to C
  at either end of D (38.2 mm from the motor axis); fit it with those screws, longer, so it can stay on with the
  motor mounted. Never fix it to the rotor or the propeller shaft: the rotor turns freely relative to the stator.
  Hang the mass on the side that makes the rod press the torque cell:

  | Torque cell | Rod pushes the cell | Reaction torque measured | Propeller rotation | Mass side |
  |---|---|---|---|---|
  | Upper face of B (reference build) | Up | Clockwise | Counter-clockwise | Right (boom side) |
  | Lower face of B (CAD model) | Down | Counter-clockwise | Clockwise | Left (rod side) |

  Tare with the lever fitted (its own weight is a preload) before the 0 g point. With the mass on the wrong side the
  rod lifts off and the reading does not change.
- **Thrust needs a redirect.** Either a low-stretch string from a lug on D, parallel to the axis, over a low-friction
  pulley on the frame (it must pull the same way thrust does in operation), or temporarily stand the bench so the
  axis is vertical. After the vertical method, tare again in the horizontal position (the scale is unchanged).
  Pulley friction shows up as hysteresis: capture loading and unloading.

<p align="center"><img src="images/cad_torque_config.png" width="760" alt="Torque cell positions, lever and mass side"></p>
<p align="center"><img src="images/dg_cal_empuje.png" width="520" alt="Thrust calibration with string and pulley"></p>

## Procedure (Device → Calibration)

1. Choose the channel.
2. Empty fixture: enter 0 g, **Capture point**. Keep the bench still for the capture time (3 s by default).
3. Place each mass, enter its value, capture. Points with the same mass replace each other.
4. Read the fit: *non-linearity* is the largest error as a percentage of the calibrated span, *noise* the spread of
   the raw reading during each capture.
5. **Apply and save to board**.

What to expect from a healthy set-up: R² above 0.9999 and non-linearity below about 0.1 %. Larger values usually
mean friction, a cable pulling on the moving part, a loose bolt or a mass that touches something.
If the reading falls with load, the channel is stored as inverted automatically.

## Checks worth doing once

- **Hysteresis:** capture the same masses going up and coming down; the difference is friction.
- **Repeatability:** remove and replace one mass five times.
- **Creep:** leave the largest mass for ten minutes and watch the live value.
- **Cross-talk:** recorded automatically during the base calibration (next section).

## Cross-talk (thrust and torque coupling)

The head is designed so that thrust does not load the torque cell and torque does not load the thrust cell, but
bearing friction, a rod that touches off-centre, cable tension or a misaligned cell can couple them. The calibration
wizard measures it with no extra steps: while it captures points for one channel, it also averages the other one.

With both scales calibrated, the readings follow

```
T_m = T + c_TQ · Q        c_TQ in N per N·m  (slope of thrust reading vs applied torque)
Q_m = Q + c_QT · T        c_QT in N·m per N  (slope of torque reading vs applied thrust)
```

`c_QT` comes from the thrust calibration (torque reading against applied thrust) and `c_TQ` from the torque
calibration (thrust reading against applied torque). The wizard shows each coupling as a percentage of the other
channel's full scale (`c_QT · T_FS / Q_FS` and `c_TQ · Q_FS / T_FS`) and stores both coefficients, with the date, in
the calibration record (`settings.json` and every recording's `session.json`).

| Coupling (% FS) | Meaning | Action |
|---|---|---|
| Below 0.5 % | Negligible against the other errors | Record it; no correction |
| 0.5 % to 2 % | Small, systematic | Enable **Cross-talk correction** in Device; record it |
| Above 2 % | Mechanical problem | Look for friction, cable tension, rod contact, loose screws; fix and recalibrate before correcting |

The correction inverts the 2 × 2 model on the PC (`T = (T_m − c_TQ·Q_m) / (1 − c_TQ·c_QT)`, and the symmetric one for
Q). It is off by default, never touches the board's EEPROM, and the raw counts stay in the CSV, so it can be undone
or redone later. Repeat the check after any change that triggers a base calibration.

## Voltage and current (PM03D)

The PM03D reports bus voltage and the shunt voltage over I2C; the firmware streams them as raw counts and the PC
applies the same offset and scale model as the load cells. Nominal values come from the INA chip's register scale
and the module's shunt.

- **Voltage:** with the battery connected and the motor stopped, compare with a multimeter at two or three battery
  levels; adjust the scale in Device.
- **Current zero:** tare the current channel with the battery connected, disarmed.
- **Current scale:** compare against a clamp meter at a steady mid and high throttle (no propeller first, then with
  propeller behind the cage), or with a known resistive load. Judge accuracy at mid and high current.

## RPM (infrared)

Set pulses per revolution (one reflective mark = 1) in Device. Compare with a handheld tachometer at three speeds; the
target is 1 % from 1000 to 10000 RPM. If readings jump at low speed, raise the minimum valid period (debounce) or
adjust the module's threshold while watching the analog value (A3).

## Tare

Tare zeroes a channel at the current load, with the full test set-up (motor, propeller, cables, preload), disarmed
and the motor stopped: Monitor → **Tare** on each channel card (1 s average, logged as an event while recording).
It changes only the offset, not the scale, and is not written to EEPROM unless you press Save to board afterwards.
The application warns when the last tare is older than the configured age.

## Quick check with the final set-up

At the start of each session, and after changing motor or propeller, with the battery disconnected:

1. Fit the motor and propeller; check the torque cell is on the face for this rotation direction.
2. **Rod contact.** Nudge C + D + motor in the reaction direction and release: torque must rise at once and return to
   the same value. A dead band means the rod does not touch the cell at rest (common with the upper cell, because the
   rod and nut weigh on the other side). Fix a small preload of about 10 to 30 g to D on the mass side; it stays for
   the whole test and the tare removes it.
3. Tare both channels.
4. **Torque.** Fit the lever (M3 screws D-C), tare torque with it on, hang a mass giving a torque close to the test's,
   and use **Check point** (Monitor, torque card): enter the mass and the lever arm; the app averages 3 s, compares
   with m·g·L and shows the difference. Remove the mass (back to zero), remove the lever.
5. **Thrust.** If a string from D can pull along the thrust direction without crossing the propeller disc, hang a mass
   and use **Check point** on the thrust card (reference m·g); otherwise do this step before fitting the propeller (its
   mass does not change the scale).
6. The check passes when the difference stays within 0.5 % of the applied value or the non-linearity of the last base
   calibration, whichever is larger (the app shows pass or fail). Otherwise run a base calibration of that channel.
7. Every check point is saved as an event (mass, reference, reading, difference, pass or fail) in the running
   recording, or in the session log if none is running. Connect the battery (disarmed) and tare again, since the power
   cables can shift the zero.

## Changing the load cell

Device → Load cells → pick the model and **Apply nominal values**. This writes an estimated scale and marks the channel
"nominal" until it is calibrated. Models are listed in `app/crates/tb-core/src/config/defaults.json`.
