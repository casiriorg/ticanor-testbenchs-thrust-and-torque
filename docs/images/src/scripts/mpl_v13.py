# Figures added in manual v1.3: throttle test profile, easing family, thrust/torque cross-talk and cable routing.
# Run from the figure-sources folder: python3 scripts/mpl_v13.py  (writes fig/*.png)
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle, Circle, FancyArrowPatch
plt.rcParams['font.family'] = 'Liberation Sans'
plt.rcParams['font.size'] = 10


def ease(u, strength):
    """Symmetric power ease in-out. strength 0..100 %: exponent n = 1 + 3 * strength / 100 (0 = linear)."""
    n = 1 + 3 * strength / 100.0
    u = np.clip(u, 0, 1)
    return np.where(u < 0.5, 0.5 * (2 * u) ** n, 1 - 0.5 * (2 * (1 - u)) ** n)


def build(segments, dt=0.02):
    """segments: (kind, target, duration, strength, measure). Returns t, y, spans."""
    t0, y0, ts, ys, spans = 0.0, 0.0, [0.0], [0.0], []
    for kind, target, dur, s, measure in segments:
        tt = np.arange(dt, dur + 1e-9, dt)
        if kind in ('transicion', 'rampa'):
            yy = y0 + (target - y0) * ease(tt / dur, s if kind == 'transicion' else 0)
            y1 = target
        else:
            yy = np.full_like(tt, y0); y1 = y0
        spans.append((kind, t0, t0 + dur, measure))
        ts.extend(t0 + tt); ys.extend(yy); t0 += dur; y0 = y1
    return np.array(ts), np.array(ys), spans


# ---------------------------------------------------------------- 1. example warm-up ladder with pauses
seg = [('transicion', 10, 3, 60, False), ('nivel', 10, 6, 0, True), ('transicion', 0, 3, 60, False), ('pausa', 0, 5, 0, False),
       ('transicion', 20, 6, 60, False), ('nivel', 20, 8, 0, True), ('transicion', 0, 6, 60, False), ('pausa', 0, 8, 0, False),
       ('transicion', 30, 11, 80, False), ('nivel', 30, 8, 0, True), ('rampa', 0, 8, 0, False)]
t, y, spans = build(seg)
fig, ax = plt.subplots(figsize=(10.5, 4.3))
colors = {'transicion': '#dbe8f6', 'nivel': '#ffffff', 'pausa': '#eeeeee', 'rampa': '#fdf0d8'}
for kind, a, b, measure in spans:
    ax.axvspan(a, b, color=colors[kind], zorder=0, lw=0)
    if measure:
        ax.axvspan(a + 2, b, ymin=0, ymax=0.56, facecolor='none', hatch='///', edgecolor='#2ca02c', lw=0, zorder=1)
ax.plot(t, y, color='#1f4e8c', lw=2.4, label='ESC1', zorder=3)
ax.plot(t, 0.5 * y, color='#7b3fa0', lw=1.6, ls='--', label='ESC2 (opcional, proporción 0,5)', zorder=3)
ax.axhline(60, color='#d62728', ls='--', lw=1.4); ax.text(t[-1], 61.2, 'Techo de acelerador (60 %)', ha='right', va='bottom', color='#d62728', fontsize=9)
ax.set_ylim(-2, 66); ax.set_xlim(0, t[-1]); ax.set_xlabel('Tiempo (s)'); ax.set_ylabel('Acelerador (%)')
labels = [(1.5, 'Transición\nsuavizada'), (6, 'Nivel'), (14.5, 'Pausa'), (27, 'Nivel'), (41, 'Pausa\nde enfriamiento'), (60, 'Nivel'), (68, 'Rampa\nlineal')]
for x, s in labels:
    ax.text(x, 41, s, ha='center', va='center', fontsize=8.6, color='#333')
