# Logical schematic of the interface board (stripboard in the lab; same circuit planned for the PCB).
# Manual v1.3, figure dg_esquematico.png (and dg_esquematico_rot.png, rotated for a portrait page).
# Pin map: thrust DT on D5 and SCK on D4 (reference build). Connector numbering follows the original hand-drawn
# schematic: J1/J4 HX711, J5/J6 I2C, J7 PM03D, J8/J10 ESC, J9 IR, JP1/JP2 emergency-stop loops (KK254, 2 pins).
import schemdraw
import schemdraw.elements as elm
schemdraw.use('matplotlib')
import matplotlib
matplotlib.rcParams['font.family'] = 'Liberation Sans'

FS, TFS, NFS = 20, 18, 16          # labels, net tags, notes (points)
SP = 1.0                            # pin spacing (units)
TAGW, TAGH = 3.0, 0.82
d = schemdraw.Drawing(show=False, fontsize=FS, font='Liberation Sans', lw=1.8)


def tag(at, name, direction='left', w=TAGW):
    t = elm.Tag(width=w, height=TAGH).at(at).label(name, fontsize=TFS)
    return d.add(t.left() if direction == 'left' else t.right())


def note(xy, text, color='#444', size=NFS, halign='left'):
    d.add(elm.Label().at(xy).label(text, fontsize=size, color=color, halign=halign))


# ---------------------------------------------------------------- Arduino Nano
left = [('D2', 'IR_D0'), ('D4', 'SCK1'), ('D5', 'DT1'), ('D6', 'DT2'), ('D7', 'SCK2'), ('D9', 'PWM1'), ('D10', 'PWM2'), ('GND', 'GND')]
right = [('5V', '+5V'), ('GND', 'GND'), ('A3', 'IR_A0'), ('A4', 'SDA'), ('A5', 'SCL')]
pins = [elm.IcPin(name=p, side='left', anchorname='L' + p) for p, _ in reversed(left)]
pins += [elm.IcPin(name=p, side='right', anchorname='R' + p) for p, _ in reversed(right)]
nano = d.add(elm.Ic(pins=pins, edgepadW=2.2, edgepadH=0.6, pinspacing=SP, leadlen=1.0, lsize=FS)
             .at((0, 0)).label('A1 Arduino Nano', 'top', fontsize=FS + 2))
for p, net in left:
    tag(getattr(nano, 'L' + p), net, 'left')
for p, net in right:
    tag(getattr(nano, 'R' + p), net, 'right')
nb = nano.get_bbox(transform=True)
note(((nb.xmin + nb.xmax) / 2, nb.ymin - 1.0), 'En zócalos hembra. USB al PC:\nalimentación de 5 V y datos.', halign='center')


# ---------------------------------------------------------------- connectors
def connector(x, y, ref, nets):
    h = d.add(elm.Header(rows=len(nets), cols=1, pinsize=0.18, pinspacing=SP, numbering='ltr', pinfill='white')
              .at((x, y)).anchor('pin1').label(ref, 'right', ofst=0.3, fontsize=FS, halign='left'))
    for i, net in enumerate(nets):
        a = getattr(h, f'pin{i + 1}')
        ln = d.add(elm.Line().at(a).left().length(1.0))
        if net is None:
            d.add(elm.NoConnect().at(ln.end))
        else:
            tag(ln.end, net, 'left')
    return h


def decoupling(x, y, refs):
    for i, (ref, val, polar) in enumerate(refs):
        xx = x + i * 3.2
        d.add(elm.Tag(width=2.3, height=0.7).at((xx, y)).up().label('+5V', fontsize=TFS - 2))
        c = d.add((elm.Capacitor(polar=True) if polar else elm.Capacitor()).at((xx, y)).down().length(2.0))
        note((xx + 0.5, y - 1.0), f'{ref}\n{val}', color='#000', size=NFS)
        d.add(elm.Ground().at(c.end))


YT = nb.ymax - 0.6
XL = nb.xmin - 9.5
connector(XL, YT, 'J1 empuje', ['GND', 'DT1', 'SCK1', '+5V'])
decoupling(XL - 12.0, YT - 1.0, [('C1', '100 nF', False), ('C2', '10 µF', True)])
connector(XL, YT - 5.6, 'J4 torque', ['GND', 'DT2', 'SCK2', '+5V'])
decoupling(XL - 12.0, YT - 6.6, [('C3', '100 nF', False), ('C4', '10 µF', True)])
note((XL - 7.5, YT + 1.4), 'JST XH de 4 pines, GND en el pin 1', size=NFS)

