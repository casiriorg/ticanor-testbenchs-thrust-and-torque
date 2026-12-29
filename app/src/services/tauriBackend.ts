// Adapter to the Rust core through Tauri commands and events.
// Command names and arguments match app/src-tauri/src/controllers.

import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { downloadDir, join } from "@tauri-apps/api/path";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeFile } from "@tauri-apps/plugin-fs";

import type { Backend } from "./backend";
import type { BenchEvent } from "./types";

/** `<Downloads>/name`, or just `name` if the Downloads folder can't be resolved. */
async function defaultSavePath(name: string): Promise<string> {
  try {
    return await join(await downloadDir(), name);
  } catch {
    return name;
  }
}

export const tauriBackend: Backend = {
  async onEvent(handler) {
    return listen<BenchEvent>("bench-event", (event) => handler(event.payload));
  },
  async onCloseRequested(guard) {
    await getCurrentWindow().onCloseRequested(async (event) => {
      // Fail open: a bug here must never leave the window stuck with no way to close it.
      let allow = true;
      try {
        allow = await guard();
      } catch (e) {
        console.error("onCloseRequested guard threw, closing anyway:", e);
      }
      if (!allow) {
        event.preventDefault();
        return;
      }
      // Tauri v2: simply not calling preventDefault() here does not close the window by
      // itself (unlike v1); Window::close() would just re-emit this same close-requested
      // event instead of closing, so this calls destroy(), the one path that bypasses the
      // close-requested flow entirely, to actually end the process. destroy() needs the
      // core:window:allow-destroy permission (not part of core:window:default), granted in
      // src-tauri/capabilities/default.json; without it this call rejects silently here and
      // the window never closes.
      try {
        await getCurrentWindow().destroy();
      } catch (e) {
        console.error("destroy() failed, the window will not close:", e);
      }
    });
  },
  async pickFolder() {
    const picked = await open({ directory: true, multiple: false });
    return typeof picked === "string" ? picked : null;
  },
  // The webview's own window.confirm() is unreliable inside Tauri (it can
  // hang or resolve without ever showing), which left the close guard stuck
  // forever; the dialog plugin's native dialog does not have that problem.
  confirm: (message) => ask(message),

  getSnapshot: () => invoke("get_snapshot"),
  listPorts: () => invoke("list_ports"),
  connectPort: (port) => invoke("connect_port", { port }),
  disconnect: () => invoke("disconnect"),
  selectDriver: (kind) => invoke("select_driver", { kind }),

  arm: (confirmed) => invoke("arm", { confirmed }),
  disarm: () => invoke("disarm"),
  setThrottle: (fraction) => invoke("set_throttle", { fraction }),
  setThrottle2: (fraction) => invoke("set_throttle2", { fraction }),
  setEscCalibrationThrottle: (fraction) => invoke("set_esc_calibration_throttle", { fraction }),
  estop: () => invoke("estop"),
  clearEstop: () => invoke("clear_estop"),
  uiAlive: () => invoke("ui_alive"),
  builtinProfiles: () => invoke("builtin_profiles"),
  runProfile: (profile) => invoke("run_profile", { profile }),
  abortProfile: () => invoke("abort_profile"),
  validateProfile: (profile) => invoke("validate_profile", { profile }),
  listProfiles: () => invoke("list_profiles"),
  saveProfile: (profile) => invoke("save_profile", { profile }),
  deleteProfile: (name) => invoke("delete_profile", { name }),

  tare: (channel) => invoke("tare", { channel }),
  setChannelParam: (channel, field, kind, value) => invoke("set_channel_param", { channel, field, kind, value }),
  getGlobalParams: () => invoke("get_global_params"),
  setGlobalParam: (name, value) => invoke("set_global_param", { name, value }),
  saveDeviceConfig: () => invoke("save_device_config"),
  loadDeviceDefaults: () => invoke("load_device_defaults"),
  applyLoadCellProfile: (channel, profileId, capacityKg, torqueArmMm) => invoke("apply_load_cell_profile", { channel, profileId, capacityKg, torqueArmMm }),
  captureCalibrationPoint: (channel, kind, massG) => invoke("capture_calibration_point", { channel, kind, massG }),
  fitCalibration: (points) => invoke("fit_calibration", { points }),
  applyCalibration: (channel, points) => invoke("apply_calibration", { channel, points }),
  checkPoint: (channel, massG, geometry) => invoke("check_point", { channel, massG, geometry }),

  startRecording: (setup) => invoke("start_recording", { setup }),
  stopRecording: () => invoke("stop_recording"),
  listRecordings: () => invoke("list_recordings"),
  loadRecording: (id) => invoke("load_recording", { id }),
  deleteRecording: (id) => invoke("delete_recording", { id }),

  computeStats: (series) => invoke("compute_stats", { series }),
  computeSpectrum: (series, segmentLen) => invoke("compute_spectrum", { series, segmentLen: segmentLen ?? null }),
  computeSpectrogram: (series, slices, segmentLen) => invoke("compute_spectrogram", { series, slices, segmentLen: segmentLen ?? null }),
  computeCurve: (throttle, thrust, torque, events) => invoke("compute_curve", { throttle, thrust, torque, events }),

  getSettings: () => invoke("get_settings"),
  updateSettings: (settings) => invoke("update_settings", { settings }),
  getReference: () => invoke("get_reference"),

  async saveBytes(bytes, suggestedName, _mime, filters) {
    const path = await save({ defaultPath: await defaultSavePath(suggestedName), filters });
    if (!path) return false;
    await writeFile(path, bytes);
    return true;
  },
  async exportRecordingCsv(id, suggestedName) {
    const path = await save({ defaultPath: await defaultSavePath(suggestedName), filters: [{ name: "CSV", extensions: ["csv"] }] });
    if (!path) return false;
    await invoke("export_recording_csv", { id, dest: path });
    return true;
  },
  async exportRecordingsCsv(ids) {
    const folder = await open({ directory: true, multiple: false, defaultPath: await downloadDir() });
    if (typeof folder !== "string") return false;
    for (const id of ids) {
      await invoke("export_recording_csv", { id, dest: await join(folder, `${id}.csv`) });
    }
    return true;
  },
  async exportTytoCsv(id, variant, suggestedName) {
    const path = await save({ defaultPath: await defaultSavePath(suggestedName), filters: [{ name: "CSV", extensions: ["csv"] }] });
    if (!path) return false;
    await invoke("export_tyto_csv", { id, variant, dest: path });
    return true;
  },
  async importExternalCsv() {
    const path = await open({ multiple: false, filters: [{ name: "CSV", extensions: ["csv"] }] });
    if (typeof path !== "string") return null;
    const content = await readTextFile(path);
    const points = await invoke<import("./types").CurvePoint[]>("import_rcbenchmark_csv", { content });
    const label = path.split(/[\\/]/).pop() ?? path;
    return { label, points };
  },
};
