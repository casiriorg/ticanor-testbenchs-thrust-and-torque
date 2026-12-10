# Wiring diagram of the bench (manual v1.3): load cells, HX711, Arduino Nano, ESC with the physical
# emergency stop, power chain through the PM03D, I2C bus (MPU6050 and PM03D) and infrared RPM sensor.
# Connector names (J1, J4...) match the interface-board schematic (dg_esquematico.png).
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle
plt.rcParams['font.family'] = 'Liberation Sans'
fig, ax = plt.subplots(figsize=(14, 10.4)); ax.set_xlim(0, 140); ax.set_ylim(-12.5, 95); ax.axis('off')


def box(x, y, w, h, title=None, fc='#f4f4f4', ec='#333', ls='-', fs=11, inside=None, ifs=9.5):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.3,rounding_size=1.2', fc=fc, ec=ec, lw=1.4, ls=ls))
    if title: ax.text(x + w / 2, y + h + 1.0, title, ha='center', va='bottom', fontsize=fs, fontweight='bold')
    if inside: ax.text(x + w / 2, y + h / 2, inside, ha='center', va='center', fontsize=ifs)


def dot(x, y): ax.plot([x], [y], 'o', ms=4.5, color='#222', zorder=5)


def wire(pts, c='#333', lw=1.8, ls='-', z=2):
    xs, ys = zip(*pts); ax.plot(xs, ys, color=c, lw=lw, ls=ls, solid_capstyle='round', zorder=z)


def resistor(x0, x1, y, label, ls='-', c='#333'):
    """Horizontal resistor drawn as a small box between x0 and x1."""
    ax.add_patch(Rectangle((x0, y - 0.7), x1 - x0, 1.4, fc='white', ec=c, lw=1.4, ls=ls, zorder=4))
    ax.text((x0 + x1) / 2, y + 1.3, label, ha='center', va='bottom', fontsize=8)


def nc_contact(x0, x1, y, ls='-'):
    """Normally closed contact: two terminals bridged by a bar, with the push direction marked."""
    dot(x0, y); dot(x1, y)
    ax.plot([x0, x1], [y + 0.55, y + 0.55], color='#333', lw=1.6, ls=ls, zorder=4)


RED, BLK, GRN, WHT, YEL, BLU, ORG, PUR, GRY, BRN = '#d62728', '#111111', '#2ca02c', '#9a9a9a', '#e0a800', '#1f77b4', '#ff7f0e', '#7b3fa0', '#777777', '#8c564b'

# ---------------------------------------------------------------- Arduino Nano
NX, NY, NW, NH = 62, 18, 16, 58
box(NX, NY, NW, NH, 'Arduino Nano (ATmega328P)', fc='#e8eef8')
L = {'D5': 64, 'D4': 61.5, 'D6': 46, 'D7': 43.5, 'D9': 30, 'D10': 25.5, 'GND': 21}
R = {'5V': 71, 'GND ': 68, 'A4 (SDA)': 60, 'A5 (SCL)': 57.5, 'D2': 40, 'A3': 37}
for k, y in L.items(): dot(NX, y); ax.text(NX + 1.3, y, k, ha='left', va='center', fontsize=9.5)
for k, y in R.items(): dot(NX + NW, y); ax.text(NX + NW - 1.3, y, k.strip(), ha='right', va='center', fontsize=9.5)

# rails
wire([(36, 80), (100, 80)], c=RED, lw=2.4); wire([(37.5, 82), (100, 82)], c=BLK, lw=2.4)
ax.text(101, 80, 'Bus 5 V', va='center', fontsize=9); ax.text(101, 82, 'Bus GND', va='center', fontsize=9)
wire([(NX + NW, 71), (82, 71), (82, 80)], c=RED); dot(82, 80); wire([(NX + NW, 68), (83.5, 68), (83.5, 82)], c=BLK); dot(83.5, 82)

