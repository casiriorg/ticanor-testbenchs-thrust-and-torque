# ESC calibration merged into the Calibración section

## What changed

`DeviceView.tsx` had two separate "panel" cards: "Calibración" (load cell
calibration, always shown) and "Calibración de ESC" (only shown once the
board's parameters have loaded, sitting between Output and Safety). Merged
the ESC calibration entry point into the Calibración card as a `.panel-sub`
subsection (the same pattern used for "Perfil de prueba" inside the
throttle panel): its own small uppercase heading, info tip and the "Start
calibration…" button, set off from the load cell calibration above it by
`.panel-sub`'s top border, instead of a whole separate card.

The subsection still only renders once `board.values` is available (same
precondition as before); the load cell calibration above it is unaffected
and still shows regardless of board connection.
