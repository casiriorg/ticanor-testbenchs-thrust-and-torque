import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { CalibrationIcon, DeviceIcon, GaugeIcon, SettingsIcon, WarningIcon } from "../components/Icons";
import { InfoTip } from "../components/InfoTip";
import { EscCalibrationDialog } from "../components/EscCalibrationDialog";
import { NumberField, Section, SelectField, ToggleField } from "../components/Fields";
import { api } from "../services/backend";
import type { AppSettings, CalFit, ChannelDescriptor } from "../services/types";
import { CHANNEL_FIELD, SENSOR } from "../services/types";
import { useBench } from "../stores/benchStore";
import { prettyChannelName } from "../utils/units";

type GlobalField = { name: string; percent?: boolean; choices?: { value: number; key: string }[]; rateOptions?: boolean; info?: string };

/** Board settings with no protective role: ESC signal timing and sensor wiring/identification.
 * Changing these cannot by itself let the motor do something unsafe. */
const OUTPUT_FIELDS: GlobalField[] = [
  { name: "pwm_min_us" },
  { name: "pwm_max_us" },
  { name: "pwm_freq_hz" },
  { name: "disarmed_output", choices: [{ value: 0, key: "minPulse" }, { value: 1, key: "noSignal" }] },
  { name: "rate_pin", info: "device.ratePinInfo" },
  { name: "rate_sps", rateOptions: true, info: "device.rateSpsInfo" },
  { name: "pm_i2c_addr", info: "device.pmAddrInfo" },
  { name: "pm_shunt_micro_ohm" },
  { name: "rpm_pulses_per_rev" },
  { name: "rpm_min_period_us" },
  { name: "ir_diagnostic_enabled", choices: [{ value: 0, key: "off" }, { value: 1, key: "on" }] },
  { name: "accel1_enabled", choices: [{ value: 0, key: "off" }, { value: 1, key: "on" }] },
  { name: "accel2_enabled", choices: [{ value: 0, key: "off" }, { value: 1, key: "on" }] },
];

/** The firmware's half of the safety layering (the other half is `SafetySupervisor`
 * on the PC, under Settings > Safety limits): ceiling, rise limit, watchdog and the
 * electrical/e-stop trips (see ../docs/safety.md). */
const SAFETY_FIELDS: GlobalField[] = [
  { name: "throttle_max", percent: true },
  { name: "slew_per_sec", percent: true, info: "device.slewInfo" },
  { name: "watchdog_ms", info: "device.watchdogInfo" },
  { name: "current_max_ma", info: "device.currentMaxInfo" },
  { name: "current_trip_ms" },
  { name: "voltage_min_mv", info: "device.voltageMinInfo" },
  { name: "buzzer_pin", info: "device.pin255Info" },
  { name: "estop_sense_pin", info: "device.pin255Info" },
  { name: "estop_sense_active", choices: [{ value: 0, key: "levelLow" }, { value: 1, key: "levelHigh" }] },
];

