# Hardware

The bench electronics are an Arduino Nano on an interface board (a stripboard in the reference build; the same
circuit is planned as a PCB), two HX711 load-cell amplifiers, an MPU6050 accelerometer, an infrared RPM sensor, a
Holybro PM03D power module read over I2C, the ESC and a physical emergency stop with two normally closed contacts.
The full list of parts is in [`bom.md`](bom.md).

## Pin map (Arduino Nano, ATmega328P)

Source of truth: `firmware/ThrustBench/src/config/BoardPins.h`. Changing a pin means editing that file and
reflashing; everything else is run-time configuration.

| Signal | Nano pin | Connector | Notes |
|---|---|---|---|
| HX711 #1 (thrust) DT | **D5** | J1 pin 2 | Reference build. Older docs said D4 |
| HX711 #1 (thrust) SCK | **D4** | J1 pin 3 | Reference build. Older docs said D5 |
| HX711 #2 (torque) DT / SCK | D6 / D7 | J4 pins 2 / 3 | |
| ESC1 signal | D9 | J8 pin 3, through R1 and the stop contact NC 1 (JP1) | Must be D9 (Timer1 OC1A hardware PWM) |
| ESC2 signal (optional) | D10 | J10 pin 3, through R3 and NC 2 (JP2) | Timer1 OC1B, same timer as D9 |
| Infrared RPM, digital output | D2 | J9 pin 3 | INT0, one pulse per mark |
| Infrared RPM, analog output | A3 | J9 pin 4 | Signal level, for set-up and diagnostics |
| I2C SDA / SCL | A4 / A5 | J5, J6, J7 pins 4 / 3 | MPU6050 (0x68, second unit 0x69) and PM03D (INA22x, 0x40 to 0x4F) |
| Reserved: stop-loop sense | D3 | none yet | INT1. Needs the sense line of the next board revision |
| Reserved: buzzer | D12 | none yet | Active 5 V buzzer through a transistor |
| Reserved: HX711 RATE | D8 | none | Only if a module exposes RATE |
| 5 V, GND | 5V, GND | all connectors | 5 V comes from USB |

A0 and A1 are free: battery voltage and current now come from the PM03D over I2C, so the old divider and hall
sensor plan is dropped.

## Interface board

<p align="center"><img src="images/dg_esquematico.png" width="900" alt="Interface board schematic"></p>

- **Connectors.** JST XH 2.50 mm, 4 pins, GND always on pin 1: J1 thrust HX711 (GND, DT, SCK, 5 V), J4 torque
  HX711, J5 and J6 I2C (GND, 5 V, SCL, SDA), J7 PM03D (GND, not connected, SCL, SDA), J9 infrared sensor
  (GND, 5 V, DO, AO). ESC outputs J8 and J10 are 3-pin servo headers (GND, centre not connected, signal).
- **Decoupling.** 100 nF ceramic and 10 µF electrolytic between 5 V and GND next to J1 (C1, C2) and next to J4
  (C3, C4). They go in parallel with the supply, never in series.
- **ESC outputs.** Nano pin, 220 Ω in series (R1, R3), the stop contact, then 10 kΩ to GND (R2, R4) on the ESC side,
  so the line sits low whenever the Nano resets, is unplugged or the stop is pressed.
- **Stop loops.** JP1 and JP2 are 2-pin Molex KK254 headers that take the two NC contacts of the mushroom button.
- **Nano** on female headers. On a stripboard, cut the strips between the two rows of the Nano and check continuity
  before inserting it.

## Wiring

<p align="center"><img src="images/dg_conexiones.png" width="900" alt="Wiring diagram"></p>

Load cell to HX711: red E+, black E−, green A+, white A−. One HX711 per cell, channel A, gain 128; channel B is
unused. If a value moves the wrong way, calibrate (the sign is detected) or tick "Inverted"; do not rewire.

Do **not** connect the ESC's BEC 5 V to the Nano while USB is plugged in (the AMPX 40A has no BEC anyway).

## Power module (Holybro PM03D)

- Power path: battery → physical disconnect (XT90-S loop key or switch) → fuse → PM03D → ESC.
- Solder the ESC to the PM03D's **pads**. Its XT30 outputs are meant for small loads; XT30 connectors are commonly
  rated around 15 A continuous, well below what a 40 A ESC can draw.
- The PM03D accepts **up to 6S**. That sets the bench's battery limit while this module is used.
- Signal cable: the 6-pin CLIK-Mate cable, cut at the far end. Use **only** SCL (pin 3), SDA (pin 4) and GND (pins 5
  and 6) into J7. **Never connect pins 1 and 2 (5.2 V)**: they would back-feed the Nano's 5 V rail against USB. Pin
  order is from the PM03D manual; confirm it with a multimeter (pins 1 and 2 read about 5.2 V with the battery on).
