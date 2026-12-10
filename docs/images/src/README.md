# Figure sources

Everything in `docs/images/` can be regenerated from the files here. Labels are in Spanish because the
figures were made for the Spanish manual (`docs/manual/`).

| Output prefix | Made by | Needs |
|---|---|---|
| `dg_*.png` (flow, architecture, state machine) | `scripts/dots.py` writes `dot/*.dot` and renders them | Graphviz (`dot`) |
| `dg_conexiones.png` | `scripts/wiring.py` | Python, matplotlib |
| `dg_esquematico.png`, `dg_esquematico_rot.png` | `scripts/schematic.py` (interface board schematic; the rotated copy is the one the manual uses) | schemdraw, matplotlib |
| `dg_perfil_ejemplo.png`, `dg_suavizado.png`, `dg_diafonia.png`, `dg_cables.png` | `scripts/mpl_v13.py` | matplotlib |
| `dg_jaula.png` | `scripts/cage.py` | matplotlib |
| `dg_perfil_ui.png` | `render/perfil_ui.html` rendered with Playwright (concept mock-up, not a screenshot) | Playwright, Chrome |
| `dg_trama.png`, `dg_puente.png`, `dg_disco.png`, `plot_teoria.png`, `plot_ejemplo.png` | `scripts/mpl_figs.py` | matplotlib, scipy |
| `plot_operacion.png` | `scripts/opoint.py` | matplotlib, scipy |
| `dg_cal_empuje.png` | `scripts/cal_empuje.py` | matplotlib |
| `banco_general.jpg`, `dg_flujo_firmware.png`, `cad_torque_config.png` | Side-by-side composites of the single figures, made with Pillow | Pillow |
| `cad_*.png` | `scripts/build_renders.py`; `scripts/build_renders2.py` for the views with the torque cell on the upper face of B and the calibration lever (`cad_torque_*`, `cad_head_*`, `cad_loadpath_end`) | Playwright, three.js, STL exports |
| `photo_*.jpg` | `scripts/photos.py` (crop, contrast, labels) | Pillow, the original photos |
| `ui_*.png` | Screenshots of `npm run dev` (mock backend), Spanish, light theme. `ui_dialogs.png` v1.3: the MAVLink card was cut out of the v0.1 screenshot; retake it after the code change | Playwright |

Run the scripts from this folder; they read and write relative to it (`fig/`, `render/`, `photos_raw/`):

```
pip install cadquery-ocp trimesh matplotlib scipy pillow playwright schemdraw
mkdir -p fig render/stl
python3 scripts/step_parts.py ../../../hardware/cad/BP1_Testbed_Rig_Parts.step render/stl
(cd render && npm install three@0.160.0)
python3 scripts/build_renders.py        # CAD renders with labels -> fig/
python3 scripts/dots.py                 # Graphviz diagrams -> dot/, fig/
python3 scripts/wiring.py
python3 scripts/mpl_figs.py
python3 scripts/opoint.py
python3 scripts/schematic.py
python3 scripts/mpl_v13.py
python3 scripts/cage.py
```

Final images in `docs/images/` are reduced to 2000 px wide at most and saved as 256-colour PNG.

`scripts/photos.py` expects the original photos as `photos_raw/photo1.jpg` to `photo5.jpg`; they are not in the
repository, only the processed results. Copy the outputs you changed from `fig/` to `docs/images/`.

Notes:

- The CAD frame (`render/index.html`) maps the STEP coordinates to the scene as X world = Z CAD (motor axis),
  Y world = −X CAD (up) and Z world = −Y CAD. Label anchors in `build_renders.py` are given in CAD millimetres.
- The bench frame in `cad_bench_full.png` is representative (cross base, column, brace, boom); the real profile
  lengths depend on the build.
- `plot_ejemplo.png` uses synthetic data and `plot_operacion.png` an illustrative motor model; both are labelled
  as such in the manual.
