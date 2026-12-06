import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from render import render_all
from annot import label, autocrop
from PIL import Image
S = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = os.path.join(S, 'fig')
only = sys.argv[1:]

P = {  # anchors in CAD coordinates
 'boom': [-10, 0, -110], 'A': [-14, -12, -18], 'cell1': [-6.4, 32, 16.5], 'B': [-23, 4, 46],
 'cell2': [3.3, -35, 32], 'rod': [0, -54, 44], 'C': [-6.1, 17, 72], 'D': [-18, -5, 82.5],
 'mpu': [-6, -30, 79], 'motor': [-21, -23.5, 105], 'shaft': [0, -23.5, 58],
}
scenes = []
# 1. assembled head, overview
scenes.append(('cad_head_iso', {"size":[2000,1400],"extras":{"boom":160,"rod":True,"motor":True,"mpu":{"z":80}},
  "camera":{"pos":[-40,250,300],"target":[45,-8,22],"fov":27}, "anchors":P}, [
  ('boom','Perfil 2020 (brazo)',(-60,-110)), ('A','A. Arm Coupler',(-40,-150)), ('cell1','Celda de empuje (10 kg)',(-10,-200)),
  ('B','B. Pivot',(60,-200)), ('C','C. Motor-Transmission\nCoupler',(150,-230)), ('D','D. Rig (adaptador\ndel motor)',(380,-140)),
  ('motor','Motor',(150,160)), ('mpu','MPU6050',(60,230)), ('rod','Vástago M4',(120,200)), ('cell2','Celda de torque (10 kg)',(-60,230)),
 ]))
# 2. exploded view
ex = {'boom':[0,0,-50], '5kg_load_cell__Cut-Extrude2_1':[0,0,28], 'B_Pivot':[0,0,62], '5kg_load_cell__Cut-Extrude2_2':[40,0,62],
      '_Bearing_1':[0,0,108], '_Bearing_2':[0,0,108], '_Axis':[0,0,118], 'C_Motor-Transmission_Coupler':[0,0,150], 'rod':[0,0,150],
      'D_Rig':[0,0,190], 'mpu':[0,0,190], 'motor':[0,0,235]}
def add(p, k): return [p[0]+ex.get(k,[0,0,0])[0], p[1]+ex.get(k,[0,0,0])[1], p[2]+ex.get(k,[0,0,0])[2]]
PE = {'boom':add([-10,0,-110],'boom'), 'A':[-14,-12,-18], 'cell1':add([-6.4,30,16.5],'5kg_load_cell__Cut-Extrude2_1'),
      'B':add([-23,4,46],'B_Pivot'), 'cell2':add([16,-55,33],'5kg_load_cell__Cut-Extrude2_2'), 'brg':add([0,-23.5,51],'_Bearing_2'),
      'shaft':add([0,-23.5,64],'_Axis'), 'C':add([-6.1,17,72],'C_Motor-Transmission_Coupler'), 'rod':add([0,-54,36],'rod'),
      'D':add([-18,10,86],'D_Rig'), 'mpu':add([-6,-30,79],'mpu'), 'motor':add([-21,-23.5,105],'motor')}
scenes.append(('cad_head_exploded', {"size":[2400,1400],"explode":ex,"extras":{"boom":120,"rod":True,"motor":True,"mpu":{"z":80}},
  "camera":{"pos":[90,420,560],"target":[95,-15,20],"fov":30}, "anchors":PE}, [
  ('boom','Perfil 2020',(-40,-120)), ('A','A. Arm Coupler',(-30,-170)), ('cell1','Celda de empuje',(-60,-170)),
  ('B','B. Pivot',(-120,-200)), ('cell2','Celda de torque',(-60,170)), ('brg','Rodamientos 1/8 × 1/4 in',(0,-300)),
  ('shaft','Eje 3,175 mm',(-90,160)), ('C','C. Motor-Transmission Coupler',(60,-130)), ('rod','Vástago M4 + tuerca',(40,220)),
  ('D','D. Rig',(100,150)), ('mpu','MPU6050',(-40,250)), ('motor','Motor',(40,170)),
 ]))
# 3. coupler detail, two views
CH = {'bore':[0,-23.5,55.5], 'm2':[-6.1,-23.6,60.5], 'm4a':[0,-54.0,55.5], 'm4b':[0,6.9,55.5],
      'm3a':[-2.8,-61.8,85.5], 'm3b':[2.8,-61.8,85.5], 'm3c':[-2.8,14.7,85.5], 'm3d':[2.8,14.7,85.5]}
only_C = ['A_Arm_Coupler','B_Pivot','D_Rig','5kg_load_cell__Cut-Extrude2_1','5kg_load_cell__Cut-Extrude2_2','_Axis','_Bearing_1','_Bearing_2']
scenes.append(('cad_coupler_bottom', {"size":[1600,1300],"hide":only_C,"extras":{},
  "camera":{"pos":[-70,180,230],"target":[70,0,23],"fov":26}, "anchors":CH}, [
  ('bore','Alojamiento del eje\n(3,175 mm)',(-160,140)), ('m2','Inserto M2 × 4 (prisionero del eje)',(40,-230)),
  ('m4a','Inserto M4 × 10 (vástago, lado A)',(-80,200)), ('m4b','Inserto M4 × 10 (vástago, lado B)',(-60,-160)),
 ]))
scenes.append(('cad_coupler_top', {"size":[1600,1300],"hide":only_C,"extras":{},
  "camera":{"pos":[260,200,-120],"target":[70,0,23],"fov":26}, "anchors":CH}, [
  ('m3a','Insertos M3 × 6\n(fijación del adaptador)',(120,50)), ('m3c','Insertos M3 × 6',(60,-110)),
 ]))
