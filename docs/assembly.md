# Building the bench (BP1 head)

How to build the thrust and torque bench from the CAD in `hardware/cad/`. The full Spanish manual, with the theory,
calibration and operation chapters, is in `docs/manual/`.

<p align="center"><img src="images/cad_head_iso.png" width="720" alt="Measurement head, assembled"></p>

## Concept

The motor axis is horizontal and parallel to a 2020 boom. Two 10 kg bar load cells measure the two loads along
separate paths:

- **Thrust**: motor → D (motor adapter) → C (coupler) → shaft → two bearings in B (pivot) → free end of the thrust
  cell, whose fixed end is clamped to the boom by A (arm coupler).
- **Torque**: the shaft turns freely in its bearings, so the stator reaction torque turns C. An M4 screw (the
  transmission rod) in C, 30.5 mm from the axis, bears on the free end of the torque cell, which is bolted to B.
  The cell sees F = Q / r. Because the torque cell rides on the pivot, thrust does not load it.

<p align="center">
  <img src="images/cad_loadpath_top.png" width="430" alt="Thrust load path">
  <img src="images/cad_loadpath_end.png" width="390" alt="Torque load path">
</p>

## Parts

| Part | Size (mm) | Notes |
|---|---|---|
| A. Arm Coupler | 28 × 49.6 × 45 | Sleeve on the boom end (M5 into the profile bore, side screws into T-nuts). Holds the thrust cell's fixed end (2 × M4). |
| B. Pivot | 46 × 70.8 × 29.8 | On the thrust cell's free end (2 × M4). Two bearing seats; torque cell bolted on either side (2 × M4). |
| C. Motor-Transmission Coupler | 12.2 × 85.5 × 30 | C-frame on the shaft (M2 set screw). Inserts for D and for the rod. |
| D. Rig | 50 × 85.5 × 7 | Motor adapter: Ø44 clearance, X slots for motor patterns, MPU6050 on its inner face behind the motor. |
| Bearings | 3.175 × 6.35 × 2.78 | 1/8 × 1/4 × 7/64 in (R144 or equivalent), 2 pieces. |
| Shaft | Ø3.175 × ~25 | 1/8 in steel, with a small flat for the set screw. |
| Load cells | 12.7 × 12.7 × 75 | 10 kg bar cells (CAD uses the 75 mm model; some 10 kg cells are 80 mm with M5, check yours). |

Printable files: `hardware/cad/print/*.stl` (exported from the STEP in assembly orientation; orient them in the
slicer). Source: Onshape document "BP1. Testbed Rig Parts".

<p align="center"><img src="images/cad_head_exploded.png" width="820" alt="Exploded head"></p>

### Threaded inserts (all in C)

| Insert | Qty | Hole in CAD | Use |
|---|---|---|---|
| M2 × 4 (M2H4) | 1 | Ø2.85, radial to the shaft | Set screw that locks C to the shaft |
| M3 × 6 (M3H6) | 4 | Ø3.9, arm ends | D to C with M3 screws |
| M4 × 10 (M4H10) | 2 | Ø5.15, parallel to the axis, 30.5 mm each side | Transmission rod (M4 screw + lock nut), one per mounting side |

<p align="center"><img src="images/cad_coupler_detail.png" width="820" alt="Coupler inserts"></p>

Check the hole sizes against your insert supplier before installing, iron at 220 to 250 °C for ASA, press square and
flush. Do not use liquid threadlocker on printed parts (it can craze ASA); use nylon-insert nuts.

### Printing (ASA)

Nozzle 245 to 260 °C, bed 95 to 105 °C, enclosed printer, 0.2 mm layers, 5+ perimeters, 6 top and bottom layers,
50 to 60 % gyroid. Keep the main loads parallel to the layers; print C flat with the C profile on the bed. Ream
through holes to 3.2 and 4.2 mm and fit the bearing seats.

## Frame

Cross base, one column, one diagonal brace and the boom, all 2020. Clamp or weigh the base down. Place the bench so
the propeller disc is past the table edge and at least one diameter away from any surface, especially downstream.
Let the propeller blow air away from the structure; the thrust then pushes the motor toward the boom.

<p align="center"><img src="images/cad_bench_full.png" width="720" alt="Bench render"></p>

## Head assembly

1. Slide A over the boom end and fix it.
2. Bolt the thrust cell's fixed end to A. Its arrow points the way thrust will load the head in operation. Nothing
   may touch the cell's middle (the gauges).
3. Bolt B to the thrust cell's free end; B must not rub on A or the boom.
4. Press the bearings into B, pass the shaft, remove axial play (collar, shim washers or press fit).
5. Bolt the torque cell to the upper or lower face of B, depending on the rotation direction to measure (next section).
6. Put C on the shaft and tighten the M2 set screw on the flat. C must turn smoothly.
7. Screw the M4 rod into the M4 insert next to the torque cell's free end (away from the boom), set its length so it
   runs under an upper cell, or over a lower one, at the height of its mounting holes, lock it with the nut.
