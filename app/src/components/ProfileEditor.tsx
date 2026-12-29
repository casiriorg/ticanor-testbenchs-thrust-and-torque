import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { api, errorMessage } from "../services/backend";
import type { Esc2Mode, Profile, Segment } from "../services/types";
import { useBench } from "../stores/benchStore";
import { Dialog } from "./Dialog";
import { NumberField, SelectField, TextField } from "./Fields";
import { GripIcon, LevelIcon, PauseIcon, RampIcon, TransitionIcon } from "./Icons";

/** Icon and accent color for each segment kind, shared by the add-segment buttons and the
 * table rows below, so the same visual vocabulary identifies a kind in both places and
 * makes the overall shape of the profile easier to read at a glance down the segment list. */
const KIND_META: Record<Segment["kind"], { Icon: (props: { className?: string }) => JSX.Element; color: string }> = {
  transition: { Icon: TransitionIcon, color: "var(--accent)" },
  level: { Icon: LevelIcon, color: "var(--ok)" },
  pause: { Icon: PauseIcon, color: "var(--muted)" },
  ramp: { Icon: RampIcon, color: "var(--warn)" },
};

function blankSegment(kind: Segment["kind"]): Segment {
  switch (kind) {
    case "transition": return { kind, target: 20, duration_s: 3, easing_pct: 60 };
    case "level": return { kind, duration_s: 4, measure: true, discard_s: 2 };
    case "pause": return { kind, duration_s: 3 };
    case "ramp": return { kind, target: 20, duration_s: 5 };
  }
}

/** A new, empty profile with the given name: one four-second measured level at the current value. */
export function blankProfile(name: string): Profile {
  return { schema: 2, name, description: "", soft_slope_pct_s: 10, end_at_zero: true, esc2: { mode: "off", k: 1 }, segments: [blankSegment("level")] };
}

// The six built-in templates are sent with their fixed English name/description (tb-core
// has no i18n of its own); this maps that name to the matching `profile.templates.*` key
// so they show translated. A saved (user-named) profile has no entry here and falls back
// to its own literal name/description. Shared by `ProfilePanel` (the Monitor's picker)
// and `SettingsView`'s profile library, the two places that list templates.
export const TEMPLATE_KEY: Record<string, string> = {
  "Staircase with return to zero": "staircaseReturn",
  "Continuous staircase": "continuousStaircase",
  "Warm-up": "warmUp",
  "Slow ramp up and down": "slowRamp",
  "Eased step response": "stepResponse",
  "Endurance hold": "enduranceHold",
};

interface Preview {
  t: number[];
  esc1: number[];
  esc2: number[];
  /** One point per segment, at the time/value it reaches by the end of that segment
   * (percent, 0..100), for the preview chart's hoverable markers. */
  boundaries: { t: number; v1: number; v2: number }[];
}

/** Preview-only sampler (not the authority on safety): mirrors the easing
 * formula in profile.rs closely enough to draw the chart. */
