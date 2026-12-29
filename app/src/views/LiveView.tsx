import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { ArmDialog } from "../components/ArmDialog";
import { CheckPointDialog } from "../components/CheckPointDialog";
import { Dialog } from "../components/Dialog";
import { Section, SelectField, Sep } from "../components/Fields";
import { CurveIcon, DisplayIcon, GaugeIcon, PauseIcon, PlayIcon, RecordDotIcon, RestartIcon, SpectrumIcon, TareIcon, VerifyPointIcon, WarningIcon } from "../components/Icons";
import { InfoTip } from "../components/InfoTip";
import type { Line } from "../components/LineChart";
import { LineChart } from "../components/LineChart";
import { ProfilePanel } from "../components/ProfilePanel";
import { SetupForm } from "../components/SetupForm";
import { SpectrumPanel } from "../components/SpectrumPanel";
import { api } from "../services/backend";
import type { AppSettings, ChannelDescriptor } from "../services/types";
import { SENSOR } from "../services/types";
import { useBatteryType } from "../stores/batteryType";
import { useBench } from "../stores/benchStore";
import { liveBuffer } from "../stores/liveBuffer";
import { aliasFrequency, movingAverage, notch } from "../utils/dsp";
import { useTick } from "../utils/hooks";
import { channelDisplay, channelInfoTip, channelLimitsSI, formatDuration, prettyChannelName } from "../utils/units";

/** Sensor type codes for the MPU6050 acceleration axes (`sensor_catalog` in defaults.json). */
const ACCEL_SENSOR_TYPES = new Set([16, 17, 18, 19, 20, 21]);
/** Sensor type code for the PM03D current channel (`sensor_catalog` in defaults.json). */
const CURRENT_SENSOR_TYPE = 33;
/** Sensor type code for the PM03D voltage channel (`sensor_catalog` in defaults.json). */
const VOLTAGE_SENSOR_TYPE = 32;

// Card border and data line color per sensor type. Literal hex, not a CSS variable: these
// feed uPlot's canvas `stroke` (LiveChart/LiveSpectrum), which cannot resolve `var(...)`.
// Voltage and current share one color (both electrical, same card family); every
// acceleration axis shares the same muted grey, matching their already-grey data line
// instead of defaulting to the generic accent teal border every other channel without an
// explicit entry gets from `.readout`'s own CSS.
const COLORS: Record<number, string> = {
  [SENSOR.thrust]: "#3cb8c6",
  [SENSOR.torque]: "#f58518",
  [SENSOR.throttle]: "#b279a2",
  [VOLTAGE_SENSOR_TYPE]: "#46a758",
  [CURRENT_SENSOR_TYPE]: "#46a758",
  ...Object.fromEntries([...ACCEL_SENSOR_TYPES].map((t) => [t, "#9aa"])),
};

/**
 * Per-cell voltage range used to estimate a pack's series cell count and charge level
 * from its total voltage. Approximate on purpose, just to help the operator judge whether
 * the battery on the bench has enough charge left for their test; real discharge curves
 * are not linear and cutoffs vary by brand. The three keys are literally the values
 * `setup_options.battery_chemistry` (`crates/tb-core/src/config/defaults.json`) offers
 * for a recording's own "battery type" field, minus "bench supply" (nothing to estimate
 * cells or charge from): the same string is shared between the two, via `useBatteryType`.
 */
const BATTERY_TYPES = [
  { key: "LiPo", empty: 3.0, full: 4.2, nominal: 3.7 },
  { key: "Li-ion", empty: 3.0, full: 4.2, nominal: 3.6 },
  { key: "LiHV", empty: 3.0, full: 4.35, nominal: 3.8 },
] as const;
/** Charge level under which the voltage card's reading, cell badge and bar turn red. */
const BATTERY_LOW_PCT = 10;
/** Vibration orders of particular interest, shaded on the accelerometer spectrum's side panel. */
const VIBRATION_BAND_HZ: [number, number] = [100, 800];

/**
 * Channel types with a frequency spectrum worth looking at: load cells (resonance),
 * acceleration axes (vibration), and voltage/current (ripple, PWM switching noise).
 * Throttle, RPM and IR level stay in continuous/time form even in spectrum view: a
 * setpoint or a speed reading has no useful spectrum, and RPM's own continuous trace is
 * the one worth watching.
 */
