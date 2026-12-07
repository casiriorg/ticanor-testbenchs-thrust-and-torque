"""Numbers derived from a recording.

The definitions match the desktop application (tb-core ``analysis``), so a
curve computed here equals the one shown in the Recordings tab.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from scipy import signal

from .io import Channel, Recording

STANDARD_GRAVITY = 9.80665


def describe(recording: Recording, t0: float | None = None, t1: float | None = None) -> pd.DataFrame:
    """Mean, spread and sample rate of every channel over a time window."""
    rows = []
    for channel in recording.channels.values():
        c = channel.window(t0 if t0 is not None else -np.inf, t1 if t1 is not None else np.inf)
        if len(c.v) == 0:
            continue
        rows.append({
            "channel": c.key, "unit": c.unit, "samples": len(c.v), "mean": c.v.mean(),
            "std": c.v.std(ddof=1) if len(c.v) > 1 else 0.0, "min": c.v.min(), "max": c.v.max(), "rate_hz": c.rate_hz,
        })
    return pd.DataFrame(rows).set_index("channel")


def detect_plateaus(throttle: Channel, tolerance: float = 0.01, min_duration: float = 1.0) -> pd.DataFrame:
    """Stretches of constant, non-zero throttle (columns t0, t1, throttle)."""
    plateaus = []
    start = 0
    n = len(throttle.t)
    for i in range(1, n + 1):
        if i < n and abs(throttle.v[i] - throttle.v[start]) <= tolerance:
            continue
        t0, t1 = throttle.t[start], throttle.t[i - 1]
        level = float(throttle.v[start:i].mean())
        if t1 - t0 >= min_duration and level > tolerance:
            plateaus.append({"t0": t0, "t1": t1, "throttle": level})
        start = i
    return pd.DataFrame(plateaus, columns=["t0", "t1", "throttle"])


def profile_measurement_windows(recording: Recording) -> list[tuple[float, float]] | None:
    """`(t0, t1)` of every `measure_start`/`measure_end` pair logged by a
    throttle test profile (``services::bench``), or `None` if the recording
    has none (an older recording, or one driven by the slider).
    """
    events = recording.events
    starts = events.loc[events["kind"] == "measure_start", "t_s"].tolist()
    ends = events.loc[events["kind"] == "measure_end", "t_s"].tolist()
    if not starts or len(starts) != len(ends):
        return None
    return list(zip(starts, ends))


def throttle_curve(recording: Recording, settle_fraction: float = 0.4) -> pd.DataFrame:
    """Steady thrust and torque at each throttle step of a staircase test.

    When the recording was driven by a throttle test profile
    (`docs/pending/throttle-profiles.md`), its own `measure_start`/
    `measure_end` events are used as the averaging windows. Otherwise, the
    first `settle_fraction` of every detected plateau is discarded instead,
    because the motor is still accelerating there.
    """
    throttle = recording.get("throttle")
    thrust = recording.get("thrust")
    if throttle is None or thrust is None or len(throttle.t) == 0:
        raise ValueError("the recording needs 'throttle' and 'thrust' channels (was the ESC driven by the application?)")
    torque = recording.get("torque")

    windows = profile_measurement_windows(recording)
    if windows is not None:
        levels = [(t0, t1, throttle.window(t0, t1).v.mean()) for t0, t1 in windows if len(throttle.window(t0, t1).v)]
    else:
        levels = [(p.t0 + (p.t1 - p.t0) * settle_fraction, p.t1, p.throttle) for p in detect_plateaus(throttle).itertuples()]

    rows = []
    for t0, t1, level in levels:
        f = thrust.window(t0, t1).v
        if len(f) == 0:
            continue
        row = {
            "throttle_pct": level * 100.0,
            "thrust_N": f.mean(), "thrust_std_N": f.std(ddof=1) if len(f) > 1 else 0.0,
            "thrust_gf": f.mean() / STANDARD_GRAVITY * 1000.0, "samples": len(f),
        }
        if torque is not None:
            q = torque.window(t0, t1).v
            if len(q):
                row["torque_Nm"] = q.mean()
                row["torque_std_Nm"] = q.std(ddof=1) if len(q) > 1 else 0.0
                row["thrust_per_torque_1_m"] = f.mean() / q.mean() if abs(q.mean()) > 1e-6 else np.nan
        rows.append(row)
    return pd.DataFrame(rows)


def spectrum(channel: Channel, t0: float | None = None, t1: float | None = None, segment: int = 256) -> pd.DataFrame:
    """Amplitude spectrum (Welch, Hann window) of a channel.

    The HX711 samples at 80 Hz, so load-cell spectra end at 40 Hz. Faster
    vibration needs the accelerometer channels.
    """
    c = channel.window(t0 if t0 is not None else -np.inf, t1 if t1 is not None else np.inf)
    rate = c.rate_hz
    if not np.isfinite(rate) or len(c.v) < 32:
        raise ValueError("not enough samples for a spectrum")
    # The converter free-runs, so resample onto an even grid first.
    grid = np.arange(c.t[0], c.t[-1], 1.0 / rate)
    values = np.interp(grid, c.t, c.v)
    nperseg = min(segment, len(values))
    freq, power = signal.welch(values, fs=rate, window="hann", nperseg=nperseg, noverlap=nperseg // 2, detrend="constant", scaling="spectrum")
    # 'spectrum' scaling gives mean-square per bin; a sine of amplitude A reads A.
    return pd.DataFrame({"freq_hz": freq, "amplitude": np.sqrt(2.0 * power)})
