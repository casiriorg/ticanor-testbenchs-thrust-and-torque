"""Export and import compatible with Tyto Robotics / RCbenchmark data.

Mirrors ``app/crates/tb-core/src/analysis/tyto.rs``: the column list and the
derived quantities are the same, so a curve from one side matches the other.
Uploading to the Tyto database itself is done from Tyto's own software; this
module only makes Ticanor data readable by the same tools, and lets a
downloaded or shared RCbenchmark CSV be read back for comparison.
"""

from __future__ import annotations

from typing import Literal

import numpy as np
import pandas as pd

from .io import Recording
from .metrics import STANDARD_GRAVITY, detect_plateaus, profile_measurement_windows

COLUMNS = [
    "Time (s)", "ESC signal (µs)", "Throttle (%)", "Torque (N·m)", "Thrust (kgf)",
    "Voltage (V)", "Current (A)", "Motor Optical Speed (RPM)", "Electrical Power (W)",
    "Mechanical Power (W)", "Motor Efficiency (%)", "Propeller Mech. Efficiency (gf/W)",
    "Overall Efficiency (gf/W)",
]


def _interp(channel, t):
    if channel is None or len(channel.t) == 0:
        return np.full_like(t, np.nan, dtype=float)
    return np.interp(t, channel.t, channel.v)


def _rows(recording: Recording, variant: Literal["steady", "continuous"]) -> pd.DataFrame:
    throttle = recording.get("throttle")
    if throttle is None or len(throttle.t) == 0:
        return pd.DataFrame(columns=["t", "throttle", "torque_nm", "thrust_n", "voltage_v", "current_a", "rpm"])
    torque, thrust = recording.get("torque"), recording.get("thrust")
    voltage, current, rpm = recording.get("voltage"), recording.get("current"), recording.get("rpm")

    if variant == "continuous":
        t = throttle.t
        frame = pd.DataFrame({
            "t": t, "throttle": throttle.v,
            "torque_nm": _interp(torque, t), "thrust_n": _interp(thrust, t),
            "voltage_v": _interp(voltage, t), "current_a": _interp(current, t), "rpm": _interp(rpm, t),
        })
        return frame

    # A throttle test profile's own measure_start/measure_end windows are
    # already the settled part: no extra discard on top, unlike the
    # detect_plateaus fallback for a recording driven by the slider.
    windows = profile_measurement_windows(recording)
    if windows is not None:
        plateaus = [(t0, t1, throttle.window(t0, t1).v.mean()) for t0, t1 in windows if len(throttle.window(t0, t1).v)]
    else:
        plateaus = [(p.t0 + (p.t1 - p.t0) * 0.4, p.t1, p.throttle) for p in detect_plateaus(throttle).itertuples()]

    rows = []
    for t0, t1, level in plateaus:
        mean_of = lambda c: (c.window(t0, t1).v.mean() if c is not None and len(c.window(t0, t1).v) else np.nan)  # noqa: E731
        rows.append({
            "t": (t0 + t1) / 2.0, "throttle": level,
            "torque_nm": mean_of(torque), "thrust_n": mean_of(thrust),
            "voltage_v": mean_of(voltage), "current_a": mean_of(current), "rpm": mean_of(rpm),
        })
    return pd.DataFrame(rows, columns=["t", "throttle", "torque_nm", "thrust_n", "voltage_v", "current_a", "rpm"])


def export_tyto(
    recording: Recording,
    path: str,
    variant: Literal["steady", "continuous"] = "steady",
    decoupled: bool = False,
    pwm_min_us: float = 1000.0,
    pwm_max_us: float = 2000.0,
) -> pd.DataFrame:
    """Writes ``path`` in the Tyto/RCbenchmark column layout and returns the
    same table as a DataFrame. `decoupled` applies the cross-talk correction
    (``recording.decoupled()``) before building the rows; raises if that
    recording has no cross-talk coefficients.
    """
    source = recording.decoupled() if decoupled else recording
    rows = _rows(source, variant)
    electrical_w = rows["voltage_v"] * rows["current_a"]
    mechanical_w = rows["torque_nm"] * (rows["rpm"] * 2.0 * np.pi / 60.0)
    thrust_gf = rows["thrust_n"] / STANDARD_GRAVITY * 1000.0
    out = pd.DataFrame({
        "Time (s)": rows["t"],
        "ESC signal (µs)": pwm_min_us + (pwm_max_us - pwm_min_us) * rows["throttle"],
        "Throttle (%)": rows["throttle"] * 100.0,
        "Torque (N·m)": rows["torque_nm"],
        "Thrust (kgf)": rows["thrust_n"] / STANDARD_GRAVITY,
        "Voltage (V)": rows["voltage_v"],
        "Current (A)": rows["current_a"],
        "Motor Optical Speed (RPM)": rows["rpm"],
        "Electrical Power (W)": electrical_w,
        "Mechanical Power (W)": mechanical_w,
        "Motor Efficiency (%)": (mechanical_w / electrical_w * 100.0).where(electrical_w.abs() > 1e-9),
        "Propeller Mech. Efficiency (gf/W)": (thrust_gf / mechanical_w).where(mechanical_w.abs() > 1e-9),
        "Overall Efficiency (gf/W)": (thrust_gf / electrical_w).where(electrical_w.abs() > 1e-9),
    }, columns=COLUMNS)
    out.to_csv(path, index=False)
    return out


_THRUST_COLUMNS = [("Thrust (kgf)", STANDARD_GRAVITY), ("Thrust (gf)", STANDARD_GRAVITY / 1000.0), ("Thrust (N)", 1.0)]
_TORQUE_COLUMNS = [("Torque (N·m)", 1.0), ("Torque (N·mm)", 1e-3)]


def read_rcbenchmark_csv(path: str) -> pd.DataFrame:
    """Reads an RCbenchmark-style CSV, detecting the thrust/torque units
    (kgf, gf or N; N·m or N·mm), into a DataFrame with ``throttle`` (0..1),
    ``thrust_n`` and (when present) ``torque_nm`` columns, sorted by throttle.
    """
    table = pd.read_csv(path)
    thrust_col = next(((h, f) for h, f in _THRUST_COLUMNS if h in table.columns), None)
    if thrust_col is None:
        raise ValueError("no recognised thrust column (kgf, gf or N)")
    torque_col = next(((h, f) for h, f in _TORQUE_COLUMNS if h in table.columns), None)
    if "Throttle (%)" in table.columns:
        throttle = table["Throttle (%)"] / 100.0
    elif "ESC signal (µs)" in table.columns:
        throttle = ((table["ESC signal (µs)"] - 1000.0) / 1000.0).clip(0.0, 1.0)
    else:
        raise ValueError("no Throttle (%) or ESC signal column")
    out = pd.DataFrame({"throttle": throttle, "thrust_n": table[thrust_col[0]] * thrust_col[1]})
    if torque_col is not None:
        out["torque_nm"] = table[torque_col[0]] * torque_col[1]
    return out.dropna(subset=["thrust_n", "throttle"]).sort_values("throttle", ignore_index=True)