# 4. full bench
FR = {"H":330, "xc":-420, "baseX":520, "baseZ":500, "brace":200, "table":[1200, 1100, -540]}
scenes.append(('cad_bench_full', {"size":[2400,1600],"shadows":True,"extras":{"boom":560,"rod":True,"motor":True,"mpu":{"z":80},"prop":406,"disc":True,"frame":FR},
  "camera":{"pos":[620,330,980],"target":[-160,-90,0],"fov":30}, "light":[500,900,600], "anchors":{'head':[-10,0,40],'boom':[-10,0,-250],'motor':[-21,-23.5,105],'disc':[-150,-23.5,132]},
  "worldAnchors":{'col':[-430,-150,-10],'base':[-160,-320,0],'brace':[-345,-235,0],'baseZ':[-420,-320,200]}}, [
  ('head','Cabezal de medición',(-60,-260)), ('boom','Brazo 2020',(-80,-200)), ('disc','Plano de la hélice\n(zona de exclusión)',(180,-260)),
  ('col','Columna 2020',(-200,-60)), ('brace','Riostra',(-160,60)), ('base','Base en cruz 2020',(140,170)),
 ]))
# 5. load path: top view (thrust) and end view (torque)
scenes.append(('cad_loadpath_top', {"size":[1800,1300],"extras":{"boom":110,"rod":True,"motor":True,"mpu":{"z":80}},
  "camera":{"pos":[60,600,0.01],"target":[60,0,0],"ortho":260,"up":[0,0,-1]},
  "arrows":[{"from":[-30,-23.5,165],"dir":[0,0,-1],"len":46,"color":0xd03030,"r":1.6,"head":12,"headW":8},
            {"from":[-30,34,34],"dir":[0,0,-1],"len":28,"color":0x1f6fd0,"r":1.3,"head":10,"headW":7}],
  "anchors":{'T':[-30,-23.5,150],'cell1':[-30,32,16.5],'A':[-14,-12,-15],'B':[-23,30,40],'fix':[-30,-28,8]}}, [
  ('T','Empuje T (eje del motor)',(60,-170)), ('cell1','Fuerza transmitida al extremo\nlibre de la celda de empuje',(-40,-200)),
  ('A','Extremo fijo (A. Arm Coupler)',(-40,230)),
 ]))
scenes.append(('cad_loadpath_end', {"size":[2100,1400],"hide":['A_Arm_Coupler','5kg_load_cell__Cut-Extrude2_1','D_Rig'],"ghost":['C_Motor-Transmission_Coupler','B_Pivot'],"extras":{"rod":True},
  "camera":{"pos":[700,0.01,23.5],"target":[0,0,23.5],"ortho":110,"up":[0,1,0]},
  "arcs":[{"cx":0,"cy":-23.5,"r":17,"a0":-0.4,"a1":1.35,"z":90,"color":0xd03030}],
  "arrows":[{"from":[-1,-54,90],"dir":[1,0,0],"len":22,"color":0x1f6fd0,"r":1.1,"head":7,"headW":5}],
  "anchors":{'axis':[0,-23.5,90],'rodc':[0,-54,90],'cell2':[10,-40,40],'Q':[15.2,-15.8,90],'F':[18,-54,90],'piv':[-18,10,50],'C':[-6,-62,80]}}, [
  ('axis','Eje de giro (motor)',(60,-260)), ('rodc','Vástago M4',(-60,-260)), ('cell2','Celda de torque (extremo libre)',(160,230)),
  ('Q','Par de reacción Q',(440,40)), ('F','Fuerza en la celda F = Q / r',(-70,160)), ('piv','B. Pivot (transparente)',(160,-60)), ('C','C. Coupler (transparente)',(-80,-60)),
 ]))
scenes = [s for s in scenes if not only or s[0] in only]
res = render_all([(os.path.join(F, n+'_raw.png'), c) for n, c, _ in scenes])
json.dump(res, open(os.path.join(F,'_anchors.json'),'w'), indent=1)
for n, c, specs in scenes:
    raw = os.path.join(F, n+'_raw.png'); a = res[raw]
    img = Image.open(raw).convert('RGB')
    img = autocrop(img, margin=10)  # crop first to know offsets? keep simple: annotate before crop
    img = Image.open(raw).convert('RGB')
    label(img, a, specs, size=30 if img.width < 2100 else 34)
    if n == 'cad_loadpath_end':
        from PIL import ImageDraw
        from annot import font
        d = ImageDraw.Draw(img); (x0,y0),(x1,y1) = a['rodc'], a['axis']; yy = y0 - 110
        for x in (x0, x1): d.line([(x, y0-25), (x, yy-15)], fill=(40,40,40), width=2)
        d.line([(x0, yy), (x1, yy)], fill=(40,40,40), width=3)
        for x, sg in ((x0, 1), (x1, -1)): d.polygon([(x, yy), (x+sg*22, yy-8), (x+sg*22, yy+8)], fill=(40,40,40))
        f = font(34); t = 'r = 30,5 mm'; w = d.textlength(t, font=f)
        d.rectangle([(x0+x1)/2-w/2-8, yy-50, (x0+x1)/2+w/2+8, yy-8], fill=(255,255,255))
        d.text(((x0+x1)/2-w/2, yy-48), t, font=f, fill=(20,20,20))
    autocrop(img, margin=24).save(os.path.join(F, n+'.png'))
    print(n, 'ok')
