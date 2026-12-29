import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { CurveChart, SERIES_COLORS, type Curve } from "../components/CurveChart";
import { Section, SelectField } from "../components/Fields";
import { ChevronDownIcon, CurveIcon, EventsIcon, PauseIcon, PlayIcon, RecordingsIcon, RestartIcon, SaveIcon, SpectrumIcon, StatsIcon, TrashIcon } from "../components/Icons";
import { LineChart } from "../components/LineChart";
import { ProfileSparkline } from "../components/ProfileSparkline";
import { SpectrumPanel } from "../components/SpectrumPanel";
import { api, errorMessage } from "../services/backend";
import type { ChannelSeries, CurvePoint, RecordingData, RecordingSummary, Stats } from "../services/types";
import { useBench } from "../stores/benchStore";
import { buildRecordingPdf, type ChartImage } from "../utils/pdf";
import { channelDisplay, formatDuration, prettyChannelName } from "../utils/units";

const CHANNEL_COLORS: Record<string, string> = { thrust: "#3cb8c6", torque: "#f58518", throttle: "#b279a2" };
/** Sensor type codes for the MPU6050/MPU9250/MPU9255 acceleration axes (`sensor_catalog` in defaults.json). */
const ACCEL_SENSOR_TYPES = new Set([16, 17, 18]);
/** Vibration orders of particular interest, shaded on the accelerometer spectrum's side panel. */
const VIBRATION_BAND_HZ: [number, number] = [100, 800];

interface Loaded {
  data: RecordingData;
  curve: CurvePoint[];
}

async function loadWithCurve(id: string): Promise<Loaded> {
  const data = await api.loadRecording(id);
  const by = (key: string) => data.channels.find((c) => c.key === key)?.series;
  const throttle = by("throttle");
  const thrust = by("thrust");
  const curve = throttle && thrust && throttle.t.length > 0 ? await api.computeCurve(throttle, thrust, by("torque") ?? null, data.meta.events) : [];
  return { data, curve };
}

function label(summary: { motor: string; propeller: string; id: string }): string {
  return [summary.motor, summary.propeller].filter(Boolean).join(" · ") || summary.id;
}

/** "Save CSV as" dropdown: the plain CSV and the Tyto/RCbenchmark CSV are both just file
 * formats to save the same recording as, so they share one button instead of two. */
function SaveCsvMenu({ busy, onPlain, onTyto }: { busy: boolean; onPlain: () => void; onTyto: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const pick = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div className="dropdown" ref={root}>
      <button id="export-csv" type="button" aria-expanded={open} disabled={busy} onClick={() => setOpen((o) => !o)}>
        <SaveIcon /> {busy ? t("lib.exporting") : t("lib.exportCsv")} <ChevronDownIcon />
      </button>
      {open && (
        <div className="dropdown-menu" role="menu">
          <button id="export-csv-plain" type="button" role="menuitem" onClick={() => pick(onPlain)}>{t("lib.exportCsvPlain")}</button>
          <button id="export-tyto" type="button" role="menuitem" onClick={() => pick(onTyto)}>{t("lib.exportTyto")}</button>
        </div>
      )}
    </div>
  );
}

