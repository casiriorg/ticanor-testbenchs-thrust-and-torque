//! Scripted throttle test profiles (open loop), schema 2.
//!
//! A profile is a named, ordered list of segments that starts and ends at
//! 0 %, for ESC1 and optionally ESC2: `transition` (eased move to a target),
//! `level` (hold, optionally a measurement window), `pause` (hold at 0 %,
//! for cooling) and `ramp` (linear move, constant slope). Running the same
//! profile for every motor/propeller pair is what makes recordings
//! comparable. See `../../../docs/pending/throttle-profiles.md` for the
//! full specification this module implements.

use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};

pub const CURRENT_SCHEMA: u8 = 2;
const DEFAULT_SOFT_SLOPE_PCT_S: f64 = 10.0;
const MIN_SEGMENT_S: f64 = 0.5;
const MAX_SEGMENT_S: f64 = 3600.0;
const DEFAULT_EASING_PCT: u8 = 60;

/// How ESC2's throttle relates to ESC1's throughout a profile.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Esc2Mode {
    /// ESC2 is not driven by this profile.
    Off,
    /// ESC2 always mirrors ESC1.
    Same,
    /// ESC2 is always ESC1's target times `Esc2Config::k`.
    Ratio,
    /// Each `Transition`/`Ramp` segment sets its own `esc2_target`.
    Independent,
}

impl Default for Esc2Mode {
    fn default() -> Self {
        Esc2Mode::Off
    }
}

/// ESC2 behavior for a profile; only `k` is meaningful, and only in
/// `Esc2Mode::Ratio`.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Esc2Config {
    #[serde(default)]
    pub mode: Esc2Mode,
    /// ESC2 target as a multiple of ESC1's, used only in `Ratio` mode.
    #[serde(default = "default_k")]
    pub k: f64,
}

fn default_k() -> f64 {
    1.0
}

