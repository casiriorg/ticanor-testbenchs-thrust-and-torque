// Shared spectrum display for the Monitor and Recordings views: a line
// (amplitude vs frequency) or a spectrogram heatmap (frequency vs time,
// amplitude as colour), picked with a pair of icon toggle buttons.

import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { api } from "../services/backend";
import type { Series, Spectrogram, Spectrum } from "../services/types";
import { Heatmap } from "./Heatmap";
import type { Line } from "./LineChart";
import { LineChart } from "./LineChart";

type Mode = "line" | "heatmap";

/** One channel's spectrum, as a line or, toggled, a spectrogram; recomputes when `series` changes. */
export function SpectrumPanel({
  series,
  color,
  unit,
  convert,
  exportName,
  heatmapSlices = 16,
}: {
  /** Full series to analyse; `null`/too short shows the "waiting" message. */
  series: Series | null;
  color: string;
  unit: string;
  convert: (v: number) => number;
  exportName: string;
  heatmapSlices?: number;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>("heatmap");
  const [spectrum, setSpectrum] = useState<Spectrum | null>(null);
  const [spectrogram, setSpectrogram] = useState<Spectrogram | null>(null);

  useEffect(() => {
    if (!series || series.v.length < 64) {
      setSpectrum(null);
      setSpectrogram(null);
      return;
    }
    let cancelled = false;
    if (mode === "line") {
      api.computeSpectrum(series, 256).then((s) => !cancelled && setSpectrum(s)).catch(() => !cancelled && setSpectrum(null));
    } else {
      // Each slice needs 16+ samples to produce a spectrum (see spectrogram() in
      // crates/tb-core/src/analysis/spectrum.rs); a short window (just after a channel
      // starts streaming) or a lower live sample rate than `heatmapSlices` assumes would
      // otherwise make every slice fall short and the heatmap never render. Shrinking the
      // slice count to what the data actually supports keeps it usable (coarser, not empty).
      const slices = Math.max(1, Math.min(heatmapSlices, Math.floor(series.v.length / 20)));
      api.computeSpectrogram(series, slices).then((s) => !cancelled && setSpectrogram(s)).catch(() => !cancelled && setSpectrogram(null));
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, mode, heatmapSlices]);

  const lines = useMemo<Line[]>(() => [{ label: exportName, color, y: (spectrum?.amplitude ?? []).map(convert) }], [spectrum, color, convert, exportName]);
  const heatMatrix = useMemo(() => (spectrogram?.matrix ?? []).map((row) => row.map(convert)), [spectrogram, convert]);

  return (
    <div>
      <div className="row tight spectrum-modes" role="group" aria-label={t("live.spectrumView")}>
        <button type="button" className={mode === "line" ? "active" : ""} aria-pressed={mode === "line"} title={t("live.spectrumLine")} onClick={() => setMode("line")}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <polyline points="1,11 5,5 8,8 13,2" fill="none" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
        <button type="button" className={mode === "heatmap" ? "active" : ""} aria-pressed={mode === "heatmap"} title={t("live.spectrumHeatmap")} onClick={() => setMode("heatmap")}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <rect x="0.5" y="0.5" width="4" height="4" fill="currentColor" opacity="0.3" />
            <rect x="5" y="0.5" width="4" height="4" fill="currentColor" opacity="0.65" />
            <rect x="9.5" y="0.5" width="4" height="4" fill="currentColor" />
            <rect x="0.5" y="5" width="4" height="4" fill="currentColor" opacity="0.65" />
            <rect x="5" y="5" width="4" height="4" fill="currentColor" />
            <rect x="9.5" y="5" width="4" height="4" fill="currentColor" opacity="0.3" />
            <rect x="0.5" y="9.5" width="4" height="4" fill="currentColor" />
            <rect x="5" y="9.5" width="4" height="4" fill="currentColor" opacity="0.3" />
            <rect x="9.5" y="9.5" width="4" height="4" fill="currentColor" opacity="0.65" />
          </svg>
        </button>
      </div>
      {mode === "line" ? (
        spectrum ? (
          <LineChart x={spectrum.freq_hz} lines={lines} height={190} xLabel="Hz" yLabel={unit} exportName={`${exportName}_spectrum`} />
        ) : (
          <p className="muted">{t("live.noData")}</p>
        )
      ) : spectrogram ? (
        <Heatmap times={spectrogram.times} freq={spectrogram.freq_hz} matrix={heatMatrix} height={190} xLabel="s" yLabel="Hz" unit={unit} exportName={`${exportName}_spectrogram`} />
      ) : (
        <p className="muted">{t("live.noData")}</p>
      )}
    </div>
  );
}
