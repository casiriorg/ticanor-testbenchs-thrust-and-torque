//! Multi-point load-cell calibration.
//!
//! The operator applies known masses; for each one the application averages
//! the raw reading. A least-squares line through (reference, raw) gives the
//! channel's offset and scale, and the residuals show how well the cell and
//! the fixture behave.
//!
//! Every rig-specific distance is a parameter (`CalibrationOptions`), because
//! the mechanical design is expected to change.

use serde::{Deserialize, Serialize};

use crate::config::settings::CalibrationOptions;
use crate::error::{Error, Result};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ReferenceKind {
    /// Reference in newtons: mass x gravity x force ratio.
    Thrust,
    /// Reference in newton metres: mass x gravity x calibration arm.
    Torque,
}

/// Physical quantity produced by hanging `mass_g` on the calibration fixture.
pub fn reference_value(kind: ReferenceKind, mass_g: f64, gravity: f64, options: &CalibrationOptions) -> f64 {
    let weight_n = mass_g * 1e-3 * gravity;
    match kind {
        ReferenceKind::Thrust => weight_n * options.force_ratio,
        ReferenceKind::Torque => weight_n * options.torque_arm_mm * 1e-3,
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CalPoint {
    pub mass_g: f64,
    /// Reference value in the channel's unit (N or N·m).
    pub reference: f64,
    pub raw_mean: f64,
    /// Standard deviation of the raw reading while capturing: noise indicator.
    pub raw_std: f64,
    pub samples: usize,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct CalFit {
    /// Raw counts per unit (always positive).
    pub scale: f64,
    /// Raw counts at zero load.
    pub offset: f64,
    /// True when the reading decreases with load (cell mounted reversed).
    pub invert: bool,
    pub r_squared: f64,
    /// Fit error at each point, in the channel's unit.
    pub residuals: Vec<f64>,
    pub max_error: f64,
    /// Largest error as a percentage of the calibrated span.
    pub nonlinearity_pct: f64,
}

/// One hung mass checked against a channel's current calibration, with no
/// change written to it (`docs/calibration.md`, "Quick check").
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CheckPointResult {
    pub channel: u8,
    pub mass_g: f64,
    /// Force ratio (thrust) or lever arm in mm (torque), whichever applies.
    pub geometry: f64,
    /// Reference value in the channel's unit (N or N·m).
    pub reference: f64,
    /// Reading from the channel's current calibration.
    pub reading: f64,
    pub difference: f64,
    /// `difference` as a percentage of `reference`.
    pub difference_pct: f64,
    /// Standard deviation of the reading while capturing, in the channel's unit.
    pub noise: f64,
    /// `max(settings.check_tolerance_pct, the channel's last non-linearity)`.
    pub tolerance_pct: f64,
    pub pass: bool,
    /// Unix time of the calibration this checks, 0 if never calibrated.
    pub cal_time: u32,
    pub time: String,
}

/// Builds the result from a capture; does not touch the device.
#[allow(clippy::too_many_arguments)]
pub fn check_point(
    channel: u8,
    kind: ReferenceKind,
    mass_g: f64,
    geometry: f64,
    gravity: f64,
    offset: i32,
    scale: f32,
    invert: bool,
    cal_time: u32,
    raw_mean: f64,
    raw_std: f64,
    tolerance_pct: f64,
) -> CheckPointResult {
    let options = CalibrationOptions {
        torque_arm_mm: if matches!(kind, ReferenceKind::Torque) { geometry } else { 1.0 },
        force_ratio: if matches!(kind, ReferenceKind::Thrust) { geometry } else { 1.0 },
        capture_seconds: 0.0,
        thrust_points_g: Vec::new(),
        torque_points_g: Vec::new(),
    };
    let reference = reference_value(kind, mass_g, gravity, &options);
    let signed = (raw_mean - offset as f64) / scale as f64;
    let reading = if invert { -signed } else { signed };
    let noise = raw_std / scale.abs() as f64;
    let difference = reading - reference;
    let difference_pct = if reference.abs() > 1e-9 { difference / reference * 100.0 } else { 0.0 };
    let tolerance_abs = reference.abs() * (tolerance_pct / 100.0);
    CheckPointResult {
        channel,
        mass_g,
        geometry,
        reference,
        reading,
        difference,
        difference_pct,
        noise,
        tolerance_pct,
        pass: difference.abs() <= tolerance_abs,
        cal_time,
        time: chrono::Local::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, false),
    }
}

/// Fits `raw = offset + slope * reference` by ordinary least squares.
pub fn fit(points: &[CalPoint]) -> Result<CalFit> {
    if points.len() < 2 {
        return Err(Error::Invalid("at least two calibration points are needed".into()));
    }
    let n = points.len() as f64;
    let mean_x = points.iter().map(|p| p.reference).sum::<f64>() / n;
    let mean_y = points.iter().map(|p| p.raw_mean).sum::<f64>() / n;
    let sxx: f64 = points.iter().map(|p| (p.reference - mean_x).powi(2)).sum();
    let sxy: f64 = points.iter().map(|p| (p.reference - mean_x) * (p.raw_mean - mean_y)).sum();
    let syy: f64 = points.iter().map(|p| (p.raw_mean - mean_y).powi(2)).sum();
    let span = points.iter().map(|p| p.reference).fold(f64::NEG_INFINITY, f64::max)
        - points.iter().map(|p| p.reference).fold(f64::INFINITY, f64::min);
    if sxx <= 0.0 || span <= 0.0 {
        return Err(Error::Invalid("the calibration points must use at least two different loads".into()));
    }
    let slope = sxy / sxx;
    if slope.abs() < 1e-9 {
        return Err(Error::Invalid("the reading does not change with load; check the wiring and the cell".into()));
    }
    let offset = mean_y - slope * mean_x;
    // Residuals expressed in engineering units.
    let residuals: Vec<f64> = points.iter().map(|p| (p.raw_mean - offset) / slope - p.reference).collect();
    let max_error = residuals.iter().fold(0.0_f64, |m, r| m.max(r.abs()));
    let r_squared = if syy > 0.0 { (sxy * sxy) / (sxx * syy) } else { 1.0 };
    Ok(CalFit {
        scale: slope.abs(),
        offset,
        invert: slope < 0.0,
        r_squared,
        residuals,
        max_error,
        nonlinearity_pct: max_error / span * 100.0,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn point(reference: f64, raw_mean: f64) -> CalPoint {
        CalPoint { mass_g: 0.0, reference, raw_mean, raw_std: 0.0, samples: 100 }
    }

    fn options() -> CalibrationOptions {
        crate::config::defaults().settings.calibration.clone()
    }

    #[test]
    fn reference_uses_local_gravity_and_geometry() {
        let mut o = options();
        o.force_ratio = 1.0;
        o.torque_arm_mm = 100.0;
        assert!((reference_value(ReferenceKind::Thrust, 1000.0, 9.78, &o) - 9.78).abs() < 1e-12);
        assert!((reference_value(ReferenceKind::Torque, 500.0, 9.78, &o) - 0.489).abs() < 1e-12);
    }

    #[test]
    fn check_point_passes_a_perfect_reading_and_reports_the_right_difference() {
        // Thrust: 2 kg at gravity 9.78, ratio 1 -> reference 19.56 N. Scale
        // 1000 counts/N, offset 0, not inverted: a perfect reading is raw
        // 19560, which must pass with a near-zero difference.
        let perfect = check_point(1, ReferenceKind::Thrust, 2000.0, 1.0, 9.78, 0, 1000.0, false, 123, 19_560.0, 5.0, 0.5);
        assert!(perfect.pass, "{perfect:?}");
        assert!(perfect.difference.abs() < 1e-9, "{perfect:?}");
        assert_eq!(perfect.cal_time, 123);

        // 2 % high: fails a 0.5 % tolerance.
        let high = check_point(1, ReferenceKind::Thrust, 2000.0, 1.0, 9.78, 0, 1000.0, false, 123, 19_560.0 * 1.02, 5.0, 0.5);
        assert!(!high.pass, "{high:?}");
        assert!((high.difference_pct - 2.0).abs() < 1e-6, "{high:?}");

        // The same 2 % error passes once the tolerance (here standing in for
        // the channel's own non-linearity) is widened past it.
        let widened = check_point(1, ReferenceKind::Thrust, 2000.0, 1.0, 9.78, 0, 1000.0, false, 123, 19_560.0 * 1.02, 5.0, 3.0);
        assert!(widened.pass, "{widened:?}");
    }

    #[test]
    fn recovers_offset_and_scale_exactly() {
        let points: Vec<_> = [0.0, 5.0, 10.0, 20.0].iter().map(|&x| point(x, 84_000.0 + 21_900.0 * x)).collect();
        let fit = fit(&points).unwrap();
        assert!((fit.scale - 21_900.0).abs() < 1e-6);
        assert!((fit.offset - 84_000.0).abs() < 1e-6);
        assert!(!fit.invert);
        assert!(fit.max_error < 1e-9);
        assert!((fit.r_squared - 1.0).abs() < 1e-12);
    }

    #[test]
    fn reversed_cell_is_reported_as_inverted() {
        let fit = fit(&[point(0.0, 1000.0), point(10.0, -9000.0)]).unwrap();
        assert!(fit.invert);
        assert!((fit.scale - 1000.0).abs() < 1e-9);
    }

    #[test]
    fn nonlinearity_is_relative_to_span() {
        // Middle point reads 0.1 N high over a 10 N span: about 0.67 % after the fit.
        let fit = fit(&[point(0.0, 0.0), point(5.0, 5100.0), point(10.0, 10_000.0)]).unwrap();
        assert!(fit.nonlinearity_pct > 0.5 && fit.nonlinearity_pct < 1.0, "{}", fit.nonlinearity_pct);
    }

    #[test]
    fn rejects_degenerate_input() {
        assert!(fit(&[point(1.0, 5.0)]).is_err());
        assert!(fit(&[point(1.0, 5.0), point(1.0, 6.0)]).is_err());
        assert!(fit(&[point(0.0, 5.0), point(1.0, 5.0)]).is_err());
    }
}