function isSpectrumEligible(sensorType: number): boolean {
  return sensorType <= 3 || ACCEL_SENSOR_TYPES.has(sensorType) || sensorType === VOLTAGE_SENSOR_TYPE || sensorType === CURRENT_SENSOR_TYPE;
}

function channelLabel(channel: ChannelDescriptor, settings: AppSettings): string {
  const name = settings.channel_names[String(channel.id)] ?? channel.name;
  return settings.channel_names[String(channel.id)] ? name.charAt(0).toUpperCase() + name.slice(1) : prettyChannelName(name);
}

/**
 * Estimated series cell count and charge level (0..100) from a pack's total voltage.
 * `cellsOverride` (a user- or recording-confirmed count) is used as-is when given: a
 * sagging pack under load, or one just low on charge, can land close enough to a
 * neighbouring series count's nominal voltage that rounding alone picks the wrong one
 * (e.g. a nearly empty 6S pack misread as 4S), which then also throws off the percentage.
 * Only without one do we fall back to guessing from voltage, as a starting point.
 */
function estimateBattery(voltage: number, chemistry: string, cellsOverride: number | null): { cells: number; pct: number } {
  const type = BATTERY_TYPES.find((b) => b.key === chemistry) ?? BATTERY_TYPES[0];
  const cells = cellsOverride ?? Math.min(14, Math.max(1, Math.round(voltage / type.nominal)));
  const pct = Math.min(100, Math.max(0, ((voltage / cells - type.empty) / (type.full - type.empty)) * 100));
  return { cells, pct };
}

/**
 * Sits in the voltage card's otherwise empty lower area (it has no limits line and no
 * tare/check button, unlike the load cell and current cards): an estimated charge level,
 * from the pack voltage and a cell count and battery type picked here (shared with a
 * recording's own setup dialog, see `useBatteryType`). `battery` is computed by the
 * parent `Readout`, which also needs it to color the main reading. `locked` disables both
 * dropdowns while a recording is in progress, the same way other descriptions of what is
 * on the bench (e.g. the data folder) cannot change mid-recording.
 */
function BatteryIndicator({
  battery, chemistry, onChemistryChange, cells, cellOptions, onCellsChange, locked,
}: {
  battery: { cells: number; pct: number };
  chemistry: string;
  onChemistryChange: (chemistry: string) => void;
  cells: number | null;
  cellOptions: number[];
  onCellsChange: (cells: number | null) => void;
  locked: boolean;
}) {
  const { t } = useTranslation();
  const low = battery.pct < BATTERY_LOW_PCT;
  return (
    <div className="battery-indicator">
      <div className="battery-row">
        <span className={`battery-bar${low ? " danger" : ""}`} role="meter" aria-valuenow={Math.round(battery.pct)} aria-valuemin={0} aria-valuemax={100} aria-label={t("live.batteryLevel")}>
          <span className="battery-bar-fill" style={{ width: `${battery.pct}%` }} />
        </span>
        <span className={`battery-pct${low ? " danger" : ""}`}>{battery.pct.toFixed(0)}%</span>
        <InfoTip text={t("live.batteryEstimateTip")} />
      </div>
      <div className="battery-row">
        <select
          className="battery-select"
          value={cells === null ? "" : String(cells)}
          disabled={locked}
          title={locked ? t("live.batteryTypeLocked") : t("live.batteryCells")}
          onChange={(e) => onCellsChange(e.target.value === "" ? null : Number(e.target.value))}
          aria-label={t("live.batteryCells")}
        >
          <option value="">{t("live.batteryCellsAuto")}</option>
          {cellOptions.map((n) => <option key={n} value={n}>{n}S</option>)}
        </select>
        <select
          className="battery-select"
          value={chemistry}
          disabled={locked}
          title={locked ? t("live.batteryTypeLocked") : t("live.batteryType")}
          onChange={(e) => onChemistryChange(e.target.value)}
          aria-label={t("live.batteryType")}
        >
          {BATTERY_TYPES.map((b) => <option key={b.key} value={b.key}>{b.key}</option>)}
        </select>
      </div>
    </div>
  );
}

