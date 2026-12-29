import { useEffect, useState } from "react";

/**
 * Re-renders the component every `ms` milliseconds; returns a counter.
 * `paused` stops the interval instead (used by the Monitor screen's hold
 * control), so a component that only refreshes on this tick stays showing
 * whatever it last rendered, instead of being unmounted or rebuilt.
 */
export function useTick(ms: number, paused = false): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setTick((n) => n + 1), ms);
    return () => window.clearInterval(id);
  }, [ms, paused]);
  return tick;
}
