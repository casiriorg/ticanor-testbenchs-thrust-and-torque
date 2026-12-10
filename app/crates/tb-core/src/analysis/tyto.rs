//! Export and import compatible with Tyto Robotics' motor/propeller
//! database and RCbenchmark software (`docs/pending/tyto-export.md`,
//! implemented here; `docs/calibration.md` has the cross-talk correction
//! this applies when enabled).
//!
//! The column headers live in `config/defaults.json` (`export_profiles.tyto`),
//! not here, so they can be corrected against a real RCbenchmark file
//! without a rebuild.

use serde::{Deserialize, Serialize};

use super::curves::{detect_plateaus, plateaus_from_events, CurvePoint};
use super::stats::mean;
use super::Series;
use crate::calibration::decouple;
use crate::config::defaults;
use crate::error::{Error, Result};
use crate::recording::library::RecordingData;

/// Standard gravity: kgf and gf are defined against it, never local gravity.
const STANDARD_GRAVITY: f64 = 9.806_65;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TytoVariant {
    /// One row per measurement window (falls back to a detected plateau).
    Steady,
    /// One row per sample of `data.csv`.
    Continuous,
}

struct Row {
    t: f64,
    /// 0..1.
    throttle: Option<f64>,
    torque_nm: Option<f64>,
    thrust_n: Option<f64>,
    voltage_v: Option<f64>,
    current_a: Option<f64>,
    rpm: Option<f64>,
}

/// Applies the cross-talk correction to a thrust/torque pair when both are
/// present and `coeffs` (`(c_tq, c_qt)`) is given.
fn decouple_pair(torque: Option<f64>, thrust: Option<f64>, coeffs: Option<(f64, f64)>) -> (Option<f64>, Option<f64>) {
    match (coeffs, torque, thrust) {
        (Some((c_tq, c_qt)), Some(q), Some(t)) => {
            let (t2, q2) = decouple(t, q, c_tq, c_qt);
            (Some(q2), Some(t2))
        }
        _ => (torque, thrust),
    }
}

fn rows_continuous(data: &RecordingData, coeffs: Option<(f64, f64)>) -> Vec<Row> {
    let Some(throttle) = data.by_key("throttle").map(|c| &c.series) else { return Vec::new() };
    let torque = data.by_key("torque").map(|c| &c.series);
    let thrust = data.by_key("thrust").map(|c| &c.series);
    let voltage = data.by_key("voltage").map(|c| &c.series);
    let current = data.by_key("current").map(|c| &c.series);
    let rpm = data.by_key("rpm").map(|c| &c.series);
    throttle
        .t
        .iter()
        .map(|&t| {
            let (torque_nm, thrust_n) = decouple_pair(torque.and_then(|s| s.interp(t)), thrust.and_then(|s| s.interp(t)), coeffs);
            Row {
                t,
                throttle: throttle.interp(t),
                torque_nm,
                thrust_n,
                voltage_v: voltage.and_then(|s| s.interp(t)),
                current_a: current.and_then(|s| s.interp(t)),
                rpm: rpm.and_then(|s| s.interp(t)),
            }
        })
        .collect()
}

fn rows_steady(data: &RecordingData, coeffs: Option<(f64, f64)>) -> Vec<Row> {
    let Some(throttle) = data.by_key("throttle").map(|c| &c.series) else { return Vec::new() };
    let torque = data.by_key("torque").map(|c| &c.series);
    let thrust = data.by_key("thrust").map(|c| &c.series);
    let voltage = data.by_key("voltage").map(|c| &c.series);
    let current = data.by_key("current").map(|c| &c.series);
    let rpm = data.by_key("rpm").map(|c| &c.series);
    let mean_of = |s: Option<&Series>, t0: f64, t1: f64| {
        s.map(|s| s.window(t0, t1)).filter(|w| !w.is_empty()).map(|w| mean(&w.v))
    };
    // A throttle test profile's own measure_start/measure_end windows are
    // already the settled part: no extra discard on top, unlike the
    // detect_plateaus fallback for a recording driven by the slider.
    let (plateaus, settle_fraction) = match plateaus_from_events(&data.meta.events, throttle) {
        Some(plateaus) => (plateaus, 0.0),
        None => (detect_plateaus(throttle, 0.01, 1.0), 0.4),
    };
    plateaus
        .iter()
        .map(|p| {
            let t0 = p.t0 + (p.t1 - p.t0) * settle_fraction;
            let (torque_nm, thrust_n) = decouple_pair(mean_of(torque, t0, p.t1), mean_of(thrust, t0, p.t1), coeffs);
            Row {
                t: (t0 + p.t1) / 2.0,
                throttle: Some(p.throttle),
                torque_nm,
                thrust_n,
                voltage_v: mean_of(voltage, t0, p.t1),
                current_a: mean_of(current, t0, p.t1),
                rpm: mean_of(rpm, t0, p.t1),
            }
        })
        .collect()
}