/** Large numeric readout of one channel, with its tare button. */
function Readout({ channel, held }: { channel: ChannelDescriptor; held: boolean }) {
  const { t } = useTranslation();
  useTick(200, held);
  const settings = useBench((s) => s.settings)!;
  const armed = useBench((s) => s.snapshot?.actuator === "armed");
  const run = useBench((s) => s.run);
  const [taring, setTaring] = useState(false);
  const [checking, setChecking] = useState(false);
  const chemistry = useBatteryType((s) => s.chemistry);
  const setChemistry = useBatteryType((s) => s.setChemistry);
  const batteryCells = useBatteryType((s) => s.cells);
  const setBatteryCells = useBatteryType((s) => s.setCells);
  const cellOptions = useBench((s) => (s.reference?.setup_options.battery_cells ?? []).filter((v): v is number => typeof v === "number"));
  const recording = useBench((s) => !!s.snapshot?.recording);
  const display = channelDisplay(channel.sensor_type, settings.units);
  const value = liveBuffer.recent(channel.id);
  const isLoadCell = channel.sensor_type <= 3;
  // Current can also be tared, to zero out a baseline draw from other
  // equipment sharing the supply before a run that should not count it.
  const canTare = isLoadCell || channel.sensor_type === CURRENT_SENSOR_TYPE;
  const limits = channelLimitsSI(channel, settings);
  const infoTip = channelInfoTip(channel.name);
  const battery = channel.sensor_type === VOLTAGE_SENSOR_TYPE && value !== null && value > 0 ? estimateBattery(value, chemistry, batteryCells) : null;
  const batteryLow = battery !== null && battery.pct < BATTERY_LOW_PCT;

  const tare = async () => {
    setTaring(true);
    await run(() => api.tare(channel.id));
    setTaring(false);
  };

  return (
    <div className="readout" style={{ borderColor: COLORS[channel.sensor_type] }}>
      <div className="readout-head">
        <span>
          {channelLabel(channel, settings)}
          {infoTip && <InfoTip text={infoTip} />}
        </span>
        {isLoadCell && !channel.calibrated && <em title={t("device.nominal")}>{t("live.uncalibrated")}</em>}
      </div>
      <div className={`readout-value${batteryLow ? " danger" : ""}`}>
        {value === null ? "—" : display.convert(value).toFixed(display.digits)}
        <small>{display.unit}</small>
      </div>
      {battery && (
        <BatteryIndicator
          battery={battery}
          chemistry={chemistry}
          onChemistryChange={setChemistry}
          cells={batteryCells}
          cellOptions={cellOptions}
          onCellsChange={setBatteryCells}
          locked={recording}
        />
      )}
      {isLoadCell && (limits.safety !== null || limits.cellMax !== null) && (
        <p className="muted small limits">
          {limits.safety !== null && <span>{t("live.safetyLimit")}: <strong>{display.convert(limits.safety).toFixed(display.digits)} {display.unit}</strong></span>}
          {limits.cellMax !== null && <span>{t("live.cellMax")}: <strong>{display.convert(limits.cellMax).toFixed(display.digits)} {display.unit}</strong></span>}
        </p>
      )}
      {canTare && (
        <div className="readout-actions">
          <button type="button" className="icon-btn" disabled={armed || taring} title={taring ? t("live.taring") : t("live.tare")} aria-label={taring ? t("live.taring") : t("live.tare")} onClick={() => void tare()}>
            <TareIcon />
          </button>
          {isLoadCell && (
            <button type="button" className="icon-btn" disabled={armed} title={t("check.open")} aria-label={t("check.open")} onClick={() => setChecking(true)}>
              <VerifyPointIcon />
            </button>
          )}
        </div>
      )}
      {checking && <CheckPointDialog channel={channel} onClose={() => setChecking(false)} />}
    </div>
  );
}