ax.add_patch(Rectangle((0.7, 54.0), 1.4, 2.4, facecolor='none', hatch='///', edgecolor='#2ca02c', lw=0.8))
ax.text(2.5, 55.2, 'Ventana de medición (sin los 2 s iniciales de asentamiento)', fontsize=8.6, va='center')
ax.legend(loc='upper left', bbox_to_anchor=(0.0, 0.83), fontsize=8.6, frameon=False)
ax.grid(alpha=0.25)
plt.tight_layout(); plt.savefig('fig/dg_perfil_ejemplo.png', dpi=170); plt.close()

# ---------------------------------------------------------------- 2. easing family and its slope
u = np.linspace(0, 1, 400)
fig, (a1, a2) = plt.subplots(1, 2, figsize=(10, 3.7))
for s, c in [(0, '#888888'), (33, '#6baed6'), (67, '#2171b5'), (100, '#08306b')]:
    e = ease(u, s); n = 1 + 3 * s / 100
    a1.plot(u, e, color=c, lw=2, label=f'{s} % (n = {n:.1f})')
    a2.plot(u, np.gradient(e, u), color=c, lw=2)
a1.set_xlabel('Fracción del tiempo de la transición, u = t / T'); a1.set_ylabel('Fracción del cambio de nivel')
a1.set_title('a) Forma de la transición según el suavizado', fontsize=10); a1.legend(title='Suavizado', fontsize=8.5, title_fontsize=8.5, frameon=False)
a2.set_xlabel('u = t / T'); a2.set_ylabel('Pendiente relativa (× Δ / T)')
a2.set_title('b) Pendiente: nula en los extremos, máxima n · Δ / T al centro', fontsize=10)
for a in (a1, a2): a.grid(alpha=0.25)
plt.tight_layout(); plt.savefig('fig/dg_suavizado.png', dpi=170); plt.close()

# ---------------------------------------------------------------- 3. cross-talk check (illustrative data)
rng = np.random.default_rng(3)
T = np.array([0, 9.8, 19.6, 39.2, 58.8, 78.5])            # N, thrust calibration masses 0..8 kg
Qm = 0.0003 * T + rng.normal(0, 0.0006, T.size)           # N·m read on the torque channel
Q = np.array([0, 0.098, 0.196, 0.49, 0.98])               # N·m, torque calibration with L = 100 mm
Tm = 0.30 * Q + rng.normal(0, 0.012, Q.size)                # N read on the thrust channel
fig, (a1, a2, a3) = plt.subplots(1, 3, figsize=(11.5, 3.6), gridspec_kw={'width_ratios': [1, 1, 0.95]})
b = np.polyfit(T, Qm, 1)[0]; a = np.polyfit(Q, Tm, 1)[0]
a1.plot(T, Qm * 1000, 'o', color='#1f77b4'); a1.plot(T, b * T * 1000, '-', color='#1f77b4')
a1.set_xlabel('Empuje aplicado T_ref (N)'); a1.set_ylabel('Lectura de torque (mN·m)')
a1.set_title(f'a) Calibración de empuje: c_QT = {b * 1000:.2f} mN·m/N'.replace('.', ','), fontsize=9.5)
a2.plot(Q, Tm, 's', color='#ff7f0e'); a2.plot(Q, a * Q, '-', color='#ff7f0e')
a2.set_xlabel('Torque aplicado Q_ref (N·m)'); a2.set_ylabel('Lectura de empuje (N)')
a2.set_title(f'b) Calibración de torque: c_TQ = {a:.2f} N/(N·m)'.replace('.', ','), fontsize=9.5)
for ax_ in (a1, a2): ax_.grid(alpha=0.25)
a3.axis('off')
txt = ('Modelo con ambas escalas ya calibradas:\n\n'
       '   T_m = T + c_TQ · Q\n'
       '   Q_m = Q + c_QT · T\n\n'
       'Corrección (matriz inversa):\n\n'
       '   T = (T_m − c_TQ · Q_m) / (1 − c_TQ · c_QT)\n'
       '   Q = (Q_m − c_QT · T_m) / (1 − c_TQ · c_QT)\n\n'
       'Diafonía en % del fondo de escala:\n'
       f'   empuje → torque: {b * 98.1 / 2.99 * 100:.1f} %\n'.replace('.', ',') +
       f'   torque → empuje: {a * 2.99 / 98.1 * 100:.1f} %'.replace('.', ','))
