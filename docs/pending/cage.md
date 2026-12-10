# Propeller cage (PVC frame and steel hexagonal mesh)

**Goal.** Stop blade fragments that leave radially, in and near the propeller plane, without changing the airflow
much and without touching the measured assembly. Build it before any propeller test above low throttle.

<p align="center"><img src="../images/dg_jaula.png" width="860" alt="Cage concept"></p>

## Concept

A square **tunnel** around the propeller axis: two square PVC frames joined by four longitudinal tubes, steel
hexagonal mesh on the four long sides, **open at both ends** (inlet and outlet), standing on its own legs fixed to the
bench base or the table. The boom and the head enter through the open rear end and never touch the cage.

Fragments of a broken blade leave close to the disc plane (the manual's exclusion zone is ±30° around it). With the
mesh at a distance `S/2` from the axis, that band is `S · tan 30°` long along the axis, so the tunnel length `L` must
be at least that, centred on the disc plane.

## Dimensions

| Parameter | 16 in propeller (now) | 20 in propeller (later) | Rule |
|---|---|---|---|
| Propeller diameter D | 406 mm | 508 mm | |
| Inner side S | 620 mm | 770 mm | `S ≥ D + D/2`: a quarter diameter between blade tip and mesh, to limit blockage |
| Length L | 400 mm | 450 mm | `L ≥ S · tan 30°`, centred on the disc plane |
| Legs | to suit | to suit | Axis at the tunnel centre; bottom mesh clear of the table and of the cable service loop |

The 16 in version fits the bench's 60 × 60 cm footprint goal; the 20 in version needs a new frame (or build the 20 in
size from the start if the space allows; a quarter diameter of clearance for 16 in becomes about 180 mm, which only
reduces blockage further).

## Materials

| Item | Qty (16 in) | Notes |
|---|---|---|
| Pressure PVC pipe, 3/4 in (about 27 mm OD) or 1 in for more stiffness | about 6 m | Cut: 8 × (S minus fittings) for the two squares, 4 × (L minus fittings), 4 legs |
| 3-way corner fittings (elbow with side outlet) | 8 | Corners of the two squares, with the third outlet along the tunnel |
| Tees | 4 | On the bottom longitudinal tubes for the legs (or use the corners' outlets and add feet) |
| PVC cement | 1 | Glue the frame; leave one longitudinal joint per side dry and screwed if the cage must come apart |
| Galvanized or stainless steel **hexagonal mesh**, about 8 mm opening, wire 0.7 mm or thicker | about 2.6 m × 0.5 m | Four sides of S × L each; a second layer on the band ±60 mm around the disc plane |
| Stainless hose clamps or steel cable ties | 40 or more | Mesh to tubes every 50 mm or less; fold cut edges inwards |
| Leg feet or clamps | 4 | Screwed to the base board, clamped to the 2020 cross base, or weighted |

## Build notes

- Glue the two squares on a flat surface so they stay square; then add the longitudinal tubes.
- Stretch the mesh tight; a slack mesh lets a fragment through before it stops it. Overlap joints by at least two
  cells and tie them.
- Cover cut wire ends (they cut skin): fold them, or run a split PVC tube or edge trim over the frame edges.
- Fix the legs to the base or the table, never to the boom or the head. The cage must not touch the measured
  assembly, its cables or the service loop; check it by hand with the cage installed (the cable test must still pass).
- Leave the inlet and outlet open. A mesh across the outlet would change the thrust; if an axial guard is wanted (a
  loose propeller nut can launch the propeller forward), put a light frame at least one diameter downstream, or keep
  people off the axis line in front of the bench.
- Write "cage installed (16 in tunnel)" in the test set-up notes: the cage changes the measured thrust slightly, so
  comparisons must use the same set-up.

## Limits

A hexagonal mesh stops plastic and small composite fragments at moderate energy; it is not rated armour. A 16 in tip
at 6000 RPM moves at about 128 m/s. Keep the exclusion zone, eye protection and the physical stop even with the cage
installed. For carbon-fibre propellers or higher speeds, add a polycarbonate band (3 mm or thicker) on the inside of
the mesh around the disc plane.

**Acceptance.** Cage square and rigid when pushed by hand; mesh tight with no gaps; clear of the moving assembly in
every position; cable test passes with the cage installed; thrust at a fixed throttle measured with and without the
cage, difference recorded.