/** Scrolling chart of one channel. Filters here affect the display only. */
function LiveChart({ channel, held }: { channel: ChannelDescriptor; held: boolean }) {
  const { t } = useTranslation();
  const tick = useTick(100, held);
  const settings = useBench((s) => s.settings)!;
  const { window_s, smoothing_samples, mains_filter } = settings.display;
  const display = channelDisplay(channel.sensor_type, settings.units);
  const limits = channelLimitsSI(channel, settings);

  const data = useMemo(() => {
    const series = liveBuffer.window(channel.id, window_s);
    const now = liveBuffer.now();
    let values = series.v;
    if (channel.sensor_type <= 3) {
      if (mains_filter !== "off") values = notch(values, channel.rate_hz, aliasFrequency(Number(mains_filter), channel.rate_hz));
      values = movingAverage(values, smoothing_samples);
    }
    return { x: series.t.map((t) => t - now), y: values.map(display.convert) };
    // `tick` drives the refresh; the buffer itself is not React state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, channel.id, channel.rate_hz, window_s, smoothing_samples, mains_filter, settings.units]);

  const lines = useMemo(() => {
    const out: Line[] = [{ label: channelLabel(channel, settings), color: COLORS[channel.sensor_type] ?? "#9aa", y: data.y }];
    const flat = (v: number) => data.x.map(() => display.convert(v));
    if (limits.safety !== null) out.push({ label: t("live.safetyLimit"), color: "#e45756", y: flat(limits.safety), dash: [4, 3], width: 1 });
    if (limits.cellMax !== null) out.push({ label: t("live.cellMax"), color: "#eeca3b", y: flat(limits.cellMax), dash: [2, 2], width: 1 });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, channel, settings, limits.safety, limits.cellMax, t]);
  return (
    <LineChart
      x={data.x}
      lines={lines}
      height={channel.sensor_type === SENSOR.throttle ? 110 : 170}
      yLabel={`${channelLabel(channel, settings)} (${display.unit})`}
      exportName={`${channel.name}_monitor`}
    />
  );
}

/** Arm/disarm control shown next to the throttle panel's title, not inline with the
 * sliders: arming is the one action in this panel that deserves its own spot. Hidden
 * entirely while no driver is chosen or the driver is manual, same as `ThrottlePanel`'s
 * own placeholder for those cases, since there is nothing to arm either way. */
function ThrottleArmControl() {
  const { t } = useTranslation();
  const snapshot = useBench((s) => s.snapshot)!;
  const run = useBench((s) => s.run);
  const [arming, setArming] = useState(false);
  if (!snapshot.driver || snapshot.driver === "manual") return null;
  const armed = snapshot.actuator === "armed";
  return (
    <>
      {armed ? (
        <button id="disarm" className="primary" onClick={() => void run(() => api.disarm())}>{t("safety.disarm")}</button>
      ) : (
        <button id="arm" className="danger" disabled={snapshot.actuator !== "disarmed"} onClick={() => setArming(true)}>
          <WarningIcon /> {t("safety.arm")}
        </button>
      )}
      {arming && <ArmDialog onClose={() => setArming(false)} />}
    </>
  );
}

/**
 * One PWM channel's setpoint slider, its live applied/pulse readout and its zero button,
 * tagged "PWM1"/"PWM2" so the two channels read as the same control (same wording, same
 * layout) instead of the second one needing its own "Acelerador 2"-prefixed copy of every
 * label.
 */
function PwmChannel({ tag, id, slider, applied, pulseUs, max, canDrive, armed, onChange, onCommit, onZero }: {
  tag: string;
  id: string;
  slider: number;
  applied: number;
  pulseUs: number;
  max: number;
  canDrive: boolean;
  armed: boolean;
  onChange: (value: number) => void;
  onCommit: () => void;
  onZero: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="row pwm-row">
      <label className="slider" htmlFor={id}>
        <span>
          <span className="pwm-tag">{tag}</span>
          {t("throttle.setpoint")}: <strong>{(slider * 100).toFixed(1)} %</strong><Sep />
          {t("throttle.applied")}: <strong>{(applied * 100).toFixed(1)} %</strong><Sep />
          {pulseUs} µs
        </span>
        <input
          id={id}
          type="range"
          min={0}
          max={max}
          step={0.005}
          value={slider}
          disabled={!canDrive}
          onChange={(e) => onChange(e.target.valueAsNumber)}
          onPointerUp={() => canDrive && onCommit()}
        />
      </label>
      <button type="button" className="icon-btn warn" disabled={!armed} title={t("throttle.zeroHint")} aria-label={t("throttle.zero")} onClick={onZero}>
        <RestartIcon />
      </button>
    </div>
  );
}

/**
 * Body of the "Acelerador" panel: both PWM channels' setpoint sliders and the test-profile
 * picker. The arm/disarm control itself lives next door, in `ThrottleArmControl`, rendered
 * as this panel's `Section` header instead of as part of this body.
 */
function ThrottlePanel() {
  const { t } = useTranslation();
  const snapshot = useBench((s) => s.snapshot)!;
  const settings = useBench((s) => s.settings)!;
  const run = useBench((s) => s.run);
  const [slider, setSlider] = useState(0);
  const [slider2, setSlider2] = useState(0);
  const lastSent = useRef(0);
  const lastSent2 = useRef(0);

  const armed = snapshot.actuator === "armed";
  const max = settings.safety.max_throttle;
  const esc2Available = ((snapshot.device?.capabilities ?? 0) & 0x0004) !== 0;

  // Whenever the output is not armed the slider goes back to zero, so arming
  // can never resume an old setpoint.
  useEffect(() => {
    if (!armed) { setSlider(0); setSlider2(0); }
  }, [armed]);
  useEffect(() => {
    if (snapshot.profile) setSlider(snapshot.setpoint);
  }, [snapshot.profile, snapshot.setpoint]);

  if (!snapshot.driver) return <p className="muted">{t("driver.notChosen")}</p>;
  if (snapshot.driver === "manual") return <p className="muted">{t("throttle.manualOnly")}</p>;

  const send = (value: number) => {
    const clamped = Math.max(0, Math.min(max, value));
    setSlider(clamped);
    // At most 20 commands a second while dragging; the last one always goes out.
    const now = performance.now();
    if (now - lastSent.current > 50 || clamped === 0) {
      lastSent.current = now;
      void run(() => api.setThrottle(clamped));
    }
  };
  const send2 = (value: number) => {
    const clamped = Math.max(0, Math.min(max, value));
    setSlider2(clamped);
    const now = performance.now();
    if (now - lastSent2.current > 50 || clamped === 0) {
      lastSent2.current = now;
      void run(() => api.setThrottle2(clamped));
    }
  };
  const canDrive = armed && !snapshot.profile;

  return (
    <>
      <PwmChannel
        tag="PWM1"
        id="throttle-slider"
        slider={slider}
        applied={snapshot.status?.throttle ?? 0}
        pulseUs={snapshot.status?.pulse_us ?? 0}
        max={max}
        canDrive={canDrive}
        armed={armed}
        onChange={send}
        onCommit={() => void run(() => api.setThrottle(slider))}
        onZero={() => { void api.abortProfile(); send(0); }}
      />
      {snapshot.status?.estop_loop_open && <p className="notice">{t("safety.physicalStopPressed")}</p>}

      {esc2Available && (
        <PwmChannel
          tag="PWM2"
          id="throttle2-slider"
          slider={slider2}
          applied={snapshot.status?.throttle2 ?? 0}
          pulseUs={snapshot.status?.pulse_us2 ?? 0}
          max={max}
          canDrive={canDrive}
          armed={armed}
          onChange={send2}
          onCommit={() => void run(() => api.setThrottle2(slider2))}
          onZero={() => { void api.abortProfile(); send2(0); }}
        />
      )}

      <ProfilePanel />
      {!armed && <p className="notice">{t("throttle.armFirst")}</p>}
    </>
  );
}

function RecordingPanel() {
  const { t } = useTranslation();
  const snapshot = useBench((s) => s.snapshot)!;
  const run = useBench((s) => s.run);
  const [asking, setAsking] = useState<"setup" | "stop" | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const recording = snapshot.recording;

  const stop = async () => {
    setAsking(null);
    const meta = await run(() => api.stopRecording());
    if (meta) setSaved(meta.id);
  };

  return (
    <>
      {recording ? (
        <>
          <div className="row">
            <span className="chip rec">● {formatDuration(recording.elapsed_s)}</span>
            <span className="muted">{t("rec.rows", { count: recording.rows })}</span>
            <span className="grow" />
            <button id="rec-stop" onClick={() => setAsking("stop")}>{t("rec.stop")}</button>
          </div>
          {recording.dropped_rows > 0 && <p className="notice">{t("rec.dropped", { count: recording.dropped_rows })}</p>}
          <p className="muted small path" title={recording.path}>{recording.path}</p>
        </>
      ) : (
        <>
          <button id="rec-start" className="primary" disabled={snapshot.connection.state !== "connected"} onClick={() => { setSaved(null); setAsking("setup"); }}>{t("rec.start")}…</button>
          {saved && <p className="small">{t("rec.savedTo", { id: saved })}</p>}
        </>
      )}
      {asking === "setup" && (
        <SetupForm onCancel={() => setAsking(null)} onSubmit={(setup) => { setAsking(null); void run(() => api.startRecording(setup)); }} />
      )}
      {asking === "stop" && (
        <Dialog
          title={t("rec.stopTitle")}
          onClose={() => setAsking(null)}
          actions={
            <>
              <button onClick={() => setAsking(null)}>{t("common.cancel")}</button>
              <button id="rec-stop-confirm" className="primary" onClick={() => void stop()}>{t("rec.stop")}</button>
            </>
          }
        >
          <p>{t("rec.stopConfirm")}</p>
          {snapshot.actuator === "armed" && <p className="notice">{t("rec.stopWhileArmed")}</p>}
        </Dialog>
      )}
    </>
  );
}

function DisplayPanel() {
  const { t } = useTranslation();
  const settings = useBench((s) => s.settings)!;
  const save = useBench((s) => s.saveSettings);
  const patch = (display: Partial<AppSettings["display"]>) => void save({ ...settings, display: { ...settings.display, ...display } });
  return (
    <div className="form-inline">
      <SelectField id="d-window" label={t("live.window")} value={settings.display.window_s} options={[10, 20, 60, 120].map((s) => ({ value: s, label: t("live.seconds", { count: s }) }))} onChange={(v) => v && patch({ window_s: v })} />
      <SelectField id="d-smooth" label={t("live.smoothing")} value={settings.display.smoothing_samples} options={[1, 4, 8, 16].map((n) => ({ value: n, label: n === 1 ? t("live.off") : t("live.samples", { count: n }) }))} onChange={(v) => v && patch({ smoothing_samples: v })} />
      <SelectField id="d-mains" label={t("live.mains")} value={settings.display.mains_filter} options={[{ value: "off" as const, label: t("live.off") }, { value: "50" as const, label: "50 Hz" }, { value: "60" as const, label: "60 Hz" }]} onChange={(v) => v && patch({ mains_filter: v })} />
    </div>
  );
}

/** Live spectrum of one channel over the displayed window. Always on: spectra are cheap to
 * compute and the frequency content (vibration modes, resonance) is useful on every channel
 * that has one, not just when explicitly turned on. */
function LiveSpectrum({ channel, held }: { channel: ChannelDescriptor; held: boolean }) {
  const { t } = useTranslation();
  const tick = useTick(1000, held);
  const settings = useBench((s) => s.settings)!;
  const display = channelDisplay(channel.sensor_type, settings.units);
  const series = useMemo(() => liveBuffer.window(channel.id, settings.display.window_s), [tick, channel.id, settings.display.window_s]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {/* The window length is already shown by the Display panel's own control; repeating it here was redundant. */}
      <p className="muted small">{t("live.spectrumOf", { name: prettyChannelName(channel.name) })}</p>
      <SpectrumPanel
        series={series}
        color={COLORS[channel.sensor_type] ?? "#9aa"}
        unit={display.unit}
        convert={display.convert}
        exportName={`${channel.name}_monitor`}
        highlightBand={ACCEL_SENSOR_TYPES.has(channel.sensor_type) ? VIBRATION_BAND_HZ : undefined}
      />
    </>
  );
}

/**
 * HOLD/RUN/RESET, the same acquisition control every oscilloscope, data logger or chart
 * recorder has: HOLD freezes every readout, chart and spectrum below at its last drawn
 * frame so the operator can study a moment without it scrolling away, RUN resumes, and
 * RESET clears the buffered history and resumes. None of this touches what the board
 * samples or a recording in progress; it only pauses the Monitor screen's own refresh.
 */
function AcquisitionControl({
  held, setHeld, spectrumView, setSpectrumView,
}: {
  held: boolean;
  setHeld: (held: boolean) => void;
  spectrumView: boolean;
  setSpectrumView: (v: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <Section title={t("live.acquisition")} info={t("live.acquisitionInfo")} icon={<CurveIcon />}>
      <div className="row tight">
        <button type="button" className={`icon-btn${held ? " hold-active" : ""}`} title={t("live.hold")} aria-label={t("live.hold")} aria-pressed={held} onClick={() => setHeld(true)}>
          <PauseIcon />
        </button>
        <button type="button" className="icon-btn" title={t("live.run")} aria-label={t("live.run")} aria-pressed={!held} onClick={() => setHeld(false)}>
          <PlayIcon />
        </button>
        <button type="button" className="icon-btn" title={t("live.resetCharts")} aria-label={t("live.resetCharts")} onClick={() => { liveBuffer.clear(); setHeld(false); }}>
          <RestartIcon />
        </button>
        <Sep />
        <button type="button" className={`icon-btn${spectrumView ? " accent" : ""}`} title={t("live.spectrumToggle")} aria-label={t("live.spectrumToggle")} aria-pressed={spectrumView} onClick={() => setSpectrumView(!spectrumView)}>
          <SpectrumIcon />
        </button>
      </div>
    </Section>
  );
}

/**
 * The "Monitor" screen: a live readout and, below it, either a continuous chart or (once
 * toggled on in `AcquisitionControl`) a spectrum for every enabled channel that is
 * actually streaming, plus the throttle and recording controls. A channel drops out of
 * the list again as soon as it stops streaming (e.g. throttle feedback only flows once
 * armed), so nothing shows an empty chart.
 */
export function LiveView() {
  const { t } = useTranslation();
  const snapshot = useBench((s) => s.snapshot)!;
  // Freezes every readout/chart/spectrum below (and this screen's own channel
  // membership) at its last drawn frame; see `AcquisitionControl`.
  const [held, setHeld] = useState(false);
  // Continuous (time) or spectrum view for every chart below, never both at once:
  // one or the other keeps the screen simple. A channel with no useful spectrum
  // (throttle, RPM, IR level) stays continuous either way; see `isSpectrumEligible`.
  const [spectrumView, setSpectrumView] = useState(false);
  // `tick` drives the refresh so a channel's readout/chart appears as soon as it starts
  // streaming (e.g. throttle feedback only flows once armed) and drops out again once it
  // stops, instead of leaving an empty card and an empty chart in place.
  const tick = useTick(250, held);
  const channels = snapshot.channels.filter((c) => c.enabled);
  const liveChannels = useMemo(
    () => channels.filter((c) => liveBuffer.recent(c.id) !== null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick, snapshot.channels],
  );

  if (snapshot.connection.state !== "connected") {
    return (
      <div className="empty">
        <p>{t("conn.waiting")}</p>
      </div>
    );
  }

  return (
    <div className="live">
      <div className="live-main">
        <div className="readouts">{liveChannels.map((c) => <Readout key={c.id} channel={c} held={held} />)}</div>
        {liveChannels.map((c) => (spectrumView && isSpectrumEligible(c.sensor_type)
          ? <LiveSpectrum key={c.id} channel={c} held={held} />
          : <LiveChart key={c.id} channel={c} held={held} />))}
      </div>
      <aside className="live-side">
        <AcquisitionControl held={held} setHeld={setHeld} spectrumView={spectrumView} setSpectrumView={setSpectrumView} />
        <Section title={t("throttle.title")} icon={<GaugeIcon />} aside={<ThrottleArmControl />}><ThrottlePanel /></Section>
        <Section title={t("rec.title")} icon={<RecordDotIcon />}><RecordingPanel /></Section>
        <Section title={t("live.display")} icon={<DisplayIcon />}><DisplayPanel /></Section>
      </aside>
    </div>
  );
}
