// Data shapes exchanged with the Rust core. They mirror the `serde` output
// of the types in app/crates/tb-core; keep both sides in sync.

export type DriverKind = "nano_pwm" | "manual";
export type ActuatorState = "disarmed" | "armed" | "e_stop" | "failsafe";

/** Phase of the board discovery/connect flow; `lost` means a previously connected board dropped off. */
export type ConnectionState =
  | { state: "idle" }
  | { state: "searching" }
  | { state: "connecting"; port: string }
  | { state: "connected"; port: string }
  | { state: "lost"; reason: string };

export interface ChannelDescriptor {
  id: number;
  sensor_type: number;
  unit: number;
  enabled: boolean;
  invert: boolean;
  calibrated: boolean;
  rate_hz: number;
  gain: number;
  offset: number;
  scale: number;
  cal_time: number;
  name: string;
}

export interface DeviceInfo {
  protocol_version: number;
  firmware: string;
  uid: number;
  channel_count: number;
  capabilities: number;
  defaults_loaded: boolean;
}

/** Why the firmware latched an emergency stop; `pm_lost` means the PM03D power module stopped answering. */
export type EstopCause = "command" | "over_current" | "under_voltage" | "stop_loop" | "pm_lost";

/** Live state of the board's safety and link layer, polled from the firmware each tick. */
export interface DeviceStatus {
  actuator: ActuatorState;
  streaming: boolean;
  config_dirty: boolean;
  defaults_loaded: boolean;
  tx_overflow: boolean;
  pm_present: boolean;
  estop_loop_open: boolean;
  throttle: number;
  pulse_us: number;
  throttle2: number;
  pulse_us2: number;
  tx_dropped: number;
  crc_errors: number;
  loop_max_us: number;
  watchdog_trips: number;
  estop_cause: EstopCause | null;
  uptime_ms: number;
  last_voltage_mv: number;
  last_current_ma: number;
}

export interface LinkStats {
  frames_received: number;
  frames_lost: number;
  decode_errors: number;
}

/** One selectable throttle driver, with whether it can actually be used right now and why not if not. */
export interface DriverOption {
  kind: DriverKind;
  available: boolean;
  detail: string;
  experimental: boolean;
}

export type AlarmLevel = "info" | "warning" | "critical";

export interface Alarm {
  id: number;
  level: AlarmLevel;
  code: string;
  message: string;
  time: string;
}

export interface RecordingStatus {
  id: string;
  path: string;
  elapsed_s: number;
  rows: number;
  dropped_rows: number;
}

/** Progress of a running throttle test profile; `measuring` is false during a level's discard window. */
export interface ProfileStatus {
  name: string;
  elapsed_s: number;
  total_s: number;
  segment_index: number;
  segment_kind: string;
  measuring: boolean;
}

export interface BenchSnapshot {
  connection: ConnectionState;
  simulated: boolean;
  device: DeviceInfo | null;
  channels: ChannelDescriptor[];
  status: DeviceStatus | null;
  link: LinkStats;
  driver: DriverKind | null;
  driver_options: DriverOption[];
  actuator: ActuatorState | null;
  setpoint: number;
  setpoint2: number;
  recording: RecordingStatus | null;
  profile: ProfileStatus | null;
  tare_age_s: number | null;
  /** Last one-point check per channel id (as a string), this session. */
  last_checks: Record<string, CheckPointResult>;
  alarms: Alarm[];
}

/** One reading on one channel: `raw` is the untouched device count, `value` is it converted to engineering units. */
export interface Sample {
  channel: number;
  t: number;
  raw: number;
  value: number;
}

/** Everything the core pushes to the window; `samples` arrives at high rate and bypasses React state, see `liveBuffer`. */
export type BenchEvent =
  | { type: "snapshot"; payload: BenchSnapshot }
  | { type: "samples"; payload: Sample[] }
  | { type: "alarm"; payload: Alarm };

export interface Series {
  t: number[];
  v: number[];
}

export interface Stats {
  count: number;
  mean: number;
  std: number;
  min: number;
  max: number;
  peak_to_peak: number;
  rate_hz: number;
}

export interface Spectrum {
  freq_hz: number[];
  amplitude: number[];
  rate_hz: number;
  resolution_hz: number;
  segments: number;
}

export interface Spectrogram {
  /** Slice centres, seconds since the series' first sample. */
  times: number[];
  freq_hz: number[];
  /** `matrix[sliceIndex][freqIndex]`. */
  matrix: number[][];
}

export interface CurvePoint {
  throttle: number;
  t0: number;
  t1: number;
  thrust_mean: number;
  thrust_std: number;
  torque_mean: number | null;
  torque_std: number | null;
  thrust_per_torque: number | null;
  samples: number;
}

export type Esc2Mode = "off" | "same" | "ratio" | "independent";

export interface Esc2Config {
  mode: Esc2Mode;
  /** ESC2 target as a multiple of ESC1's, used only in "ratio" mode. */
  k: number;
}

/** Throttle targets and durations are integers 0 to 100 and seconds, matching the file format. */
export type Segment =
  | { kind: "transition"; target: number; duration_s: number; easing_pct: number; esc2_target?: number | null }
  | { kind: "level"; duration_s: number; measure: boolean; discard_s: number }
  | { kind: "pause"; duration_s: number }
  | { kind: "ramp"; target: number; duration_s: number; esc2_target?: number | null };

export interface Profile {
  schema: number;
  name: string;
  description: string;
  soft_slope_pct_s: number;
  end_at_zero: boolean;
  esc2: Esc2Config;
  segments: Segment[];
}

