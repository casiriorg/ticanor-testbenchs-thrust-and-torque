// The one place the UI talks to the outside world.
//
// Views and stores import `api` from here and never call Tauri directly.
// Inside the desktop app the calls go to the Rust core; in a plain browser
// (`npm run dev`) a small in-memory mock stands in, which is enough to work
// on screens and flows without building the native shell.

import i18n from "../i18n";
import { mockBackend } from "./mockBackend";
import { tauriBackend } from "./tauriBackend";
import type {
  AppSettings, BenchEvent, BenchSnapshot, CalFit, CalPoint, CheckPointResult, CurvePoint, DriverKind, PortCandidate, Profile,
  RawCapture, RecordingData, RecordingEvent, RecordingStatus, RecordingSummary, Reference, Series, SessionMeta, Spectrogram, Spectrum, Stats, TestSetup,
} from "./types";

export interface Backend {
  onEvent(handler: (event: BenchEvent) => void): Promise<() => void>;
  /** Asks before the window closes; the guard returns false to veto. */
  onCloseRequested(guard: () => Promise<boolean>): Promise<void>;
  pickFolder(): Promise<string | null>;
  /** Yes/no confirmation dialog; true means the operator chose to proceed. */
  confirm(message: string): Promise<boolean>;

  getSnapshot(): Promise<BenchSnapshot>;
  listPorts(): Promise<PortCandidate[]>;
  connectPort(port: string): Promise<void>;
  disconnect(): Promise<void>;
  selectDriver(kind: DriverKind): Promise<void>;

  arm(confirmed: boolean): Promise<void>;
  disarm(): Promise<void>;
  setThrottle(fraction: number): Promise<void>;
  setThrottle2(fraction: number): Promise<void>;
  /** For the guided ESC calibration only: ignores the configured safety ceiling, always 0..1. */
  setEscCalibrationThrottle(fraction: number): Promise<void>;
  estop(): Promise<void>;
  clearEstop(): Promise<void>;
  uiAlive(): Promise<void>;
  builtinProfiles(): Promise<Profile[]>;
  runProfile(profile: Profile): Promise<void>;
  abortProfile(): Promise<void>;
  validateProfile(profile: Profile): Promise<void>;
  listProfiles(): Promise<Profile[]>;
  saveProfile(profile: Profile): Promise<void>;
  deleteProfile(name: string): Promise<void>;

  tare(channel: number): Promise<RawCapture>;
  setChannelParam(channel: number, field: number, kind: "u32" | "i32" | "f32", value: number): Promise<void>;
  getGlobalParams(): Promise<Record<string, number>>;
  setGlobalParam(name: string, value: number): Promise<void>;
  saveDeviceConfig(): Promise<void>;
  loadDeviceDefaults(): Promise<void>;
  applyLoadCellProfile(channel: number, profileId: string, capacityKg: number, torqueArmMm: number | null): Promise<void>;
  captureCalibrationPoint(channel: number, kind: "thrust" | "torque", massG: number): Promise<CalPoint>;
  fitCalibration(points: CalPoint[]): Promise<CalFit>;
  applyCalibration(channel: number, points: CalPoint[]): Promise<CalFit>;
  checkPoint(channel: number, massG: number, geometry: number | null): Promise<CheckPointResult>;

  startRecording(setup: TestSetup): Promise<RecordingStatus>;
  stopRecording(): Promise<SessionMeta>;
  listRecordings(): Promise<RecordingSummary[]>;
  loadRecording(id: string): Promise<RecordingData>;
  /** Permanently deletes a recording. Rejects the one currently being written. */
  deleteRecording(id: string): Promise<void>;

  computeStats(series: Series): Promise<Stats | null>;
  computeSpectrum(series: Series, segmentLen?: number): Promise<Spectrum>;
  /** `null` if the series spans too little time or too few samples for any slice. */
  computeSpectrogram(series: Series, slices: number, segmentLen?: number): Promise<Spectrogram | null>;
  computeCurve(throttle: Series, thrust: Series, torque: Series | null, events: RecordingEvent[]): Promise<CurvePoint[]>;

  getSettings(): Promise<AppSettings>;
  updateSettings(settings: AppSettings): Promise<void>;
  getReference(): Promise<Reference>;

  /**
   * Saves bytes to a path the operator chooses: a native "save as" dialog on
   * desktop, a browser download in the mock. Returns false if cancelled.
   */
  saveBytes(bytes: Uint8Array, suggestedName: string, mime: string, filters: { name: string; extensions: string[] }[]): Promise<boolean>;
  /** Copies a recording's CSV to a path the operator chooses. Returns false if cancelled. */
  exportRecordingCsv(id: string, suggestedName: string): Promise<boolean>;
  /** Copies several recordings' CSVs into one folder the operator chooses. Returns false if cancelled. */
  exportRecordingsCsv(ids: string[]): Promise<boolean>;
  /** Writes one recording as a Tyto/RCbenchmark CSV (plus its meta sidecar). Returns false if cancelled. */
  exportTytoCsv(id: string, variant: "steady" | "continuous", suggestedName: string): Promise<boolean>;
  /** Opens an RCbenchmark-style CSV for Comparison's "Add external CSV...". `null` if cancelled. */
  importExternalCsv(): Promise<{ label: string; points: CurvePoint[] } | null>;
}

export const isDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const api: Backend = isDesktop ? tauriBackend : mockBackend;

/**
 * Text of an error thrown by the backend, whatever its shape.
 *
 * A `{ code, message }` error (see `app/crates/tb-core/src/error.rs`) gets its `code` translated
 * into the active language, with the English `message` kept alongside for the technical detail
 * (an OS error string, a device-reported reason) that a fixed translation cannot capture. An
 * error without a known `code`, or of any other shape, falls back to its raw message.
 */
export function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && "message" in error) {
    const code = String((error as { code: unknown }).code);
    const message = String((error as { message: unknown }).message);
    const key = `error.${code}`;
    if (i18n.exists(key)) {
      const label = i18n.t(key);
      return code === "not_connected" ? label : `${label}: ${message}`;
    }
    return message;
  }
  if (typeof error === "string") return error;
  return String(error);
}
