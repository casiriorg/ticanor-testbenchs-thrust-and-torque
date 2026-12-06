import numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle, FancyArrowPatch, Circle, Arc, Polygon
plt.rcParams.update({'font.family': 'Liberation Sans', 'font.size': 10.5, 'axes.spines.top': False, 'axes.spines.right': False,
                     'axes.grid': True, 'grid.color': '#e3e3e3', 'grid.linewidth': 0.8, 'axes.edgecolor': '#555', 'axes.labelcolor': '#222'})
F = 'fig/'
C1, C2, C3, C4 = '#1f6fb4', '#d9822b', '#2e8b57', '#b03030'
# ---------- frame structure
fig, ax = plt.subplots(figsize=(10, 3.6)); ax.axis('off'); ax.set_xlim(0, 100); ax.set_ylim(0, 36)
def field(x, w, y, txt, sub, fc):
    ax.add_patch(Rectangle((x, y), w, 7, fc=fc, ec='#333', lw=1.2)); ax.text(x + w/2, y + 3.5, txt, ha='center', va='center', fontsize=10.5)
    ax.text(x + w/2, y - 2, sub, ha='center', va='center', fontsize=9, color='#444')
x = 6
for txt, sub, w, fc in [('type', '1 byte', 10, '#e8eef8'), ('seq', '1 byte', 10, '#e8eef8'), ('payload', '0 a 44 bytes', 36, '#f4f4f4'), ('crc16', '2 bytes', 14, '#fdeede')]:
    field(x, w, 24, txt, sub, fc); x += w
ax.text(3, 27.5, 'body', ha='right', va='center', fontsize=10, fontweight='bold')
ax.annotate('', xy=(6, 33), xytext=(76, 33), arrowprops=dict(arrowstyle='<->', color='#555'))
ax.text(41, 34.5, 'CRC-16/CCITT-FALSE calculado sobre type..payload (máx. 48 bytes)', ha='center', fontsize=9, color='#444')
ax.add_patch(FancyArrowPatch((41, 19.5), (41, 14), arrowstyle='-|>', mutation_scale=14, color='#555')); ax.text(43, 16.8, 'codificación COBS (elimina todo 0x00)', fontsize=9, color='#444')
ax.add_patch(Rectangle((6, 4), 70, 7, fc='#f4f4f4', ec='#333', lw=1.2)); ax.text(41, 7.5, 'COBS(body)', ha='center', va='center', fontsize=10.5)
ax.add_patch(Rectangle((76, 4), 10, 7, fc='#333', ec='#333', lw=1.2)); ax.text(81, 7.5, '0x00', ha='center', va='center', fontsize=10.5, color='white')
ax.text(81, 1.6, 'delimitador', ha='center', fontsize=9, color='#444'); ax.text(3, 7.5, 'wire', ha='right', va='center', fontsize=10, fontweight='bold')
plt.savefig(F + 'dg_trama.png', dpi=200, bbox_inches='tight', facecolor='white'); plt.close()

# ---------- bridge + bending beam
fig, (a1, a2) = plt.subplots(1, 2, figsize=(11, 4.2), gridspec_kw={'width_ratios': [1.15, 1]})
for a in (a1, a2): a.axis('off')
a1.set_xlim(0, 60); a1.set_ylim(0, 36)
a1.add_patch(Rectangle((2, 12), 8, 14, fc='#bbb', ec='#444')); a1.text(6, 9.5, 'empotramiento', ha='center', fontsize=9)
beam = Polygon([(10, 15), (52, 15), (52, 23), (10, 23)], closed=True, fc='#dfe3e8', ec='#444'); a1.add_patch(beam)
for cx in (27, 35): a1.add_patch(Circle((cx, 19), 3.1, fc='white', ec='#444'))
a1.add_patch(Rectangle((27, 15.9), 8, 6.2, fc='white', ec='none'))
for (x, y, lbl) in [(24, 23, 'R1 (+)'), (38, 23, 'R2 (−)'), (24, 15, 'R3 (−)'), (38, 15, 'R4 (+)')]:
    a1.add_patch(Rectangle((x - 2, y - 0.6), 4, 1.2, fc=C4, ec='none')); a1.text(x, y + (2.2 if y > 18 else -3), lbl, ha='center', fontsize=9, color=C4)
