// Shared spectrum display for the Monitor and Recordings views: a line
// (amplitude vs frequency) or a spectrogram heatmap (frequency vs time,
// amplitude as colour), picked with a pair of icon toggle buttons. Either
// way, a rotated amplitude-vs-frequency profile of the whole analysed
// window sits beside it (`SpectrumSidePanel`), since a heatmap column only
// covers one short slice of time and the plain line chart does not carry
// over when switched away from.

import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { api } from "../services/backend";
import type { Series, Spectrogram, Spectrum } from "../services/types";
import type { HeatmapColors } from "./Heatmap";
import { Heatmap } from "./Heatmap";
import type { Line } from "./LineChart";
import { LineChart } from "./LineChart";
import { SpectrumSidePanel } from "./SpectrumSidePanel";

type Mode = "line" | "heatmap";

/** One channel's spectrum, as a line or, toggled, a spectrogram; recomputes when `series` changes. */
export function SpectrumPanel({
  series,
  color,
  unit,
  convert,
  exportName,
  heatmapSlices = 16,
  highlightBand,
}: {
  /** Full series to analyse; `null`/too short shows the "waiting" message. */
  series: Series | null;
  color: string;
  unit: string;
  convert: (v: number) => number;
  exportName: string;
  heatmapSlices?: number;
  /** [lowHz, highHz] band to shade on the side panel, e.g. a frequency range of interest. */
  highlightBand?: [number, number];
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>("heatmap");
  const [colors, setColors] = useState<HeatmapColors>("sequential");
  const [spectrum, setSpectrum] = useState<Spectrum | null>(null);
  const [spectrogram, setSpectrogram] = useState<Spectrogram | null>(null);

  useEffect(() => {
    if (!series || series.v.length < 64) {
      setSpectrum(null);
      setSpectrogram(null);
      return;
    }
    let cancelled = false;
    // Fetched regardless of mode: the side panel always shows the whole window's
    // spectrum, and in line mode it is also the main chart's own data.
    api.computeSpectrum(series, 256).then((s) => !cancelled && setSpectrum(s)).catch(() => !cancelled && setSpectrum(null));
    if (mode === "heatmap") {
      // Each slice needs 16+ samples to produce a spectrum (see spectrogram() in
      // crates/tb-core/src/analysis/spectrum.rs); a short window (just after a channel
      // starts streaming) or a lower live sample rate than `heatmapSlices` assumes would
      // otherwise make every slice fall short and the heatmap never render. Shrinking the
      // slice count to what the data actually supports keeps it usable (coarser, not empty).
      const slices = Math.max(1, Math.min(heatmapSlices, Math.floor(series.v.length / 20)));
      api.computeSpectrogram(series, slices).then((s) => !cancelled && setSpectrogram(s)).catch(() => !cancelled && setSpectrogram(null));
    } else {
      setSpectrogram(null);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, mode, heatmapSlices]);

  const lines = useMemo<Line[]>(() => [{ label: exportName, color, y: (spectrum?.amplitude ?? []).map(convert) }], [spectrum, color, convert, exportName]);
  const heatMatrix = useMemo(() => (spectrogram?.matrix ?? []).map((row) => row.map(convert)), [spectrogram, convert]);
  const sideAmplitude = useMemo(() => (spectrum?.amplitude ?? []).map(convert), [spectrum, convert]);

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
        {mode === "heatmap" && (
          <>
            <span className="spectrum-modes-sep" aria-hidden="true" />
            <button type="button" className={colors === "sequential" ? "active" : ""} aria-pressed={colors === "sequential"} title={t("live.heatmapSequential")} aria-label={t("live.heatmapSequential")} onClick={() => setColors("sequential")}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <defs>
                  <linearGradient id="spc-seq" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#184f95" /><stop offset="1" stopColor="#cde2fb" />
                  </linearGradient>
                </defs>
                <rect x="0.5" y="4" width="13" height="6" fill="url(#spc-seq)" />
              </svg>
            </button>
            <button type="button" className={colors === "spectral" ? "active" : ""} aria-pressed={colors === "spectral"} title={t("live.heatmapSpectral")} aria-label={t("live.heatmapSpectral")} onClick={() => setColors("spectral")}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <defs>
                  <linearGradient id="spc-spec" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#1f7a3f" /><stop offset="0.5" stopColor="#e4d92e" /><stop offset="1" stopColor="#e8362e" />
                  </linearGradient>
                </defs>
                <rect x="0.5" y="4" width="13" height="6" fill="url(#spc-spec)" />
              </svg>
            </button>
          </>
        )}
      </div>
      <div className="row tight spectrum-row">
        {mode === "line" ? (
          spectrum ? (
            <LineChart x={spectrum.freq_hz} lines={lines} height={190} xLabel="Hz" yLabel={unit} exportName={`${exportName}_spectrum`} />
          ) : (
            <p className="muted">{t("live.noData")}</p>
          )
        ) : spectrogram ? (
          <Heatmap times={spectrogram.times} freq={spectrogram.freq_hz} matrix={heatMatrix} height={190} xLabel="s" yLabel="Hz" unit={unit} exportName={`${exportName}_spectrogram`} colors={colors} />
        ) : (
          <p className="muted">{t("live.noData")}</p>
        )}
        {spectrum && <SpectrumSidePanel freq={spectrum.freq_hz} amplitude={sideAmplitude} height={190} color={color} band={highlightBand} />}
      </div>
    </div>
  );
}