XR = nb.xmax + 10.0
connector(XR, YT, 'J5 MPU6050 motor', ['GND', '+5V', 'SCL', 'SDA'])
connector(XR, YT - 5.0, 'J6 MPU6050 base (opcional)', ['GND', '+5V', 'SCL', 'SDA'])
connector(XR, YT - 10.0, 'J7 PM03D (solo I2C)', ['GND', None, 'SCL', 'SDA'])
note((XR - 4.3, YT - 14.4), 'J7 pin 2 sin conectar: los 5,2 V del\nPM03D nunca llegan al bus de 5 V.', color='#b00')
connector(XR, YT - 16.6, 'J9 sensor IR de RPM', ['GND', '+5V', 'IR_D0', 'IR_A0'])


# ---------------------------------------------------------------- ESC outputs with the stop loops
def esc_chain(x, y, pwm, sig, rs, rp, jp, j, nc, esc):
    tag((x, y), pwm, 'left')
    r1 = d.add(elm.Resistor().at((x, y)).right().length(3.0).label(f'{rs} 220 Ω', 'top', fontsize=NFS))
    l0 = d.add(elm.Line().at(r1.end).right().length(0.8))
    d.add(elm.Dot(open=True).at(l0.end).label(f'{jp}-1', 'bottom', fontsize=NFS - 2))
    sw = d.add(elm.Button(nc=True).at(l0.end).right().length(3.0).label(f'S1 {nc}', 'top', fontsize=NFS))
    d.add(elm.Dot(open=True).at(sw.end).label(f'{jp}-2', 'bottom', fontsize=NFS - 2))
    d.add(elm.EncircleBox([sw], padx=0.35, pady=0.75).linestyle('--').color('#b00'))
    l1 = d.add(elm.Line().at(sw.end).right().length(1.8))
    d.add(elm.Dot().at(l1.end))
    rpd = d.add(elm.Resistor().at(l1.end).down().length(2.2))
    note((l1.end[0] + 0.5, l1.end[1] - 1.1), f'{rp}\n10 kΩ', color='#000')
    d.add(elm.Ground().at(rpd.end))
    l2 = d.add(elm.Line().at(l1.end).right().length(5.5).label(sig, 'top', fontsize=TFS))
    hj = d.add(elm.Header(rows=3, cols=1, pinsize=0.18, pinspacing=SP, pinfill='white', numbering='ltr')
               .at(l2.end).anchor('pin3').label(f'{j} {esc}', 'right', ofst=0.3, fontsize=FS, halign='left'))
    tag(d.add(elm.Line().at(hj.pin1).left().length(1.0)).end, 'GND', 'left')
    d.add(elm.NoConnect().at(d.add(elm.Line().at(hj.pin2).left().length(1.0)).end))


XE = nb.xmin - 13.0
YE1 = nb.ymin - 6.0
note((XE - 3.5, YE1 + 3.6), 'Salidas de ESC. S1 es externo (recuadros rojos): hongo de paro con 2 contactos NC,\n'
     'liberación por giro, conectado a JP1 y JP2 (Molex KK254). Sin pulsos, el ESC se detiene en 0,3 s.', color='#b00')
esc_chain(XE, YE1, 'PWM1', 'ESC1_SIG', 'R1', 'R2', 'JP1', 'J8', 'NC 1', 'ESC1')
esc_chain(XE, YE1 - 5.0, 'PWM2', 'ESC2_SIG', 'R3', 'R4', 'JP2', 'J10', 'NC 2', 'ESC2 (opcional)')
note((XE - 3.5, YE1 - 9.0), 'Montaje de referencia: empuje con DT en D5 y SCK en D4; torque con DT en D6 y SCK en D7.\n'
     'C1 a C4 van junto a J1 y J4. J8 y J10: conector de servo (GND, sin conectar, señal).', color='#333')
d.save('fig/dg_esquematico.png', dpi=150)
from PIL import Image
Image.open('fig/dg_esquematico.png').rotate(90, expand=True).save('fig/dg_esquematico_rot.png')
print('dg_esquematico.png')