- The sensing chip (TI INA226 on the 6S Holybro digital modules; INA228 on high-voltage ones) is powered from the
  battery. With the battery disconnected it does not answer on I2C, and the firmware must tolerate that.
- Twist the signal cable, keep it short (under 50 cm) and away from the phase wires; run the bus at 100 kHz if it
  is shared over long leads, 400 kHz otherwise.

## MPU6050 and RPM sensor

- **MPU6050 (GY-521)** on J5, bolted rigidly to the motor adapter D behind the motor, Z axis along the motor axis.
  A second unit on the frame goes on J6 with AD0 high (address 0x69). The GY-521 has its own regulator and I2C
  pull-ups; no extra pull-ups are needed unless the bus fails without it. A GY-91 (MPU9250 or MPU9255) is a
  drop-in alternative on either connector: same pinout and register layout, identified automatically by the
  firmware, and the only way to get accelerometer bandwidth past the MPU6050's ~260 Hz ceiling (see
  "Accelerometer bandwidth and GY-91 support" in `docs/changelog/v1.3.4.md`). Its magnetometer is unused.
- **Infrared pickup** (TCRT5000 module or similar) on J9, aimed at a reflective mark on the motor bell, shielded from
  ambient light. Set pulses per revolution in Device. The analog output on A3 helps set the module's threshold.

## Emergency stop (physical)

A red mushroom button with **two NC contacts** and twist release, in a yellow 22 mm enclosure within the operator's
reach. Each contact opens the signal line of one ESC (JP1 for ESC1, JP2 for ESC2). Pressing it removes the pulses;
the AMPX 40A stops after about 0.3 s without signal, and the pull-down keeps the line low.

What the software sees: **nothing**, until the sense line exists (next board revision, D3). Pressed while armed, the
app still shows the output as armed. Procedure: press STOP in the app as well (or the space bar), disarm, and only
then twist the button free. Releasing it while armed would restore the pulses at the commanded throttle. See
`docs/safety.md`. With the sense line wired and `EStopSensePin` set, the firmware latches its own emergency stop as
soon as the loop opens.

## Mechanical head (BP1)

The CAD is in `hardware/cad/` (STEP plus printable STLs); assembly steps in `docs/assembly.md`; cable routing in
`docs/cable-management.md`.

| Quantity | Value | Where it matters |
|---|---|---|
| Torque lever arm r (axis to M4 rod) | 30.5 mm (CAD) | Torque scale. Type it in Device next to "Apply nominal values"; recalibrate if it changes |
| Motor axis offset from the boom axis | 23.5 mm sideways, same height | Clearances only |
| Bearings | 1/8 × 1/4 × 7/64 in (R144), 2 pieces | Axial play shows up as thrust hysteresis |
| Shaft | 1/8 in (3.175 mm) steel, about 25 mm | Locked to C by an M2 set screw |
| Torque cell full scale with a 10 kg cell | 10 kgf × 30.5 mm ≈ 3.0 N·m | A 16 in propeller near 3 kgf thrust needs roughly 0.8 N·m |

The rod transmits force by contact in one direction only, so the torque cell goes on the upper or lower face of the
pivot depending on the rotation direction: see "Load cell orientation" in `docs/assembly.md`.

## HX711 rate

The modules must run at 80 samples per second: the RATE pin tied high (on most boards, cut the trace or move the
solder jumper). At the default 10 SPS the application still works but cannot follow steps and ramps.

If a module exposes RATE, wire it to D8 and set that pin in Device → "HX711 RATE pin"; the rate can then be switched
from the application. 10 SPS is quieter and its filter rejects 50/60 Hz mains hum, which suits calibration and drift
tests.

## ESC

The MAD AMPX 40A (2-6S) takes a standard servo pulse (OneShot is not supported) and, per its manual, shuts down when
the signal is lost for more than 0.3 s. Defaults: 1000-2000 µs at 50 Hz. If the ESC was calibrated to another range,
set the pulse limits in Device, or recalibrate the ESC (`docs/pending/esc-calibration.md`).

## USB

The Nano's CH340 (or CH340C) needs its driver on Windows. The application finds the board by USB id
(`defaults.json`, `usb_ids`) and confirms it with a handshake. Use a short, good cable with ferrites and keep it
away from the motor wires. A full-speed USB isolator (ADuM3160 class) between PC and Nano is recommended when the
PC is on mains power.

**Known driver issue:** the Windows CH340/CH340C driver (`CH341S64.SYS`) has a documented bug that can crash
Windows itself (bugcheck `0xD1`, `DRIVER_IRQL_NOT_LESS_OR_EQUAL`) under sustained serial traffic, which looks like
the whole computer restarting rather than the application failing. See "Troubleshooting" in the root
[`README.md`](../README.md) for how to confirm and fix it.
