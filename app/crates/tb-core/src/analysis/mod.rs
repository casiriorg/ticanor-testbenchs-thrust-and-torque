//! Signal analysis used live and on recordings.
//!
//! * `stats`    - descriptive statistics of a time window
//! * `spectrum` - resampling, Welch amplitude spectrum, display filters
//! * `curves`   - throttle plateaus and thrust/torque-versus-throttle curves
//!
//! Heavier or exploratory analysis belongs in the Python package under
//! `analysis/`, which reads the same recordings.

pub mod curves;
pub mod spectrum;
pub mod stats;
pub mod tyto;

use serde::{Deserialize, Serialize};

/// A sampled signal. `t` is in seconds and increases (not necessarily evenly).
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Series {
    pub t: Vec<f64>,
    pub v: Vec<f64>,
}

impl Series {
    pub fn len(&self) -> usize {
        self.t.len()
    }

    pub fn is_empty(&self) -> bool {
        self.t.is_empty()
    }

    /// Copy of the samples with `t0 <= t <= t1`.
    pub fn window(&self, t0: f64, t1: f64) -> Series {
        let start = self.t.partition_point(|&t| t < t0);
        let end = self.t.partition_point(|&t| t <= t1);
        Series { t: self.t[start..end].to_vec(), v: self.v[start..end].to_vec() }
    }

    /// Linearly interpolated value at `t` (held at the nearest end outside
    /// the series' range). `None` if there is no sample at all.
    pub fn interp(&self, t: f64) -> Option<f64> {
        if self.t.is_empty() {
            return None;
        }
        let i = self.t.partition_point(|&x| x <= t);
        if i == 0 {
            return Some(self.v[0]);
        }
        if i >= self.t.len() {
            return Some(self.v[self.t.len() - 1]);
        }
        let (t0, t1) = (self.t[i - 1], self.t[i]);
        let (v0, v1) = (self.v[i - 1], self.v[i]);
        if t1 <= t0 {
            return Some(v0);
        }
        Some(v0 + (v1 - v0) * (t - t0) / (t1 - t0))
    }
}
