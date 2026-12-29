# Ticanor Testbench

[![CI](https://github.com/casiriorg/ticanor-testbenchs-thrust-and-torque/actions/workflows/ci.yml/badge.svg)](https://github.com/casiriorg/ticanor-testbenchs-thrust-and-torque/actions/workflows/ci.yml)
[![Status: hardware validation pending](https://img.shields.io/badge/status-hardware%20validation%20pending-orange)](#1-status)
[![Version 1.3.4](https://img.shields.io/badge/version-1.3.4-blue)](docs/changelog)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

[![Rust](https://img.shields.io/badge/Rust-000000?logo=rust&logoColor=white)](app/crates/tb-core)
[![Tauri](https://img.shields.io/badge/Tauri-24C8DB?logo=tauri&logoColor=white)](app/src-tauri)
[![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)](app/src)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](app/src)
[![Arduino](https://img.shields.io/badge/Arduino-00979D?logo=arduino&logoColor=white)](firmware/ThrustBench)

Test bench for drone motors and propellers: an Arduino Nano firmware that reads two load cells (thrust and torque),
an accelerometer, an infrared RPM sensor and a PM03D power module (voltage and current), and drives one or two ESCs;
and a desktop application that shows, records, replays, compares and exports the data, and runs eased throttle test
profiles. Version 1.3.4: application and firmware share this number. The manual is still at 1.3.2, pending a
rebuild (see `docs/manual/ERRATA.md`).

## Index

1. [Status](#1-status)
2. [Hardware validation checklist](#2-hardware-validation-checklist)
3. [Future work](#3-future-work)
4. [Replicating the bench](#4-replicating-the-bench)
5. [How it works](#5-how-it-works)
6. [The application](#6-the-application)
7. [Quick start](#7-quick-start)
8. [Troubleshooting](#8-troubleshooting)
9. [Where things are](#9-where-things-are)
10. [License](#10-license)

```
firmware/   Arduino Nano firmware (.ino + modules) and a PC build of it for tests
app/        Desktop application: Rust core (crates/tb-core), Tauri shell (src-tauri), React UI (src)
analysis/   Python package and notebooks for deeper analysis of recordings
docs/       Protocol, architecture, safety, calibration, hardware, assembly; docs/pending = specified but not built
hardware/   CAD of the measurement head (STEP) and printable STL files
```

<p align="center">
  <img src="docs/images/photo_side.jpg" width="430" alt="Reference build">
  <img src="docs/images/cad_bench_full.png" width="390" alt="Bench render">
</p>

The motor axis is horizontal, on a 2020 aluminium boom. A printed head (parts A to D, ASA) carries two 10 kg bar load
cells: one sees the thrust, the other the reaction torque through an M4 rod 30.5 mm from the axis, so the two loads
are measured on separate paths. A Spanish technical manual (concepts, assembly, safety, calibration, operation and
post-processing) is in [`docs/manual/`](docs/manual/); the parts list is in [`docs/bom.md`](docs/bom.md).

## 1. Status

Built and tested without the physical bench: the firmware compiles for the Nano and passes integration tests when
built for the PC; the core has automated tests, including runs against the real firmware code; the UI runs in a
browser against a mock backend. The application has connected to the real board and streamed thrust and torque.

**Not validated on the bench yet.** Work through the checklist below, without a propeller until it says otherwise,
before trusting any number. See `docs/safety.md`.

## 2. Hardware validation checklist

Full procedure and results table: [`docs/pending/hardware-validation.md`](docs/pending/hardware-validation.md).

- [ ] Interface board: continuity checked, J7 pin 2 open, no 5 V to GND short, stop contacts open when pressed
- [ ] App finds the board (firmware 1.3) and shows thrust, torque, RPM and acceleration
- [ ] HX711 at about 80 Hz per cell; thrust cell answers on D5/D4, torque on D6/D7; idle noise noted
- [ ] MPU6050 reacts to taps; PM03D reported absent with the battery off, without disturbing other channels
- [ ] RPM channel reacts to the mark; `loop_max_us` well under 1000; `tx_dropped` = 0
- [ ] ESC signal on J8: 1000 µs disarmed, follows the slider, back to 1000 µs on STOP, USB unplugged, app closed
- [ ] Physical stop at 10 % removes the pulses; disarm before twisting it free
- [ ] Battery on: PM03D voltage within 1 % of a multimeter, current near zero at rest
- [ ] Motor, no propeller: STOP, USB pull, app kill, physical stop and a deliberately low over-current trip all stop it
- [ ] Warm-up profile to 20 %: follows the plan, Abort drops to zero at once
- [ ] Base calibration of both cells with R², non-linearity, hysteresis and cross-talk recorded
- [ ] Pivot friction, resonance and cable test done
- [ ] Cage installed; propeller staircase to 30 % checked against the manufacturer's data and a tachometer

## 3. Future work

Specs for agreed but not yet built work live in [`docs/pending/`](docs/pending/), one file per item, listed in
[`docs/pending/README.md`](docs/pending/README.md). Each item below links straight to its spec. The hardware
validation checklist above is the most urgent of these and is tracked there instead of repeated here.

**Mechanical**

- [Propeller cage](docs/pending/cage.md): a PVC frame and steel mesh guard, to build before any propeller test
  above low throttle.
- [Metal head parts](docs/pending/metal-parts.md): replace the printed ASA head parts with aluminium, one at a
  time, in order D, C, B, A.
- [Head mechanics follow-ups](docs/pending/head-mechanics.md): shaft axial retention, measuring torque in both
  rotation directions, cable clips, quantifying pivot friction and hysteresis, and clearance measurements.

**Control and analysis**

- [Closed-loop control](docs/pending/closed-loop-control.md): hold a thrust, and later an RPM, target instead of
  a throttle value.
- [Analysis and library extras](docs/pending/analysis-extras.md): order analysis and a waterfall plot, step
  response and hysteresis metrics, recordings library management (rename, move to trash, export a selection), a
  saved parts catalogue for motors, propellers and ESCs, a manual serial port picker, and a higher-rate recording
  format for fast accelerometer data.

**Release**

- [Release and installers](docs/pending/release-and-installers.md): tested install and uninstall, code signing
  (unsigned installers trigger Windows SmartScreen), an automatic updater if wanted, and a CH340 driver note
  inside the installer itself.

## 4. Replicating the bench

1. Print parts A to D from `hardware/cad/print/` in ASA and fit the threaded inserts in C
   (M2 × 4, 4 × M3 × 6, 2 × M4 × 10). Details and print settings: [`docs/assembly.md`](docs/assembly.md).
2. Build the 2020 frame (cross base, column, brace, boom) and assemble the head in this order:

<p align="center"><img src="docs/images/cad_head_exploded.png" width="820" alt="Head, exploded"></p>

3. Orient both cells to the real load direction: the torque cell goes on the upper or lower face of the pivot
   depending on the rotation direction; check it by hand (see "Load cell orientation").
4. Build the interface board (schematic below, parts in `docs/bom.md`), wire it as in the diagram, route the cables
   as in [`docs/cable-management.md`](docs/cable-management.md), flash the firmware and install the application
   (Quick start). Thrust HX711: DT on D5, SCK on D4.

<p align="center"><img src="docs/images/dg_esquematico.png" width="820" alt="Interface board schematic"></p>
<p align="center"><img src="docs/images/dg_conexiones.png" width="820" alt="Wiring diagram"></p>

5. In Device, enter the 30.5 mm torque arm, apply nominal values, then run the base calibration of both channels
   without motor and propeller; each session, check with one mass and tare with the final set-up
   ([`docs/calibration.md`](docs/calibration.md)).
6. Work through the hardware validation checklist above without a propeller, then build the cage
   ([`docs/pending/cage.md`](docs/pending/cage.md)) before testing with one.

## 5. How it works

<p align="center">
  <img src="docs/images/dg_arquitectura.png" width="460" alt="System architecture">
  <img src="docs/images/dg_flujo_datos.png" width="300" alt="Data flow of one sample">
</p>

| Firmware main loop | Actuator safety states | Wire frame |
|---|---|---|
| <img src="docs/images/dg_firmware.png" width="260"> | <img src="docs/images/dg_estados.png" width="300"> | <img src="docs/images/dg_trama.png" width="300"> |

Load paths: thrust reaches the thrust cell through the shaft and bearings; torque reaches the torque cell through
the rod (F = Q / r).

<p align="center">
  <img src="docs/images/cad_loadpath_top.png" width="430" alt="Thrust path">
  <img src="docs/images/cad_loadpath_end.png" width="390" alt="Torque path">
</p>

## 6. The application

Throttle modes: **board PWM** (the application drives ESC1 on D9 and optionally ESC2 on D10, with the measurements on
the same clock) and **manual** (the ESC is driven by other equipment; the application only measures). In PWM mode,
tests run from eased **test profiles** (levels, transitions, pauses and ramps) bounded by the safety ceilings:

<p align="center"><img src="docs/images/dg_perfil_ui.png" width="820" alt="Test profile panel and editor (concept)"></p>

| Monitor on the real board | Recordings and comparison |
|---|---|
| <img src="docs/images/ui_monitor_real.png" width="420"> | <img src="docs/images/ui_compare.png" width="420"> |
| <img src="docs/images/ui_monitor.png" width="420"> | <img src="docs/images/ui_analysis.png" width="420"> |

| Device (load cells, calibration, safety) | Recordings (replay) |
|---|---|
| <img src="docs/images/ui_device.png" width="420"> | <img src="docs/images/ui_recording.png" width="420"> |

| Settings | Test setup form |
|---|---|
| <img src="docs/images/ui_settings.png" width="420"> | <img src="docs/images/ui_setup.png" width="420"> |

Figures are generated from the sources in [`docs/images/src/`](docs/images/src/); labels are in Spanish, as in the
manual.

## 7. Quick start

Full instructions, including the Node.js and Tauri prerequisites for each platform, the Windows linker
gotcha, the test commands, and how CI and releases work, are in [`docs/install.md`](docs/install.md). The
short version, once those prerequisites are installed:

```
cd app
npm install
npm run app:dev        # run the desktop application
npm run app:build      # build the executable and installers (output in app/target/release/bundle)
npm run dev            # UI only, in a browser, with a mock backend
```

No hardware? `npm run dev` runs the UI alone in a browser, with demo recordings to explore.

Analysis notebooks: see `analysis/README.md`.

## 8. Troubleshooting

**The whole computer restarts (not just the application) after the board has been connected and streaming for a
while.** This is not the application leaking memory: it is a known bug in the Windows CH340/CH340C USB-serial
driver (`CH341S64.SYS`, used by the Nano's USB chip), which crashes Windows itself with bugcheck `0xD1`
(`DRIVER_IRQL_NOT_LESS_OR_EQUAL`) under sustained serial traffic, not something the application can cause or fix
from user space. Driver version 3.9.x is the one most often reported with this bug.

**Confirmed fix on this bench:** updating to driver version 4.0 from
[WCH's own CH341SER download page](https://www.wch-ic.com/downloads/CH341SER_ZIP.html) stopped the restarts, tested
on the actual hardware. If you are on 3.9.x, update to 4.0 (or newer) from that page rather than rolling back.

To confirm the bug on your machine before updating, open Event Viewer → Windows Logs → System and look for a
"BugCheck" event from `Microsoft-Windows-WER-SystemErrorReporting` naming `CH341S64.SYS`. If found:

1. Check the installed driver version: Device Manager → Ports (COM & LPT) → the CH340 device → Properties →
   Driver → Driver Details. Update it from WCH's page above. If 4.0 (or newer) does not help, try rolling back to
   an older build instead (3.5, or anything 2019-dated).
   - [SparkFun: How to Install CH340 Drivers](https://learn.sparkfun.com/tutorials/how-to-install-ch340-drivers/all#drivers-if-you-need-them)
     (has links to older driver packages, for the rollback case)
2. Also worth doing regardless of version: Device Manager → the CH340 device → Properties → Power Management →
   uncheck "Allow the computer to turn off this device to save power" (do the same for the USB Root Hub it is on).

## 9. Where things are

| I want to... | Look at |
|---|---|
| install, build or test the project, or see how CI and releases work | `docs/install.md` |
| change a default (load cell, limits, units) | `firmware/ThrustBench/src/config/Defaults.h`, `app/crates/tb-core/src/config/defaults.json` |
| add a sensor | `firmware/ThrustBench/src/sensors/Sensor.h`, `docs/protocol.md`, `docs/pending/` |
| understand a safety rule | `docs/safety.md` |
| buy or check parts | `docs/bom.md` |
| route the cables | `docs/cable-management.md` |
| calibrate | `docs/calibration.md` |
| add a language | `app/src/i18n/` |
| see what is planned | `docs/pending/README.md`, or [Future work](#3-future-work) above |
| build the bench | `docs/assembly.md`, `hardware/cad/` |
| read the full manual (Spanish) | `docs/manual/` |
| regenerate a figure | `docs/images/src/README.md` |
| the computer restarts while the bench runs (not just the app) | Troubleshooting above |

Recordings are saved to `Documents/ThrustBench/<date>_<time>_<motor>_<propeller>/` as `data.csv`,
`session.json` and `setup.json`. The folder can be changed in Settings.

## 10. License

MIT, see `LICENSE`. Dependencies are checked in `THIRD-PARTY-LICENSES.md`; the one case worth knowing
about is that `serialport` and a few of Tauri's own dependencies are MPL-2.0 (file-level copyleft, fine
to depend on as-is, see that file for what it would mean to modify one of them directly).
