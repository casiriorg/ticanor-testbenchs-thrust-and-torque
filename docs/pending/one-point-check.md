# Check point (one-point verification)

**Goal.** Make the session's quick check a function instead of reading Monitor by eye. Target version: 1.3.

**UI.** On each load-cell card in Monitor: **Check point…** opens a small dialog.

- Thrust: mass (g) and force ratio (default 1). Reference = m · g_local · ratio.
- Torque: mass (g) and lever arm L (mm, default from the calibration geometry). Reference = m · g_local · L.
- Average 3 s (same capture as calibration), show reading, reference, difference (absolute and %), noise, and
  **pass** or **fail** against `max(0.5 %, last base calibration non-linearity)`; tolerance editable in Settings.
- Refused while armed.

**Record.** An event `check_point` with channel, mass, geometry, reference, reading, difference, tolerance, result
and the calibration date it checks. Written into the running recording, or into a session log
(`<data folder>/logs/checks.csv`) when nothing is recording. The Device view shows the last check per channel.

**Acceptance.** Simulator: a known load produces the expected difference; events are written; refused while armed.