a3.text(0.0, 0.98, txt, va='top', ha='left', fontsize=9.2, family='Liberation Sans',
        bbox=dict(boxstyle='round,pad=0.6', fc='#f7f7f7', ec='#999'))
fig.text(0.5, 0.005, 'Datos ilustrativos', ha='center', fontsize=8.5, color='#666')
plt.tight_layout(rect=(0, 0.03, 1, 1)); plt.savefig('fig/dg_diafonia.png', dpi=170); plt.close()

# ---------------------------------------------------------------- 4. cable routing (top view, schematic)
fig, ax = plt.subplots(figsize=(11.5, 6.6)); ax.set_xlim(0, 115); ax.set_ylim(-6, 62); ax.axis('off'); ax.set_aspect('equal')


def rbox(x, y, w, h, txt, fc='#f2f2f2', ec='#444', ls='-', fs=9):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.25,rounding_size=0.8', fc=fc, ec=ec, lw=1.3, ls=ls))
    ax.text(x + w / 2, y + h / 2, txt, ha='center', va='center', fontsize=fs)


def num(x, y, n):
    ax.add_patch(Circle((x, y), 1.6, fc='#1f4e8c', ec='none', zorder=6))
    ax.text(x, y, str(n), color='white', ha='center', va='center', fontsize=8.5, fontweight='bold', zorder=7)


ax.text(57, 60.5, 'Vista superior esquemática (sin escala)', ha='center', fontsize=9, color='#555')
# frame: boom and column
ax.add_patch(Rectangle((40, 30), 64, 4, fc='#d9d9d9', ec='#666')); ax.text(76, 32, 'Brazo 2020 (fijo)', ha='center', va='center', fontsize=9)
ax.add_patch(Rectangle((104, 24), 6, 16, fc='#d9d9d9', ec='#666')); ax.text(107, 22.2, 'Columna', ha='center', fontsize=8.5)
rbox(35, 28.5, 6.5, 7, 'A', fc='#cfcfcf')
# thrust cell: fixed end on A, free end under B
ax.add_patch(Rectangle((36.9, 35.6), 2.6, 7.2, fc='#c8d7ea', ec='#555')); ax.text(40.6, 38.4, 'celda de\nempuje', ha='left', va='center', fontsize=7.8)
# moving assembly
ax.add_patch(FancyBboxPatch((11.5, 41.2), 32.5, 13.5, boxstyle='round,pad=0.3,rounding_size=1.5', fc='#fff4e6', ec='#c47f2c', lw=1.3, ls='--'))
ax.text(27.5, 56.6, 'Conjunto sobre la celda (B, C, D, motor): todo lo que lo toca altera T y Q', ha='center', fontsize=8.6, color='#9a5a12')
rbox(33, 43, 9, 9, 'B', fc='#cfcfcf')
ax.add_patch(Rectangle((34, 52.3), 7, 1.8, fc='#c8d7ea', ec='#555')); ax.text(37.5, 50.6, 'celda de torque', ha='center', fontsize=7.2)
rbox(25.5, 42.5, 6, 10, 'C', fc='#bdbdbd'); rbox(21.5, 43.5, 3, 8, 'D', fc='#cfcfcf', fs=8); rbox(13, 44, 7.5, 6, 'Motor', fc='#fde3c4', fs=8.5)
ax.plot([4, 44], [47, 47], color='#555', lw=0.9, ls='-.'); ax.text(4, 48.0, 'eje de giro', fontsize=7.8, color='#555')
# phase cables and MPU6050 cable: tie on C near the axis, single exit, service loop, strain relief on the boom side
for i, c in enumerate(['#222', '#555', '#888']):
    o = (i - 1) * 0.55
    xs = [19, 23, 27.5, 29.5, 30.5, 33, 39, 44, 46.5, 100]
    ys = [45 + o, 45.4 + o, 45.8 + o, 42 + o, 37 + o, 26 + o, 22.5 + o, 25.5 + o, 29.2 + o, 29.2 + o]
    ax.plot(xs, ys, color=c, lw=2.0, zorder=4)