function sampleForPreview(p: Profile, points = 200): Preview {
  // The UI never lets a profile drop to zero segments (see `removeSegment`), but this stays
  // defensive: with none, there is nothing to sample, so a flat, empty-looking line is the
  // only sane preview, instead of indexing `p.segments[-1]` further down.
  if (p.segments.length === 0) return { t: [0, 1], esc1: [0, 0], esc2: [0, 0], boundaries: [] };
  const bounds = [0], v1 = [0], v2 = [0];
  let t = 0;
  for (const seg of p.segments) {
    t += seg.duration_s;
    bounds.push(t);
    const target1 = seg.kind === "transition" || seg.kind === "ramp" ? seg.target / 100 : v1[v1.length - 1];
    v1.push(target1);
    const target2 = p.esc2.mode === "independent" && (seg.kind === "transition" || seg.kind === "ramp") && seg.esc2_target != null ? seg.esc2_target / 100 : v2[v2.length - 1];
    v2.push(p.esc2.mode === "independent" ? target2 : v2[v2.length - 1]);
  }
  const boundaries = p.segments.map((_, i) => ({ t: bounds[i + 1], v1: v1[i + 1] * 100, v2: v2[i + 1] * 100 }));
  const total = Math.max(t, 0.01);
  const ts: number[] = [], e1: number[] = [], e2: number[] = [];
  for (let i = 0; i <= points; i++) {
    const at = (total * i) / points;
    let idx = bounds.findIndex((_, j) => j < bounds.length - 1 && at < bounds[j + 1]);
    if (idx === -1) idx = p.segments.length - 1;
    const seg = p.segments[idx];
    const startT = bounds[idx], dur = seg.duration_s;
    const local = Math.min(Math.max(at - startT, 0), dur);
    const u = dur > 0 ? local / dur : 1;
    const start1 = v1[idx], end1 = v1[idx + 1];
    const n1 = seg.kind === "transition" ? 1 + (3 * seg.easing_pct) / 100 : 1;
    const ease = (uu: number, n: number) => (uu < 0.5 ? 0.5 * Math.pow(2 * uu, n) : 1 - 0.5 * Math.pow(2 * (1 - uu), n));
    const esc1 = seg.kind === "transition" ? start1 + (end1 - start1) * ease(u, n1) : seg.kind === "ramp" ? start1 + (end1 - start1) * u : start1;
    let esc2 = 0;
    if (p.esc2.mode === "same") esc2 = esc1;
    else if (p.esc2.mode === "ratio") esc2 = Math.min(1, Math.max(0, esc1 * p.esc2.k));
    else if (p.esc2.mode === "independent") {
      const start2 = v2[idx], end2 = v2[idx + 1];
      esc2 = seg.kind === "transition" ? start2 + (end2 - start2) * ease(u, n1) : seg.kind === "ramp" ? start2 + (end2 - start2) * u : start2;
    }
    ts.push(at); e1.push(esc1 * 100); e2.push(esc2 * 100);
  }
  return { t: ts, esc1: e1, esc2: e2, boundaries };
}

/**
 * The profile editor's own preview chart: a thicker, clearly colored curve than the
 * shared `LineChart` would give it (that one is a canvas/uPlot wrapper tuned for sampled
 * device data; canvas does not resolve `var(--accent)`, which is why a straight reuse of
 * it here rendered as a thin, uncolored line), plus a marker at every segment boundary
 * that calls out its segment number on hover, so a point on the curve can be tied back to
 * its row in the table below. Plain SVG, since discrete per-segment hover has no uPlot
 * equivalent and this needs none of its live-streaming machinery.
 */
