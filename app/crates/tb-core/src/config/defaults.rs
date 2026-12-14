//! Compiled-in defaults, read from `defaults.json` next to this file.

use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::settings::AppSettings;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UsbId {
    pub vid: u16,
    /// `None` matches every product of the vendor.
    pub pid: Option<u16>,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UsbIds {
    pub acquisition_board: Vec<UsbId>,
}

/// Maps a sensor type code from the wire to a stable key and display text.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SensorCatalogEntry {
    pub code: u8,
    pub key: String,
    pub label: String,
    pub unit: String,
}

/// A load cell *type*: the only property that actually changes the nominal
/// scale estimate (its sensitivity) or any other handling. Rated capacity is
/// not part of the type: it varies cell to cell, so it is entered per
/// channel instead of picked from a fixed list of capacities.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoadCellProfile {
    pub id: String,
    pub label: String,
    pub sensitivity_mv_v: f64,
}

/// Manufacturer overload margin applied uniformly to a cell's rated capacity
/// to get its survivable maximum (shown as the channel's maximum line in the
/// monitor). Matches every reference cell this bench has used so far (e.g. a
/// 10 kg cell rated to survive 10.5 kg).
pub const LOAD_CELL_OVERLOAD_RATIO: f64 = 1.05;

impl LoadCellProfile {
    /// Nominal HX711 counts per newton: `counts = mV/V * 1e-3 * gain * 2^24`
    /// at `capacity_kg`. An estimate until the cell is calibrated.
    pub fn nominal_counts_per_newton(&self, gain: u8, gravity: f64, capacity_kg: f64) -> f64 {
        let counts_at_capacity = self.sensitivity_mv_v * 1e-3 * gain as f64 * 16_777_216.0;
        counts_at_capacity / (capacity_kg * gravity)
    }
}

/// One column of an export layout: `key` is what the exporter computes,
/// `header` is the exact text written to the CSV (kept here, not in code,
/// so the strings can be corrected without a rebuild).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportColumn {
    pub key: String,
    pub header: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportProfiles {
    /// Tyto Robotics / RCbenchmark column layout, in order.
    pub tyto: Vec<ExportColumn>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Defaults {
    pub usb_ids: UsbIds,
    pub sensor_catalog: Vec<SensorCatalogEntry>,
    pub load_cell_profiles: Vec<LoadCellProfile>,
    pub default_load_cell_profile: String,
    /// Choices offered by the test set-up form.
    pub setup_options: Value,
    pub export_profiles: ExportProfiles,
    pub settings: AppSettings,
}

const DEFAULTS_JSON: &str = include_str!("defaults.json");

/// Raw JSON, used as the base when merging user settings.
pub fn defaults_json() -> Value {
    serde_json::from_str(DEFAULTS_JSON).expect("defaults.json is valid JSON")
}

/// Parses `defaults.json` once and keeps the typed result for the rest of
/// the process's life.
pub fn defaults() -> &'static Defaults {
    static CELL: OnceLock<Defaults> = OnceLock::new();
    CELL.get_or_init(|| serde_json::from_str(DEFAULTS_JSON).expect("defaults.json matches the Defaults type"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_parse_and_match_firmware_nominal_scale() {
        let d = defaults();
        let profile = d.load_cell_profiles.iter().find(|p| p.id == d.default_load_cell_profile).unwrap();
        // Same number as kThrustCountsPerNewton in firmware Defaults.h, for the
        // reference build's 10 kg bar cell.
        let scale = profile.nominal_counts_per_newton(128, 9.80665, 10.0);
        assert!((scale - 21_898.2).abs() < 1.0, "scale was {scale}");
    }
}