# PC
box(61, 86.5, 18, 6, inside='PC: Ticanor Testbench', fc='#ffffff')
wire([(70, NY + NH + 0.3), (70, 86.2)], c=GRY, lw=4, z=1); ax.text(69, 84.3, 'USB, 500 kBd', fontsize=8.5, va='center', ha='right')


# ---------------------------------------------------------------- HX711 and cells
def hx(y0, title, cell, conn):
    X = 22; box(X, y0, 11, 13, title, fs=10.5)
    for nm, yy in [('VCC', y0 + 11), ('GND', y0 + 8.5), ('DT', y0 + 6), ('SCK', y0 + 3.5)]:
        dot(X + 11, yy); ax.text(X + 9.8, yy, nm, ha='right', va='center', fontsize=8.5)
    for nm, yy in [('E+', y0 + 11), ('E−', y0 + 8.5), ('A+', y0 + 6), ('A−', y0 + 3.5)]:
        dot(X, yy); ax.text(X + 1.2, yy, nm, ha='left', va='center', fontsize=8.5)
    ax.add_patch(Rectangle((1, y0 + 2.5), 13, 10, fc='#e6e6e6', ec='#555', lw=1.2)); ax.text(7.5, y0 + 7.5, cell, ha='center', va='center', fontsize=9)
    for (c, yy) in [(RED, y0 + 11), (BLK, y0 + 8.5), (GRN, y0 + 6), (WHT, y0 + 3.5)]: wire([(14, yy), (X, yy)], c=c)
    wire([(X + 11, y0 + 6), (NX, y0 + 6)], c=BLU); wire([(X + 11, y0 + 3.5), (NX, y0 + 3.5)], c=ORG)
    wire([(X + 11, y0 + 11), (36, y0 + 11), (36, 80)], c=RED); wire([(X + 11, y0 + 8.5), (37.5, y0 + 8.5), (37.5, 82)], c=BLK)
    if y0 < 50: dot(36, y0 + 11); dot(37.5, y0 + 8.5)
    ax.text(48, y0 + 7.2, conn, ha='center', va='bottom', fontsize=8, color='#555')


hx(58, 'HX711 #1 (empuje)', 'Celda de empuje\n10 kg\nrojo, negro,\nverde, blanco', 'J1 (XH-4): DT → D5, SCK → D4')
hx(40, 'HX711 #2 (torque)', 'Celda de torque\n10 kg\nrojo, negro,\nverde, blanco', 'J4 (XH-4): DT → D6, SCK → D7')

# ---------------------------------------------------------------- ESC signal path with the emergency stop
# D9 -> R1 220 ohm -> NC contact 1 (JP1) -> node -> 10 k to GND -> ESC1 signal (J8)
wire([(NX, 30), (57.5, 30)], c=YEL, lw=2.2); resistor(52.5, 57.5, 30, 'R1 220 Ω')
wire([(52.5, 30), (48, 30)], c=YEL, lw=2.2); nc_contact(48, 44, 30)
wire([(44, 30), (38, 30)], c=YEL, lw=2.2); dot(38, 30)
ax.add_patch(Rectangle((37.3, 24.6), 1.4, 3.6, fc='white', ec='#333', lw=1.4, zorder=4)); ax.text(36.6, 26.4, 'R2\n10 kΩ', ha='right', va='center', fontsize=8)
wire([(38, 30), (38, 28.2)], c='#333'); wire([(38, 24.6), (38, 23.4)], c=BLK)
ax.plot([36.8, 39.2], [23.4, 23.4], color=BLK, lw=1.8); ax.plot([37.3, 38.7], [22.8, 22.8], color=BLK, lw=1.5); ax.plot([37.8, 38.2], [22.2, 22.2], color=BLK, lw=1.3)
wire([(38, 30), (34.5, 30), (34.5, 16), (54, 16), (54, 11.3)], c=YEL, lw=2.2)
# D10 -> ESC2, optional, same circuit
wire([(NX, 25.5), (57.5, 25.5)], c=YEL, lw=1.8, ls='--'); resistor(52.5, 57.5, 25.5, 'R3 220 Ω', ls='--')
wire([(52.5, 25.5), (48, 25.5)], c=YEL, lw=1.8, ls='--'); nc_contact(48, 44, 25.5, ls='--')
wire([(44, 25.5), (41.5, 25.5)], c=YEL, lw=1.8, ls='--')
ax.text(46, 21.6, 'ESC2 opcional: R3, NC 2,\nR4 10 kΩ y J10', ha='center', va='top', fontsize=7.8, color='#444')
# mushroom button enclosing both contacts
ax.add_patch(Rectangle((42.8, 23.2), 6.4, 9.8, fc='none', ec='#b00', lw=1.3, ls='--', zorder=3))
ax.plot([46, 46], [26.1, 30.5], color='#b00', lw=1.1, ls=':', zorder=3)
ax.text(46, 33.6, 'Paro físico 2 NC\n(JP1, JP2)', ha='center', va='bottom', fontsize=8.3, color='#b00', fontweight='bold')