function ProfilePreviewChart({ preview, showEsc2 }: { preview: Preview; showEsc2: boolean }) {
  const { t } = useTranslation();
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 170, padL = 30, padR = 10, padT = 10, padB = 20;
  const total = preview.t[preview.t.length - 1] || 1;
  const x = (tt: number) => padL + (tt / total) * (W - padL - padR);
  const y = (v: number) => padT + (1 - v / 100) * (H - padT - padB);
  const linePath = (ys: number[]) => preview.t.map((tt, i) => `${i === 0 ? "M" : "L"}${x(tt).toFixed(1)},${y(ys[i]).toFixed(1)}`).join(" ");
  const areaPath = (ys: number[]) => `${linePath(ys)} L${x(total).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="profile-preview" preserveAspectRatio="none" role="img" aria-label={t("profile.previewLabel")}>
      {[0, 50, 100].map((v) => (
        <g key={v}>
          <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} className="profile-preview-grid" />
          <text x={2} y={y(v) + 3} className="profile-preview-axis">{v}</text>
        </g>
      ))}
      <path d={areaPath(preview.esc1)} className="profile-preview-area esc1" />
      {showEsc2 && <path d={linePath(preview.esc2)} className="profile-preview-line esc2" />}
      <path d={linePath(preview.esc1)} className="profile-preview-line esc1" />
      {preview.boundaries.map((b, i) => (
        <g
          key={i}
          className={hover === i ? "profile-preview-point hover" : "profile-preview-point"}
          onMouseEnter={() => setHover(i)}
          onMouseLeave={() => setHover((h) => (h === i ? null : h))}
        >
          <circle cx={x(b.t)} cy={y(b.v1)} r={4} />
          {hover === i && (
            <text x={Math.min(Math.max(x(b.t), 24), W - 24)} y={Math.max(y(b.v1) - 10, 12)} textAnchor="middle" className="profile-preview-label">
              {t("profile.segmentN", { n: i + 1 })}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

const ESC2_MODES: Esc2Mode[] = ["off", "same", "ratio", "independent"];

/** Dialog to edit a profile's segments and preview its shape, then validate and save it. */
export function ProfileEditor({ initial, onSaved, onClose }: { initial: Profile; onSaved: (p: Profile) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const setError = useBench((s) => s.setError);
  const [draft, setDraft] = useState<Profile>(initial);
  const [error, setLocalError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const esc2Available = ((useBench((s) => s.snapshot?.device?.capabilities) ?? 0) & 0x0004) !== 0;

  useEffect(() => {
    let cancelled = false;
    setChecking(true);
    api.validateProfile(draft).then(() => !cancelled && setLocalError(null)).catch((e) => !cancelled && setLocalError(errorMessage(e))).finally(() => !cancelled && setChecking(false));
    return () => { cancelled = true; };
  }, [draft]);

  const preview = useMemo(() => sampleForPreview(draft), [draft]);

  const updateSegment = (i: number, patch: Partial<Segment>) => {
    setDraft((d) => ({ ...d, segments: d.segments.map((s, j) => (j === i ? ({ ...s, ...patch } as Segment) : s)) }));
  };
  const setKind = (i: number, kind: Segment["kind"]) => {
    setDraft((d) => ({ ...d, segments: d.segments.map((s, j) => (j === i ? blankSegment(kind) : s)) }));
  };
  const addSegment = (kind: Segment["kind"]) => setDraft((d) => ({ ...d, segments: [...d.segments, blankSegment(kind)] }));
  // A profile with no segments is rejected by validation ("the profile has no segments")
  // and crashes the preview chart, which has nothing left to sample. Refusing to remove
  // the last one keeps the draft always in a state the rest of this component can render.
  const removeSegment = (i: number) => setDraft((d) => (d.segments.length <= 1 ? d : { ...d, segments: d.segments.filter((_, j) => j !== i) }));
  // Backs the drag handle: moves one segment to another position in the list. The drag
  // handle is the only way to reorder (the old ↑/↓ buttons were dropped as redundant).
  const reorderSegment = (from: number, to: number) => {
    setDraft((d) => {
      if (from === to || from < 0 || from >= d.segments.length || to < 0 || to >= d.segments.length) return d;
      const segments = [...d.segments];
      const [moved] = segments.splice(from, 1);
      segments.splice(to, 0, moved);
      return { ...d, segments };
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.validateProfile(draft);
      await api.saveProfile(draft);
      onSaved(draft);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      title={t("profile.editTitle")}
      onClose={onClose}
      wide
      actions={
        <>
          <button onClick={onClose}>{t("common.cancel")}</button>
          <button className="primary" disabled={saving || checking || !!error} onClick={() => void save()}>{saving ? t("lib.exporting") : t("common.save")}</button>
        </>
      }
    >
      <div className="form-grid">
        <TextField id="profile-name" label={t("profile.name")} value={draft.name} onChange={(v) => setDraft((d) => ({ ...d, name: v }))} />
        <NumberField id="profile-slope" label={t("profile.softSlope")} value={draft.soft_slope_pct_s} onChange={(v) => v !== null && setDraft((d) => ({ ...d, soft_slope_pct_s: v }))} />
        <SelectField
          id="profile-esc2-mode"
          label={t("profile.esc2Mode")}
          value={draft.esc2.mode}
          options={ESC2_MODES.map((m) => ({ value: m, label: t(`profile.esc2Modes.${m}`) }))}
          onChange={(v) => v && setDraft((d) => ({ ...d, esc2: { ...d.esc2, mode: v } }))}
        />
        {draft.esc2.mode === "ratio" && (
          <NumberField id="profile-esc2-k" label={t("profile.ratioK")} value={draft.esc2.k} onChange={(v) => v !== null && setDraft((d) => ({ ...d, esc2: { ...d.esc2, k: v } }))} />
        )}
        <label className="field">
          <span className="field-label">&nbsp;</span>
          <span className="check">
            <input type="checkbox" checked={draft.end_at_zero} onChange={(e) => setDraft((d) => ({ ...d, end_at_zero: e.target.checked }))} />
            {t("profile.endAtZero")}
          </span>
        </label>
      </div>
      {!esc2Available && draft.esc2.mode !== "off" && <p className="notice small">{t("profile.esc2Unavailable")}</p>}

      <ProfilePreviewChart preview={preview} showEsc2={draft.esc2.mode !== "off"} />

      <div className="row tight">
        <span className="grow" />
        {(["transition", "level", "pause", "ramp"] as const).map((k) => {
          const { Icon, color } = KIND_META[k];
          return (
            <button key={k} onClick={() => addSegment(k)}>
              <span className="add-seg-icon" style={{ color }}><Icon /></span> {t(`profile.add${k[0].toUpperCase()}${k.slice(1)}`)}
            </button>
          );
        })}
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th></th><th>#</th><th>{t("profile.kindLabel")}</th><th className="n">{t("profile.target")}</th>
              {draft.esc2.mode === "independent" && <th className="n">{t("profile.target2")}</th>}
              <th className="n">{t("profile.duration")}</th><th className="n">{t("profile.easing")}</th>
              <th>{t("profile.measure")}</th><th className="n">{t("profile.discard")}</th><th></th>
            </tr>
          </thead>
          <tbody>
            {draft.segments.map((seg, i) => {
              const { Icon, color } = KIND_META[seg.kind];
              return (
                <tr
                  key={i}
                  className={[dragIndex === i && "dragging", overIndex === i && dragIndex !== i && "drag-over"].filter(Boolean).join(" ") || undefined}
                  onDragOver={(e) => { if (dragIndex !== null) { e.preventDefault(); if (overIndex !== i) setOverIndex(i); } }}
                  onDrop={(e) => { e.preventDefault(); if (dragIndex !== null) reorderSegment(dragIndex, i); setDragIndex(null); setOverIndex(null); }}
                >
                  <td className="seg-kind-mark" style={{ borderLeftColor: color }}>
                    <button
                      type="button"
                      className="drag-handle"
                      draggable
                      onDragStart={(e) => { setDragIndex(i); e.dataTransfer.effectAllowed = "move"; }}
                      onDragEnd={() => { setDragIndex(null); setOverIndex(null); }}
                      aria-label={t("profile.dragToReorder")}
                      title={t("profile.dragToReorder")}
                    >
                      <GripIcon />
                    </button>
                  </td>
                  <td>{i + 1}</td>
                  <td>
                    <span className="seg-kind-cell">
                      <span className="seg-kind-icon" style={{ color }}><Icon /></span>
                      <select value={seg.kind} onChange={(e) => setKind(i, e.target.value as Segment["kind"])}>
                        {(["transition", "level", "pause", "ramp"] as const).map((k) => <option key={k} value={k}>{t(`profile.kind.${k}`)}</option>)}
                      </select>
                    </span>
                  </td>
                  <td className="n">
                    {(seg.kind === "transition" || seg.kind === "ramp") && (
                      <input type="number" min={0} max={100} value={seg.target} onChange={(e) => updateSegment(i, { target: e.target.valueAsNumber } as Partial<Segment>)} />
                    )}
                  </td>
                  {draft.esc2.mode === "independent" && (
                    <td className="n">
                      {(seg.kind === "transition" || seg.kind === "ramp") && (
                        <input type="number" min={0} max={100} value={seg.esc2_target ?? ""} onChange={(e) => updateSegment(i, { esc2_target: e.target.value === "" ? null : e.target.valueAsNumber } as Partial<Segment>)} />
                      )}
                    </td>
                  )}
                  <td className="n"><input type="number" min={0.5} max={3600} step={0.5} value={seg.duration_s} onChange={(e) => updateSegment(i, { duration_s: e.target.valueAsNumber })} /></td>
                  <td className="n">
                    {seg.kind === "transition" && (
                      <input type="number" min={0} max={100} value={seg.easing_pct} onChange={(e) => updateSegment(i, { easing_pct: e.target.valueAsNumber } as Partial<Segment>)} />
                    )}
                  </td>
                  <td>
                    {seg.kind === "level" && <input type="checkbox" checked={seg.measure} onChange={(e) => updateSegment(i, { measure: e.target.checked } as Partial<Segment>)} />}
                  </td>
                  <td className="n">
                    {seg.kind === "level" && (
                      <input type="number" min={0} max={seg.duration_s} step={0.1} value={seg.discard_s} onChange={(e) => updateSegment(i, { discard_s: e.target.valueAsNumber } as Partial<Segment>)} />
                    )}
                  </td>
                  <td>
                    <button className="link" disabled={draft.segments.length <= 1} title={draft.segments.length <= 1 ? t("profile.lastSegment") : undefined} onClick={() => removeSegment(i)} aria-label={t("profile.removeSegment")}>✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {error ? <p className="small warn">{error}</p> : !checking && <p className="notice ok">{t("profile.valid")}</p>}
    </Dialog>
  );
}
