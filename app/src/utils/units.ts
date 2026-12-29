// Unit conversion for display. Everything is stored and transmitted in SI
// (newtons, newton metres); only the screen converts.

import i18n from "../i18n";
import type { AppSettings, ChannelDescriptor } from "../services/types";
import { SENSOR } from "../services/types";

export const STANDARD_GRAVITY = 9.80665;
/** Manufacturer overload margin applied to a cell's rated capacity to get its survivable
 * maximum. Mirrors `LOAD_CELL_OVERLOAD_RATIO` in `crates/tb-core/src/config/defaults.rs`. */
export const LOAD_CELL_OVERLOAD_RATIO = 1.05;

export function forceUnitLabel(unit: AppSettings["units"]["force"]): string {
  return { gf: "gf", kgf: "kgf", n: "N" }[unit];
}

/** Grams-force are defined with standard gravity, not local gravity. */
export function forceFromNewton(newton: number, unit: AppSettings["units"]["force"]): number {
  if (unit === "gf") return (newton / STANDARD_GRAVITY) * 1000;
  if (unit === "kgf") return newton / STANDARD_GRAVITY;
  return newton;
}

export function torqueUnitLabel(unit: AppSettings["units"]["torque"]): string {
  return unit === "nm" ? "N·m" : "N·mm";
}

export function torqueFromNewtonMetre(value: number, unit: AppSettings["units"]["torque"]): number {
  return unit === "nm" ? value : value * 1000;
}

/** Converter and label for a channel, chosen by its sensor type code. */
export function channelDisplay(sensorType: number, units: AppSettings["units"]): { convert: (v: number) => number; unit: string; digits: number } {
  switch (sensorType) {
    case 1:
    case 3:
      return { convert: (v) => forceFromNewton(v, units.force), unit: forceUnitLabel(units.force), digits: units.force === "gf" ? 1 : 3 };
    case 2:
      return { convert: (v) => torqueFromNewtonMetre(v, units.torque), unit: torqueUnitLabel(units.torque), digits: units.torque === "nm" ? 4 : 1 };
    case 64:
      return { convert: (v) => v * 100, unit: "%", digits: 1 };
    case 32:
      return { convert: (v) => v, unit: "V", digits: 2 };
    case 33:
      return { convert: (v) => v, unit: "A", digits: 2 };
    default:
      return { convert: (v) => v, unit: "", digits: 3 };
  }
}

/**
 * Configured limits for a load cell channel, in SI (N, or N·m for torque).
 * `safety` is the operator-configured cut-off (Settings > safety); `cellMax`
 * is the assigned cell's rated overload ceiling. Either can be `null` when
 * not configured/assigned.
 */
export function channelLimitsSI(channel: ChannelDescriptor, settings: AppSettings): { safety: number | null; cellMax: number | null } {
  if (channel.sensor_type > 3) return { safety: null, cellMax: null };
  const isTorque = channel.sensor_type === SENSOR.torque;
  const safety = isTorque ? settings.safety.max_torque_nm : settings.safety.max_thrust_n;
  const assigned = settings.channel_load_cell[String(channel.id)];
  if (!assigned || assigned.capacity_kg <= 0) return { safety, cellMax: null };
  const forceN = assigned.capacity_kg * LOAD_CELL_OVERLOAD_RATIO * settings.gravity;
  return { safety, cellMax: isTorque ? forceN * (settings.calibration.torque_arm_mm / 1000) : forceN };
}

// Channel keys with an existing translation elsewhere in the app (reused rather than
// duplicated). Anything not listed here (rpm, ir_level, the accel axes) has no natural
// word to translate in every language, so it keeps a plain English label instead of
// forcing one.
const CHANNEL_NAME_KEYS: Record<string, string> = { thrust: "lib.thrust", torque: "lib.torque", throttle: "lib.throttle", thrott2: "lib.throttle2" };
const CHANNEL_NAME_OVERRIDES: Record<string, string> = { rpm: "RPM", ir_level: "IR level" };

/**
 * The PM03D power-monitor firmware names its two channels "V-226"/"I-226" or
 * "V-228"/"I-228" (`PowerMonitorSensor.cpp`): the suffix is the detected chip
 * (INA226 or INA228), kept because the two differ in resolution and full-scale.
 * That detail belongs in a tooltip, not the title, so it is parsed out here.
 */
function parsePowerMonitorName(raw: string): { key: "voltage" | "current"; chip: string } | null {
  const m = /^([vi])-(\d{3})$/i.exec(raw);
  return m ? { key: m[1].toLowerCase() === "v" ? "voltage" : "current", chip: `INA${m[2]}` } : null;
}

/**
 * The accelerometer firmware appends one letter to its channel name, but only for a chip
 * other than the MPU6050 this bench shipped with (`Mpu6050Sensor.cpp`'s 8-byte channel
 * name limit leaves room for one): "a" for an MPU9250, "b" for an MPU9255 (both found on a
 * GY-91 breakout). A plain "acc1_x" is an MPU6050, same as before this distinction existed.
 */
function parseAccelName(raw: string): { unit: string; axis: string; chip: string } | null {
  const m = /^acc(\d+)_([xyz])([ab])?$/i.exec(raw);
  if (!m) return null;
  const chip = m[3]?.toLowerCase() === "a" ? "MPU9250" : m[3]?.toLowerCase() === "b" ? "MPU9255" : "MPU6050";
  return { unit: m[1], axis: m[2].toUpperCase(), chip };
}

/**
 * Display label for a raw firmware channel name (`ChannelDescriptor.name`), localised to
 * the active language where a translation exists (e.g. "thrust" becomes "Empuje" in
 * Spanish). Otherwise falls back to a readable label: "acc1_x" (accelerometer unit 1, X
 * axis) becomes "Accel. 1 X" instead of the naive "Acc1_x" a plain capitalised first
 * letter would give.
 */
export function prettyChannelName(raw: string): string {
  const power = parsePowerMonitorName(raw);
  if (power) return i18n.t(`lib.${power.key}`);
  const key = CHANNEL_NAME_KEYS[raw.toLowerCase()];
  if (key) return i18n.t(key);
  const accel = parseAccelName(raw);
  if (accel) return `Accel. ${accel.unit} ${accel.axis}`;
  const override = CHANNEL_NAME_OVERRIDES[raw.toLowerCase()];
  if (override) return override;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/** Tooltip text for `prettyChannelName`'s PM03D and accelerometer cases, or `null` for
 * channels with nothing extra to say. */
export function channelInfoTip(raw: string): string | null {
  const power = parsePowerMonitorName(raw);
  if (power) return i18n.t("live.detectedChip", { chip: power.chip });
  const accel = parseAccelName(raw);
  return accel ? i18n.t("live.detectedChip", { chip: accel.chip }) : null;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

/**
 * Date and time formatted for the app's own language (`i18n.language`), not the browser's:
 * without this, a Spanish UI on an English-locale OS (or the reverse) would show every
 * timestamp in the other language's date order and AM/PM convention while everything
 * else on screen is translated.
 */
export function formatDateTime(value: string | number | Date): string {
  return new Date(value).toLocaleString(i18n.language);
}

export function formatDate(value: string | number | Date): string {
  return new Date(value).toLocaleDateString(i18n.language);
}
