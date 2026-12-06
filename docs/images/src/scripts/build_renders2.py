import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from render import render_all
from annot import label, autocrop, font
from PIL import Image, ImageDraw
S = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = os.path.join(S, 'fig')
only = sys.argv[1:]
CELL = '5kg_load_cell__Cut-Extrude2_2'
UP = [CELL]  # mirror the torque cell to the upper face of B (reference build)

P = {'boom': [-10, 0, -110], 'A': [-14, -12, -18], 'cell1': [-6.4, 32, 16.5], 'B': [-23, 4, 46],
     'cell2': [-16, -40, 32], 'rod': [0, -54, 44], 'C': [-6.1, 17, 72], 'D': [-18, -5, 82.5],
     'mpu': [-6, -30, 79], 'motor': [-21, -23.5, 105]}
scenes = []
scenes.append(('cad_head_iso', {"size": [2000, 1400], "mirror": UP, "extras": {"boom": 160, "rod": True, "motor": True, "mpu": {"z": 80}},
  "camera": {"pos": [-40, 250, 300], "target": [45, -8, 22], "fov": 27}, "anchors": P}, [
  ('boom', 'Perfil 2020 (brazo)', (-60, -110)), ('A', 'A. Arm Coupler', (-40, -150)), ('cell1', 'Celda de empuje', (-60, -230)),
  ('B', 'B. Pivot', (60, -200)), ('C', 'C. Motor-Transmission\nCoupler', (150, -230)), ('D', 'D. Rig (adaptador\ndel motor)', (380, -140)),
  ('motor', 'Motor', (150, 160)), ('mpu', 'MPU6050', (60, 230)), ('rod', 'Vástago M4', (120, 200)), ('cell2', 'Celda de torque\n(posición superior)', (-330, -90)),
 ]))
ex = {'boom': [0, 0, -50], '5kg_load_cell__Cut-Extrude2_1': [0, 0, 28], 'B_Pivot': [0, 0, 62], CELL: [-80, 0, 62],
      '_Bearing_1': [0, 0, 108], '_Bearing_2': [0, 0, 108], '_Axis': [0, 0, 118], 'C_Motor-Transmission_Coupler': [0, 0, 150], 'rod': [0, 0, 150],
      'D_Rig': [0, 0, 190], 'mpu': [0, 0, 190], 'motor': [0, 0, 235]}
def add(p, k): e = ex.get(k, [0, 0, 0]); return [p[0] + e[0], p[1] + e[1], p[2] + e[2]]
PE = {'boom': add([-10, 0, -110], 'boom'), 'A': [-14, -12, -18], 'cell1': add([-6.4, 30, 16.5], '5kg_load_cell__Cut-Extrude2_1'),
      'B': add([-23, 4, 46], 'B_Pivot'), 'cell2': add([-16, -45, 33], CELL), 'brg': add([0, -23.5, 51], '_Bearing_2'),
      'shaft': add([0, -23.5, 64], '_Axis'), 'C': add([-6.1, 17, 72], 'C_Motor-Transmission_Coupler'), 'rod': add([0, -54, 36], 'rod'),
      'D': add([-18, 10, 86], 'D_Rig'), 'mpu': add([-6, -30, 79], 'mpu'), 'motor': add([-21, -23.5, 105], 'motor')}
scenes.append(('cad_head_exploded', {"size": [2400, 1400], "mirror": UP, "explode": ex, "extras": {"boom": 120, "rod": True, "motor": True, "mpu": {"z": 80}},
  "camera": {"pos": [90, 440, 560], "target": [95, 0, 20], "fov": 30}, "anchors": PE}, [
  ('boom', 'Perfil 2020', (-40, -120)), ('A', 'A. Arm Coupler', (-60, -150)), ('cell1', 'Celda de empuje', (-60, 200)),
  ('B', 'B. Pivot', (70, 150)), ('cell2', 'Celda de torque\n(posición superior)', (-130, -60)), ('brg', 'Rodamientos 1/8 × 1/4 in', (0, -300)),
  ('shaft', 'Eje 3,175 mm', (-90, 160)), ('C', 'C. Motor-Transmission Coupler', (60, -130)), ('rod', 'Vástago M4 + tuerca', (40, 220)),
  ('D', 'D. Rig', (100, 150)), ('mpu', 'MPU6050', (-40, 250)), ('motor', 'Motor', (40, 170)),
 ]))