a1.add_patch(FancyArrowPatch((49, 32), (49, 23.4), arrowstyle='-|>', mutation_scale=18, color=C1, lw=2)); a1.text(50.5, 30, 'F', fontsize=13, color=C1, fontweight='bold')
a1.text(31, 4.5, 'Celda de flexión tipo binocular: dos zonas delgadas forman un\nparalelogramo; la salida depende de F y casi no de su posición.', ha='center', fontsize=9, color='#333')
a2.set_xlim(0, 58); a2.set_ylim(0, 40)
pts = {'top': (20, 34), 'right': (32, 22), 'bot': (20, 10), 'left': (8, 22)}
def res(p, q, lbl):
    (x1, y1), (x2, y2) = p, q; xm, ym = (x1 + x2) / 2, (y1 + y2) / 2
    a2.plot([x1, x2], [y1, y2], color='#333', lw=1.4)
    a2.add_patch(Rectangle((xm - 1.6, ym - 1.6), 3.2, 3.2, angle=0, fc='white', ec=C4, lw=1.6)); a2.text(xm + (3 if xm > 20 else -3), ym + (2 if ym > 22 else -2), lbl, ha='center', fontsize=9, color=C4)
res(pts['top'], pts['right'], 'R1'); res(pts['right'], pts['bot'], 'R4'); res(pts['bot'], pts['left'], 'R3'); res(pts['left'], pts['top'], 'R2')
for k, (lbl, c) in {'top': ('E+ (rojo)', '#d62728'), 'bot': ('E− (negro)', '#111'), 'left': ('A− (blanco)', '#888'), 'right': ('A+ (verde)', '#2ca02c')}.items():
    x, y = pts[k]; a2.plot([x], [y], 'o', color=c, ms=7); a2.text(x + (0 if k in ('top', 'bot') else (-2 if k == 'left' else 2)), y + (2 if k == 'top' else (-3.5 if k == 'bot' else 0)), lbl, ha='center' if k in ('top', 'bot') else ('right' if k == 'left' else 'left'), va='center', fontsize=9.5)
a2.add_patch(FancyBboxPatch((45, 16), 11, 12, boxstyle='round,pad=0.3', fc='#e8eef8', ec='#333')); a2.text(50.5, 22, 'HX711\nPGA ×128\nADC 24 bit', ha='center', va='center', fontsize=8.8)
a2.annotate('', xy=(44.6, 22), xytext=(41.5, 22), arrowprops=dict(arrowstyle='->', color='#555'))
a2.text(25, 2.5, 'V_out = V_exc · S · F / F_nom   (S ≈ 1 mV/V)', ha='center', fontsize=9.5)
plt.tight_layout(); plt.savefig(F + 'dg_puente.png', dpi=200, bbox_inches='tight', facecolor='white'); plt.close()

# ---------- calibration setups
fig, (a1, a2) = plt.subplots(1, 2, figsize=(11, 4.4))
for a in (a1, a2): a.axis('off'); a.set_aspect('equal')
a1.set_xlim(0, 60); a1.set_ylim(0, 40)
a1.add_patch(Rectangle((0, 2), 2.5, 34, fc='#ccd', ec='#444')); a1.text(1.25, 0, 'columna', ha='center', fontsize=8.6)
a1.add_patch(Rectangle((2.5, 22), 27.5, 4, fc='#ccd', ec='#444')); a1.text(17, 19.5, 'brazo 2020', ha='center', fontsize=9)
a1.add_patch(Rectangle((30, 18), 8, 12, fc='#333', ec='#222')); a1.text(34, 15.5, 'cabezal', ha='center', fontsize=9)
a1.add_patch(Rectangle((38, 19), 6, 10, fc='#c79a3a', ec='#6b5520')); a1.text(41, 15.5, 'motor', ha='center', fontsize=9)
a1.add_patch(Rectangle((38.6, 29), 1.3, 3.6, fc='#777', ec='#333')); a1.text(43, 33.5, 'orejeta', fontsize=8.4)
a1.plot([38.6, 9], [31.8, 31.8], color='#333', lw=1.3); a1.text(24, 33.2, 'hilo paralelo al eje', ha='center', fontsize=8.8)
a1.plot([2.5, 9], [29.5, 29.5], color='#555', lw=1.0)
a1.add_patch(Circle((9, 29.5), 2.3, fc='white', ec='#333', lw=1.4)); a1.text(12.5, 37.3, 'polea de baja fricción fijada al bastidor', fontsize=8.6, va='center')
a1.plot([6.7, 6.7], [29.5, 14], color='#333', lw=1.3); a1.add_patch(Rectangle((4.2, 9), 5, 5, fc='#888', ec='#333')); a1.text(6.7, 6.8, 'masa m', ha='center', fontsize=9)
a1.add_patch(FancyArrowPatch((36.5, 35.5), (28, 35.5), arrowstyle='-|>', mutation_scale=14, color=C4, lw=1.8)); a1.text(27, 35.5, 'F = m·g', ha='right', va='center', fontsize=9.5, color=C4)
a1.text(51, 20, 'en el mismo\nsentido que el\nempuje en\noperación', ha='center', fontsize=8.6, color=C4)
a1.set_title('a) Empuje: el hilo tira en el sentido real del empuje', fontsize=10)
a2.set_xlim(0, 60); a2.set_ylim(0, 40)
a2.add_patch(Circle((22, 24), 8, fc='#c79a3a', ec='#6b5520')); a2.text(22, 33.5, 'motor (vista axial)', ha='center', va='center', fontsize=8.6)
a2.plot([22], [24], 'k+', ms=10)
a2.add_patch(Rectangle((22, 22.8), 30, 2.4, fc='#aab', ec='#444')); a2.text(40, 27, 'palanca de calibración', ha='center', fontsize=8.8)
a2.plot([50, 50], [22.8, 12], color='#333', lw=1.3); a2.add_patch(Rectangle((47.5, 7), 5, 5, fc='#888', ec='#333')); a2.text(50, 5, 'masa m', ha='center', fontsize=9)
a2.annotate('', xy=(22, 19), xytext=(50, 19), arrowprops=dict(arrowstyle='<->', color=C1)); a2.text(36, 16.3, 'L (brazo, horizontal)', ha='center', fontsize=9, color=C1)
a2.text(44, 34, 'Q_ref = m · g · L', ha='center', fontsize=10.5, color=C4)
a2.set_title('b) Torque: con el eje horizontal la masa cuelga directamente', fontsize=10)
plt.tight_layout(); plt.savefig(F + 'dg_calibracion.png', dpi=200, bbox_inches='tight', facecolor='white'); plt.close()

