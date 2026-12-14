import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { api, errorMessage } from "../services/backend";
import type { Esc2Mode, Profile, Segment } from "../services/types";
import { useBench } from "../stores/benchStore";
import { Dialog } from "./Dialog";
import { NumberField, SelectField, TextField } from "./Fields";
import { Line, LineChart } from "./LineChart";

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

/** Preview-only sampler (not the authority on safety): mirrors the easing
 * formula in profile.rs closely enough to draw the chart. */
function sampleForPreview(p: Profile, points = 200): { t: number[]; esc1: number[]; esc2: number[] } {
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
  return { t: ts, esc1: e1, esc2: e2 };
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
  const esc2Available = ((useBench((s) => s.snapshot?.device?.capabilities) ?? 0) & 0x0004) !== 0;

  useEffect(() => {
    let cancelled = false;
    setChecking(true);
    api.validateProfile(draft).then(() => !cancelled && setLocalError(null)).catch((e) => !cancelled && setLocalError(errorMessage(e))).finally(() => !cancelled && setChecking(false));
    return () => { cancelled = true; };
  }, [draft]);

  const preview = useMemo(() => sampleForPreview(draft), [draft]);
  const lines: Line[] = [{ label: "ESC1", color: "var(--accent)", y: preview.esc1 }];
  if (draft.esc2.mode !== "off") lines.push({ label: "ESC2", color: "var(--accent)", dash: [4, 3], y: preview.esc2 });

  const updateSegment = (i: number, patch: Partial<Segment>) => {
    setDraft((d) => ({ ...d, segments: d.segments.map((s, j) => (j === i ? ({ ...s, ...patch } as Segment) : s)) }));
  };
  const setKind = (i: number, kind: Segment["kind"]) => {
    setDraft((d) => ({ ...d, segments: d.segments.map((s, j) => (j === i ? blankSegment(kind) : s)) }));
  };
  const addSegment = (kind: Segment["kind"]) => setDraft((d) => ({ ...d, segments: [...d.segments, blankSegment(kind)] }));
  const removeSegment = (i: number) => setDraft((d) => ({ ...d, segments: d.segments.filter((_, j) => j !== i) }));
  const moveSegment = (i: number, dir: -1 | 1) => {
    setDraft((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.segments.length) return d;
      const segments = [...d.segments];
      [segments[i], segments[j]] = [segments[j], segments[i]];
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
        <label className="row tight">
          <input type="checkbox" checked={draft.end_at_zero} onChange={(e) => setDraft((d) => ({ ...d, end_at_zero: e.target.checked }))} />
          {t("profile.endAtZero")}
        </label>
      </div>
      {!esc2Available && draft.esc2.mode !== "off" && <p className="notice small">{t("profile.esc2Unavailable")}</p>}

      <LineChart x={preview.t} lines={lines} height={160} xLabel="s" yLabel="%" />

      <div className="row tight">
        <span className="grow" />
        <button onClick={() => addSegment("transition")}>{t("profile.addTransition")}</button>
        <button onClick={() => addSegment("level")}>{t("profile.addLevel")}</button>
        <button onClick={() => addSegment("pause")}>{t("profile.addPause")}</button>
        <button onClick={() => addSegment("ramp")}>{t("profile.addRamp")}</button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th><th>{t("profile.kindLabel")}</th><th className="n">{t("profile.target")}</th>
              {draft.esc2.mode === "independent" && <th className="n">{t("profile.target2")}</th>}
              <th className="n">{t("profile.duration")}</th><th className="n">{t("profile.easing")}</th>
              <th>{t("profile.measure")}</th><th className="n">{t("profile.discard")}</th><th></th>
            </tr>
          </thead>
          <tbody>
            {draft.segments.map((seg, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>
                  <select value={seg.kind} onChange={(e) => setKind(i, e.target.value as Segment["kind"])}>
                    {(["transition", "level", "pause", "ramp"] as const).map((k) => <option key={k} value={k}>{t(`profile.kind.${k}`)}</option>)}
                  </select>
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
                <td className="row tight">
                  <button className="link" disabled={i === 0} onClick={() => moveSegment(i, -1)} aria-label={t("profile.moveUp")}>↑</button>
                  <button className="link" disabled={i === draft.segments.length - 1} onClick={() => moveSegment(i, 1)} aria-label={t("profile.moveDown")}>↓</button>
                  <button className="link" onClick={() => removeSegment(i)} aria-label={t("profile.removeSegment")}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error ? <p className="small warn">{error}</p> : !checking && <p className="small ok">{t("profile.valid")}</p>}
    </Dialog>
  );
}
