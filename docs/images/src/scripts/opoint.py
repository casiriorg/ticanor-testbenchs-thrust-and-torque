import numpy as np, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from scipy.optimize import brentq
plt.rcParams.update({'font.family': 'Liberation Sans', 'font.size': 10.5, 'axes.spines.top': False, 'axes.spines.right': False, 'axes.grid': True, 'grid.color': '#e3e3e3'})
Kv = 400; kv = Kv * 2*np.pi/60; Kt = 1/kv; R = 0.08; I0 = 0.8; Vb = 22.2
rho, D, Cq = 0.98, 0.406, 0.045/(2*np.pi)
def Qp(w): n = w/(2*np.pi); return Cq*rho*n**2*D**5
def Qm(w, d): return Kt*(((d*Vb) - w/kv)/R - I0)
fig, (a, b) = plt.subplots(1, 2, figsize=(12, 4))
w = np.linspace(1, kv*Vb, 400); cols = ['#9ecae1', '#6baed6', '#3182bd', '#08519c']
a.plot(w*60/(2*np.pi), Qp(w), color='#d9822b', lw=2.4, label='Carga de la hélice  Q_p = C_Q·ρ·n²·D⁵')
for d, c in zip([0.4, 0.6, 0.8, 1.0], cols):
    q = Qm(w, d); m = q > 0
    a.plot(w[m]*60/(2*np.pi), q[m], color=c, lw=1.8, label=f'Motor, {int(d*100)} % de tensión')
    wo = brentq(lambda x: Qm(x, d) - Qp(x), 1, d*Vb*kv); qo = Qp(wo); I = qo/Kt + I0; eta = qo*wo/(d*Vb*I)
    a.plot([wo*60/(2*np.pi)], [qo], 'o', color='#b03030', zorder=5); a.text(wo*60/(2*np.pi)+120, qo-0.05, f'{I:.0f} A, η={eta:.2f}', fontsize=8.6)
    ww = np.linspace(1, d*Vb*kv*0.999, 300); qq = Qm(ww, d); ok = qq > 0
    b.plot(qq[ok], (qq*ww/(d*Vb*(qq/Kt+I0)))[ok], color=c, lw=1.8, label=f'{int(d*100)} %')
    b.plot([qo], [eta], 'o', color='#b03030')
a.set_ylim(0, 1.6); a.set_xlabel('Velocidad (rpm)'); a.set_ylabel('Torque (N·m)'); a.legend(frameon=False, fontsize=8.4, loc='upper left')
a.set_title('a) Punto de operación: motor y hélice', fontsize=10.5)
b.set_xlim(0, 1.6); b.set_ylim(0, 1); b.set_xlabel('Torque (N·m)'); b.set_ylabel('Eficiencia del motor η_m'); b.legend(frameon=False, fontsize=8.6, title='Tensión efectiva', title_fontsize=8.6)
b.set_title('b) Eficiencia del motor según el torque exigido', fontsize=10.5)
plt.tight_layout(); plt.savefig('fig/plot_operacion.png', dpi=200, bbox_inches='tight', facecolor='white')
print('Kt', Kt)