# ---------------------------------------------------------------- ESC, motor, power chain
box(50, 0, 12, 11, inside='ESC1\nAMPX 40A', ifs=9)
ax.text(54, 9.6, 'Señal', fontsize=7.4, va='center', ha='center'); ax.text(58.6, 9.6, 'GND', fontsize=7.4, va='center', ha='center')
dot(54, 11.3); dot(58, 11.3)
wire([(58, 11.3), (58, 21), (NX, 21)], c=BLK, lw=2.0)
ax.text(56, 1.6, 'Sin BEC', fontsize=7.4, color='#b00', va='center', ha='center')
ax.text(59.5, 13.6, 'J8: GND, NC, señal', fontsize=7.8, color='#555', va='center')
box(67, 1, 11, 7, inside='Motor BLDC', fc='#fff4e6')
for i, c in enumerate(['#222', '#555', '#888']):
    wire([(62.3, 2.6 + i * 1.8), (66.7, 2.6 + i * 1.8)], c=c, lw=2.2)
ax.text(64.5, 9.2, '3 fases', fontsize=7.8, color='#444', ha='center')
box(1, 0, 9, 7, inside='Batería\nhasta 6S', fc='#fff4e6', ifs=9)
box(13, 0, 8, 7, inside='Corte\nXT90-S', fc='#ffecec', ifs=9)
box(24, 0, 6, 7, inside='Fusible', fc='#ffecec', ifs=8.5)
box(33, 0, 13, 7, inside='PM03D\n(medición V, I)', fc='#eef6ee', ifs=9)
wire([(10.3, 4.5), (12.7, 4.5)], c=RED, lw=3); wire([(21.3, 4.5), (23.7, 4.5)], c=RED, lw=3); wire([(30.3, 4.5), (32.7, 4.5)], c=RED, lw=3)
wire([(10.3, 1.5), (11.5, 1.5), (11.5, -2.2), (34.5, -2.2), (34.5, -0.3)], c=BLK, lw=3)
wire([(46.3, 5.0), (49.7, 5.0)], c=RED, lw=3); wire([(46.3, 2.4), (49.7, 2.4)], c=BLK, lw=3)
# PM03D I2C cable: CLIK-Mate pins 3 (SCL), 4 (SDA), 5/6 (GND); never pins 1/2 (5.2 V)
wire([(40, -0.3), (40, -5.0), (88, -5.0), (88, 59.8)], c=GRN, ls='--')
wire([(42, -0.3), (42, -6.4), (90, -6.4), (90, 57.3)], c=PUR, ls='--')
wire([(44, -0.3), (44, -7.8), (93, -7.8), (93, 82)], c=BLK, ls='--'); dot(93, 82)
ax.text(1, -10.6, 'PM03D, cable CLIK-Mate a J7: solo SCL (3), SDA (4) y GND (5, 6); los pines 1 y 2 (5,2 V) no se conectan.\nEl ESC se suelda a las almohadillas del PM03D, no a sus salidas XT30.',
        fontsize=8.0, color='#b00', va='center')