function ChannelRow({ channel }: { channel: ChannelDescriptor }) {
  const { t } = useTranslation();
  const run = useBench((s) => s.run);
  const profiles = useBench((s) => s.reference?.load_cell_profiles ?? []);
  const settings = useBench((s) => s.settings);
  const save = useBench((s) => s.saveSettings);
  const assigned = settings?.channel_load_cell[String(channel.id)];
  const [profileId, setProfileId] = useState(assigned?.profile_id ?? profiles[0]?.id ?? "");
  const [capacity, setCapacity] = useState<number | null>(assigned && assigned.capacity_kg > 0 ? assigned.capacity_kg : 10);
  // Lever arm of the BP1 head: torque axis to the M4 transmission rod (docs/hardware.md).
  const [arm, setArm] = useState<number | null>(30.5);
  const isTorque = channel.sensor_type === SENSOR.torque;
  const set = (field: number, value: number) => void run(() => api.setChannelParam(channel.id, field, "u32", value));

  const applyProfile = async () => {
    if (capacity === null || capacity <= 0) return;
    const applied = await run(() => api.applyLoadCellProfile(channel.id, profileId, capacity, isTorque ? arm : null));
    if (applied === undefined || !settings) return;
    // Remembered so the monitor knows this channel's rated capacity (the "cell max" line).
    void save({ ...settings, channel_load_cell: { ...settings.channel_load_cell, [String(channel.id)]: { profile_id: profileId, capacity_kg: capacity } } });
  };

  return (
    <tr>
      <td><strong>{prettyChannelName(channel.name)}</strong></td>
      <td><input type="checkbox" aria-label={t("device.enabled")} checked={channel.enabled} onChange={(e) => set(CHANNEL_FIELD.enabled, e.target.checked ? 1 : 0)} /></td>
      <td>
        <select aria-label={t("device.gain")} value={channel.gain} onChange={(e) => set(CHANNEL_FIELD.gain, Number(e.target.value))}>
          <option value={128}>128</option>
          <option value={64}>64</option>
        </select>
      </td>
      <td><input type="checkbox" aria-label={t("device.invert")} checked={channel.invert} onChange={(e) => set(CHANNEL_FIELD.invert, e.target.checked ? 1 : 0)} /></td>
      <td className="n mono">{channel.offset}</td>
      <td className="n mono">{channel.scale.toFixed(1)}</td>
      <td>{channel.calibrated ? new Date(channel.cal_time * 1000).toLocaleDateString() : <em className="warn">{t("device.nominal")}</em>}</td>
      <td>
        <div className="row tight">
          <select aria-label={t("device.cellType")} title={t("device.cellType")} value={profileId} onChange={(e) => setProfileId(e.target.value)}>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <input type="number" step={0.1} min={0} className="short" aria-label={t("device.cellCapacity")} title={t("device.cellCapacity")} value={capacity ?? ""} onChange={(e) => setCapacity(Number.isNaN(e.target.valueAsNumber) ? null : e.target.valueAsNumber)} />
          {isTorque && <input type="number" step={0.1} className="short" aria-label={t("device.torqueArm")} title={t("device.torqueArm")} value={arm ?? ""} onChange={(e) => setArm(Number.isNaN(e.target.valueAsNumber) ? null : e.target.valueAsNumber)} />}
          <button disabled={capacity === null || capacity <= 0} title={t("device.applyProfileInfo")} onClick={() => void applyProfile()}>{t("device.applyProfile")}</button>
        </div>
      </td>
    </tr>
  );
}

/** Loads/writes the board's global (non-channel) EEPROM parameters. Shared by the
 * Output and Safety sections, which are two views onto the same parameter blob.
 * `enabled` is false while there is no device, so it never queries one that isn't there. */
function useBoardParams(enabled: boolean) {
  const run = useBench((s) => s.run);
  const dirty = useBench((s) => s.snapshot?.status?.config_dirty ?? false);
  const armed = useBench((s) => s.snapshot?.actuator === "armed");
  const [values, setValues] = useState<Record<string, number> | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!enabled) return;
    const loaded = await run(() => api.getGlobalParams());
    if (loaded) setValues(loaded);
  }, [run, enabled]);
  useEffect(() => void reload(), [reload]);

  // Each field is written to the board when it loses focus or changes.
  const write = async (name: string, shown: number | null, percent?: boolean) => {
    if (shown === null) return;
    const value = Math.round(percent ? shown * 100 : shown);
    await run(() => api.setGlobalParam(name, value));
    await reload();
  };

  return { values, armed, dirty, message, setMessage, run, reload, write };
}

