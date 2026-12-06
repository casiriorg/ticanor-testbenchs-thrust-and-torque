# Manual calibration (2026-11-21 03:42)

Second documentation pass, focused on calibration and on making the manual readable by someone outside the project.

- **Torque cell positions**: the head takes the torque cell on the upper or the lower face of the pivot (B); each
  face measures one rotation direction, because the M4 rod only pushes. Documented in the manual (7.7), in
  `docs/assembly.md` ("Load cell orientation") and `docs/calibration.md`, with a front-view convention (propeller
  side, looking toward the boom) and a table: upper face, clockwise reaction, mass on the right (boom side); lower
  face, counter-clockwise reaction, mass on the left (rod side). New figure `cad_torque_config.png`; the head
  renders now show the upper cell, as on the reference build.
- **Calibration, tare and check**: base calibration without motor and propeller (scale does not depend on the
  mounted mass), quick check with one known mass plus tare with the final set-up each session, and a table of
  events that require each one. Covers rod contact at rest and a small preload when the rod lifts off. The torque
  lever is fixed with the M3 screws that join D to C, so it can stay on with the motor mounted.
- **Thrust calibration**: string tied to a lug on D, pulling the same way thrust does in operation
  (`dg_cal_empuje.png`); propeller mounting for a wake that blows away from the structure.
- **Context cleanup**: removed project-specific details that confuse an outside reader (a particular city's gravity,
  a 20 kg scale, specific drones and motors in examples and screenshots). The reference scale is now "at least
  10 kg, 1 g resolution"; local gravity comes from a formula.
- **Manual v1.1** (`docs/manual/`): internal links everywhere (concepts link to their definition, procedures read
  "(ver 10.7 Tarar)"), a reading-route table, glossary with section numbers, 59 pages.
- No code changes in this pass.