# ---------- actuator disk / free body
fig, ax = plt.subplots(figsize=(9, 4.2)); ax.axis('off'); ax.set_xlim(0, 90); ax.set_ylim(0, 42); ax.set_aspect('equal')
ax.plot([45, 45], [6, 36], color='#333', lw=3); ax.text(45, 40, 'disco de la hélice (área A)', ha='center', fontsize=9.5)
xs = np.linspace(5, 85, 200)
for r in (5, 10, 15):
    rr = np.where(xs < 45, r * (1 + 0.35 * (1 - np.tanh((45 - xs) / 12))) / 1.35 * 1.35, r * (0.72 + 0.28 * np.exp(-(xs - 45) / 10)))
    for s in (1, -1): ax.plot(xs, 21 + s * rr * 0.9, color='#9bb7d4', lw=1)
for y in (14, 21, 28): ax.add_patch(FancyArrowPatch((58, y), (70, y), arrowstyle='-|>', mutation_scale=12, color=C1))
ax.text(76, 33.5, 'estela: velocidad\n2·v_i (aguas abajo)', ha='center', fontsize=9, color=C1)
ax.text(29, 32.5, 'aire en reposo\naguas arriba', ha='center', fontsize=9, color='#555')
ax.add_patch(FancyArrowPatch((45, 21), (30, 21), arrowstyle='-|>', mutation_scale=18, color=C4, lw=2.5)); ax.text(36, 23, 'T', fontsize=14, color=C4, fontweight='bold')
arc = Arc((45, 21), 10, 26, theta1=-60, theta2=60, color=C3, lw=2); ax.add_patch(arc)
ax.add_patch(FancyArrowPatch((47.6, 32.2), (46.2, 33.6), arrowstyle='-|>', mutation_scale=14, color=C3)); ax.text(48.5, 36.5, 'Q (par resistente)', fontsize=9.5, color=C3)
ax.text(45, 2, 'T = q_m · 2v_i,   P_ideal = T · v_i = T^1.5 / √(2ρA)', ha='center', fontsize=10.5)
plt.savefig(F + 'dg_disco.png', dpi=200, bbox_inches='tight', facecolor='white'); plt.close()

