import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, Circle, FancyArrowPatch
plt.rcParams['font.family'] = 'Liberation Sans'
C1, C4 = '#1f6fb4', '#b03030'
fig, a1 = plt.subplots(figsize=(7.2, 4.4)); a1.axis('off'); a1.set_aspect('equal'); a1.set_xlim(-2, 62); a1.set_ylim(-1, 41)
a1.add_patch(Rectangle((0, 2), 2.5, 34, fc='#ccd', ec='#444')); a1.text(1.25, -0.5, 'columna', ha='center', fontsize=9)
a1.add_patch(Rectangle((2.5, 22), 27.5, 4, fc='#ccd', ec='#444')); a1.text(17, 19.5, 'brazo 2020', ha='center', fontsize=9.5)
a1.add_patch(Rectangle((30, 18), 8, 12, fc='#333', ec='#222')); a1.text(34, 15.5, 'A, B y C', ha='center', fontsize=9.5)
a1.add_patch(Rectangle((38, 17), 2.2, 14, fc='#555', ec='#222')); a1.text(42, 15.5, 'D', ha='center', fontsize=9.5)
a1.add_patch(Rectangle((38.4, 31), 1.3, 3.0, fc='#777', ec='#333')); a1.text(41, 33.6, 'orejeta fijada a D', fontsize=9)
a1.plot([38.6, 9], [32.6, 32.6], color='#333', lw=1.3); a1.text(24, 33.8, 'hilo paralelo al eje', ha='center', fontsize=9)
a1.plot([2.5, 9], [30.3, 30.3], color='#555', lw=1.0)
a1.add_patch(Circle((9, 30.3), 2.3, fc='white', ec='#333', lw=1.4)); a1.text(12.5, 38.5, 'polea de baja fricción fijada al bastidor', fontsize=9, va='center')
a1.plot([6.7, 6.7], [30.3, 14], color='#333', lw=1.3); a1.add_patch(Rectangle((4.2, 9), 5, 5, fc='#888', ec='#333')); a1.text(6.7, 6.8, 'masa m', ha='center', fontsize=9.5)
a1.add_patch(FancyArrowPatch((36.5, 36.5), (28, 36.5), arrowstyle='-|>', mutation_scale=14, color=C4, lw=1.8)); a1.text(27, 36.5, 'F = m·g', ha='right', va='center', fontsize=10, color=C4)
a1.add_patch(FancyArrowPatch((58, 24), (47, 24), arrowstyle='-|>', mutation_scale=16, color=C1, lw=2.2)); a1.text(52.5, 26, 'empuje en operación', ha='center', fontsize=9, color=C1)
a1.text(52.5, 19.5, 'sin motor ni hélice\n(calibración base)', ha='center', fontsize=9, color='#444')
plt.savefig('fig/dg_cal_empuje.png', dpi=200, bbox_inches='tight', facecolor='white')
