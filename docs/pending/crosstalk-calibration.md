# Cross-talk check and correction

**Goal.** Measure thrust/torque coupling during the base calibration and optionally correct it. Target version: 1.3.
Theory and thresholds: `docs/calibration.md`, "Cross-talk".

**Capture (wizard).** While capturing points for one channel, also average the other channel over the same window
(raw counts converted with its current calibration). Store per point: applied reference, reading of the calibrated
channel, reading of the other channel.

**Fit.** After the scale fit, fit a line through (applied reference, other-channel reading):

- thrust calibration → `c_QT` (N·m per N), slope of torque reading against applied thrust;
- torque calibration → `c_TQ` (N per N·m), slope of thrust reading against applied torque.

Report each as % of the other channel's full scale (`c_QT · T_FS / Q_FS`, `c_TQ · Q_FS / T_FS`, full scales from the
cell profiles and the arm) and classify: below 0.5 % negligible; 0.5 to 2 % correctable; above 2 % "mechanical
problem, inspect before correcting".

**Store.** `crosstalk: { c_qt, c_tq, date, thrust_cal_date, torque_cal_date, enabled }` in settings and in every
`session.json`. Invalidate (keep but mark stale) when either channel is recalibrated without a new cross-talk fit.

**Correct.** Optional, off by default, toggle in Device ("Cross-talk correction"). Applied on the PC after the
per-channel conversion:

```
T = (T_m − c_TQ · Q_m) / (1 − c_TQ · c_QT)
Q = (Q_m − c_QT · T_m) / (1 − c_TQ · c_QT)
```

Raw counts in the CSV are unchanged; `session.json` says whether the correction was applied, so the Python package
can apply or undo it (`Recording.decoupled()`).

**Acceptance.** Unit tests with synthetic coupled data recover the coefficients and the true values; the simulator
gains an optional coupling setting to exercise the wizard; Annex C of the manual has fields for both coefficients.
