# Export compatible with Tyto Robotics / RCbenchmark data

**Goal.** Compare Ticanor results with published tests in the Tyto Robotics motor and propeller database and with
files from RCbenchmark software, by exporting and importing their column layout. Target version: 1.3.

**Scope note.** Uploading to the Tyto database is done from Tyto's own software and stands; this feature does not
upload. It makes Ticanor data readable by the same tools and spreadsheets, and lets Ticanor overlay a downloaded or
shared RCbenchmark CSV in Comparison.

## Export (Recordings → Export → "Tyto/RCbenchmark CSV")

Two variants:

1. **Steady-state table** (default): one row per measurement window of the profile (or per detected step in older
   recordings), with the window mean.
2. **Continuous**: one row per sample row of `data.csv`, same columns.

Columns, in this order and with these headers (RCbenchmark style; confirm the exact strings against a real
RCbenchmark CSV before release and keep them in `defaults.json` → `export_profiles.tyto`, not in code):

| Header | Source |
|---|---|
| `Time (s)` | window centre or `t_s` |
| `ESC signal (µs)` | pulse width from the throttle and the device pulse limits |
| `Throttle (%)` | commanded throttle (extra column, kept last if the reference layout has no such column) |
| `Torque (N·m)` | torque channel (with cross-talk correction if enabled) |
| `Thrust (kgf)` | thrust channel / 9.80665 (always standard gravity, as kgf is defined) |
| `Voltage (V)` | PM03D |
| `Current (A)` | PM03D |
| `Motor Optical Speed (RPM)` | infrared sensor |
| `Electrical Power (W)` | V · I |
| `Mechanical Power (W)` | Q · ω |
| `Motor Efficiency (%)` | mechanical / electrical × 100 |
| `Propeller Mech. Efficiency (gf/W)` | thrust (gf) / mechanical power |
| `Overall Efficiency (gf/W)` | thrust (gf) / electrical power |

Missing sources leave the column empty (not zero). A sidecar `<name>_tyto_meta.txt` lists motor, propeller, ESC,
battery, air temperature, altitude, air density used, torque cell position and calibration dates from `setup.json`
and `session.json`, since the database asks for motor, propeller and ESC when a test is added.

## Import (Comparison → "Add external CSV…")

Read an RCbenchmark-style CSV (header names from the same mapping, unit detection for kgf/gf/N and N·m), and draw it
as an extra, read-only series in the comparison charts (thrust and torque against throttle or ESC signal, efficiency
against thrust). Label it with the file name and "external".

## Python

`thrustbench_analysis.export_tyto(rec, path, variant="steady")` and `read_rcbenchmark_csv(path)` with the same
mapping, so notebooks and the app agree.

**Acceptance.** Round trip: export a demo recording, import it back, curves match. A sample RCbenchmark file (from a
public test page or user-supplied) imports with correct units.