# ---------- theory curves
rho, D, Ct, Cp = 0.98, 0.406, 0.11, 0.045; Cq = Cp / (2 * np.pi); A = np.pi * (D / 2) ** 2
rpm = np.linspace(0, 7000, 200); n = rpm / 60
T = Ct * rho * n ** 2 * D ** 4; Q = Cq * rho * n ** 2 * D ** 5; P = 2 * np.pi * n * Q; Pid = T ** 1.5 / np.sqrt(2 * rho * A)
fig, axs = plt.subplots(1, 3, figsize=(12, 3.7))
a = axs[0]; a.plot(rpm, T / 9.80665 * 1000, color=C1, lw=2, label='Empuje T (gf)'); a.set_xlabel('Velocidad (rpm)'); a.set_ylabel('Empuje (gf)', color=C1)
b = a.twinx(); b.plot(rpm, Q, color=C2, lw=2, ls='--'); b.set_ylabel('Torque Q (N·m)', color=C2); b.grid(False); b.spines['right'].set_visible(True)
a.set_title('a) T y Q crecen con n²', fontsize=10.5)
a = axs[1]; a.plot(T / 9.80665 * 1000, P, color=C2, lw=2, label='P_mec = Q·ω'); a.plot(T / 9.80665 * 1000, Pid, color=C3, lw=2, ls='--', label='P_ideal (disco)')
a.set_xlabel('Empuje (gf)'); a.set_ylabel('Potencia (W)'); a.legend(frameon=False, fontsize=9); a.set_title('b) Potencia: P crece con T^1.5', fontsize=10.5)
a = axs[2]; a.plot(T, Q, color=C4, lw=2); a.set_xlabel('Empuje T (N)'); a.set_ylabel('Torque Q (N·m)'); a.set_title('c) Q/T = D·Cq/Ct (constante en estático)', fontsize=10.5)
k = D * Cq / Ct; a.text(4, 0.62, f'pendiente = {k*1000:.1f} mm', fontsize=9.5)
plt.tight_layout(); plt.savefig(F + 'plot_teoria.png', dpi=200, bbox_inches='tight', facecolor='white'); plt.close()

# ---------- example postprocessing (synthetic)
rng = np.random.default_rng(7)
thr = np.arange(10, 61, 10); nn = (thr / 60) ** 0.62 * 100  # rev/s, illustrative
Tm = Ct * rho * nn ** 2 * D ** 4; Qm = Cq * rho * nn ** 2 * D ** 5
Ts = Tm * (1 + rng.normal(0, 0.01, len(thr))); Qs = Qm * (1 + rng.normal(0, 0.015, len(thr)))
fig, axs = plt.subplots(1, 3, figsize=(12, 3.7))
a = axs[0]; a.errorbar(thr, Ts / 9.80665 * 1000, yerr=Ts / 9.80665 * 1000 * 0.012, fmt='o-', color=C1, capsize=3, label='Empuje')
b = a.twinx(); b.errorbar(thr, Qs, yerr=Qs * 0.02, fmt='s--', color=C2, capsize=3); b.set_ylabel('Torque (N·m)', color=C2); b.grid(False); b.spines['right'].set_visible(True)
a.set_xlabel('Acelerador (%)'); a.set_ylabel('Empuje (gf)', color=C1); a.set_title('a) Curva de acelerador (media ± desv.)', fontsize=10.5)
a = axs[1]; a.plot(Ts, Qs, 'o', color=C4); kfit = np.sum(Ts * Qs) / np.sum(Ts ** 2); tt = np.linspace(0, Ts.max() * 1.05, 10); a.plot(tt, kfit * tt, color='#555', lw=1.2)
a.set_xlabel('Empuje (N)'); a.set_ylabel('Torque (N·m)'); a.set_title(f'b) Q frente a T: Q/T = {kfit*1000:.1f} mm', fontsize=10.5)
fs = 1000; t = np.arange(0, 4, 1 / fs); f1 = 95.0
acc = 0.6 * np.sin(2 * np.pi * f1 * t) + 0.25 * np.sin(2 * np.pi * 2 * f1 * t + 1) + 0.08 * np.sin(2 * np.pi * 330 * t) + rng.normal(0, 0.12, len(t))
from scipy.signal import welch
fw, pw = welch(acc, fs=fs, nperseg=1024); a = axs[2]; a.semilogy(fw, np.sqrt(pw), color=C3, lw=1.3)
a.axvline(f1, color='#999', ls=':'); a.axvline(2 * f1, color='#999', ls=':'); a.text(f1 + 4, 0.2, '1× (desbalance)', fontsize=8.8); a.text(2 * f1 + 4, 0.08, '2× (paso de pala)', fontsize=8.8)
a.set_xlabel('Frecuencia (Hz)'); a.set_ylabel('Amplitud (m/s²/√Hz)'); a.set_title('c) Espectro de aceleración (MPU6050)', fontsize=10.5); a.set_xlim(0, 400)
plt.tight_layout(); plt.savefig(F + 'plot_ejemplo.png', dpi=200, bbox_inches='tight', facecolor='white'); plt.close()
print('ok', k)
