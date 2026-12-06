# Throttle test profiles (PWM mode)

**Goal.** Drive tests from a planned throttle schedule instead of the slider, without stressing the motor, the
propeller or the head. A profile is a sequence of levels joined by eased transitions, with pauses and linear ramps,
for ESC1 and optionally ESC2. It is edited in a modal, previewed in Monitor, validated against the safety ceilings
and played by the core. Target version: 1.3.

## Why

Jumping from 0 to 100 % (or even from 20 to 40 %) is a mechanical and thermal shock: the propeller sees a torque
step, the head and bearings take an impulse, the ESC and motor take a current spike and heat up without time to shed
it, and the load cells ring. A good test warms the system up in small steps, returns to zero to let it cool, and
changes level smoothly:

```
0 → 10 % (eased, 3 s) · hold 6 s · → 0 % (eased) · pause 5 s · 0 → 20 % (eased, 6 s) · hold 8 s · → 0 % · pause 8 s · ...
```

<p align="center"><img src="../images/dg_perfil_ejemplo.png" width="860" alt="Example profile"></p>

## Concepts

| Term | Definition |
|---|---|
| Profile | Named, ordered list of segments that starts and ends at 0 %, for ESC1 and optionally ESC2 |
| Segment | One of: transition, level, pause, ramp. Timing is shared by both outputs |
| Transition | Moves from the current value to a target (integer 0 to 100 %) over a duration, with an easing strength 0 to 100 % |
| Level | Holds the current value for a duration; can be flagged as a measurement window |
| Pause | Holds 0 % for a duration (cooling). Only valid when the current value is 0 %; the editor inserts a transition to 0 % first if needed |
| Ramp | Linear change to a target over a duration (a transition with easing 0, shown separately because tests use it on purpose) |
| Measurement window | Part of a level used for steady-state averages: the level minus its settling time (discard, default 2 s) |
| Soft slope limit | Profile-wide maximum rate of change (default 10 %/s), always below the safety rise limit |
| Active ceiling | `min(app max_throttle, device ThrottleMax)`, per output |

Values are integers 0 to 100 % in the UI and in the file (the core converts to the 0..1 fraction it uses today).
Durations have 0.1 s resolution, 0.5 s minimum, 3600 s maximum per segment.

## Easing

A transition from `a` to `b` over `T` seconds with strength `s` (0 to 100 %) uses a symmetric power ease in-out:

```
n = 1 + 3 · s / 100                         (s = 0 → n = 1, linear; s = 100 → n = 4)
u = t / T
e(u) = 0.5 · (2u)^n             for u < 0.5
e(u) = 1 − 0.5 · (2(1 − u))^n   for u ≥ 0.5
value(t) = a + (b − a) · e(u)
```

The slope is zero at both ends (no jerk into or out of a level) and peaks at the middle at `n · |b − a| / T`. So the
minimum duration that respects a slope limit `R` (%/s) is `T_min = n · |b − a| / R`. The editor shows each
transition's peak slope and refuses durations below `T_min` for the soft limit; it offers "fix" (set `T = T_min`
rounded up to 0.5 s). Ramps have constant slope `|b − a| / T`.

<p align="center"><img src="../images/dg_suavizado.png" width="760" alt="Easing family"></p>

## Validation (editor and core, same rules)

1. Every target ≤ active ceiling of its output (error: "Segment 7 asks for 65 % but the throttle limit is 60 %").
2. Every peak slope ≤ soft slope limit ≤ safety rise limit (`max_rise_per_s` and device `SlewPerSec`, the lower one).
3. Starts at 0 %; ends at 0 % (the editor offers to append a transition to 0 %).
4. No value change outside a transition or ramp (no jumps).
5. Pause only at 0 %; durations within range; at least one segment.
6. ESC2 targets only when ESC2 is enabled and the device reports a second output.

If a ceiling is lowered later, saved profiles that exceed it are shown as invalid and cannot run until edited.

## ESC2

`esc2_mode`: `off` (default), `same` (follows ESC1), `ratio` (ESC1 × k, k from 0 to 2, result rounded to integer and
clamped by the ESC2 ceiling and validated), `independent` (each transition and ramp carries its own `esc2_target`).
Arming and stop always act on both outputs.

## Monitor sub-panel

<p align="center"><img src="../images/dg_perfil_ui.png" width="900" alt="Profile panel and editor (concept)"></p>

A card **"Test profile"** in Monitor, next to the throttle controls:

- Profile name, a small chart of the plan (ESC1 solid, ESC2 dashed, active ceiling as a red dashed line, measurement
  windows outlined), and a summary: total duration, peak level, peak slope, ESC2 mode.
- Status chips: within ceiling, ends at 0 %, slope OK; or the first validation error.
- **Edit…** (or a click on the chart) opens the editor modal. **Run** is enabled only when armed in PWM mode and the
  profile is valid. **Abort** sets throttle to zero immediately.
- While running: a cursor over the chart, current segment (index, type, target), remaining time, "measurement window
  active" indicator. The slider is locked.

## Editor modal ("Configure test profile")