FRONT = {"pos": [700, 0.01, 23.5], "target": [0, 0, 23.5], "ortho": 110, "up": [0, 1, 0]}
scenes.append(('cad_loadpath_end', {"size": [2300, 1500], "mirror": UP, "hide": ['A_Arm_Coupler', '5kg_load_cell__Cut-Extrude2_1', 'D_Rig'],
  "ghost": ['C_Motor-Transmission_Coupler', 'B_Pivot'], "extras": {"rod": True},
  "camera": {"pos": [700, 0.01, 23.5], "target": [0, 0, 23.5], "ortho": 125, "up": [0, 1, 0]},
  "arcs": [{"cx": 0, "cy": -23.5, "r": 17, "a0": 2.6, "a1": 0.85, "z": 90, "color": 0xd03030}],
  "arrows": [{"from": [1, -54, 90], "dir": [-1, 0, 0], "len": 22, "color": 0x1f6fd0, "r": 1.1, "head": 7, "headW": 5}],
  "anchors": {'axis': [0, -23.5, 90], 'rodc': [0, -54, 90], 'cell2': [-10, -40, 40], 'Q': [-15, -14, 90], 'F': [-18, -54, 90], 'piv': [18, 10, 50], 'C': [6, -62, 80]}}, [
  ('axis', 'Eje de giro (motor)', (60, 260)), ('rodc', 'Vástago M4', (-60, 230)), ('cell2', 'Celda de torque (posición superior)', (160, -230)),
  ('Q', 'Par de reacción Q', (440, -60)), ('F', 'Fuerza en la celda F = Q / r', (-70, -180)), ('piv', 'B. Pivot (transparente)', (160, 60)), ('C', 'C. Coupler (transparente)', (-80, 60)),
 ]))
def config_scene(name, upper):
    s = 1 if upper else -1   # lever side: +1 = image right (boom side), -1 = image left (rod side)
    cfg = {"size": [2000, 1500], "label_size": 46, "mirror": UP if upper else [], "hide": ['A_Arm_Coupler', '5kg_load_cell__Cut-Extrude2_1'],
           "ghost": ['C_Motor-Transmission_Coupler', 'B_Pivot', 'D_Rig'],
           "extras": {"rod": True, "lever": {"L": 70, "side": s, "drop": 42}},
           "camera": {"pos": [700, -24, 23.5], "target": [0, -24, 23.5], "ortho": 175, "up": [0, 1, 0]},
           "arcs": [{"cx": 0, "cy": -23.5, "r": 19, "a0": 2.75 if upper else 2.25, "a1": 1.0 if upper else 4.0, "z": 99, "color": 0xd03030}],
           "arrows": [{"from": [1 if upper else -1, -54, 99], "dir": [-1 if upper else 1, 0, 0], "len": 20, "color": 0x1f6fd0, "r": 1.1, "head": 7, "headW": 5}],
           "anchors": {'axis': [0, -23.5, 99], 'rod': [0, -54, 99], 'cell': [-12 if upper else 12, -46, 40], 'mass': [55, -23.5 + s * 70, 100],
                       'lever': [0, -23.5 + s * 40, 97], 'Q': [-19 * __import__('math').cos(1.9 if upper else 3.1), -23.5 + 19 * __import__('math').sin(1.9 if upper else 3.1), 99]}}
    specs = [('axis', 'Eje del motor', (-s * 80, 360)), ('rod', 'Vástago', (-40, 200 if upper else -230)),
             ('cell', 'Celda de torque', (-120, -200) if upper else (-260, 240)),
             ('lever', 'Palanca fijada a D', (s * 40, -280)), ('mass', 'Masa m', (-s * 200, 40)), ('Q', 'Par Q', (-60 if upper else 80, -200))]
    return (name, cfg, specs)
scenes.append(config_scene('cad_torque_sup', True))
scenes.append(config_scene('cad_torque_inf', False))
scenes = [s for s in scenes if not only or s[0] in only]
res = render_all([(os.path.join(F, n + '_raw.png'), c) for n, c, _ in scenes])
for n, c, specs in scenes:
    raw = os.path.join(F, n + '_raw.png'); a = res[raw]
    img = Image.open(raw).convert('RGB')
    label(img, a, specs, size=c.get('label_size', 30 if img.width < 2100 else 34))
    if n == 'cad_loadpath_end':
        d = ImageDraw.Draw(img); (x0, y0), (x1, y1) = a['rodc'], a['axis']; yy = y0 + 120
        for x in (x0, x1): d.line([(x, y0 + 25), (x, yy + 15)], fill=(40, 40, 40), width=2)
        d.line([(x0, yy), (x1, yy)], fill=(40, 40, 40), width=3)
        for x, sg in ((x0, 1), (x1, -1)): d.polygon([(x, yy), (x + sg * 22, yy - 8), (x + sg * 22, yy + 8)], fill=(40, 40, 40))
        f = font(34); t = 'r = 30,5 mm'; w = d.textlength(t, font=f)
        d.rectangle([(x0 + x1) / 2 - w / 2 - 8, yy + 8, (x0 + x1) / 2 + w / 2 + 8, yy + 50], fill=(255, 255, 255))
        d.text(((x0 + x1) / 2 - w / 2, yy + 10), t, font=f, fill=(20, 20, 20))
    autocrop(img, margin=24).save(os.path.join(F, n + '.png'))
    print(n, 'ok')
