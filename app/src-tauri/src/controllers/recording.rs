//! Starting, stopping, listing, loading and exporting recordings.

use tauri::State;
use tb_core::analysis::curves::CurvePoint;
use tb_core::analysis::tyto::{self, TytoVariant};
use tb_core::recording::recorder::SessionMeta;
use tb_core::recording::{self, RecordingData, RecordingSummary, TestSetup};
use tb_core::services::bench::RecordingStatus;
use tb_core::Error;

use super::CommandResult;
use crate::state::AppState;

#[tauri::command(async)]
pub fn start_recording(state: State<'_, AppState>, setup: TestSetup) -> CommandResult<RecordingStatus> {
    state.bench.start_recording(setup)
}

#[tauri::command(async)]
pub fn stop_recording(state: State<'_, AppState>) -> CommandResult<SessionMeta> {
    state.bench.stop_recording()
}

#[tauri::command(async)]
pub fn list_recordings(state: State<'_, AppState>) -> Vec<RecordingSummary> {
    let active = state.bench.active_recording_id();
    recording::list_recordings(&state.bench.data_dir(), active.as_deref())
}

#[tauri::command(async)]
pub fn load_recording(state: State<'_, AppState>, id: String) -> CommandResult<RecordingData> {
    let dir = recording::recording_dir(&state.bench.data_dir(), &id)?;
    recording::load_recording(&dir)
}

/// Permanently deletes a recording. Refuses the one currently being written: that check
/// needs `active_recording_id()`, which only `Bench` knows, so it lives here rather than
/// in `recording::delete_recording` itself.
#[tauri::command(async)]
pub fn delete_recording(state: State<'_, AppState>, id: String) -> CommandResult<()> {
    if state.bench.active_recording_id().as_deref() == Some(id.as_str()) {
        return Err(Error::Recording("this recording is still in progress; stop it before deleting".into()));
    }
    recording::delete_recording(&state.bench.data_dir(), &id)
}

/// Copies a recording's CSV to a path the operator chose (the window's "save as").
#[tauri::command(async)]
pub fn export_recording_csv(state: State<'_, AppState>, id: String, dest: String) -> CommandResult<()> {
    let dir = recording::recording_dir(&state.bench.data_dir(), &id)?;
    let src = recording::data_file_path(&dir);
    std::fs::copy(&src, &dest)?;
    Ok(())
}

/// Writes one recording in the Tyto Robotics / RCbenchmark CSV layout, with
/// a `<dest>_tyto_meta.txt` sidecar next to it. The device's own pulse
/// limits are not recorded, so the firmware's compiled defaults (1000 to
/// 2000 us) stand in for the "ESC signal" column.
#[tauri::command(async)]
pub fn export_tyto_csv(state: State<'_, AppState>, id: String, variant: TytoVariant, dest: String) -> CommandResult<()> {
    let dir = recording::recording_dir(&state.bench.data_dir(), &id)?;
    let data = recording::load_recording(&dir)?;
    let decouple_coeffs = data.meta.crosstalk.enabled.then(|| (data.meta.crosstalk.c_tq, data.meta.crosstalk.c_qt));
    let csv = tyto::export_tyto(&data, variant, decouple_coeffs, 1000.0, 2000.0);
    std::fs::write(&dest, csv)?;
    let meta_path = format!("{}_tyto_meta.txt", dest.strip_suffix(".csv").unwrap_or(&dest));
    std::fs::write(meta_path, tyto::tyto_meta(&data))?;
    Ok(())
}

/// Parses an RCbenchmark-style CSV already read from disk by the frontend,
/// for the Comparison view's "Add external CSV...".
#[tauri::command(async)]
pub fn import_rcbenchmark_csv(content: String) -> CommandResult<Vec<CurvePoint>> {
    Ok(tyto::read_rcbenchmark_csv(&content)?)
}
