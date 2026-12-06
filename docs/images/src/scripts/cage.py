# Propeller cage concept (manual v1.3, dg_jaula.png): square PVC tunnel around the propeller plane, steel hexagonal
# mesh on the four sides, open at both ends, standing on its own legs and never touching the measured assembly.
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
plt.rcParams['font.family'] = 'Liberation Sans'

S, L, H = 620.0, 400.0, 120.0        # inner side, axial length, legs (mm); propeller 16 in = 406 mm
R = 203.0
fig = plt.figure(figsize=(12.5, 5.6))

# ---------------------------------------------------------------- a) 3D view
ax = fig.add_subplot(1, 2, 1, projection='3d')
ax.set_box_aspect((L + 800, S, S + H)); ax.view_init(elev=18, azim=-58); ax.set_axis_off()
h = S / 2
x0, x1 = -L / 2, L / 2
corners = [(-h, -h), (h, -h), (h, h), (-h, h)]
pvc = dict(color='#7a8a99', lw=3.2)
for x in (x0, x1):
    ys = [c[0] for c in corners] + [corners[0][0]]; zs = [c[1] for c in corners] + [corners[0][1]]
    ax.plot([x] * 5, ys, zs, **pvc)
for (y, z) in corners:
    ax.plot([x0, x1], [y, y], [z, z], **pvc)
# legs to the table
for x in (x0, x1):
    for y in (-h, h):
        ax.plot([x, x], [y, y], [-h, -h - H], **pvc)
        ax.plot([x - 60, x + 60], [y, y], [-h - H, -h - H], **pvc)
# mesh on the four sides (translucent)
faces = []
for (ya, za), (yb, zb) in zip(corners, corners[1:] + corners[:1]):
    faces.append([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)])
ax.add_collection3d(Poly3DCollection(faces, facecolor='#c9d6df', edgecolor='none', alpha=0.28))
for (ya, za), (yb, zb) in zip(corners, corners[1:] + corners[:1]):
    for t in np.linspace(0, 1, 13)[1:-1]:
        ax.plot([x0, x1], [ya + (yb - ya) * t] * 2, [za + (zb - za) * t] * 2, color='#9aaab6', lw=0.5)
    for xx in np.linspace(x0, x1, 9)[1:-1]:
        ax.plot([xx, xx], [ya, yb], [za, zb], color='#9aaab6', lw=0.5)
# propeller disc, motor and boom (boom leaves through the open rear end)
th = np.linspace(0, 2 * np.pi, 120)
ax.plot([0] * 120, R * np.cos(th), R * np.sin(th), color='#d62728', lw=1.6)
ax.plot([0, 0], [-R, R], [0, 0], color='#333', lw=3)
ax.plot([-40, -40], [0, 0], [0, 0], marker='s', ms=9, color='#c47f2c')
ax.plot([-60, -L / 2 - 420], [23.5, 23.5], [0, 0], color='#999', lw=5)
ax.plot([-L / 2 - 420, -L / 2 - 420], [23.5, 23.5], [0, -h - H], color='#999', lw=5)
ax.text(-L / 2 - 430, 60, 40, 'brazo 2020', fontsize=8.5, color='#555')
ax.quiver(80, 0, 0, 260, 0, 0, color='#1f77b4', arrow_length_ratio=0.15, lw=1.4)
ax.text(330, 0, 30, 'estela', color='#1f77b4', fontsize=9)
ax.text(0, -h - 20, h + 60, 'malla hexagonal de acero\nen las cuatro caras', fontsize=8.5, ha='center')
ax.text(x1 + 40, h, -h - H - 30, 'patas fijadas a la base\no a la mesa', fontsize=8.5)
ax.set_xlim(-L / 2 - 450, L / 2 + 350); ax.set_ylim(-h, h); ax.set_zlim(-h - H, h)
ax.set_title('a) Túnel de PVC abierto en ambos extremos', fontsize=10.5)

# ---------------------------------------------------------------- b) side view with the fragment band
b = fig.add_subplot(1, 2, 2); b.set_aspect('equal'); b.axis('off')
b.add_patch(plt.Rectangle((x0, -h), L, S, fill=False, ec='#7a8a99', lw=3))
for y in np.linspace(-h, h, 25):
    pass
b.plot([x0, x1], [h, h], color='#9aaab6', lw=6, alpha=0.6); b.plot([x0, x1], [-h, -h], color='#9aaab6', lw=6, alpha=0.6)
b.plot([0, 0], [-R, R], color='#d62728', lw=2.4); b.text(8, R - 10, 'hélice 16 in', color='#d62728', fontsize=8.5, va='top')
b.plot([-L / 2 - 250, L / 2 + 250], [0, 0], color='#555', lw=0.8, ls='-.'); b.text(x0 - 240, 12, 'eje', fontsize=8)
for sgn in (1, -1):
    yy = sgn * h; dx = abs(yy) * np.tan(np.radians(30))
    b.fill([0, dx, -dx], [0, yy, yy], color='#f4b6b6', alpha=0.45, lw=0)
b.annotate('', xy=(x0, h + 40), xytext=(x1, h + 40), arrowprops=dict(arrowstyle='<->', color='#333'))
b.text(0, h + 55, f'L = {L:.0f} mm ≥ S · tan 30°', ha='center', fontsize=9)
b.annotate('', xy=(x1 + 50, -h), xytext=(x1 + 50, h), arrowprops=dict(arrowstyle='<->', color='#333'))
b.text(x1 + 65, 70, f'S = {S:.0f} mm\n(D + D/2)', va='center', fontsize=9)
b.annotate('', xy=(-30, R), xytext=(-30, h), arrowprops=dict(arrowstyle='<->', color='#333'))
b.text(-40, (R + h) / 2, '≥ D/4', ha='right', va='center', fontsize=9)
b.text(0, -h - H - 50, 'Franja de ±30° alrededor del plano del disco: dirección de salida de fragmentos', ha='center', fontsize=8.6, color='#a33')
b.plot([x0, x0], [-h - H, -h], color='#7a8a99', lw=3); b.plot([x1, x1], [-h - H, -h], color='#7a8a99', lw=3)
b.text(x1 + 15, -h - H / 2, f'patas, {H:.0f} mm (según\nla altura del eje)', fontsize=8.3, va='center')
b.set_xlim(-L / 2 - 260, L / 2 + 300); b.set_ylim(-h - H - 80, h + 90)
b.set_title('b) Vista lateral: dimensiones para hélices de 16 in', fontsize=10.5)
plt.tight_layout(); plt.savefig('fig/dg_jaula.png', dpi=170, facecolor='white'); plt.close()
print('dg_jaula.png')