function BoardFieldsGrid({ fields, values, armed, write }: { fields: GlobalField[]; values: Record<string, number>; armed: boolean; write: (name: string, shown: number | null, percent?: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <div className="form-grid">
      {fields.map((f) => {
        const shown = f.percent ? values[f.name] / 100 : values[f.name];
        if (f.choices) {
          const [off, on] = f.choices;
          return (
            <ToggleField
              key={f.name}
              id={`g-${f.name}`}
              label={t(`device.${f.name}`)}
              info={f.info && t(f.info)}
              value={values[f.name]}
              options={[{ value: off.value, label: t(`device.${off.key}`) }, { value: on.value, label: t(`device.${on.key}`) }]}
              disabled={armed}
              onChange={(v) => void write(f.name, v)}
            />
          );
        }
        if (f.rateOptions) {
          return <SelectField key={f.name} id={`g-${f.name}`} label={t(`device.${f.name}`)} info={f.info && t(f.info)} value={values[f.name]} options={[10, 80].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => void write(f.name, v)} />;
        }
        return (
          <label key={f.name} className="field" htmlFor={`g-${f.name}`}>
            <span className="field-label">{t(`device.${f.name}`)}{f.info && <InfoTip text={t(f.info)} />}</span>
            <input id={`g-${f.name}`} type="number" disabled={armed} defaultValue={shown} key={`${f.name}-${shown}`} onBlur={(e) => e.target.valueAsNumber !== shown && void write(f.name, Number.isNaN(e.target.valueAsNumber) ? null : e.target.valueAsNumber, f.percent)} />
          </label>
        );
      })}
    </div>
  );
}

/** Save/load-defaults controls for the board's global parameters. Shown once (under
 * Safety, the last of the two sections sharing this parameter blob), not per-section,
 * since both act on the whole blob at once. */
function BoardFooter({ board }: { board: ReturnType<typeof useBoardParams> }) {
  const { t } = useTranslation();
  const { armed, dirty, message, setMessage, run, reload } = board;
  return (
    <div className="row">
      {dirty && <span className="chip warn">{t("device.dirty")}</span>}
      {message && <span className="small">{message}</span>}
      <span className="grow" />
      <button disabled={armed} onClick={() => void run(() => api.loadDeviceDefaults()).then(reload)}>{t("device.loadDefaults")}</button>
      <button id="save-eeprom" className="primary" disabled={armed} onClick={() => void run(() => api.saveDeviceConfig().then(() => true)).then((ok) => ok && setMessage(t("device.saved")))}>{t("device.saveEeprom")}</button>
    </div>
  );
}

/** Multi-point calibration with known masses. */
/** The last one-point check done this session for one channel, if any. */
function LastCheck({ channelId }: { channelId: number }) {
  const { t } = useTranslation();
  const result = useBench((s) => s.snapshot?.last_checks[String(channelId)]);
  if (!result) return null;
  return (
    <p className={`small ${result.pass ? "ok" : "warn"}`}>
      {t("check.open")}: {new Date(result.time).toLocaleString()} · {t("check.difference")} <strong>{result.difference_pct.toFixed(2)} %</strong>
      {" "}(<strong>{result.pass ? t("check.pass") : t("check.fail")}</strong>)
    </p>
  );
}

/** Full scale of one load-cell channel, in N (thrust) or N·m (torque); `null`
 * if it has no rated capacity assigned. */
function fullScaleN(cell: ChannelDescriptor | undefined, settings: AppSettings, gravity: number): number | null {
  if (!cell) return null;
  const assigned = settings.channel_load_cell[String(cell.id)];
  if (!assigned || assigned.capacity_kg <= 0) return null;
  const thrustFs = assigned.capacity_kg * gravity;
  return cell.sensor_type === SENSOR.torque ? thrustFs * (settings.calibration.torque_arm_mm / 1000) : thrustFs;
}

/** Read-only summary of the thrust/torque coupling measured during
 * calibration, with the toggle to apply the correction in analysis/export. */
function CrosstalkPanel({ cells }: { cells: ChannelDescriptor[] }) {
  const { t } = useTranslation();
  const settings = useBench((s) => s.settings)!;
  const save = useBench((s) => s.saveSettings);
  const thrust = cells.find((c) => c.sensor_type === SENSOR.thrust);
  const torque = cells.find((c) => c.sensor_type === SENSOR.torque);
  const { crosstalk } = settings;
  if (crosstalk.date === 0) return null;

  const thrustFs = fullScaleN(thrust, settings, settings.gravity);
  const torqueFs = fullScaleN(torque, settings, settings.gravity);
  const qtPct = thrustFs && torqueFs ? (Math.abs(crosstalk.c_qt) * thrustFs) / torqueFs * 100 : null;
  const tqPct = thrustFs && torqueFs ? (Math.abs(crosstalk.c_tq) * torqueFs) / thrustFs * 100 : null;
  const classify = (pct: number | null) => (pct === null ? "" : pct < 0.5 ? t("device.xtalkNegligible") : pct <= 2 ? t("device.xtalkCorrectable") : t("device.xtalkMechanical"));
  const stale = (thrust && crosstalk.thrust_cal_date !== thrust.cal_time) || (torque && crosstalk.torque_cal_date !== torque.cal_time);

  return (
    <div className="panel-sub">
      <h4>{t("device.crosstalk")}{stale && <em className="warn"> ({t("device.xtalkStale")})</em>}</h4>
      <p className="small muted">
        c_QT: <strong>{crosstalk.c_qt.toFixed(5)}</strong> N·m/N{qtPct !== null && <> ({qtPct.toFixed(2)} % FS, {classify(qtPct)})</>}
        {" · "}
        c_TQ: <strong>{crosstalk.c_tq.toFixed(5)}</strong> N/N·m{tqPct !== null && <> ({tqPct.toFixed(2)} % FS, {classify(tqPct)})</>}
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={crosstalk.enabled}
          onChange={(e) => void save({ ...settings, crosstalk: { ...crosstalk, enabled: e.target.checked } })}
        />
        {t("device.xtalkCorrection")}
      </label>
    </div>
  );
}

function Calibration({ channels }: { channels: ChannelDescriptor[] }) {
  const { t } = useTranslation();
  const settings = useBench((s) => s.settings)!;
  const save = useBench((s) => s.saveSettings);
  const run = useBench((s) => s.run);
  const draft = useBench((s) => s.calibrationDraft);
  const setDraft = useBench((s) => s.setCalibrationDraft);
  const cells = channels.filter((c) => c.sensor_type <= 3);
  // Kept in the store (and localStorage), not local state: it must survive switching
  // tabs and the computer sleeping, not just re-renders. See `CalibrationDraft`.
  const channelId = draft?.channelId ?? cells[0]?.id ?? 1;
  const mass = draft?.mass ?? 0;
  const points = draft?.points ?? [];
  const [fit, setFit] = useState<CalFit | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const channel = cells.find((c) => c.id === channelId);
  const kind = channel?.sensor_type === SENSOR.torque ? "torque" : "thrust";
  const unit = kind === "torque" ? "N·m" : "N";
  const suggested = kind === "torque" ? settings.calibration.torque_points_g : settings.calibration.thrust_points_g;
  const geometry = (patch: Partial<typeof settings.calibration>) => void save({ ...settings, calibration: { ...settings.calibration, ...patch } });

  const selectChannel = (id: number) => setDraft({ channelId: id, mass: 0, points: [] });
  const setMass = (v: number | null) => setDraft({ channelId, mass: v, points });

  useEffect(() => {
    setDone(false);
    if (points.length < 2) return setFit(null);
    api.fitCalibration(points).then(setFit).catch(() => setFit(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points]);

  const capture = async () => {
    if (mass === null) return;
    setBusy(true);
    const point = await run(() => api.captureCalibrationPoint(channelId, kind, mass));
    setBusy(false);
    if (point) setDraft({ channelId, mass, points: [...points.filter((x) => x.mass_g !== point.mass_g), point].sort((a, b) => a.mass_g - b.mass_g) });
  };

  const apply = async () => {
    const applied = await run(() => api.applyCalibration(channelId, points));
    // Applied means it is now safely on the device (EEPROM); the draft has done its job.
    if (applied) {
      setDone(true);
      setDraft(null);
    }
  };

  if (!channel) return null;
  return (
    <>
      <div className="form-grid">
        <SelectField id="cal-channel" label={t("device.calChannel")} value={channelId} options={cells.map((c) => ({ value: c.id, label: prettyChannelName(c.name) }))} onChange={(v) => v && selectChannel(v)} />
        {kind === "torque"
          ? <NumberField id="cal-arm" label={t("device.calArm")} value={settings.calibration.torque_arm_mm} onChange={(v) => v && geometry({ torque_arm_mm: v })} />
          : <NumberField id="cal-ratio" label={t("device.forceRatio")} value={settings.calibration.force_ratio} onChange={(v) => v && geometry({ force_ratio: v })} />}
        <label className="field"><span>{t("device.gravity")}</span><input value={settings.gravity} readOnly /></label>
      </div>
      <p className="muted small">
        {t("device.currentCal")}:{" "}
        {channel.calibrated ? (
          <>{t("device.scale")} <strong>{channel.scale.toFixed(1)}</strong> · {t("device.offset")} <strong>{channel.offset}</strong> · {new Date(channel.cal_time * 1000).toLocaleDateString()}</>
        ) : (
          <em className="warn">{t("device.nominal")}</em>
        )}
      </p>
      <LastCheck channelId={channelId} />
      <div className="row tight">
        <NumberField id="cal-mass" label={t("device.mass")} value={mass} onChange={setMass} />
        <button id="cal-capture" className="primary" disabled={busy || mass === null} onClick={() => void capture()}>{busy ? t("device.capturing") : t("device.capture")}</button>
        <span className="muted small">{t("device.suggested")}:</span>
        {suggested.map((g) => <button key={g} className="link" onClick={() => setMass(g)}>{g} g</button>)}
      </div>

      {points.length > 0 && (
        <table>
          <thead><tr><th className="n">g</th><th className="n">{t("device.reference")} ({unit})</th><th className="n">{t("device.rawMean")}</th><th className="n">{t("device.noise")}</th><th className="n">{t("device.residual")} ({unit})</th></tr></thead>
          <tbody>
            {points.map((p, i) => (
              <tr key={p.mass_g}>
                <td className="n">{p.mass_g}</td><td className="n">{p.reference.toFixed(4)}</td><td className="n mono">{p.raw_mean.toFixed(0)}</td><td className="n mono">{p.raw_std.toFixed(0)}</td>
                <td className="n">{fit ? fit.residuals[i]?.toFixed(4) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {fit && (
        <>
          <p className="fit">
            {t("device.scale")}: <strong>{fit.scale.toFixed(1)}</strong> · {t("device.offset")}: <strong>{fit.offset.toFixed(0)}</strong> · {t("device.r2")}: <strong>{fit.r_squared.toFixed(6)}</strong> · {t("device.maxError")}: <strong>{fit.max_error.toFixed(4)} {unit}</strong> · {t("device.nonlinearity")}: <strong>{fit.nonlinearity_pct.toFixed(3)} %</strong>
          </p>
          {fit.invert && <p className="notice">{t("device.inverted")}</p>}
        </>
      )}
      <div className="row">
        {done && <span className="small">{t("device.calApplied")}</span>}
        <span className="grow" />
        <button disabled={points.length === 0} onClick={() => setDraft({ channelId, mass, points: [] })}>{t("device.clear")}</button>
        <button id="cal-apply" className="primary" disabled={!fit} onClick={() => void apply()}>{t("device.applyCal")}</button>
      </div>
      <CrosstalkPanel cells={cells} />
    </>
  );
}

/**
 * The "Device" screen: per-channel sensor table (gain, invert, offset, scale, calibration
 * state, assigned load cell type), the board's global parameters, cross-talk and ESC
 * calibration. Shows a placeholder instead of all of this while no board is connected, since
 * none of it can be read or written without one.
 */
export function DeviceView() {
  const { t } = useTranslation();
  const snapshot = useBench((s) => s.snapshot)!;
  const device = snapshot.device;
  const board = useBoardParams(!!device);
  const [calibratingEsc, setCalibratingEsc] = useState(false);
  if (!device) return <p className="muted empty">{t("device.needConnection")}</p>;
  const cells = snapshot.channels.filter((c) => c.sensor_type <= 3);
  const canCalibrateEsc = snapshot.driver === "nano_pwm" && snapshot.actuator === "disarmed";

  return (
    <div className="stack">
      <Section title={t("device.channels")} info={t("device.channelsSaveHint")} icon={<GaugeIcon />}>
        <div className="table-scroll">
          <table>
            <thead><tr><th /><th>{t("device.enabled")}</th><th>{t("device.gain")}</th><th>{t("device.invert")}</th><th className="n">{t("device.offset")}</th><th className="n">{t("device.scale")}</th><th>{t("device.calibrated")}</th><th>{t("device.cellType")}</th></tr></thead>
            <tbody>{cells.map((c) => <ChannelRow key={c.id} channel={c} />)}</tbody>
          </table>
        </div>
        {board.values && (
          <div className="row">
            {board.dirty && <span className="chip warn">{t("device.dirty")}</span>}
            {board.message && <span className="small">{board.message}</span>}
            <span className="grow" />
            <button disabled={board.armed} onClick={() => void board.run(() => api.saveDeviceConfig().then(() => true)).then((ok) => ok && board.setMessage(t("device.saved")))}>{t("device.saveEeprom")}</button>
          </div>
        )}
      </Section>
      <Section title={t("device.calibration")} info={t("device.calibrationInfo")} icon={<CalibrationIcon />}>
        <Calibration channels={snapshot.channels} />
        {board.values && (
          <div className="panel-sub">
            <div className="panel-sub-head">
              <h4>{t("device.escCal.section")}<InfoTip text={t("device.escCal.sectionInfo")} /></h4>
              <button
                disabled={!canCalibrateEsc}
                title={!canCalibrateEsc ? (snapshot.driver !== "nano_pwm" ? t("device.escCal.needDriver") : t("device.escCal.needDisarmed")) : undefined}
                onClick={() => setCalibratingEsc(true)}
              >
                {t("device.escCal.start")}…
              </button>
            </div>
          </div>
        )}
      </Section>
      {board.values && (
        <>
          <Section title={t("device.output")} info={t("device.outputInfo")} icon={<SettingsIcon />}>
            <BoardFieldsGrid fields={OUTPUT_FIELDS} values={board.values} armed={board.armed} write={board.write} />
          </Section>
          <Section title={t("device.safety")} info={t("device.safetyInfo")} icon={<WarningIcon />} danger>
            <BoardFieldsGrid fields={SAFETY_FIELDS} values={board.values} armed={board.armed} write={board.write} />
            <BoardFooter board={board} />
          </Section>
        </>
      )}
      <Section title={t("device.info")} icon={<DeviceIcon />}>
        <p>{t("device.firmware")} <strong>{device.firmware}</strong> · {t("device.protocol")} <strong>{device.protocol_version}</strong> · {t("device.uid")} <span className="mono">{device.uid.toString(16).toUpperCase().padStart(8, "0")}</span></p>
      </Section>
      {calibratingEsc && <EscCalibrationDialog onClose={() => setCalibratingEsc(false)} />}
    </div>
  );
}