ax.plot([23, 27.5, 30.8, 31.8, 34.4, 39.4, 43.6, 46.1, 100], [50, 48.6, 42.2, 37.2, 26.8, 23.9, 26.6, 28.5, 28.5], color='#2ca02c', lw=1.5, ls='--', zorder=4)
rbox(86, 22.5, 13, 4.5, 'ESC en el bastidor', fc='#fdf0d8', fs=8.5)
ax.plot([99.5, 99.5, 96, 96], [29.2, 27.3, 27.3, 27.2], color='#222', lw=2.0)
# load-cell cables on the other side of the boom
ax.plot([38.2, 38.2, 44, 46, 58], [35.3, 37, 37, 35.6, 35.6], color='#1f77b4', lw=1.6, zorder=4)
ax.plot([41.5, 45, 47.5, 46.5, 49, 58], [53.2, 53.2, 49.5, 45, 37.5, 37.5], color='#1f77b4', lw=1.6, zorder=4)
rbox(58, 34.8, 10, 4.5, 'HX711 ×2', fc='#e8eef8', fs=8.5)
rbox(72, 34.8, 14, 5, 'Placa de interfaz\n(Nano)', fc='#e8eef8', fs=8.5)
ax.plot([68.3, 71.7], [37, 37], color='#1f77b4', lw=1.6)
ax.plot([86.3, 104], [37.5, 37.5], color='#777', lw=3.2); ax.text(95, 39.2, 'USB corto con ferritas', fontsize=8, ha='center')
# power on the base
rbox(62, 4, 10, 5, 'Batería', fc='#fff4e6', fs=8.5); rbox(76, 4, 12, 5, 'Corte + fusible', fc='#ffecec', fs=8.5); rbox(92, 4, 10, 5, 'PM03D', fc='#eef6ee', fs=8.5)
for x0, x1 in [(72.3, 75.7), (88.3, 91.7)]:
    ax.plot([x0, x1], [7.2, 7.2], color='#d62728', lw=3); ax.plot([x0, x1], [5.6, 5.6], color='#111', lw=3)
ax.plot([94.5, 94.5], [9.3, 22.2], color='#d62728', lw=3); ax.plot([92.8, 92.8], [9.3, 22.2], color='#111', lw=3)
ax.plot([99, 99, 79, 79], [9.3, 14.5, 14.5, 34.5], color='#7b3fa0', lw=1.4, ls='--'); ax.text(78, 16, 'I2C del PM03D (trenzado)', ha='right', fontsize=7.8, color='#7b3fa0')
# callouts on the drawing
for (x, y, n) in [(23.0, 53.6, 1), (27.6, 39.5, 2), (37.5, 20.0, 3), (48.6, 26.0, 4), (62, 27.0, 5), (49.8, 44.5, 6), (105, 6.5, 7)]:
    num(x, y, n)
notes = ['Amarre de fases y MPU6050 sobre C, lo más cerca posible del eje de giro.',
         'Salida del conjunto en un solo punto, junto al eje.',
         'Bucle de servicio en U, colgante y sin tensión (unos 80 a 120 mm).',
         'Anclaje con alivio de tensión en el brazo, justo después del bucle.',
         'Potencia por un costado del brazo; señales por el otro.',
         'Cables de celdas trenzados y cortos; el de torque con su propio bucle pequeño.',
         'Batería, corte y PM03D en la base, lejos de las señales.']
for i, txt in enumerate(notes):
    yy = 15.5 - i * 2.9
    num(2.2, yy, i + 1); ax.text(4.6, yy, txt, va='center', fontsize=8.6)
plt.savefig('fig/dg_cables.png', dpi=170, bbox_inches='tight', facecolor='white'); plt.close()
print('dg_perfil_ejemplo, dg_suavizado, dg_diafonia, dg_cables')
