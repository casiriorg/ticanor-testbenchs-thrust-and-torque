# The side spectrum's hover Hz label no longer covers the curve

## Problem

`SpectrumSidePanel`'s hover label (the "X Hz" box shown while the mouse is
over the mini vertical spectrum) was always horizontally centered, so it
frequently sat right on top of the curve whenever its amplitude at that
height was near the middle of the plot. This is the component both the
Monitor screen and the Recordings viewer use for this mini spectrum
(`SpectrumPanel` -> `SpectrumSidePanel`), so the same problem showed in both.

## Fix

The label now goes on whichever side the curve is NOT on at the hovered
height: the curve's amplitude at that exact frequency is interpolated
between the two nearest spectrum samples, and the label is placed at the
opposite edge of the plot (left or right) instead of always centered.

## Files

`components/SpectrumSidePanel.tsx`. No change needed in `SpectrumPanel.tsx`
or the two callers (`views/LiveView.tsx`, `views/RecordingsView.tsx`),
since they share this one component.