8. Mount the motor on D with screws that cannot reach the windings. Fix the MPU6050 rigidly on D's inner face,
   Z axis parallel to the motor axis (no foam tape).
9. Fix D to C with 4 × M3.
10. With the rod clear of the cell, C + D + motor turn freely; with the rod touching, only the cell holds them.

### Load cell orientation

Use the **front view** for every left/right and rotation statement: standing on the propeller side, looking at the
motor toward the boom. In the reference build the rod is left of the motor axis and the boom right of it.

**Thrust cell.** Its arrow points the way thrust loads the head. Recommended: wake blowing away from the structure,
so thrust pushes the motor toward the boom. With the motor base against D and the prop nut outward, that means the
propeller mounted upside down plus either the opposite-hand propeller (CW for CCW or the reverse) or the motor
direction reversed by swapping two phases. With the propeller in its usual orientation the wake blows onto the head
and the frame and reduces the reading; note it in the test set-up.

**Torque cell: upper or lower face of B.** The rod sits level with the motor axis, on the side away from the boom,
and only transmits force by pushing. A cell on the **upper** face is pushed up and measures a clockwise reaction
torque (counter-clockwise propeller); a cell on the **lower** face is pushed down and measures a counter-clockwise
reaction (clockwise propeller). The reference build uses the upper face; the CAD model shows the lower one. To test
a propeller turning the other way, move the cell to the other face, check the direction and recalibrate torque.

<p align="center"><img src="images/cad_torque_config.png" width="760" alt="Upper and lower torque cell"></p>

**Check the direction** (battery disconnected, app connected): turn C + D + motor gently against the propeller's
rotation, i.e. in the reaction direction. The torque reading must rise at once; turning the other way lifts the rod
off and the reading returns to rest. If not, the cell is on the wrong face. If it rises with a negative sign, tick
Inverted or let the calibration detect it.

In Device, type **30.5** in the torque arm field next to "Apply nominal values" before applying the nominal values
of the torque cell, then run the base calibration without motor and propeller (`docs/calibration.md`).

## Interface board

The Nano, the connectors and the few passives sit on an interface board: a stripboard in the reference build (the
same circuit is planned as a PCB). Schematic and pin map: `docs/hardware.md`; parts: `docs/bom.md`.

1. Solder the two 1 × 15 female headers for the Nano and **cut the strips between its two rows**; otherwise facing
   pins are shorted.
2. Fit the JST XH headers (J1, J4, J5, J6, J7, J9) along the long edges, with pin 1 (GND) on the same side for all,
   and the servo headers J8 and J10 and the KK254 headers JP1 and JP2 for the stop button.
3. Fit R1/R3 (220 Ω) in series between D9/D10 and JP1/JP2, and R2/R4 (10 kΩ) from the ESC signal node to GND.
4. Fit C1 and C2 next to J1, C3 and C4 next to J4, between 5 V and GND (electrolytic negative to GND).
5. Leave J7 pin 2 unconnected (PM03D 5.2 V must never reach the board).
6. Before inserting the Nano: check continuity of every connector pin to its Nano pin, and that 5 V and GND are not
   shorted. Label each connector and its pin 1.
7. Wire the stop button: one NC contact to JP1, the other to JP2. With the button released, JP1 and JP2 must read
   short circuit; pressed, open.

## Wiring

<p align="center"><img src="images/dg_conexiones.png" width="820" alt="Wiring diagram"></p>

Pins as in `docs/hardware.md`. Cables that cross from the moving assembly (motor phases, MPU6050, torque cell) to the
frame must not pull on it. Route them as described in [`cable-management.md`](cable-management.md) and run the cable
test there before every session in which the wiring changed.

## Propeller cage

Build it before running with a propeller at more than low throttle: PVC frame and steel hexagonal mesh around the
propeller plane, fixed to the base and never touching the moving assembly. Design and dimensions:
`docs/pending/cage.md`.

## Checks before the first run

| Check | Pass |
|---|---|
| Frame fixed | Does not move when the head is pushed by hand |
| Disc clearance | One diameter free around and downstream; disc past the table edge |
| Cells free | Nothing touches the middle of either cell |
| C + D + motor | Turn freely, no noticeable axial play |
| Torque cell face | Matches the rotation direction to measure |
| Rod | Bears on the torque cell in the reaction direction (direction check done) |
| Torque arm | Measured and recorded (30.5 mm by design) |
| Cables | The cable test does not change the readings (`cable-management.md`) |
| Interface board | Continuity checked; J7 pin 2 open; no short between 5 V and GND |
| Electronics | App finds the board, shows thrust, torque, voltage and current (battery on), RPM and acceleration |
| Stop button | Released: JP1 and JP2 closed. Pressed: open (multimeter, battery disconnected) |
| Sample rate | About 80 Hz per cell in a 10 s recording |
| Cage | Installed, clear of the moving assembly, disc inside its protected band |

Then follow `docs/pending/hardware-validation.md` in order, without a propeller until its step 6, and read
`docs/safety.md`.

<p align="center">
  <img src="images/photo_head_top.jpg" width="820" alt="Reference build, head from above">
</p>
