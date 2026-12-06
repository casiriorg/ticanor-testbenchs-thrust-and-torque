import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageOps, ImageEnhance
from annot import label
R = 'photos_raw/'; F = 'fig/'
def prep(n, crop=None, w=1800):
    im = Image.open(R + n).convert('RGB')
    if crop: im = im.crop(crop)
    im = ImageOps.autocontrast(im, cutoff=0.5)
    im = ImageEnhance.Brightness(im).enhance(1.05)
    return im
# photo3: head, top view (2560x1440)
im = prep('photo3.jpg')
label(im, {}, [((1011,602),'A. Arm Coupler',(-250,-420)), ((1190,470),'Celda de empuje',(-20,-380)),
  ((1331,550),'B. Pivot',(60,-420)), ((1299,883),'Celda de torque',(-150,330)), ((1395,832),'Vástago M4 y tuerca',(60,360)),
  ((1549,512),'C. Motor-Transmission\nCoupler',(80,-330)), ((1651,760),'D. Rig',(160,330)), ((1779,653),'Motor',(220,-80)),
  ((1587,690),'MPU6050',(250,200)), ((256,563),'HX711',(30,-250)), ((339,973),'Arduino Nano',(160,260))], size=46)
im.resize((1800, int(1800*im.height/im.width))).save(F+'photo_head_top.jpg', quality=88)
# photo4: side view
im = prep('photo4.jpg')
label(im, {}, [((275,685),'HX711',(30,-380)), ((288,893),'Arduino Nano',(60,330)), ((1024,651),'A. Arm Coupler',(-100,-420)),
  ((1235,700),'Celda 10 kg\n(flecha de carga)',(-100,420)), ((1434,770),'C. Coupler',(60,380)), ((1465,626),'MPU6050\n(detrás del motor)',(-200,-520)),
  ((1636,668),'Motor',(420,-300)), ((768,996),'Cables del motor',(-420,-50))], size=46)
im.resize((1800, int(1800*im.height/im.width))).save(F+'photo_side.jpg', quality=88)
# photo1: overview (1280x720)
im = prep('photo1.jpg')
label(im, {}, [((330,370),'Arduino Nano',(-90,120)), ((290,240),'HX711',(60,-165)), ((390,198),'HX711',(60,-100)),
  ((160,180),'USB con ferritas',(10,-150)), ((540,242),'Sujetacables',(20,-160)), ((660,235),'Cabezal',(70,-200)),
  ((975,265),'Motor',(150,-150)), ((1060,520),'Hélice',(90,60)), ((300,560),'Columna 2020',(-120,40)), ((520,400),'Cables del motor',(170,90))], size=24)
im.save(F+'photo_overview.jpg', quality=90)
# photo2 portrait general and photo5 top
im = prep('photo2.jpg', crop=(0, 600, 1440, 2560)); im.resize((1200, int(1200*im.height/im.width))).save(F+'photo_general.jpg', quality=88)
im = prep('photo5.jpg'); im.save(F+'photo_top.jpg', quality=90)
print('ok')