# ---------------------------------------------------------------- I2C bus and devices
wire([(NX + NW, 60), (88, 60)], c=GRN); dot(88, 60); wire([(NX + NW, 57.5), (90, 57.5)], c=PUR); dot(90, 57.5)
wire([(88, 60), (88, 69), (100, 69)], c=GRN); wire([(90, 57.5), (90, 66.8), (100, 66.8)], c=PUR)
box(100, 62, 15, 11, 'MPU6050 motor (0x68)', fs=9.5)
for nm, yy in [('VCC', 72), ('GND', 70.5), ('SDA', 69), ('SCL', 66.8)]:
    dot(100, yy); ax.text(101.2, yy, nm, ha='left', va='center', fontsize=8)
wire([(96, 80), (96, 72), (100, 72)], c=RED); dot(96, 80); wire([(97.5, 82), (97.5, 70.5), (100, 70.5)], c=BLK); dot(97.5, 82)
ax.text(107.5, 59.2, 'J5 (XH-4)', fontsize=8, ha='center', color='#555')
box(100, 48, 15, 8, 'MPU6050 base (0x69)', fs=9.5, ls='--')
for nm, yy in [('SDA', 53), ('SCL', 50.5)]:
    dot(100, yy); ax.text(101.2, yy, nm, ha='left', va='center', fontsize=8)
wire([(88, 53), (100, 53)], c=GRN, ls='--'); dot(88, 53); wire([(90, 50.5), (100, 50.5)], c=PUR, ls='--'); dot(90, 50.5)
ax.text(107.5, 45.6, 'J6, opcional; AD0 en alto', fontsize=8, ha='center', color='#555')

# infrared RPM sensor
box(100, 27, 15, 11, 'Sensor IR de RPM', fs=9.5)
for nm, yy in [('VCC', 36.5), ('GND', 34.5), ('DO', 32), ('AO', 29.5)]:
    dot(100, yy); ax.text(101.2, yy, nm, ha='left', va='center', fontsize=8)
wire([(NX + NW, 40), (84, 40), (84, 32), (100, 32)], c=BRN); wire([(NX + NW, 37), (82, 37), (82, 29.5), (100, 29.5)], c=BRN, ls='-.')
wire([(94.5, 80), (94.5, 36.5), (100, 36.5)], c=RED); dot(94.5, 80); wire([(95.5, 82), (95.5, 34.5), (100, 34.5)], c=BLK); dot(95.5, 82)
ax.text(107.5, 24.6, 'J9 (XH-4): DO → D2, AO → A3', fontsize=8, ha='center', color='#555')
ax.text(107.5, 22.0, 'marca reflectiva en la campana', fontsize=7.8, ha='center', color='#555')

# ---------------------------------------------------------------- legend
items = [(RED, 'E+ / 5 V / batería +'), (BLK, 'E− / GND / batería −'), (GRN, 'A+ / SDA'), (WHT, 'A−'),
         (BLU, 'DT (datos HX711)'), (ORG, 'SCK (reloj HX711)'), (YEL, 'Señal ESC'), (PUR, 'SCL'), (BRN, 'Sensor IR')]
ax.text(100, 17.5, 'Convención de colores', fontsize=9, fontweight='bold')
for i, (c, t) in enumerate(items):
    x = 100 + (i % 2) * 20; y = 14.5 - (i // 2) * 2.7
    ax.plot([x, x + 3], [y, y], color=c, lw=2.4); ax.text(x + 3.8, y, t, fontsize=8.4, va='center')
ax.plot([100, 103], [0.6, 0.6], color='#555', lw=1.8, ls='--'); ax.text(103.8, 0.6, 'Opcional o cable del PM03D', fontsize=8.4, va='center')
plt.savefig('fig/dg_conexiones.png', dpi=170, bbox_inches='tight', facecolor='white')
print('dg_conexiones.png')