impl Default for Esc2Config {
    fn default() -> Self {
        Self { mode: Esc2Mode::Off, k: 1.0 }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Segment {
    /// Eased move to `target` (0 to 100 %) over `duration_s`.
    Transition {
        target: u8,
        duration_s: f64,
        #[serde(default = "default_easing")]
        easing_pct: u8,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        esc2_target: Option<u8>,
    },
    /// Holds the current value for `duration_s`.
    Level {
        duration_s: f64,
        #[serde(default)]
        measure: bool,
        #[serde(default = "default_discard")]
        discard_s: f64,
    },
    /// Holds at 0 % for `duration_s` (cooling). Only valid when already at 0 %.
    Pause { duration_s: f64 },
    /// Linear move to `target` over `duration_s` (constant slope).
    Ramp {
        target: u8,
        duration_s: f64,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        esc2_target: Option<u8>,
    },
}

fn default_easing() -> u8 {
    DEFAULT_EASING_PCT
}

fn default_discard() -> f64 {
    2.0
}

impl Segment {
    /// How long this segment lasts, regardless of its kind.
    pub fn duration_s(&self) -> f64 {
        match self {
            Segment::Transition { duration_s, .. }
            | Segment::Level { duration_s, .. }
            | Segment::Pause { duration_s }
            | Segment::Ramp { duration_s, .. } => *duration_s,
        }
    }

    /// The `kind` discriminant as it appears in serialized JSON, for display
    /// and for `ProfileTick::segment_kind`.
    pub fn kind_name(&self) -> &'static str {
        match self {
            Segment::Transition { .. } => "transition",
            Segment::Level { .. } => "level",
            Segment::Pause { .. } => "pause",
            Segment::Ramp { .. } => "ramp",
        }
    }

    /// ESC1 target at the end of this segment, as a fraction, or `None` if
    /// the segment holds the value it entered with (level, pause).
    fn esc1_target_fraction(&self) -> Option<f64> {
        match self {
            Segment::Transition { target, .. } | Segment::Ramp { target, .. } => Some(*target as f64 / 100.0),
            Segment::Level { .. } | Segment::Pause { .. } => None,
        }
    }

    fn esc2_target_fraction(&self) -> Option<f64> {
        match self {
            Segment::Transition { esc2_target, .. } | Segment::Ramp { esc2_target, .. } => esc2_target.map(|v| v as f64 / 100.0),
            Segment::Level { .. } | Segment::Pause { .. } => None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Profile {
    #[serde(default = "current_schema")]
    pub schema: u8,
    pub name: String,
    #[serde(default)]
    pub description: String,
    /// Profile-wide maximum rate of change, %/s. Always clamped by the
    /// safety rise limit at validation time, whichever is lower.
    #[serde(default = "default_soft_slope")]
    pub soft_slope_pct_s: f64,
    #[serde(default = "default_true")]
    pub end_at_zero: bool,
    #[serde(default)]
    pub esc2: Esc2Config,
    pub segments: Vec<Segment>,
}

fn current_schema() -> u8 {
    CURRENT_SCHEMA
}

fn default_soft_slope() -> f64 {
    DEFAULT_SOFT_SLOPE_PCT_S
}

fn default_true() -> bool {
    true
}

/// Result of evaluating a profile at one instant.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ProfileTick {
    /// ESC1 throttle fraction, 0..1.
    pub esc1: f64,
    /// ESC2 throttle fraction, `None` when `Esc2Mode::Off`.
    pub esc2: Option<f64>,
    /// Index into `Profile::segments` of the segment active at this instant.
    pub segment_index: usize,
    pub segment_kind: &'static str,
    /// True inside a `Level` segment's flagged measurement window, once past
    /// its `discard_s` settling time.
    pub measuring: bool,
}

/// ESC1/ESC2 fraction at each segment boundary (length `segments.len() + 1`),
/// and the matching time boundaries.
struct Resolved {
    bounds: Vec<f64>,
    v1: Vec<f64>,
    v2: Vec<f64>,
}

/// Symmetric power ease-in-out, zero slope at both ends.
fn ease(u: f64, n: f64) -> f64 {
    if u < 0.5 {
        0.5 * (2.0 * u).powf(n)
    } else {
        1.0 - 0.5 * (2.0 * (1.0 - u)).powf(n)
    }
}

fn easing_n(easing_pct: f64) -> f64 {
    1.0 + 3.0 * easing_pct / 100.0
}

/// Peak slope (%/s) of a transition moving `delta_pct` percentage points.
pub fn transition_peak_slope_pct_s(delta_pct: f64, duration_s: f64, easing_pct: f64) -> f64 {
    if duration_s <= 0.0 {
        return f64::INFINITY;
    }
    easing_n(easing_pct) * delta_pct.abs() / duration_s
}

/// Peak (constant) slope (%/s) of a ramp moving `delta_pct` percentage points.
pub fn ramp_peak_slope_pct_s(delta_pct: f64, duration_s: f64) -> f64 {
    if duration_s <= 0.0 {
        return f64::INFINITY;
    }
    delta_pct.abs() / duration_s
}

/// Minimum transition duration that respects a slope limit `limit_pct_s`.
pub fn t_min_s(delta_pct: f64, easing_pct: f64, limit_pct_s: f64) -> f64 {
    if limit_pct_s <= 0.0 {
        return f64::INFINITY;
    }
    easing_n(easing_pct) * delta_pct.abs() / limit_pct_s
}

/// Rounds up to the nearest 0.5 s, the file format's duration resolution.
pub fn round_up_half_second(t: f64) -> f64 {
    (t / 0.5).ceil() * 0.5
}

impl Profile {
    fn resolve(&self) -> Resolved {
        let mut bounds = vec![0.0];
        let mut v1 = vec![0.0];
        let mut v2 = vec![0.0];
        let mut t = 0.0;
        for seg in &self.segments {
            t += seg.duration_s();
            bounds.push(t);
            v1.push(seg.esc1_target_fraction().unwrap_or(*v1.last().unwrap()));
            v2.push(if self.esc2.mode == Esc2Mode::Independent {
                seg.esc2_target_fraction().unwrap_or(*v2.last().unwrap())
            } else {
                *v2.last().unwrap()
            });
        }
        Resolved { bounds, v1, v2 }
    }

    /// Sum of every segment's duration; when the profile does not run,
    /// stops early.
    pub fn total_duration(&self) -> f64 {
        self.segments.iter().map(Segment::duration_s).sum()
    }

    /// State at `elapsed` seconds, or `None` once the profile has finished.
    pub fn eval(&self, elapsed: f64) -> Option<ProfileTick> {
        let resolved = self.resolve();
        for (i, seg) in self.segments.iter().enumerate() {
            let start_t = resolved.bounds[i];
            let end_t = resolved.bounds[i + 1];
            if elapsed < end_t {
                let dt = seg.duration_s();
                let local = (elapsed - start_t).clamp(0.0, dt);
                let u = if dt > 0.0 { local / dt } else { 1.0 };
                let (start1, end1) = (resolved.v1[i], resolved.v1[i + 1]);
                let esc1 = match seg {
                    Segment::Transition { easing_pct, .. } => start1 + (end1 - start1) * ease(u, easing_n(*easing_pct as f64)),
                    Segment::Ramp { .. } => start1 + (end1 - start1) * u,
                    Segment::Level { .. } | Segment::Pause { .. } => start1,
                };
                let esc2 = match self.esc2.mode {
                    Esc2Mode::Off => None,
                    Esc2Mode::Same => Some(esc1),
                    Esc2Mode::Ratio => Some((esc1 * self.esc2.k).clamp(0.0, 1.0)),
                    Esc2Mode::Independent => {
                        let (start2, end2) = (resolved.v2[i], resolved.v2[i + 1]);
                        Some(match seg {
                            Segment::Transition { easing_pct, .. } => start2 + (end2 - start2) * ease(u, easing_n(*easing_pct as f64)),
                            Segment::Ramp { .. } => start2 + (end2 - start2) * u,
                            Segment::Level { .. } | Segment::Pause { .. } => start2,
                        })
                    }
                };
                let measuring = matches!(seg, Segment::Level { measure: true, discard_s, .. } if local >= *discard_s);
                return Some(ProfileTick { esc1, esc2, segment_index: i, segment_kind: seg.kind_name(), measuring });
            }
        }
        None
    }

    /// `(t0, t1, esc1_level_fraction)` of every flagged measurement window
    /// (a level's duration minus its settling/discard time).
    pub fn measurement_windows(&self) -> Vec<(f64, f64, f64)> {
        let resolved = self.resolve();
        let mut out = Vec::new();
        for (i, seg) in self.segments.iter().enumerate() {
            if let Segment::Level { measure: true, discard_s, duration_s } = seg {
                let start = resolved.bounds[i] + discard_s.min(*duration_s);
                let end = resolved.bounds[i + 1];
                if end > start {
                    out.push((start, end, resolved.v1[i + 1]));
                }
            }
        }
        out
    }

    /// Validates every rule in the spec. `max_throttle` and `max_rise_per_s`
    /// are the active safety limits (fractions 0..1 and 1/s); the same
    /// ceiling applies to both outputs, matching today's single-limit
    /// `SafetySupervisor` (there is no separate per-output device ceiling
    /// wired into the core yet).
    pub fn validate(&self, max_throttle: f64, max_rise_per_s: f64, esc2_available: bool) -> Result<()> {
        if self.segments.is_empty() {
            return Err(Error::Invalid("the profile has no segments".into()));
        }
        let ceiling_pct = max_throttle * 100.0;
        let limit_pct_s = self.soft_slope_pct_s.min(max_rise_per_s * 100.0);
        if self.esc2.mode != Esc2Mode::Off && !esc2_available {
            return Err(Error::Safety("ESC2 is not available on this device".into()));
        }
        if self.esc2.mode == Esc2Mode::Ratio && !(0.0..=2.0).contains(&self.esc2.k) {
            return Err(Error::Invalid("the ESC2 ratio must be between 0 and 2".into()));
        }

        fn check_target(n: usize, label: &str, target_pct: f64, ceiling_pct: f64) -> Result<()> {
            if !(0.0..=100.0).contains(&target_pct) {
                return Err(Error::Invalid(format!("segment {n}: {label} target must be between 0 and 100 %")));
            }
            if target_pct > ceiling_pct + 1e-9 {
                return Err(Error::Safety(format!("segment {n} asks for {target_pct:.0} % but the throttle limit is {ceiling_pct:.0} %")));
            }
            Ok(())
        }

        let (mut current1, mut current2) = (0.0_f64, 0.0_f64);
        for (i, seg) in self.segments.iter().enumerate() {
            let n = i + 1;
            let dur = seg.duration_s();
            if !(dur >= MIN_SEGMENT_S - 1e-9 && dur <= MAX_SEGMENT_S + 1e-9) {
                return Err(Error::Invalid(format!("segment {n}: duration must be between {MIN_SEGMENT_S} and {MAX_SEGMENT_S} s")));
            }
            match seg {
                Segment::Pause { .. } => {
                    if current1.abs() > 1e-6 || current2.abs() > 1e-6 {
                        return Err(Error::Invalid(format!("segment {n}: a pause is only valid at 0 %")));
                    }
                }
                Segment::Level { .. } => {}
                Segment::Transition { target, easing_pct, esc2_target, .. } => {
                    let target_pct = *target as f64;
                    check_target(n, "ESC1", target_pct, ceiling_pct)?;
                    let peak = transition_peak_slope_pct_s((target_pct - current1).abs(), dur, *easing_pct as f64);
                    if peak > limit_pct_s + 1e-6 {
                        return Err(Error::Safety(format!("segment {n}: peak slope {peak:.1} %/s exceeds the limit of {limit_pct_s:.1} %/s")));
                    }
                    check_esc2(self, n, "transition", target_pct, *esc2_target, dur, Some(*easing_pct as f64), ceiling_pct, limit_pct_s, &mut current2)?;
                    current1 = target_pct;
                }
                Segment::Ramp { target, esc2_target, .. } => {
                    let target_pct = *target as f64;
                    check_target(n, "ESC1", target_pct, ceiling_pct)?;
                    let peak = ramp_peak_slope_pct_s((target_pct - current1).abs(), dur);
                    if peak > limit_pct_s + 1e-6 {
                        return Err(Error::Safety(format!("segment {n}: peak slope {peak:.1} %/s exceeds the limit of {limit_pct_s:.1} %/s")));
                    }
                    check_esc2(self, n, "ramp", target_pct, *esc2_target, dur, None, ceiling_pct, limit_pct_s, &mut current2)?;
                    current1 = target_pct;
                }
            }
        }
        if self.end_at_zero && (current1.abs() > 1e-6 || current2.abs() > 1e-6) {
            return Err(Error::Invalid("the profile must end at 0 %".into()));
        }
        Ok(())
    }

    /// Ready-made profiles offered by the editor's template picker. All of
    /// them end at zero. Each expands with its documented default
    /// parameters into ordinary segments the operator can then edit; there
    /// is no separate parameter sub-dialog in this version.
    pub fn templates(max_throttle: f64) -> Vec<Profile> {
        let top = ((max_throttle * 100.0).floor() as u8).min(100);
        vec![
            template_staircase_return(10, top, 10, DEFAULT_EASING_PCT, 4.0, 5.0, 2.0),
            template_continuous_staircase(10, top, 10, 2.0, 4.0),
            template_warm_up(top.min(30), 3, 3.0, 8.0),
            template_slow_ramp(top, 20.0, 2.0, 10.0),
            template_eased_step_response(top.min(20), top.min(50), None),
            template_endurance_hold(top.min(50), 2.0),
        ]
    }
}

#[allow(clippy::too_many_arguments)]
fn check_esc2(
    profile: &Profile,
    n: usize,
    label: &str,
    target1_pct: f64,
    esc2_target: Option<u8>,
    duration_s: f64,
    easing_pct: Option<f64>,
    ceiling_pct: f64,
    limit_pct_s: f64,
    current2: &mut f64,
) -> Result<()> {
    match profile.esc2.mode {
        Esc2Mode::Off => {
            if esc2_target.is_some() {
                return Err(Error::Invalid(format!("segment {n}: esc2_target needs ESC2 enabled")));
            }
        }
        Esc2Mode::Same => {
            if esc2_target.is_some() {
                return Err(Error::Invalid(format!("segment {n}: esc2_target is only used in independent mode")));
            }
        }
        Esc2Mode::Ratio => {
            if esc2_target.is_some() {
                return Err(Error::Invalid(format!("segment {n}: esc2_target is only used in independent mode")));
            }
            let t2 = (target1_pct * profile.esc2.k).round().clamp(0.0, 100.0);
            if t2 > ceiling_pct + 1e-9 {
                return Err(Error::Safety(format!("segment {n}: ESC2 asks for {t2:.0} % but the throttle limit is {ceiling_pct:.0} %")));
            }
        }
        Esc2Mode::Independent => {
            let t2 = esc2_target.ok_or_else(|| Error::Invalid(format!("segment {n}: independent ESC2 needs its own target")))? as f64;
            if t2 > ceiling_pct + 1e-9 {
                return Err(Error::Safety(format!("segment {n}: ESC2 asks for {t2:.0} % but the throttle limit is {ceiling_pct:.0} %")));
            }
            let delta2 = (t2 - *current2).abs();
            let peak2 = match easing_pct {
                Some(easing_pct) => transition_peak_slope_pct_s(delta2, duration_s, easing_pct),
                None => ramp_peak_slope_pct_s(delta2, duration_s),
            };
            if peak2 > limit_pct_s + 1e-6 {
                return Err(Error::Safety(format!("segment {n}: ESC2 peak slope {peak2:.1} %/s exceeds the limit of {limit_pct_s:.1} %/s ({label})")));
            }
            *current2 = t2;
        }
    }
    Ok(())
}

fn eased_transition(from_pct: f64, to_pct: f64, easing_pct: u8, soft_limit_pct_s: f64) -> Segment {
    let duration_s = round_up_half_second(t_min_s((to_pct - from_pct).abs(), easing_pct as f64, soft_limit_pct_s)).max(MIN_SEGMENT_S);
    Segment::Transition { target: to_pct.round().clamp(0.0, 100.0) as u8, duration_s, easing_pct, esc2_target: None }
}

/// Staircase with return to zero (the default template): holds every level
/// for `hold_s`, returning to 0 % and pausing `pause_s` between levels.
pub fn template_staircase_return(start_pct: u8, end_pct: u8, step_pct: u8, easing_pct: u8, hold_s: f64, pause_s: f64, discard_s: f64) -> Profile {
    let mut segments = Vec::new();
    let mut level = start_pct;
    let mut first = true;
    while level <= end_pct && step_pct > 0 {
        if !first {
            segments.push(Segment::Pause { duration_s: pause_s });
        }
        first = false;
        segments.push(eased_transition(0.0, level as f64, easing_pct, DEFAULT_SOFT_SLOPE_PCT_S));
        segments.push(Segment::Level { duration_s: hold_s, measure: true, discard_s });
        segments.push(eased_transition(level as f64, 0.0, easing_pct, DEFAULT_SOFT_SLOPE_PCT_S));
        if level == end_pct {
            break;
        }
        level = level.saturating_add(step_pct);
    }
    Profile {
        schema: CURRENT_SCHEMA,
        name: "Staircase with return to zero".into(),
        description: "Holds each level, cools back to 0 % between steps. Best for thrust-versus-throttle curves without heat build-up.".into(),
        soft_slope_pct_s: DEFAULT_SOFT_SLOPE_PCT_S,
        end_at_zero: true,
        esc2: Esc2Config::default(),
        segments,
    }
}

/// Continuous staircase: one level after another, no return to zero between
/// steps, only at the very end.
pub fn template_continuous_staircase(start_pct: u8, end_pct: u8, step_pct: u8, transition_s: f64, hold_s: f64) -> Profile {
    // `transition_s` is a minimum: a step whose own slope would exceed the
    // default soft limit gets the longer, safe duration instead.
    let safe_duration = |from: f64, to: f64| transition_s.max(round_up_half_second(t_min_s((to - from).abs(), DEFAULT_EASING_PCT as f64, DEFAULT_SOFT_SLOPE_PCT_S)));
    let mut segments = Vec::new();
    let mut previous = 0.0;
    let mut level = start_pct;
    loop {
        segments.push(Segment::Transition { target: level, duration_s: safe_duration(previous, level as f64), easing_pct: DEFAULT_EASING_PCT, esc2_target: None });
        segments.push(Segment::Level { duration_s: hold_s, measure: true, discard_s: 2.0 });
        previous = level as f64;
        if level >= end_pct || step_pct == 0 {
            break;
        }
        level = level.saturating_add(step_pct).min(end_pct);
    }
    segments.push(Segment::Transition { target: 0, duration_s: safe_duration(previous, 0.0), easing_pct: DEFAULT_EASING_PCT, esc2_target: None });
    Profile {
        schema: CURRENT_SCHEMA,
        name: "Continuous staircase".into(),
        description: "One level after another with no cool-down between steps. Faster than the staircase with return to zero, but heats up more.".into(),
        soft_slope_pct_s: DEFAULT_SOFT_SLOPE_PCT_S,
        end_at_zero: true,
        esc2: Esc2Config::default(),
        segments,
    }
}

/// Warm-up: a few short, low levels with long pauses, before a real test.
pub fn template_warm_up(top_pct: u8, steps: u8, hold_s: f64, pause_s: f64) -> Profile {
    let mut segments = Vec::new();
    let steps = steps.max(1);
    for i in 1..=steps {
        if i > 1 {
            segments.push(Segment::Pause { duration_s: pause_s });
        }
        let level = (top_pct as f64 * i as f64 / steps as f64).round();
        segments.push(eased_transition(0.0, level, DEFAULT_EASING_PCT, DEFAULT_SOFT_SLOPE_PCT_S));
        segments.push(Segment::Level { duration_s: hold_s, measure: false, discard_s: 2.0 });
        segments.push(eased_transition(level, 0.0, DEFAULT_EASING_PCT, DEFAULT_SOFT_SLOPE_PCT_S));
    }
    Profile {
        schema: CURRENT_SCHEMA,
        name: "Warm-up".into(),
        description: "Short low levels with long pauses to bring the motor and bearings up to temperature before a test.".into(),
        soft_slope_pct_s: DEFAULT_SOFT_SLOPE_PCT_S,
        end_at_zero: true,
        esc2: Esc2Config::default(),
        segments,
    }
}

/// Slow ramp up and down: linear ramps, for hysteresis and resonances.
pub fn template_slow_ramp(top_pct: u8, up_s: f64, hold_s: f64, down_s: f64) -> Profile {
    let segments = vec![
        Segment::Ramp { target: top_pct, duration_s: up_s, esc2_target: None },
        Segment::Level { duration_s: hold_s, measure: true, discard_s: 2.0 },
        Segment::Ramp { target: 0, duration_s: down_s, esc2_target: None },
    ];
    Profile {
        schema: CURRENT_SCHEMA,
        name: "Slow ramp up and down".into(),
        description: "Linear ramp to the top level and back. Shows hysteresis and resonances.".into(),
        soft_slope_pct_s: DEFAULT_SOFT_SLOPE_PCT_S,
        end_at_zero: true,
        esc2: Esc2Config::default(),
        segments,
    }
}

/// Eased step response: jumps between two levels with the shortest
/// transitions the slope limit allows, to measure how fast the system
/// responds. `transition_s` overrides the computed minimum when given.
pub fn template_eased_step_response(low_pct: u8, high_pct: u8, transition_s: Option<f64>) -> Profile {
    const EASING: u8 = 30;
    const HOLD_S: f64 = 3.0;
    let dur = |from: f64, to: f64| transition_s.unwrap_or_else(|| round_up_half_second(t_min_s((to - from).abs(), EASING as f64, DEFAULT_SOFT_SLOPE_PCT_S)).max(MIN_SEGMENT_S));
    let (low, high) = (low_pct as f64, high_pct as f64);
    let segments = vec![
        Segment::Transition { target: low_pct, duration_s: dur(0.0, low), easing_pct: EASING, esc2_target: None },
        Segment::Level { duration_s: HOLD_S, measure: true, discard_s: 1.0 },
        Segment::Transition { target: high_pct, duration_s: dur(low, high), easing_pct: EASING, esc2_target: None },
        Segment::Level { duration_s: HOLD_S, measure: true, discard_s: 1.0 },
        Segment::Transition { target: low_pct, duration_s: dur(high, low), easing_pct: EASING, esc2_target: None },
        Segment::Level { duration_s: HOLD_S, measure: true, discard_s: 1.0 },
        Segment::Transition { target: 0, duration_s: dur(low, 0.0), easing_pct: EASING, esc2_target: None },
    ];
    Profile {
        schema: CURRENT_SCHEMA,
        name: "Eased step response".into(),
        description: "Jumps between two levels with the shortest transitions the slope limit allows, to measure how fast the motor and propeller respond.".into(),
        soft_slope_pct_s: DEFAULT_SOFT_SLOPE_PCT_S,
        end_at_zero: true,
        esc2: Esc2Config::default(),
        segments,
    }
}

/// Endurance hold: one long measurement level with eased entry and exit.
pub fn template_endurance_hold(level_pct: u8, duration_min: f64) -> Profile {
    let segments = vec![
        eased_transition(0.0, level_pct as f64, DEFAULT_EASING_PCT, DEFAULT_SOFT_SLOPE_PCT_S),
        Segment::Level { duration_s: (duration_min * 60.0).max(MIN_SEGMENT_S), measure: true, discard_s: 2.0 },
        eased_transition(level_pct as f64, 0.0, DEFAULT_EASING_PCT, DEFAULT_SOFT_SLOPE_PCT_S),
    ];
    Profile {
        schema: CURRENT_SCHEMA,
        name: "Endurance hold".into(),
        description: "One long level, eased in and out, to see drift and heating over time.".into(),
        soft_slope_pct_s: DEFAULT_SOFT_SLOPE_PCT_S,
        end_at_zero: true,
        esc2: Esc2Config::default(),
        segments,
    }
}

// --------------------------------------------------------- schema 1 import

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
enum LegacyStepKind {
    Hold,
    Ramp,
}

#[derive(Debug, Clone, Deserialize)]
struct LegacyStep {
    kind: LegacyStepKind,
    target: f64,
    duration_s: f64,
}

#[derive(Debug, Clone, Deserialize)]
struct LegacyProfile {
    name: String,
    #[serde(default)]
    description: String,
    steps: Vec<LegacyStep>,
}

impl LegacyProfile {
    /// `ramp` stays `ramp`; `hold` at the already-current value becomes a
    /// plain `level`; `hold` at a new value becomes a minimum-duration
    /// eased transition (60 % easing) followed by a `level` for whatever
    /// time remains.
    fn migrate(self) -> Profile {
        let soft_slope_pct_s = DEFAULT_SOFT_SLOPE_PCT_S;
        let mut segments = Vec::new();
        let mut previous = 0.0_f64;
        for step in self.steps {
            match step.kind {
                LegacyStepKind::Ramp => {
                    segments.push(Segment::Ramp { target: (step.target * 100.0).round().clamp(0.0, 100.0) as u8, duration_s: step.duration_s, esc2_target: None });
                    previous = step.target;
                }
                LegacyStepKind::Hold => {
                    if (step.target - previous).abs() < 1e-9 {
                        segments.push(Segment::Level { duration_s: step.duration_s, measure: false, discard_s: 2.0 });
                    } else {
                        let delta_pct = (step.target - previous).abs() * 100.0;
                        let transition_s = round_up_half_second(t_min_s(delta_pct, DEFAULT_EASING_PCT as f64, soft_slope_pct_s)).max(MIN_SEGMENT_S);
                        segments.push(Segment::Transition {
                            target: (step.target * 100.0).round().clamp(0.0, 100.0) as u8,
                            duration_s: transition_s,
                            easing_pct: DEFAULT_EASING_PCT,
                            esc2_target: None,
                        });
                        let remaining = step.duration_s - transition_s;
                        if remaining > 1e-9 {
                            segments.push(Segment::Level { duration_s: remaining, measure: false, discard_s: 2.0 });
                        }
                        previous = step.target;
                    }
                }
            }
        }
        Profile {
            schema: CURRENT_SCHEMA,
            name: self.name,
            description: self.description,
            soft_slope_pct_s,
            end_at_zero: true,
            esc2: Esc2Config::default(),
            segments,
        }
    }
}

/// Parses a profile file (schema 2 directly, or schema 1 migrated on the
/// fly). Used when loading `.json` files from `<data>/profiles/`; the Tauri
/// IPC boundary for run/save always carries schema 2 already, since the
/// frontend builds it that way.
pub fn parse_profile_file(text: &str) -> Result<Profile> {
    let value: serde_json::Value = serde_json::from_str(text).map_err(|e| Error::Invalid(format!("invalid profile JSON: {e}")))?;
    if value.get("segments").is_some() {
        serde_json::from_value(value).map_err(|e| Error::Invalid(format!("invalid profile: {e}")))
    } else if value.get("steps").is_some() {
        let legacy: LegacyProfile = serde_json::from_value(value).map_err(|e| Error::Invalid(format!("invalid legacy profile: {e}")))?;
        Ok(legacy.migrate())
    } else {
        Err(Error::Invalid("not a recognised profile file (expected a 'segments' or 'steps' array)".into()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn transition(target: u8, duration_s: f64, easing_pct: u8) -> Segment {
        Segment::Transition { target, duration_s, easing_pct, esc2_target: None }
    }

    #[test]
    fn easing_is_symmetric_and_zero_slope_at_both_ends() {
        for easing_pct in [0.0, 60.0, 100.0] {
            let n = easing_n(easing_pct);
            assert!((ease(0.0, n)).abs() < 1e-9);
            assert!((ease(1.0, n) - 1.0).abs() < 1e-9);
            assert!((ease(0.5, n) - 0.5).abs() < 1e-9);
            // Symmetric around the midpoint.
            assert!((ease(0.3, n) - (1.0 - ease(0.7, n))).abs() < 1e-9);
        }
    }

    #[test]
    fn peak_slope_and_t_min_are_inverse() {
        let (delta, easing, limit) = (40.0, 60.0, 10.0);
        let t_min = t_min_s(delta, easing, limit);
        let peak = transition_peak_slope_pct_s(delta, t_min, easing);
        assert!((peak - limit).abs() < 1e-6);
        // A longer transition than T_min stays under the limit.
        assert!(transition_peak_slope_pct_s(delta, t_min * 2.0, easing) < limit);
    }

    #[test]
    fn ramp_slope_is_constant_and_linear() {
        let profile = Profile {
            schema: 2,
            name: "ramp".into(),
            description: String::new(),
            soft_slope_pct_s: 50.0,
            end_at_zero: true,
            esc2: Esc2Config::default(),
            segments: vec![Segment::Ramp { target: 50, duration_s: 10.0, esc2_target: None }],
        };
        assert!((profile.eval(5.0).unwrap().esc1 - 0.25).abs() < 1e-9);
        assert_eq!(ramp_peak_slope_pct_s(50.0, 10.0), 5.0);
    }

    #[test]
    fn eval_tracks_segments_and_measurement_windows() {
        let profile = Profile {
            schema: 2,
            name: "t".into(),
            description: String::new(),
            soft_slope_pct_s: 50.0,
            end_at_zero: true,
            esc2: Esc2Config::default(),
            segments: vec![
                transition(40, 2.0, 0),
                Segment::Level { duration_s: 5.0, measure: true, discard_s: 2.0 },
                transition(0, 2.0, 0),
            ],
        };
        assert_eq!(profile.total_duration(), 9.0);
        let tick = profile.eval(1.0).unwrap();
        assert_eq!(tick.segment_index, 0);
        assert!((tick.esc1 - 0.2).abs() < 1e-9); // linear with easing_pct 0
        let tick = profile.eval(3.0).unwrap();
        assert_eq!(tick.segment_index, 1);
        assert!(!tick.measuring); // still in the 2 s discard
        let tick = profile.eval(5.0).unwrap();
        assert!(tick.measuring);
        assert_eq!(profile.measurement_windows(), vec![(4.0, 7.0, 0.4)]);
        assert!(profile.eval(9.0).is_none());
    }

    #[test]
    fn validation_checks_ceiling() {
        let profile = Profile {
            schema: 2,
            name: "x".into(),
            description: String::new(),
            soft_slope_pct_s: 50.0,
            end_at_zero: true,
            esc2: Esc2Config::default(),
            segments: vec![transition(80, 10.0, 60), Segment::Level { duration_s: 1.0, measure: false, discard_s: 0.0 }, transition(0, 10.0, 60)],
        };
        assert!(matches!(profile.validate(0.6, 1.0, false), Err(Error::Safety(_))));
        assert!(profile.validate(0.9, 1.0, false).is_ok());
    }

    #[test]
    fn validation_checks_slope_limit() {
        let profile = Profile {
            schema: 2,
            name: "fast".into(),
            description: String::new(),
            soft_slope_pct_s: 10.0,
            end_at_zero: true,
            esc2: Esc2Config::default(),
            segments: vec![transition(50, 1.0, 0), transition(0, 10.0, 60)],
        };
        assert!(matches!(profile.validate(0.9, 1.0, false), Err(Error::Safety(_))));
    }

    #[test]
    fn validation_requires_ending_at_zero_only_when_flagged() {
        let mut profile = Profile {
            schema: 2,
            name: "stays up".into(),
            description: String::new(),
            soft_slope_pct_s: 50.0,
            end_at_zero: true,
            esc2: Esc2Config::default(),
            segments: vec![transition(30, 5.0, 60)],
        };
        assert!(matches!(profile.validate(0.9, 1.0, false), Err(Error::Invalid(_))));
        profile.end_at_zero = false;
        assert!(profile.validate(0.9, 1.0, false).is_ok());
    }

    #[test]
    fn validation_rejects_pause_away_from_zero() {
        let profile = Profile {
            schema: 2,
            name: "bad pause".into(),
            description: String::new(),
            soft_slope_pct_s: 50.0,
            end_at_zero: true,
            esc2: Esc2Config::default(),
            segments: vec![transition(30, 5.0, 60), Segment::Pause { duration_s: 1.0 }, transition(0, 5.0, 60)],
        };
        assert!(matches!(profile.validate(0.9, 1.0, false), Err(Error::Invalid(_))));
    }

    #[test]
    fn validation_rejects_bad_segment_durations() {
        let profile = Profile {
            schema: 2,
            name: "short".into(),
            description: String::new(),
            soft_slope_pct_s: 50.0,
            end_at_zero: true,
            esc2: Esc2Config::default(),
            segments: vec![transition(10, 0.1, 60), transition(0, 1.0, 60)],
        };
        assert!(matches!(profile.validate(0.9, 1.0, false), Err(Error::Invalid(_))));
    }

    #[test]
    fn validation_rejects_empty_profile() {
        let profile = Profile { schema: 2, name: "empty".into(), description: String::new(), soft_slope_pct_s: 10.0, end_at_zero: true, esc2: Esc2Config::default(), segments: vec![] };
        assert!(matches!(profile.validate(0.9, 1.0, false), Err(Error::Invalid(_))));
    }

    #[test]
    fn esc2_modes_are_enforced() {
        let base = |mode: Esc2Mode, esc2_target: Option<u8>| Profile {
            schema: 2,
            name: "esc2".into(),
            description: String::new(),
            soft_slope_pct_s: 50.0,
            end_at_zero: true,
            esc2: Esc2Config { mode, k: 1.0 },
            segments: vec![
                Segment::Transition { target: 30, duration_s: 5.0, easing_pct: 60, esc2_target },
                Segment::Transition { target: 0, duration_s: 5.0, easing_pct: 60, esc2_target: esc2_target.map(|_| 0) },
            ],
        };

        // Off mode cannot be used without ESC2; declaring a target without independent mode is invalid.
        assert!(matches!(base(Esc2Mode::Off, None).validate(0.9, 1.0, false), Ok(())));
        assert!(matches!(base(Esc2Mode::Same, None).validate(0.9, 1.0, false), Err(Error::Safety(_))));
        assert!(matches!(base(Esc2Mode::Same, None).validate(0.9, 1.0, true), Ok(())));
        assert!(matches!(base(Esc2Mode::Ratio, Some(10)).validate(0.9, 1.0, true), Err(Error::Invalid(_))));
        assert!(matches!(base(Esc2Mode::Independent, None).validate(0.9, 1.0, true), Err(Error::Invalid(_))));

        let independent = base(Esc2Mode::Independent, Some(20));
        assert!(independent.validate(0.9, 1.0, true).is_ok());
        let tick = independent.eval(2.5).unwrap();
        assert!(tick.esc2.is_some());

        let same = base(Esc2Mode::Same, None);
        let tick = same.eval(2.5).unwrap();
        assert_eq!(tick.esc1, tick.esc2.unwrap());

        let ratio = Profile { esc2: Esc2Config { mode: Esc2Mode::Ratio, k: 0.5 }, ..base(Esc2Mode::Off, None) };
        let tick = ratio.eval(2.5).unwrap();
        assert!((tick.esc2.unwrap() - tick.esc1 * 0.5).abs() < 1e-9);
    }

    #[test]
    fn templates_respect_the_ceiling_and_validate() {
        for profile in Profile::templates(0.6) {
            profile.validate(0.6, 1.0, false).unwrap_or_else(|e| panic!("{}: {e}", profile.name));
        }
    }

    #[test]
    fn schema1_ramp_migrates_unchanged() {
        let json = r#"{"name":"legacy ramp","description":"","steps":[{"kind":"ramp","target":0.5,"duration_s":10.0},{"kind":"hold","target":0.5,"duration_s":3.0},{"kind":"ramp","target":0.0,"duration_s":5.0}]}"#;
        let profile = parse_profile_file(json).unwrap();
        assert_eq!(profile.schema, CURRENT_SCHEMA);
        assert_eq!(profile.segments.len(), 3);
        assert!(matches!(profile.segments[0], Segment::Ramp { target: 50, duration_s, .. } if (duration_s - 10.0).abs() < 1e-9));
        assert!(matches!(profile.segments[1], Segment::Level { .. }));
        profile.validate(0.9, 1.0, false).unwrap();
    }

    #[test]
    fn schema1_hold_at_a_new_value_migrates_to_a_transition_then_level() {
        let json = r#"{"name":"legacy hold","description":"","steps":[{"kind":"hold","target":0.2,"duration_s":10.0},{"kind":"hold","target":0.0,"duration_s":1.0}]}"#;
        let profile = parse_profile_file(json).unwrap();
        assert!(matches!(profile.segments[0], Segment::Transition { target: 20, easing_pct: 60, .. }));
        assert!(matches!(profile.segments[1], Segment::Level { .. }));
        let total: f64 = profile.segments[..2].iter().map(Segment::duration_s).sum();
        assert!((total - 10.0).abs() < 1e-9);
        profile.validate(0.9, 1.0, false).unwrap();
    }

    #[test]
    fn schema2_file_parses_directly() {
        let json = r#"{"schema":2,"name":"n","segments":[{"kind":"level","duration_s":1.0}]}"#;
        let profile = parse_profile_file(json).unwrap();
        assert_eq!(profile.name, "n");
        assert_eq!(profile.segments.len(), 1);
    }
}
