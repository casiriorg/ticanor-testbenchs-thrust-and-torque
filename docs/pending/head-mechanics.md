# Head mechanics follow-ups

Small mechanical items found while documenting the BP1 head.

- **Axial retention of the shaft.** Thrust reaches the pivot through the shaft and the two 1/8 in bearings. Remove
  axial play with a collar or shim washers, and check the bearings' axial rating before running more than about
  5 kgf; move to larger bearings if needed.
- **Two-way torque.** The M4 rod only pushes on the torque cell, so each rotation direction needs the rod or the
  cell on a specific side. A fork around the cell end, or a light preload, would measure both directions without
  re-assembly.
- **Cable path.** Rules and test are in `docs/cable-management.md`. Still to do: a printed clip on C that fixes the
  bundle next to the axis, and a printed anchor with strain relief on the boom.
- **Pivot friction and hysteresis.** Professional stands measure with no moving parts between motor and cells; the
  two bearings of B add friction that shows as torque hysteresis and a dead band at low torque. Quantify it during
  hardware validation (hysteresis of the torque calibration with and without the motor mounted; small-torque steps
  with a light lever). If it limits the results, evaluate a flexure pivot (thin spring-steel blades) instead of the
  bearings in a later head revision.
- **Default arm length.** The UI now proposes 30.5 mm for the torque cell's nominal values. The firmware's compiled
  nominal (`kTorqueArmMm = 40` in `Defaults.h`) should follow at the next firmware release, together with
  `defaults.json` if a matching entry is added there.
- **Clearances.** Measure how much the frame and table change the thrust reading (blockage, ground effect) and write
  the minimum distances into `docs/assembly.md`.