fn column_value(key: &str, row: &Row, pwm_min_us: f64, pwm_max_us: f64) -> Option<f64> {
    let electrical_power_w = row.voltage_v.zip(row.current_a).map(|(v, i)| v * i);
    let angular_speed_rad_s = row.rpm.map(|r| r * 2.0 * std::f64::consts::PI / 60.0);
    let mechanical_power_w = row.torque_nm.zip(angular_speed_rad_s).map(|(q, w)| q * w);
    let thrust_gf = row.thrust_n.map(|n| n / STANDARD_GRAVITY * 1000.0);
    match key {
        "time_s" => Some(row.t),
        "esc_signal_us" => row.throttle.map(|f| pwm_min_us + (pwm_max_us - pwm_min_us) * f),
        "throttle_pct" => row.throttle.map(|f| f * 100.0),
        "torque_nm" => row.torque_nm,
        "thrust_kgf" => row.thrust_n.map(|n| n / STANDARD_GRAVITY),
        "voltage_v" => row.voltage_v,
        "current_a" => row.current_a,
        "rpm" => row.rpm,
        "electrical_power_w" => electrical_power_w,
        "mechanical_power_w" => mechanical_power_w,
        "motor_efficiency_pct" => mechanical_power_w.zip(electrical_power_w).filter(|(_, e)| e.abs() > 1e-9).map(|(m, e)| m / e * 100.0),
        "prop_mech_efficiency_gf_w" => thrust_gf.zip(mechanical_power_w).filter(|(_, m)| m.abs() > 1e-9).map(|(t, m)| t / m),
        "overall_efficiency_gf_w" => thrust_gf.zip(electrical_power_w).filter(|(_, e)| e.abs() > 1e-9).map(|(t, e)| t / e),
        _ => None,
    }
}

/// Exports one recording in the Tyto Robotics / RCbenchmark CSV layout.
/// `decouple_coeffs` is `Some((c_tq, c_qt))` to apply the cross-talk
/// correction (`settings.crosstalk`, when enabled). `pwm_min_us`/`pwm_max_us`
/// are the device's pulse limits, used only to synthesise "ESC signal (us)"
/// from the recorded throttle fraction (the limits themselves are not part
/// of a recording). Missing sources leave their cells empty, not zero.
pub fn export_tyto(data: &RecordingData, variant: TytoVariant, decouple_coeffs: Option<(f64, f64)>, pwm_min_us: f64, pwm_max_us: f64) -> String {
    let rows = match variant {
        TytoVariant::Steady => rows_steady(data, decouple_coeffs),
        TytoVariant::Continuous => rows_continuous(data, decouple_coeffs),
    };
    let columns = &defaults().export_profiles.tyto;
    let mut out = columns.iter().map(|c| c.header.as_str()).collect::<Vec<_>>().join(",");
    out.push('\n');
    for row in &rows {
        let cells: Vec<String> = columns
            .iter()
            .map(|c| column_value(&c.key, row, pwm_min_us, pwm_max_us).map(|v| v.to_string()).unwrap_or_default())
            .collect();
        out.push_str(&cells.join(","));
        out.push('\n');
    }
    out
}

