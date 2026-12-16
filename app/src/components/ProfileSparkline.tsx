import type { Segment } from "../services/types";

const W = 64, H = 24, PAD = 2;

// Knot points (t, esc1 %) at every segment boundary, mirroring tb-core's
// `Profile::resolve()`: level/pause carry the previous value forward,
// transition/ramp jump straight to their target (a transition's eased shape
// is not worth reproducing at this size).
function points(segments: Segment[]): string {
  let t = 0, v = 0;
  const pts: [number, number][] = [[0, 0]];
  for (const seg of segments) {
    t += seg.duration_s;
    if (seg.kind === "transition" || seg.kind === "ramp") v = seg.target;
    pts.push([t, v]);
  }
  const total = t || 1;
  return pts.map(([pt, pv]) => `${PAD + (pt / total) * (W - 2 * PAD)},${H - PAD - (pv / 100) * (H - 2 * PAD)}`).join(" ");
}

/** Tiny throttle-vs-time preview of a profile's shape (staircase, ramp, pulse...). */
export function ProfileSparkline({ segments, title }: { segments: Segment[]; title?: string }) {
  if (segments.length === 0) return null;
  return (
    <svg className="profile-spark" viewBox={`0 0 ${W} ${H}`} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <polyline points={points(segments)} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