/** One channel of a recording, drawn up to the replay cursor. */
function ReplayChart({ channel, cursor, recordingId }: { channel: ChannelSeries; cursor: number; recordingId: string }) {
  const units = useBench((s) => s.settings)!.units;
  const display = channelDisplay(channel.sensor_type, units);
  const data = useMemo(() => {
    const end = channel.series.t.findIndex((t) => t > cursor);
    const n = end === -1 ? channel.series.t.length : end;
    return { x: channel.series.t.slice(0, n), y: channel.series.v.slice(0, n).map(display.convert) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, cursor, units]);
  const name = prettyChannelName(channel.name);
  const lines = useMemo(() => [{ label: name, color: CHANNEL_COLORS[channel.key] ?? "#9aa", y: data.y }], [data, channel, name]);
  return (
    <LineChart
      x={data.x}
      lines={lines}
      height={channel.key === "throttle" ? 100 : 150}
      yLabel={`${name} (${display.unit})`}
      exportName={`${recordingId}_${channel.key}`}
    />
  );
}

function Detail({ loaded }: { loaded: Loaded }) {
  const { t } = useTranslation();
  const units = useBench((s) => s.settings)!.units;
  const { data, curve } = loaded;
  const duration = data.meta.duration_s;
  const [cursor, setCursor] = useState(duration);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [stats, setStats] = useState<Record<string, Stats | null>>({});
  const [spectrumKey, setSpectrumKey] = useState("thrust");
  const [exporting, setExporting] = useState<"pdf" | "csv" | "tyto" | null>(null);
  const [tytoVariant, setTytoVariant] = useState<"steady" | "continuous">("steady");
  const run = useBench((s) => s.run);
  const setError = useBench((s) => s.setError);
  const chartsRef = useRef<HTMLDivElement>(null);
  const shownChannels = data.channels.filter((c) => c.series.t.length > 0);

  useEffect(() => {
    setCursor(duration);
    setPlaying(false);
    void Promise.all(data.channels.map(async (c) => [c.key, await api.computeStats(c.series)] as const)).then((entries) => setStats(Object.fromEntries(entries)));
  }, [data, duration]);

  // Replay: advance the cursor in real time, scaled by the chosen speed.
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setCursor((c) => {
        const next = c + 0.1 * speed;
        if (next >= duration) {
          setPlaying(false);
          return duration;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, speed, duration]);

  const spectrumChannel = data.channels.find((c) => c.key === spectrumKey);
  const spectrumDisplay = channelDisplay(spectrumChannel?.sensor_type ?? 0, units);
  const force = channelDisplay(1, units);
  const torque = channelDisplay(2, units);

  const exportPdf = async () => {
    setExporting("pdf");
    try {
      // Each channel's chart is already drawn on screen as a <canvas> (uPlot); read it
      // back as a PNG rather than redrawing anything, so the PDF matches what's shown.
      const canvases = chartsRef.current ? Array.from(chartsRef.current.querySelectorAll("canvas")) : [];
      const charts: ChartImage[] = shownChannels.map((c, i) => {
        const canvas = canvases[i];
        return { name: prettyChannelName(c.name), dataUrl: canvas?.toDataURL("image/png") ?? "", width: canvas?.width || 1, height: canvas?.height || 1 };
      }).filter((c) => c.dataUrl !== "");
      const bytes = buildRecordingPdf(data, curve, stats, units, charts);
      await api.saveBytes(bytes, `${data.meta.id}.pdf`, "application/pdf", [{ name: "PDF", extensions: ["pdf"] }]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setExporting(null);
    }
  };
  const exportCsv = async () => {
    setExporting("csv");
    await run(() => api.exportRecordingCsv(data.meta.id, `${data.meta.id}.csv`));
    setExporting(null);
  };
  const exportTyto = async () => {
    setExporting("tyto");
    await run(() => api.exportTytoCsv(data.meta.id, tytoVariant, `${data.meta.id}_tyto.csv`));
    setExporting(null);
  };

  return (
    <>
      <Section
        title={label({ motor: [data.setup.motor.brand, data.setup.motor.model].filter(Boolean).join(" "), propeller: data.setup.propeller.brand, id: data.meta.id })}
        aside={
          <span className="muted small">
            {new Date(data.meta.started_at).toLocaleString()} · {formatDuration(duration)}
            {data.meta.state !== "complete" && <> · <span className={`chip ${data.meta.state === "recording" ? "rec" : "warn"}`}>{t(`state.${data.meta.state}`)}</span></>}
          </span>
        }
        icon={<RecordingsIcon />}
      >
        <div className="row tight">
          <input className="grow" type="range" min={0} max={duration} step={0.05} value={cursor} onChange={(e) => { setPlaying(false); setCursor(e.target.valueAsNumber); }} aria-label={t("lib.play")} />
          <span className="mono">{formatDuration(cursor)} / {formatDuration(duration)}</span>
          <select id="replay-speed" className="speed-select" title={t("lib.speed")} aria-label={t("lib.speed")} value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {[1, 4, 16].map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
          <button id="replay-play" className="icon-btn" title={playing ? t("lib.pause") : t("lib.play")} aria-label={playing ? t("lib.pause") : t("lib.play")} onClick={() => { if (cursor >= duration) setCursor(0); setPlaying((p) => !p); }}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          <button className="icon-btn" title={t("lib.restart")} aria-label={t("lib.restart")} onClick={() => { setPlaying(false); setCursor(duration); }}>
            <RestartIcon />
          </button>
        </div>
        <div className="row tight">
          <SelectField
            id="tyto-variant"
            label={t("lib.tytoVariant")}
            value={tytoVariant}
            options={[{ value: "steady", label: t("lib.tytoSteady") }, { value: "continuous", label: t("lib.tytoContinuous") }]}
            onChange={(v) => v && setTytoVariant(v)}
          />
          <span className="grow" />
          <button id="export-pdf" disabled={exporting !== null} onClick={() => void exportPdf()}>
            <SaveIcon /> {exporting === "pdf" ? t("lib.exporting") : t("lib.exportPdf")}
          </button>
          <SaveCsvMenu busy={exporting === "csv" || exporting === "tyto"} onPlain={() => void exportCsv()} onTyto={() => void exportTyto()} />
        </div>
        <div ref={chartsRef} style={{ display: "grid", gap: 8 }}>{shownChannels.map((c) => <ReplayChart key={c.key} channel={c} cursor={cursor} recordingId={data.meta.id} />)}</div>
      </Section>

      <div className="columns">
        <Section title={t("lib.stats")} icon={<StatsIcon />}>
          <table>
            <thead><tr><th>{t("lib.channel")}</th><th className="n">{t("lib.mean")}</th><th className="n">{t("lib.std")}</th><th className="n">{t("lib.min")}</th><th className="n">{t("lib.max")}</th><th className="n">{t("lib.rate")}</th></tr></thead>
            <tbody>
              {data.channels.map((c) => {
                const s = stats[c.key];
                const d = channelDisplay(c.sensor_type, units);
                const f = (v: number) => d.convert(v).toFixed(d.digits);
                return (
                  <tr key={c.key}>
                    <td>{prettyChannelName(c.name)} ({d.unit})</td>
                    {s ? <><td className="n">{f(s.mean)}</td><td className="n">{d.convert(s.std).toFixed(d.digits)}</td><td className="n">{f(s.min)}</td><td className="n">{f(s.max)}</td><td className="n">{s.rate_hz.toFixed(1)}</td></> : <td colSpan={5} className="muted">—</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Section>
        <Section title={t("lib.events")} icon={<EventsIcon />}>
          {data.meta.events.length === 0 ? <p className="muted">{t("lib.noEvents")}</p> : (
            <ul className="events">
              {data.meta.events.map((e, i) => <li key={i}><span className="mono">{formatDuration(e.t_s)}</span> <strong>{e.kind}</strong> {e.message}</li>)}
            </ul>
          )}
        </Section>
      </div>

      <div className="columns">
        <Section title={t("lib.curve")} icon={<CurveIcon />}>
          {curve.length === 0 ? <p className="muted">{t("lib.noCurve")}</p> : (
            <table>
              <thead><tr><th className="n">{t("lib.throttle")} (%)</th><th className="n">{t("lib.thrust")} ({force.unit})</th><th className="n">±</th><th className="n">{t("lib.torque")} ({torque.unit})</th><th className="n">{t("lib.thrustPerTorque")}</th></tr></thead>
              <tbody>
                {curve.map((p, i) => (
                  <tr key={i}>
                    <td className="n">{(p.throttle * 100).toFixed(0)}</td>
                    <td className="n">{force.convert(p.thrust_mean).toFixed(force.digits)}</td>
                    <td className="n">{force.convert(p.thrust_std).toFixed(force.digits)}</td>
                    <td className="n">{p.torque_mean === null ? "—" : torque.convert(p.torque_mean).toFixed(torque.digits)}</td>
                    <td className="n">{p.thrust_per_torque === null ? "—" : p.thrust_per_torque.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
        <Section title={t("live.spectrum")} icon={<SpectrumIcon />} aside={<SelectField id="spectrum-channel" label={t("lib.spectrumChannel")} value={spectrumKey} options={data.channels.filter((c) => c.key !== "throttle").map((c) => ({ value: c.key, label: prettyChannelName(c.name) }))} onChange={(v) => v && setSpectrumKey(v)} />}>
          <SpectrumPanel
            series={spectrumChannel?.series ?? null}
            color={CHANNEL_COLORS[spectrumKey] ?? "#9aa"}
            unit={spectrumDisplay.unit}
            convert={spectrumDisplay.convert}
            exportName={`${data.meta.id}_${spectrumKey}`}
            highlightBand={spectrumChannel && ACCEL_SENSOR_TYPES.has(spectrumChannel.sensor_type) ? VIBRATION_BAND_HZ : undefined}
          />
        </Section>
      </div>
    </>
  );
}

/** Thrust and torque curves of several recordings on shared axes. */
interface ExternalCurve {
  label: string;
  points: CurvePoint[];
}

function Comparison({ items, externals, onAddExternal, onRemoveExternal }: {
  items: { summary: RecordingSummary; loaded: Loaded }[];
  externals: ExternalCurve[];
  onAddExternal: () => void;
  onRemoveExternal: (index: number) => void;
}) {
  const { t } = useTranslation();
  const units = useBench((s) => s.settings)!.units;
  const force = channelDisplay(1, units);
  const torque = channelDisplay(2, units);
  const series = [
    ...items.map(({ summary, loaded }) => ({ label: label(summary), points: loaded.curve })),
    ...externals.map((e) => ({ label: `${e.label} (${t("lib.external")})`, points: e.points })),
  ];
  const build = (pick: (p: CurvePoint) => number | null): Curve[] =>
    series.map(({ label, points }, i) => ({
      label,
      color: SERIES_COLORS[i % SERIES_COLORS.length],
      points: points.map((p) => ({ x: p.throttle * 100, y: pick(p) })).filter((p): p is { x: number; y: number } => p.y !== null),
    }));

  return (
    <Section
      title={t("lib.compareTitle")}
      icon={<CurveIcon />}
      aside={<button onClick={onAddExternal}>{t("lib.addExternalCsv")}</button>}
    >
      {externals.length > 0 && (
        <ul className="chips">
          {externals.map((e, i) => (
            <li key={i} className="chip">{e.label} <button className="link" onClick={() => onRemoveExternal(i)}>{t("common.remove")}</button></li>
          ))}
        </ul>
      )}
      {series.every((s) => s.points.length === 0) ? <p className="muted">{t("lib.noCurve")}</p> : (
        <div className="columns three">
          <div><h4>{t("lib.thrustVsThrottle")}</h4><CurveChart curves={build((p) => force.convert(p.thrust_mean))} xLabel={`${t("lib.throttle")} (%)`} yLabel={force.unit} exportName="thrust_vs_throttle" /></div>
          <div><h4>{t("lib.torqueVsThrottle")}</h4><CurveChart curves={build((p) => (p.torque_mean === null ? null : torque.convert(p.torque_mean)))} xLabel={`${t("lib.throttle")} (%)`} yLabel={torque.unit} exportName="torque_vs_throttle" /></div>
          <div><h4>{t("lib.thrustPerTorque")}</h4><CurveChart curves={build((p) => p.thrust_per_torque)} xLabel={`${t("lib.throttle")} (%)`} yLabel="1/m" exportName="thrust_per_torque" /></div>
        </div>
      )}
    </Section>
  );
}

/**
 * The "Recordings" screen: browse, filter, replay and export past sessions, compare several
 * of them (and external RCbenchmark-style CSVs) on shared throttle-curve axes, and save a PDF
 * or CSV summary. Loaded recordings are cached in `cache` for the session so switching between
 * them, or adding them to Comparison, does not re-read their files from disk each time.
 */
export function RecordingsView() {
  const { t } = useTranslation();
  const run = useBench((s) => s.run);
  const dataDir = useBench((s) => s.reference?.data_dir ?? "");
  const [list, setList] = useState<RecordingSummary[]>([]);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [cache, setCache] = useState<Record<string, Loaded>>({});
  const [savingCsv, setSavingCsv] = useState(false);
  const [externals, setExternals] = useState<ExternalCurve[]>([]);
  const setError = useBench((s) => s.setError);

  const addExternal = async () => {
    try {
      const result = await api.importExternalCsv();
      if (result) setExternals((e) => [...e, result]);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const refresh = useCallback(async () => setList(await api.listRecordings()), []);
  useEffect(() => void refresh(), [refresh]);

  const saveCheckedCsv = async () => {
    setSavingCsv(true);
    await run(() => api.exportRecordingsCsv(checked));
    setSavingCsv(false);
  };

  const deleteOne = async (r: RecordingSummary) => {
    if (!(await api.confirm(t("confirm.deleteRecording", { name: label(r) })))) return;
    const ok = await run(() => api.deleteRecording(r.id).then(() => true));
    if (!ok) return;
    setChecked((c) => c.filter((id) => id !== r.id));
    setSelected((s) => (s === r.id ? null : s));
    setCache((c) => { const { [r.id]: _removed, ...rest } = c; return rest; });
    void refresh();
  };

  // Load on demand whatever is selected or ticked, once.
  useEffect(() => {
    const wanted = [...new Set([...(selected ? [selected] : []), ...checked])].filter((id) => !cache[id]);
    wanted.forEach((id) => void run(() => loadWithCurve(id)).then((loaded) => loaded && setCache((c) => ({ ...c, [id]: loaded }))));
  }, [selected, checked, cache, run]);

  const visible = list.filter((r) => `${r.motor} ${r.propeller} ${r.notes} ${r.id}`.toLowerCase().includes(filter.toLowerCase()));
  const comparison = checked.map((id) => ({ summary: list.find((r) => r.id === id), loaded: cache[id] })).filter((x): x is { summary: RecordingSummary; loaded: Loaded } => !!x.summary && !!x.loaded);

  return (
    <div className="library">
      <aside className="library-list">
        <div className="row tight">
          <input id="lib-filter" type="search" className="grow" placeholder={t("lib.filter")} value={filter} onChange={(e) => setFilter(e.target.value)} />
          <button type="button" className="icon-btn" title={t("lib.refresh")} aria-label={t("lib.refresh")} onClick={() => void refresh()}>
            <RestartIcon />
          </button>
          <button
            id="lib-save-csv"
            type="button"
            className="icon-btn"
            disabled={checked.length === 0 || savingCsv}
            title={savingCsv ? t("lib.exporting") : t("lib.saveCsv")}
            aria-label={savingCsv ? t("lib.exporting") : t("lib.saveCsv")}
            onClick={() => void saveCheckedCsv()}
          >
            <SaveIcon />
          </button>
        </div>
        <p className="muted small path" title={dataDir}>{dataDir}</p>
        {visible.length === 0 && <p className="muted">{t("lib.empty")}</p>}
        <ul>
          {visible.map((r) => (
            <li key={r.id} className={selected === r.id ? "selected" : ""}>
              <input type="checkbox" aria-label={label(r)} checked={checked.includes(r.id)} onChange={(e) => setChecked((c) => (e.target.checked ? [...c, r.id] : c.filter((id) => id !== r.id)))} />
              <button className="item" onClick={() => setSelected(r.id)}>
                <span className="item-title">
                  <strong>{label(r)}</strong>
                  {r.profile && r.profile.segments.length > 0 && <ProfileSparkline segments={r.profile.segments} title={r.profile.name} />}
                </span>
                <span>{new Date(r.started_at).toLocaleString()} · {formatDuration(r.duration_s)}{r.state !== "complete" ? ` · ${t(`state.${r.state}`)}` : ""}</span>
                {r.notes && <span className="muted">{r.notes}</span>}
              </button>
              <button
                type="button"
                className="icon-btn warn"
                disabled={r.state === "recording"}
                title={r.state === "recording" ? t("lib.deleteWhileRecording") : t("lib.delete")}
                aria-label={t("lib.delete")}
                onClick={() => void deleteOne(r)}
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div className="library-detail">
        {comparison.length + externals.length >= 2 && (
          <Comparison
            items={comparison}
            externals={externals}
            onAddExternal={() => void addExternal()}
            onRemoveExternal={(i) => setExternals((e) => e.filter((_, j) => j !== i))}
          />
        )}
        {selected && cache[selected] ? <Detail loaded={cache[selected]} /> : comparison.length + externals.length < 2 && <div className="panel"><p className="muted empty">{t("lib.selectHint")}</p></div>}
      </div>
    </div>
  );
}
