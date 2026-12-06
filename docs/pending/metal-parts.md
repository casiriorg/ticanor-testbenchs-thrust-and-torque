# Metal head parts

**Goal.** Replace the ASA head parts with machined aluminium (6061 or similar), one at a time, so the bench keeps
working between steps.

**Why.** Printed parts creep under sustained load, soften as they approach their heat deflection temperature
(roughly 90 to 100 °C for ASA) and are less stiff, which lowers the head's resonance frequencies. Part C also
defines the torque lever arm, so its dimensional stability sets the torque scale.

**Order.**
1. **D (motor adapter).** Closest to the motor's heat and already laid out for screws; the X slots and the four M3
   holes to C can be kept as they are. Use M3 screws straight into C's inserts.
2. **C (coupler).** Replaces the inserts with tapped holes (M2 set screw, M3, M4 rod). Keep r = 30.5 mm or update
   `docs/hardware.md` and recalibrate.
3. **B (pivot).** Bearing seats reamed to a light press fit for the 1/4 in outer race.
4. **A (arm coupler).** Least critical: it only clamps to the boom.

**Each step.** Re-measure r if C changed, recalibrate both channels, repeat the cable test and the tap test
(resonance) from `hardware-validation.md`, and note the change in the test set-up notes.

**Acceptance.** Same or better calibration figures (R², non-linearity, hysteresis), zero drift after a 10 minute
hold at the highest test thrust no larger than with the ASA part.