/// Sidecar `<name>_tyto_meta.txt`: what the Tyto database asks for when a
/// test is added, that a bare CSV cannot carry.
pub fn tyto_meta(data: &RecordingData) -> String {
    let m = &data.setup.motor;
    let p = &data.setup.propeller;
    let e = &data.setup.esc;
    let b = &data.setup.battery;
    let t = &data.setup.test;
    let cal_time = |key: &str| {
        data.meta
            .channels
            .iter()
            .find(|c| c.key == key)
            .map(|c| c.descriptor.cal_time)
            .filter(|&t| t != 0)
            .map(|t| t.to_string())
            .unwrap_or_else(|| "not calibrated".into())
    };
    format!(
        "motor: {} {}\n\
         propeller: {} {}\n\
         esc: {} {}\n\
         battery: {}{} {}\n\
         air_temperature_c: {}\n\
         altitude_m: {}\n\
         thrust_calibration_unix_time: {}\n\
         torque_calibration_unix_time: {}\n",
        m.brand,
        m.model,
        p.brand,
        p.model,
        e.brand,
        e.model,
        b.chemistry,
        b.cells.map(|c| format!(" {c}S")).unwrap_or_default(),
        b.capacity_mah.map(|c| format!("{c} mAh")).unwrap_or_default(),
        t.ambient_temp_c.map(|v| v.to_string()).unwrap_or_default(),
        t.altitude_m.map(|v| v.to_string()).unwrap_or_default(),
        cal_time("thrust"),
        cal_time("torque"),
    )
}

