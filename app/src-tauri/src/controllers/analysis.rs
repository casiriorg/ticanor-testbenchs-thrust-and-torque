//! Stateless analysis commands. The frontend sends the series it wants
//! analysed (a live buffer or a window of a recording), so the same commands
//! serve real-time and recorded data.

use tb_core::analysis::curves::{detect_plateaus, plateaus_from_events, throttle_curve, CurvePoint};
use tb_core::analysis::spectrum::{amplitude_spectrum, spectrogram, Spectrogram, Spectrum};
use tb_core::analysis::stats::{describe, Stats};
use tb_core::analysis::Series;
use tb_core::recording::recorder::RecordingEvent;

use super::CommandResult;

#[tauri::command(async)]
pub fn compute_stats(series: Series) -> Option<Stats> {
    describe(&series)
}

#[tauri::command(async)]
pub fn compute_spectrum(series: Series, segment_len: Option<usize>) -> CommandResult<Spectrum> {
    amplitude_spectrum(&series, segment_len)
}

#[tauri::command(async)]
pub fn compute_spectrogram(series: Series, slices: usize, segment_len: Option<usize>) -> Option<Spectrogram> {
    spectrogram(&series, slices, segment_len)
}

/// Thrust (and torque) versus throttle. Uses a throttle test profile's own
/// `measure_start`/`measure_end` events as the averaging windows when
/// `events` has any; otherwise falls back to detecting plateaus in
/// `throttle` and discarding their first 40 % (the motor is still settling).
#[tauri::command(async)]
pub fn compute_curve(throttle: Series, thrust: Series, torque: Option<Series>, events: Vec<RecordingEvent>) -> Vec<CurvePoint> {
    match plateaus_from_events(&events, &throttle) {
        Some(plateaus) => throttle_curve(&plateaus, &thrust, torque.as_ref(), 0.0),
        None => throttle_curve(&detect_plateaus(&throttle, 0.01, 1.0), &thrust, torque.as_ref(), 0.4),
    }
}