export interface TestSetup {
  motor: { brand: string; model: string; kv: number | null; stator: string; poles: number | null; mass_g: number | null; kind: string; condition: string };
  propeller: { brand: string; model: string; diameter_in: number | null; pitch_in: number | null; blades: number | null; material: string; direction: string; mass_g: number | null; condition: string };
  esc: { brand: string; model: string; current_a: number | null; protocol: string; firmware: string };
  battery: { chemistry: string; cells: number | null; capacity_mah: number | null; start_voltage: number | null };
  test: { operator: string; ambient_temp_c: number | null; altitude_m: number | null; notes: string };
}

export interface RecordingSummary {
  id: string;
  path: string;
  started_at: string;
  duration_s: number;
  state: "recording" | "complete" | "interrupted" | "recovered";
  rows: number;
  motor: string;
  propeller: string;
  notes: string;
  event_count: number;
  /** The throttle test profile run during this recording, if any. */
  profile: Profile | null;
}

export interface RecordingEvent {
  t_s: number;
  kind: string;
  message: string;
}

export interface SessionMeta {
  id: string;
  started_at: string;
  ended_at: string | null;
  state: RecordingSummary["state"];
  driver: DriverKind;
  /** The throttle test profile run during this recording, if any, in full. */
  profile: Profile | null;
  events: RecordingEvent[];
  rows: number;
  dropped_rows: number;
  frames_lost: number;
  duration_s: number;
}

export interface ChannelSeries {
  channel_id: number;
  sensor_type: number;
  key: string;
  name: string;
  unit: string;
  series: Series;
}

export interface RecordingData {
  meta: SessionMeta;
  setup: TestSetup;
  channels: ChannelSeries[];
}

export interface AppSettings {
  language: string;
  data_dir: string | null;
  auto_connect: boolean;
  preferred_driver: DriverKind | null;
  units: { force: "gf" | "kgf" | "n"; torque: "nm" | "nmm" };
  gravity: number;
  csv: { column_naming: "name" | "id"; include_raw: boolean };
  safety: {
    max_throttle: number; max_rise_per_s: number; max_thrust_n: number | null; max_torque_nm: number | null;
    max_current_a: number | null; min_voltage_v: number | null; ui_timeout_ms: number;
  };
  display: { window_s: number; smoothing_samples: number; mains_filter: "off" | "50" | "60" };
  calibration: { torque_arm_mm: number; force_ratio: number; capture_seconds: number; thrust_points_g: number[]; torque_points_g: number[] };
  tare_max_age_min: number;
  channel_names: Record<string, string>;
  /** Load cell type and rated capacity applied to each channel (channel id as a string). */
  channel_load_cell: Record<string, ChannelLoadCell>;
  /** Non-linearity (% of span) from each channel's last base calibration. */
  channel_nonlinearity_pct: Record<string, number>;
  /** One-point check tolerance, % of the applied reference value. */
  check_tolerance_pct: number;
  crosstalk: Crosstalk;
}

/** Thrust/torque coupling measured during calibration (docs/calibration.md, "Cross-talk"). */
export interface Crosstalk {
  /** N·m per N: slope of the torque reading against applied thrust. */
  c_qt: number;
  /** N per N·m: slope of the thrust reading against applied torque. */
  c_tq: number;
  /** Unix time of the last fit, 0 if never fit. */
  date: number;
  thrust_cal_date: number;
  torque_cal_date: number;
  enabled: boolean;
}

export interface ChannelLoadCell {
  profile_id: string;
  capacity_kg: number;
}

export interface LoadCellProfile {
  id: string;
  label: string;
  sensitivity_mv_v: number;
}

/** Static catalogue and factory defaults fetched once at startup, not part of the live bench state. */
export interface Reference {
  sensor_catalog: { code: number; key: string; label: string; unit: string }[];
  load_cell_profiles: LoadCellProfile[];
  setup_options: Record<string, (string | number)[]>;
  default_settings: AppSettings;
  data_dir: string;
  app_version: string;
  protocol_version: number;
}

/** A serial port the board could be on, offered to the operator when automatic discovery is ambiguous. */
export interface PortCandidate {
  port: string;
  vid: number | null;
  pid: number | null;
  product: string | null;
  role: "acquisition_board" | "unknown";
}

export interface RawCapture {
  mean: number;
  std: number;
  samples: number;
}

export interface CalPoint {
  mass_g: number;
  reference: number;
  raw_mean: number;
  raw_std: number;
  samples: number;
  /** Mean raw reading of the other thrust/torque channel, for the cross-talk fit. */
  other_raw_mean: number | null;
}

export interface CheckPointResult {
  channel: number;
  mass_g: number;
  /** Force ratio (thrust) or lever arm in mm (torque), whichever applies. */
  geometry: number;
  reference: number;
  reading: number;
  difference: number;
  difference_pct: number;
  noise: number;
  tolerance_pct: number;
  pass: boolean;
  cal_time: number;
  time: string;
}

export interface CalFit {
  scale: number;
  offset: number;
  invert: boolean;
  r_squared: number;
  residuals: number[];
  max_error: number;
  nonlinearity_pct: number;
}

/** Error returned by every backend call that fails. */
export interface BackendError {
  code: string;
  message: string;
}

/** Sensor type codes (protocol ids). */
export const SENSOR = { thrust: 1, torque: 2, throttle: 64 } as const;
/** Parameter field ids for load-cell channels. */
export const CHANNEL_FIELD = { enabled: 1, gain: 2, offset: 3, scale: 4, invert: 5, calTime: 6, sensorType: 7 } as const;