/// Reads an RCbenchmark-style CSV (the same header mapping as `export_tyto`,
/// with unit detection for thrust in kgf/gf/N and torque in N·m/N·mm) into
/// `CurvePoint`s suitable for the Comparison charts, labelled by the caller.
/// Rows missing a thrust or throttle value are skipped.
pub fn read_rcbenchmark_csv(text: &str) -> Result<Vec<CurvePoint>> {
    let mut lines = text.lines();
    let header = lines.next().ok_or_else(|| Error::Invalid("the file is empty".into()))?;
    let names: Vec<String> = header.split(',').map(|s| s.trim().to_string()).collect();
    let find = |needle: &str| names.iter().position(|n| n.eq_ignore_ascii_case(needle));

    let thrust_col = [("Thrust (kgf)", STANDARD_GRAVITY), ("Thrust (gf)", STANDARD_GRAVITY / 1000.0), ("Thrust (N)", 1.0)]
        .into_iter()
        .find_map(|(header, factor)| find(header).map(|i| (i, factor)))
        .ok_or_else(|| Error::Invalid("no recognised thrust column (kgf, gf or N)".into()))?;
    let torque_col = [("Torque (N\u{b7}m)", 1.0), ("Torque (N\u{b7}mm)", 1e-3)]
        .into_iter()
        .find_map(|(header, factor)| find(header).map(|i| (i, factor)));
    let throttle_idx = find("Throttle (%)");
    let esc_idx = find("ESC signal (\u{b5}s)");
    if throttle_idx.is_none() && esc_idx.is_none() {
        return Err(Error::Invalid("no Throttle (%) or ESC signal column".into()));
    }

    let mut points = Vec::new();
    for line in lines {
        if line.trim().is_empty() {
            continue;
        }
        let fields: Vec<&str> = line.split(',').collect();
        let get = |i: usize| fields.get(i).and_then(|s| s.trim().parse::<f64>().ok());
        let Some(thrust_n) = get(thrust_col.0).map(|v| v * thrust_col.1) else { continue };
        // The device's own PWM range is not known for an imported file; the
        // default 1000-2000 us range stands in when only the ESC signal is given.
        let throttle = throttle_idx
            .and_then(get)
            .map(|pct| pct / 100.0)
            .or_else(|| esc_idx.and_then(get).map(|us| ((us - 1000.0) / 1000.0).clamp(0.0, 1.0)));
        let Some(throttle) = throttle else { continue };
        let torque_mean = torque_col.and_then(|(i, factor)| get(i).map(|v| v * factor));
        points.push(CurvePoint {
            throttle,
            t0: 0.0,
            t1: 0.0,
            thrust_mean: thrust_n,
            thrust_std: 0.0,
            torque_mean,
            torque_std: torque_mean.map(|_| 0.0),
            thrust_per_torque: torque_mean.filter(|q| q.abs() > 1e-6).map(|q| thrust_n / q),
            samples: 1,
        });
    }
    points.sort_by(|a, b| a.throttle.partial_cmp(&b.throttle).unwrap_or(std::cmp::Ordering::Equal));
    Ok(points)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::DriverKind;
    use crate::recording::library::ChannelSeries;
    use crate::recording::recorder::{RecordingState, SessionMeta};
    use crate::recording::TestSetup;

    fn empty_meta() -> SessionMeta {
        SessionMeta {
            format_version: 1,
            app_version: "test".into(),
            id: "test".into(),
            started_at: String::new(),
            ended_at: None,
            state: RecordingState::Complete,
            device: None,
            driver: DriverKind::Manual,
            gravity: 9.80665,
            crosstalk: Default::default(),
            channels: Vec::new(),
            profile: None,
            events: Vec::new(),
            rows: 0,
            dropped_rows: 0,
            frames_lost: 0,
            duration_s: 10.0,
        }
    }

    fn series(t: &[f64], v: &[f64]) -> Series {
        Series { t: t.to_vec(), v: v.to_vec() }
    }

    fn channel(key: &str, sensor_type: u8, s: Series) -> ChannelSeries {
        ChannelSeries { channel_id: 0, sensor_type, key: key.to_string(), name: key.to_string(), unit: String::new(), series: s }
    }

    fn demo_recording() -> RecordingData {
        let t: Vec<f64> = (0..10).map(|i| i as f64).collect();
        let throttle = vec![0.5; 10];
        let thrust = vec![10.0; 10]; // N
        let torque = vec![0.4; 10]; // N*m
        let voltage = vec![22.0; 10];
        let current = vec![15.0; 10];
        let rpm = vec![6000.0; 10];
        RecordingData {
            meta: empty_meta(),
            setup: TestSetup::default(),
            channels: vec![
                channel("throttle", 0x40, series(&t, &throttle)),
                channel("thrust", 0x01, series(&t, &thrust)),
                channel("torque", 0x02, series(&t, &torque)),
                channel("voltage", 0x20, series(&t, &voltage)),
                channel("current", 0x21, series(&t, &current)),
                channel("rpm", 0x30, series(&t, &rpm)),
            ],
        }
    }

    #[test]
    fn export_continuous_computes_power_and_efficiency() {
        let csv = export_tyto(&demo_recording(), TytoVariant::Continuous, None, 1000.0, 2000.0);
        let mut lines = csv.lines();
        let header = lines.next().unwrap();
        assert!(header.starts_with("Time (s),ESC signal"));
        let first_row: Vec<&str> = lines.next().unwrap().split(',').collect();
        // throttle 0.5 -> ESC signal 1500 us, 50 %.
        assert_eq!(first_row[1], "1500");
        assert_eq!(first_row[2], "50");
        // Electrical power = 22 V * 15 A = 330 W.
        let electrical: f64 = first_row[8].parse().unwrap();
        assert!((electrical - 330.0).abs() < 1e-6, "{electrical}");
        // Mechanical power = 0.4 N*m * 6000 RPM in rad/s = 0.4 * 628.318...
        let mechanical: f64 = first_row[9].parse().unwrap();
        assert!((mechanical - 251.327).abs() < 0.01, "{mechanical}");
    }

    #[test]
    fn export_then_import_round_trips_thrust_and_torque() {
        let csv = export_tyto(&demo_recording(), TytoVariant::Steady, None, 1000.0, 2000.0);
        let points = read_rcbenchmark_csv(&csv).unwrap();
        assert_eq!(points.len(), 1, "one steady plateau expected: {points:?}");
        assert!((points[0].throttle - 0.5).abs() < 1e-6);
        assert!((points[0].thrust_mean - 10.0).abs() < 1e-3);
        assert!((points[0].torque_mean.unwrap() - 0.4).abs() < 1e-3);
    }

    #[test]
    fn read_rcbenchmark_csv_detects_units() {
        let csv = "Throttle (%),Thrust (gf),Torque (N\u{b7}mm)\n50,1000,400\n";
        let points = read_rcbenchmark_csv(csv).unwrap();
        assert_eq!(points.len(), 1);
        // 1000 gf -> 1000/1000 * 9.80665 = 9.80665 N.
        assert!((points[0].thrust_mean - 9.80665).abs() < 1e-4, "{}", points[0].thrust_mean);
        // 400 N*mm -> 0.4 N*m.
        assert!((points[0].torque_mean.unwrap() - 0.4).abs() < 1e-9);
    }

    #[test]
    fn decouple_pair_applies_the_correction_both_ways() {
        let (c_tq, c_qt) = (0.01, 0.02);
        let (true_thrust, true_torque) = (8.0, 0.3);
        let thrust_m = true_thrust + c_tq * true_torque;
        let torque_m = true_torque + c_qt * true_thrust;
        let (q, t) = decouple_pair(Some(torque_m), Some(thrust_m), Some((c_tq, c_qt)));
        assert!((t.unwrap() - true_thrust).abs() < 1e-9, "{t:?}");
        assert!((q.unwrap() - true_torque).abs() < 1e-9, "{q:?}");
    }
}
