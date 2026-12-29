// Amplitude vs frequency for the whole analysed window (not one heatmap column's short
// slice), rotated so frequency runs vertically: it sits beside the main spectrum chart
// (line or heatmap) sharing that chart's frequency axis, so a band of interest can be
// read at a glance regardless of which main view is currently shown.

import { useEffect, useRef } from "react";

import { useTheme } from "../utils/theme";

export interface SpectrumSidePanelProps {
  /** Ascending, Hz. */
  freq: number[];
  /** Same length as `freq`, already converted to the display unit. */
  amplitude: number[];
  height?: number;
  color?: string;
  /** [lowHz, highHz] band to shade, e.g. to flag a frequency range of interest. */
  band?: [number, number];
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Matches Heatmap.tsx's own top/bottom padding, so the two plot areas line up vertically
// when placed side by side with the same `height`.
const PAD_TOP = 6;
const PAD_BOTTOM = 20;

export function SpectrumSidePanel({ freq, amplitude, height = 190, color, band }: SpectrumSidePanelProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  // Mouse position (CSS px, relative to the canvas) and the redraw it needs: kept in
  // refs rather than state, so hovering repaints the canvas without going through React.
  const hoverYRef = useRef<number | null>(null);
  const redrawRef = useRef<() => void>(() => {});

  useEffect(() => {
    const element = host.current;
    const canvas = canvasRef.current;
    if (!element || !canvas) return;
    const draw = () => {
      const width = element.clientWidth || 70;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      const muted = cssVar("--muted") || "#92a4ae";
      const panelHex = cssVar("--panel") || "#15212a";
      const accent = color || cssVar("--accent") || "#3cb8c6";
      const pad = { top: PAD_TOP, bottom: PAD_BOTTOM, left: 3, right: 5 };
      const plotH = height - pad.top - pad.bottom;
      const plotW = Math.max(1, width - pad.left - pad.right);
      ctx.fillStyle = panelHex;
      ctx.fillRect(0, 0, width, height);

      const maxFreq = freq.length > 0 ? freq[freq.length - 1] : 0;
      if (freq.length === 0 || maxFreq <= 0) {
        ctx.fillStyle = muted;
        ctx.font = "10px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("—", width / 2, height / 2);
        return;
      }
      const yOf = (f: number) => pad.top + plotH - (Math.min(f, maxFreq) / maxFreq) * plotH;

      if (band) {
        const [lo, hi] = band;
        const yHi = yOf(hi);
        const yLo = yOf(lo);
        ctx.fillStyle = "rgba(255, 196, 0, 0.14)";
        ctx.fillRect(pad.left, yHi, plotW, Math.max(1, yLo - yHi));
      }

      const max = Math.max(1e-12, ...amplitude);
      ctx.beginPath();
      ctx.moveTo(pad.left, yOf(freq[0]));
      for (let i = 0; i < freq.length; i++) {
        ctx.lineTo(pad.left + (amplitude[i] / max) * plotW, yOf(freq[i]));
      }
      ctx.lineTo(pad.left, yOf(freq[freq.length - 1]));
      ctx.closePath();
      ctx.fillStyle = `${accent}33`;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      freq.forEach((f, i) => {
        const x = pad.left + (amplitude[i] / max) * plotW;
        const y = yOf(f);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Min/max labels only: the adjacent main chart already has a labelled frequency
      // axis in heatmap mode, and exact values are not this panel's job.
      ctx.fillStyle = muted;
      ctx.font = "9px system-ui";
      ctx.textAlign = "left";
      ctx.fillText("0", pad.left, height - 6);
      ctx.fillText(maxFreq >= 1000 ? `${(maxFreq / 1000).toFixed(1)}k` : maxFreq.toFixed(0), pad.left, pad.top + 8);

      if (hoverYRef.current !== null) {
        const y = Math.min(Math.max(hoverYRef.current, pad.top), pad.top + plotH);
        const hoverFreq = (1 - (y - pad.top) / plotH) * maxFreq;
        ctx.strokeStyle = muted;
        ctx.setLineDash([2, 2]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.setLineDash([]);

        const label = `${hoverFreq >= 1000 ? (hoverFreq / 1000).toFixed(2) + "k" : hoverFreq.toFixed(0)} Hz`;
        ctx.font = "10px system-ui";
        const textWidth = ctx.measureText(label).width;
        const boxW = textWidth + 6;
        const boxH = 13;
        // Put the label on whichever side the curve is NOT on at this height, instead of
        // always centering it (which used to sit right on top of the curve whenever its
        // amplitude there was near the middle of the plot).
        let hi = freq.findIndex((f) => f >= hoverFreq);
        if (hi <= 0) hi = 1;
        if (hi >= freq.length) hi = freq.length - 1;
        const lo = hi - 1;
        const span = freq[hi] - freq[lo];
        const frac = span > 0 ? (hoverFreq - freq[lo]) / span : 0;
        const ampAtHover = amplitude[lo] + (amplitude[hi] - amplitude[lo]) * frac;
        const curveX = pad.left + (ampAtHover / max) * plotW;
        const leftX = pad.left;
        const rightX = width - pad.right - boxW;
        const boxX = Math.max(leftX, Math.min(curveX < pad.left + plotW / 2 ? rightX : leftX, rightX));
        const boxY = Math.min(Math.max(pad.top, y - boxH / 2), pad.top + plotH - boxH);
        ctx.fillStyle = panelHex;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        ctx.fillStyle = accent;
        ctx.textAlign = "center";
        ctx.fillText(label, boxX + boxW / 2, boxY + boxH - 3);
      }
    };
    redrawRef.current = draw;
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => observer.disconnect();
  }, [freq, amplitude, height, color, band, theme]);

  return (
    <div className="chart spectrum-side">
      <div
        ref={host}
        style={{ width: "100%", height, cursor: "crosshair" }}
        onMouseMove={(e) => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          hoverYRef.current = e.clientY - canvas.getBoundingClientRect().top;
          redrawRef.current();
        }}
        onMouseLeave={() => {
          hoverYRef.current = null;
          redrawRef.current();
        }}
      >
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
