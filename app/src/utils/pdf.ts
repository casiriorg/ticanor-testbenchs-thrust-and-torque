// A PDF summary of one recording: metadata, the setup (motor/propeller/ESC/battery/test
// conditions), per-channel statistics, the event log, the throttle curve, and a rendered
// image of each channel's chart.

import { jsPDF } from "jspdf";

import type { AppSettings, CurvePoint, RecordingData, Stats } from "../services/types";
import { channelDisplay, formatDuration, prettyChannelName } from "./units";

const MARGIN = 40;
const PAGE_WIDTH = 595; // A4 at 72pt/in, minus nothing (doc.internal.pageSize could differ slightly by jsPDF version)
const PAGE_BOTTOM = 780;

/** One channel's rendered chart, captured from its on-screen canvas. */
export interface ChartImage {
  /** Channel name, used as the image's caption. */
  name: string;
  /** PNG data URL of the chart as currently drawn on screen. */
  dataUrl: string;
  /** The source canvas's pixel size, to keep the embedded image's aspect ratio. */
  width: number;
  height: number;
}

function naOrNum(value: number | null, suffix: string, digits = 0): string | null {
  return value === null ? null : `${value.toFixed(digits)}${suffix}`;
}

/**
 * Renders a one-recording PDF summary: header, setup, per-channel statistics, the event log,
 * the throttle curve and, if supplied, a captured image of each channel's chart. `charts` is
 * optional because the caller only has canvases to capture while the Recordings view with that
 * chart is actually mounted; callers without one just get the summary without the pictures.
 */
export function buildRecordingPdf(
  data: RecordingData,
  curve: CurvePoint[],
  stats: Record<string, Stats | null>,
  units: AppSettings["units"],
  charts: ChartImage[] = [],
): Uint8Array {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  let y = MARGIN;

  const line = (text: string, size = 10, bold = false, gap = size + 6) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.text(text, MARGIN, y);
    y += gap;
  };
  const ensureRoom = (needed = 0) => {
    if (y + needed > PAGE_BOTTOM) {
      doc.addPage();
      y = MARGIN;
    }
  };
  const heading = (text: string) => {
    ensureRoom();
    y += 8;
    line(text, 12, true, 18);
  };

  line(`Ticanor Testbench recording: ${data.meta.id}`, 15, true, 22);
  line(`Started ${new Date(data.meta.started_at).toLocaleString()} · duration ${formatDuration(data.meta.duration_s)} · state ${data.meta.state}`);

  const { motor, propeller, esc, battery, test } = data.setup;
  const motorLine = [motor.brand, motor.model].filter(Boolean).join(" ") || "—";
  const propLine = [propeller.brand, propeller.diameter_in ? `${propeller.diameter_in} in` : ""].filter(Boolean).join(" ") || "—";
  line(`Motor: ${motorLine}     Propeller: ${propLine}`);

  const escLine = [esc.brand, esc.model, esc.protocol].filter(Boolean).join(" ") || "—";
  const batteryBits = [battery.chemistry, battery.cells ? `${battery.cells}S` : null, naOrNum(battery.capacity_mah, " mAh"), naOrNum(battery.start_voltage, " V", 2)].filter(Boolean);
  line(`ESC: ${escLine}     Battery: ${batteryBits.length > 0 ? batteryBits.join(" ") : "—"}`);

  const conditions = [test.operator ? `Operator: ${test.operator}` : null, naOrNum(test.ambient_temp_c, " °C ambient"), naOrNum(test.altitude_m, " m altitude")].filter(Boolean);
  if (conditions.length > 0) line(conditions.join("     "));
  if (test.notes) line(`Notes: ${test.notes}`);

  heading("Statistics");
  for (const c of data.channels) {
    ensureRoom();
    const s = stats[c.key];
    const d = channelDisplay(c.sensor_type, units);
    const name = prettyChannelName(c.name);
    line(
      s
        ? `${name} (${d.unit}): mean ${d.convert(s.mean).toFixed(d.digits)}  std ${d.convert(s.std).toFixed(d.digits)}  min ${d.convert(s.min).toFixed(d.digits)}  max ${d.convert(s.max).toFixed(d.digits)}  rate ${s.rate_hz.toFixed(1)} Hz`
        : `${name}: no data`,
      9.5,
    );
  }

  if (data.meta.events.length > 0) {
    heading("Events");
    for (const e of data.meta.events) {
      ensureRoom();
      line(`${formatDuration(e.t_s)}  ${e.kind}  ${e.message}`, 9.5);
    }
  }

  if (curve.length > 0) {
    const force = channelDisplay(1, units);
    const torque = channelDisplay(2, units);
    heading("Throttle curve");
    line(`Throttle (%)     Thrust (${force.unit})     Torque (${torque.unit})     Thrust/Torque`, 9, true);
    for (const p of curve) {
      ensureRoom();
      line(
        [
          (p.throttle * 100).toFixed(0).padEnd(13),
          force.convert(p.thrust_mean).toFixed(force.digits).padEnd(13),
          (p.torque_mean === null ? "—" : torque.convert(p.torque_mean).toFixed(torque.digits)).padEnd(13),
          p.thrust_per_torque === null ? "—" : p.thrust_per_torque.toFixed(1),
        ].join(""),
        9,
      );
    }
  }

  if (charts.length > 0) {
    const width = PAGE_WIDTH - MARGIN * 2;
    for (const c of charts) {
      const height = width * (c.height / c.width);
      // A whole chart (caption + image) always starts on a page that has room for all
      // of it, rather than splitting it across a page break. 30 covers `heading`'s own
      // vertical advance (an 8pt gap plus its 18pt line height).
      ensureRoom(30 + height + 10);
      heading(c.name);
      doc.addImage(c.dataUrl, "PNG", MARGIN, y, width, height);
      y += height + 10;
    }
  }

  return new Uint8Array(doc.output("arraybuffer"));
}