- Header: name; template picker; ESC2 mode (and k); soft slope limit; "end at 0 %" checkbox (on by default).
- Large preview chart, same drawing as the card, with the selected segment highlighted and slope violations in amber.
- Toolbar: add transition, level, pause, ramp; duplicate; delete; move up and down; undo; import and export JSON.
- Segment table, editable inline: #, type, ESC1 target %, ESC2 target % (when independent), duration s, easing %
  (transitions), measure (levels), discard s (levels), computed peak slope %/s.
- Validation list at the bottom; **Save** disabled while there are errors; **Cancel** asks if there are changes.

### Templates (generators that expand into ordinary, editable segments)

| Template | Parameters | Expands to |
|---|---|---|
| Staircase with return to zero (default) | start %, end %, step %, transition easing, hold s, pause s, discard s | 0→L1, hold, →0, pause, 0→L2, ... until end ≤ ceiling |
| Continuous staircase | start %, end %, step %, transition s, hold s | 0→L1, hold, →L2, hold, ..., →0 |
| Warm-up | top %, steps, hold s, pause s | Short low levels with long pauses before a test |
| Slow ramp up and down | top %, up s, hold s, down s | Linear ramps, for hysteresis |
| Eased step response | low %, high %, transition s | low, →high, hold, →low, hold, →0 (shortest transitions allowed by the slope limit) |
| Endurance hold | level %, duration min | One long measurement level with eased entry and exit |

The three current built-ins (Staircase 10 %, Slow ramp, Step response) are replaced by these templates; old saved
profiles are migrated (below).

## Playback (core)

- `services::bench` evaluates the profile at 50 Hz and sends the setpoint through the same path as the slider, so the
  supervisor's ceiling and rise limit and the firmware's still apply. If the supervisor ever has to clip the profile,
  log a `profile_rate_limited` event (it means the validation and the limits disagree).
- Start: armed, PWM mode, valid profile. Optional "start recording with the profile" (on by default). With a buzzer
  configured, a 3-beep countdown (3 s) before the first segment.
- Events written to the recording: `profile_start` (name, hash, full JSON in `session.json`), `segment_start` (index,
  type, targets), `measure_start` and `measure_end` (index, target), `profile_end` or `profile_abort` (cause).
- Abort on STOP, Abort, any alarm, link loss, dead-man or disarm: throttle to zero at once, no easing.
- The throttle curve (`analysis::curves`, Python `throttle_curve`) uses the measurement windows when present, instead
  of the "discard first 40 %" heuristic; the heuristic stays for old recordings.

## File format

Profiles live in `<data folder>/profiles/*.json` (one file per profile) and are embedded in `session.json` when run.

```json
{
  "schema": 2,
  "name": "Warm-up staircase 10 to 30 %",
  "description": "",
  "soft_slope_pct_s": 10,
  "end_at_zero": true,
  "esc2": { "mode": "ratio", "k": 0.5 },
  "segments": [
    { "kind": "transition", "target": 10, "duration_s": 3.0, "easing_pct": 60 },
    { "kind": "level", "duration_s": 6.0, "measure": true, "discard_s": 2.0 },
    { "kind": "transition", "target": 0, "duration_s": 3.0, "easing_pct": 60 },
    { "kind": "pause", "duration_s": 5.0 },
    { "kind": "ramp", "target": 0, "duration_s": 8.0 }
  ]
}
```

Schema 1 (today's `profile::Profile`, fractions with `hold` and `ramp`) is migrated on load: `ramp` → `ramp`
(fraction × 100, rounded), `hold` at the same value → `level`, `hold` at a new value → a transition of the minimum
duration allowed by the soft limit (easing 60 %) followed by a `level` of the remaining time. Migrated files are saved
as schema 2 only when the user saves.

## Where

- Core: extend `app/crates/tb-core/src/profile.rs` (schema 2, easing, validation, templates, migration, tests),
  `services/bench.rs` (playback, events), `analysis/curves.rs` (measurement windows).
- Tauri: list, load, save, delete, validate, run, abort profile commands in `controllers/actuator.rs`.
- UI: `components/ProfilePanel.tsx` (card), `components/ProfileEditor.tsx` (modal), shared chart component, i18n in
  `en.json` and `es.json` (Spanish labels as in the manual: «Perfil de prueba», «Configurar perfil de prueba»,
  «Transición», «Nivel», «Pausa», «Rampa», «Suavizado (%)», «Medir», «Descarte (s)», «Límite suave»).
- `mockBackend.ts` gets the same behaviour so the UI works in the browser.
- Python: `throttle_curve` reads `measure_start`/`measure_end` events.

## Acceptance

- Unit tests: easing values and peak slope; `T_min`; each validation rule; templates respect the ceiling and end at
  0 %; schema 1 migration; ESC2 modes.
- Simulator: running the default template produces events and a throttle trace that matches the plan within one
  tick, never exceeds the ceiling, never triggers `profile_rate_limited`.
- Abort and STOP drop to zero within one tick; the firmware sim confirms the pulse.
- UI: the card and the modal work in `npm run dev` with the mock backend; screenshots for the manual.
