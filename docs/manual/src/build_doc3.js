// Builds the Spanish technical manual (.docx) for the Ticanor Testbench, with internal links.
// Usage: node build_doc2.js <pages.json|-> <out.docx>
// Pass 1 with "-" (placeholder page numbers); pass 2 with the page map extracted from the PDF.
//
// Inline markup in content files:
//   **bold**  *italic*  `file or code` (italic)  _{sub}  ^{sup}
//   [@key] or [@a, b]      citation(s), linked to the reference list
//   {fig:key} {tab:key}    "Figura N" / "Tabla N" when preceded by that word, else the number; linked
//   {eq:key}               "(N)" linked to the equation
//   {sec:key}              section number, linked
//   {ver:key}              "(ver N Título)", linked: used for actions and procedures
//   [[texto|key]]          concept mention linked to the section (or anchored paragraph) that defines it
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, LevelFormat, PageNumber, Footer, TabStopType, PageBreak, VerticalAlign,
  LeaderType, LineRuleType, Bookmark, InternalHyperlink, TableOfContents,
} = require('docx');

const FIG = process.env.FIG_DIR || path.join(__dirname, '..', '..', 'images');
const pagesArg = process.argv[2];
const OUT = process.argv[3];
const PAGES = pagesArg && pagesArg !== '-' ? JSON.parse(fs.readFileSync(pagesArg, 'utf8')) : {};

const FONT = 'Arial', SZ = 22, SZ_TAB = 20, W = 9360, IMG_W = 600;
const LINK = '0563C1';
const LR = LineRuleType.AUTO;

// ---------------------------------------------------------------- registry
const blocks = [];
const figs = [], tabs = [], eqs = [];
const figNo = {}, tabNo = {}, eqNo = {};
const secs = {};            // key -> { num, title, bm }
const heads = [];           // for contents and page extraction
const cnt = { h1: 0, h2: 0, h3: 0 };
let curLetter = null, curNum = '', autoId = 0;
const bmName = (prefix, key) => (prefix + '_' + String(key).replace(/[^A-Za-z0-9]/g, '_')).slice(0, 40);

function register(key, num, title) {
  if (!key) key = 'auto' + (++autoId);
  if (secs[key]) throw new Error('duplicate key ' + key);
  secs[key] = { num, title, bm: bmName('s', key) };
  return key;
}
const h = {
  H1(t, key) { cnt.h1++; cnt.h2 = 0; cnt.h3 = 0; curLetter = null; curNum = String(cnt.h1);
    key = register(key, curNum, t); blocks.push({ k: 'h', lvl: 1, num: `${cnt.h1}.`, t, key }); },
  Annex(letter, t, key) { curLetter = letter; cnt.h2 = 0; cnt.h3 = 0; curNum = `Anexo ${letter}`;
    key = register(key, `Anexo ${letter}`, t); blocks.push({ k: 'h', lvl: 1, num: `Anexo ${letter}.`, t, key, letter }); },
  H2(t, key) { cnt.h2++; cnt.h3 = 0; curNum = curLetter ? `${curLetter}.${cnt.h2}` : `${cnt.h1}.${cnt.h2}`;
    key = register(key, curNum, t); blocks.push({ k: 'h', lvl: 2, num: curNum, t, key }); },
  H3(t, key) { cnt.h3++; curNum = curLetter ? `${curLetter}.${cnt.h2}.${cnt.h3}` : `${cnt.h1}.${cnt.h2}.${cnt.h3}`;
    key = register(key, curNum, t); blocks.push({ k: 'h', lvl: 3, num: curNum, t, key }); },
  P(t, o = {}) { if (o.anchor) register(o.anchor, curNum, o.title || ''); blocks.push({ k: 'p', t, o }); },
  Warn(label, t, o = {}) { h.P(`**${label}.** ${t}`, o); },
  B(items, lvl = 0) { for (const it of items) blocks.push({ k: 'li', t: it, ref: 'bullets', lvl }); },
  N(items) { const inst = (h._inst = (h._inst || 0) + 1); for (const it of items) blocks.push({ k: 'li', t: it, ref: 'numbers', inst }); },
  Fig(key, file, caption, frac = 1.0, maxh = 360) { figs.push(key); figNo[key] = figs.length; blocks.push({ k: 'fig', key, file, caption, frac, maxh }); },
  Tab(key, caption, head, rows, widths, o = {}) { tabs.push(key); tabNo[key] = tabs.length; blocks.push({ k: 'tab', key, caption, head, rows, widths, o }); },
  Eq(key, t) { eqs.push(key); eqNo[key] = eqs.length; blocks.push({ k: 'eq', key, t }); },
  Code(lines) { blocks.push({ k: 'code', lines }); },
  RefsHere() { blocks.push({ k: 'refs' }); },
};

// ---------------------------------------------------------------- inline markup
const citeOrder = [];
const REFS = require('./refs2.js');
function cite(k) {
  k = k.trim();
  if (!REFS[k]) throw new Error(`unknown citation ${k}`);
  if (!citeOrder.includes(k)) citeOrder.push(k);
  return citeOrder.indexOf(k) + 1;
}
function sec(key) { const s = secs[key]; if (!s) throw new Error('unknown section key ' + key); return s; }
const TOK = /(?<pre>(?:Figura|Tabla) )?\{(?<k>fig|tab|eq|sec|ver):(?<key>[\w-]+)\}|\[\[(?<lt>[^|\]]+)\|(?<lk>[\w-]+)\]\]|\[@(?<cites>[\w,\s-]+)\]|\*\*(?<b>[^*]+)\*\*|\*(?<i>[^*]+)\*|`(?<c>[^`]+)`|_\{(?<sub>[^}]+)\}|\^\{(?<sup>[^}]+)\}/g;
function run(text, base, extra = {}) {
  return new TextRun({ text, font: FONT, size: base.size || SZ, bold: base.bold, italics: base.italics, ...extra });
}
function link(text, anchor, base, extra = {}) {
  return new InternalHyperlink({ anchor, children: [run(text, base, { color: LINK, underline: {}, ...extra })] });
}
function runs(text, base = {}) {
  const out = [];
  let last = 0, m;
  const re = new RegExp(TOK.source, 'g');
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(run(text.slice(last, m.index), base));
    const g = m.groups;
    if (g.k) {
      if (g.k === 'fig' || g.k === 'tab') {
        const map = g.k === 'fig' ? figNo : tabNo;
        if (!(g.key in map)) throw new Error(`unknown ${g.k} reference ${g.key}`);
        out.push(link((g.pre || '') + map[g.key], bmName(g.k, g.key), base));
      } else if (g.k === 'eq') {
        if (!(g.key in eqNo)) throw new Error(`unknown eq reference ${g.key}`);
        if (g.pre) out.push(run(g.pre, base));
        out.push(link(`(${eqNo[g.key]})`, bmName('eq', g.key), base));
      } else if (g.k === 'sec') {
        if (g.pre) out.push(run(g.pre, base));
        const s = sec(g.key); out.push(link(s.num, s.bm, base));
      } else if (g.k === 'ver') {
        if (g.pre) out.push(run(g.pre, base));
        const s = sec(g.key);
        out.push(run('(ver ', base)); out.push(link(`${s.num} ${s.title}`.trim(), s.bm, base)); out.push(run(')', base));
      }
    } else if (g.lt) {
      const s = sec(g.lk); out.push(link(g.lt, s.bm, base));
    } else if (g.cites) {
      const ns = g.cites.split(',').map(cite);
      ns.forEach((n, i) => { if (i) out.push(run(', ', base)); out.push(link(`[${n}]`, bmName('ref', n), base)); });
    } else if (g.b) out.push(...runs(g.b, { ...base, bold: true }));
    else if (g.i) out.push(run(g.i, base, { italics: true }));
    else if (g.c) out.push(run(g.c, base, { italics: true }));
    else if (g.sub) out.push(run(g.sub, base, { subScript: true }));
    else if (g.sup) out.push(run(g.sup, base, { superScript: true }));
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(run(text.slice(last), base));
  return out;
}
const plain = (t) => t.replace(/\*\*|`/g, '').replace(/\*/g, '').replace(/_\{([^}]+)\}/g, '$1').replace(/\^\{([^}]+)\}/g, '$1')
  .replace(/\[\[([^|\]]+)\|[\w-]+\]\]/g, '$1');

// ---------------------------------------------------------------- renderers
const border = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
const borders = { top: border, bottom: border, left: border, right: border };
function cell(text, width, o = {}) {
  return new TableCell({
    borders, width: { size: width, type: WidthType.DXA },
    shading: o.head ? { fill: 'E7E7E7', type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 }, verticalAlign: VerticalAlign.CENTER,
    children: String(text).split('\n').map(line => new Paragraph({ spacing: { before: 0, after: 0, line: 240, lineRule: LR }, alignment: o.align || AlignmentType.LEFT,
      children: runs(line, { size: SZ_TAB, bold: o.head }) })),
  });
}
function imgSize(file) {
  const buf = fs.readFileSync(file);
  if (buf[0] === 0x89) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xFF) { i++; continue; }
    const mk = buf[i + 1]; const len = buf.readUInt16BE(i + 2);
    if (mk >= 0xC0 && mk <= 0xC3) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error('size ' + file);
}
const P_SPACING = { before: 0, after: 80, line: 240, lineRule: LR };
function captionPara(prefix, n, bm, text) {
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 160, line: 240, lineRule: LR }, keepLines: true,
    children: [new Bookmark({ id: bm, children: [run(`${prefix} ${n}. `, { bold: true })] }), ...runs(text)] });
}
function pageOf(key) { return PAGES[key] != null ? String(PAGES[key]) : '00'; }
function listLine(text, anchor) {
  return new Paragraph({ spacing: { before: 0, after: 40, line: 240, lineRule: LR }, indent: { left: 567, hanging: 567 },
    children: [new InternalHyperlink({ anchor, children: runs(text) })] });
}

function render() {
  const out = [];
  for (const b of blocks) {
    if (b.k === 'h') {
      const level = [null, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][b.lvl];
      const text = `${b.num} ${b.t}`;
      heads.push({ lvl: b.lvl, text, key: 'h:' + text, bm: secs[b.key].bm });
      const brk = false;
      if (brk) out.push(new Paragraph({ children: [new PageBreak()] }));
      out.push(new Paragraph({ heading: level, spacing: b.lvl === 1 && !brk && out.length ? { before: 360, after: 240 } : undefined,
        children: [new Bookmark({ id: secs[b.key].bm, children: [new TextRun({ text, font: FONT })] })] }));
    } else if (b.k === 'p') {
      let children = runs(b.t);
      if (b.o.anchor) children = [new Bookmark({ id: secs[b.o.anchor].bm, children: [run('', {})] }), ...children];
      out.push(new Paragraph({ alignment: b.o.center ? AlignmentType.CENTER : AlignmentType.JUSTIFIED, spacing: P_SPACING, keepNext: !!b.o.keepNext, children }));
    } else if (b.k === 'li') {
      out.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { before: 0, after: 20, line: 240, lineRule: LR },
        numbering: b.ref === 'numbers' ? { reference: 'numbers', level: 0, instance: b.inst } : { reference: 'bullets', level: b.lvl || 0 },
        children: runs(b.t) }));
    } else if (b.k === 'fig') {
      const file = path.join(FIG, b.file); const [w0, h0] = imgSize(file);
      let w = Math.round(IMG_W * b.frac), hh = Math.round(w * h0 / w0);
      if (hh > b.maxh) { w = Math.round(w * b.maxh / hh); hh = b.maxh; }
      out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 0 }, keepNext: true,
        children: [new ImageRun({ type: file.endsWith('.png') ? 'png' : 'jpg', data: fs.readFileSync(file), transformation: { width: w, height: hh },
          altText: { title: `Figura ${figNo[b.key]}`, description: plain(b.caption), name: b.key } })] }));
      out.push(captionPara('Figura', figNo[b.key], bmName('fig', b.key), b.caption));
    } else if (b.k === 'tab') {
      const total = b.widths.reduce((a, c) => a + c, 0);
      const widths = b.widths.map(x => Math.round(x * W / total)); widths[widths.length - 1] += W - widths.reduce((a, c) => a + c, 0);
      out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 80, line: 240, lineRule: LR }, keepNext: true,
        children: [new Bookmark({ id: bmName('tab', b.key), children: [run(`Tabla ${tabNo[b.key]}. `, { bold: true })] }), ...runs(b.caption)] }));
      const rows = [new TableRow({ tableHeader: true, cantSplit: true, children: b.head.map((t, i) => cell(t, widths[i], { head: true })) })];
      for (const r of b.rows) rows.push(new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, widths[i])) }));
      out.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: widths, rows }));
      { const sp = new Paragraph({ spacing: { before: 0, after: 120 }, children: [] }); sp.__spacer = true; out.push(sp); }
    } else if (b.k === 'eq') {
      out.push(new Paragraph({ spacing: { before: 60, after: 120, line: 240, lineRule: LR }, keepLines: true,
        tabStops: [{ type: TabStopType.CENTER, position: W / 2 }, { type: TabStopType.RIGHT, position: W }],
        children: [run('\t', {}), ...runs(b.t), run('\t', {}), new Bookmark({ id: bmName('eq', b.key), children: [run(`(${eqNo[b.key]})`, {})] })] }));
    } else if (b.k === 'code') {
      b.lines.forEach((l, i) => out.push(new Paragraph({ spacing: { before: i === 0 ? 60 : 0, after: i === b.lines.length - 1 ? 140 : 0, line: 240, lineRule: LR }, indent: { left: 360 },
        children: [run(l || ' ', { size: 20 })] })));
    } else if (b.k === 'refs') {
      global.__refsAt = out.length;
    }
  }
  return out;
}

// ---------------------------------------------------------------- content
require('./c2_1.js')(h);
require('./c2_2.js')(h);
require('./c2_3.js')(h);
require('./c2_4.js')(h);

cite('repo'); cite('onshape');   // cited first, in the front matter
const body = render();
while (body.length && body[body.length - 1].__spacer) body.pop();
const refParas = [new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 240 },
  children: [new Bookmark({ id: 's_referencias', children: [new TextRun({ text: 'Referencias', font: FONT })] })] })];
heads.splice(heads.findIndex(x => x.text.startsWith('Anexo A')), 0, { lvl: 1, text: 'Referencias', key: 'h:Referencias', bm: 's_referencias' });
citeOrder.forEach((k, i) => refParas.push(new Paragraph({ alignment: AlignmentType.LEFT, spacing: { before: 0, after: 100, line: 240, lineRule: LR }, indent: { left: 567, hanging: 567 },
  tabStops: [{ type: TabStopType.LEFT, position: 567 }],
  children: [new Bookmark({ id: bmName('ref', i + 1), children: [run(`[${i + 1}]`, {})] }), run('\t', {}), ...runs(REFS[k])] })));
const unused = Object.keys(REFS).filter(k => !citeOrder.includes(k));
if (unused.length) console.error('UNUSED REFS:', unused.join(', '));

// ---------------------------------------------------------------- front matter
const front = [];
const titleP = (t, size, bold = true) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 200 }, children: [run(t, { size, bold })] });
front.push(new Paragraph({ spacing: { before: 2400, after: 0 }, children: [] }));
front.push(titleP('MANUAL TÉCNICO Y DE OPERACIÓN', 32));
front.push(titleP('Banco de pruebas de empuje y torque para motores y hélices de drones', 28));
front.push(titleP('Ticanor Testbench', 26, false));
front.push(new Paragraph({ spacing: { before: 1200, after: 0 }, children: [] }));
front.push(titleP('Versión del documento: 1.3.2', SZ, false));
front.push(titleP('Software de referencia: Ticanor Testbench 1.3.2 (aplicación) y firmware ThrustBench 1.3.2', SZ, false));
front.push(titleP('Fecha: diciembre de 2026', SZ, false));
front.push(new Paragraph({ children: [new PageBreak()] }));
front.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: 'Control del documento', font: FONT })] }));
const ctlW = [1600, 1700, 6060];
front.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ctlW, rows: [
  new TableRow({ children: ['Versión', 'Fecha', 'Descripción'].map((t, i) => cell(t, ctlW[i], { head: true })) }),
  new TableRow({ children: ['1.0', '2026-11-20', 'Versión inicial. Describe el diseño mecánico BP1 (Testbed Rig Parts), el firmware ThrustBench 0.1.0 y la aplicación Ticanor Testbench v0.1.0.'].map((t, i) => cell(t, ctlW[i])) }),
  new TableRow({ children: ['1.1', '2026-11-21', 'Posiciones superior e inferior de la celda de torque y lado de la masa de calibración; diferencia entre calibración, tara y verificación; calibración base sin motor ni hélice y verificación rápida con el montaje final; referencias cruzadas enlazadas.'].map((t, i) => cell(t, ctlW[i])) }),
  new TableRow({ children: ['1.2', '2026-11-21', 'Índice de contenido como campo de tabla de contenido con enlaces, y listas de figuras y de tablas como enlaces, para mejorar la compatibilidad con Google Docs. Sin cambios de contenido técnico.'].map((t, i) => cell(t, ctlW[i])) }),
  new TableRow({ children: ['1.3', '2026-12-05', 'Acompaña la versión 1.3 del software. Nuevo mapa de pines (empuje con DT en D5 y SCK en D4), esquemático y conectores de la placa de interfaz, módulo de potencia PM03D, MPU6050 y sensor infrarrojo conectados, listado de elementos, paro físico con dos contactos NC, cortes por corriente y tensión, perfiles de prueba suavizados, diafonía, verificación de un punto, exportación compatible con Tyto Robotics, gestión de cables, jaula de PVC, lista de validación del hardware y capítulo de mejoras pendientes con la placa de circuito impreso. Se retira el modo por controladora de vuelo.'].map((t, i) => cell(t, ctlW[i])) }),
  new TableRow({ children: ['1.3.1', '2026-12-10', 'Acompaña la versión 1.3.1 del software, sin cambios de hardware. Capacidad de cada celda de carga introducida como valor numérico en vez de elegida de una lista fija de perfiles (el tipo, de barra o tipo S, sigue siendo una lista); espectro en vivo automático de cada celda de carga y cada eje del acelerómetro en «Monitor», sin casilla ni limitarse al empuje; mapa de calor tiempo-frecuencia calculado en una sola consulta al núcleo en vez de dieciséis, lo que lo deja funcional en vivo; nombres de canal traducidos según el idioma de la interfaz; corrección del botón de cierre de la ventana en Windows.'].map((t, i) => cell(t, ctlW[i])) }),
  new TableRow({ children: ['1.3.2', '2026-12-11', 'Acompaña la versión 1.3.2 del software, sin cambios de hardware. Se retira la opción «Usar simulador» de la aplicación (el simulador interno sigue usándose solo en las pruebas automatizadas); la corriente del PM03D ya no requiere calibración de campo y una lectura negativa se recorta a cero; primera versión de la calibración de ESC guiada en «Dispositivo»; guardado en la EEPROM accesible junto a la tabla de celdas de carga; corrección de la confirmación de guardado en «Dispositivo» que no aparecía.'].map((t, i) => cell(t, ctlW[i])) }),
] }));
front.push(new Paragraph({ spacing: { before: 200, after: 120 }, alignment: AlignmentType.JUSTIFIED, children: runs('Este manual describe el estado del banco tal como existe en el repositorio de software [@repo] y en el modelo CAD [@onshape] a la fecha indicada. Las funciones de la versión 1.3 deben validarse en el banco con la lista del Anexo D; lo que aún no está implementado se resume en el capítulo de mejoras pendientes.') }));
const ctl2W = [2400, 6960];
front.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ctl2W, rows: [
  ['Elaboró', ''], ['Revisó', ''], ['Aprobó', ''], ['Repositorio', 'github.com/casiriorg/ticanor-testbenchs-thrust-and-torque'], ['Modelo CAD', 'Onshape, documento «BP1. Testbed Rig Parts»'],
].map((r) => new TableRow({ children: r.map((t, i) => cell(t, ctl2W[i], { head: i === 0 })) })) }));
front.push(new Paragraph({ children: [new PageBreak()] }));
front.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: 'Contenido', font: FONT })] }));
front.push(new TableOfContents('Contenido', { hyperlink: true, headingStyleRange: '1-2', beginDirty: false,
  cachedEntries: heads.filter(x => x.lvl <= 2).map(x => ({ title: x.text, level: x.lvl, page: PAGES[x.key] != null ? PAGES[x.key] : 0, href: x.bm })) }));
front.push(new Paragraph({ children: [new PageBreak()] }));
front.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: 'Lista de figuras', font: FONT })] }));
for (const b of blocks.filter(b => b.k === 'fig')) front.push(listLine(`Figura ${figNo[b.key]}. ${b.caption.split('. ')[0].split(': ')[0].replace(/\.$/, '')}`, bmName('fig', b.key)));
front.push(new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 240 }, children: [new TextRun({ text: 'Lista de tablas', font: FONT })] }));
for (const b of blocks.filter(b => b.k === 'tab')) front.push(listLine(`Tabla ${tabNo[b.key]}. ${b.caption.replace(/\.$/, '')}`, bmName('tab', b.key)));

front.push(new Paragraph({ children: [new PageBreak()] }));
const at = global.__refsAt;
const children = [...front, ...body.slice(0, at), ...refParas, ...body.slice(at)];

fs.writeFileSync(OUT.replace(/\.docx$/, '.manifest.json'), JSON.stringify({
  heads: heads.filter(x => x.lvl <= 2).map(x => ({ key: x.key, text: x.text })),
  figs: figs.map(k => ({ key: 'fig:' + k, n: figNo[k] })), tabs: tabs.map(k => ({ key: 'tab:' + k, n: tabNo[k] })),
}, null, 1));

const doc = new Document({
  creator: 'Proyecto Ticanor', title: 'Manual técnico y de operación: Ticanor Testbench', description: 'Banco de pruebas de empuje y torque',
  styles: {
    default: { document: { run: { font: FONT, size: SZ }, paragraph: { spacing: { line: 240, lineRule: LR } } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 28, bold: true, color: '000000' }, paragraph: { spacing: { before: 0, after: 240, line: 240, lineRule: LR }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: '000000' }, paragraph: { spacing: { before: 200, after: 100, line: 240, lineRule: LR }, keepNext: true, outlineLevel: 1 } },
      { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: SZ }, paragraph: { spacing: { before: 0, after: 0, line: 240, lineRule: LR } } },
      { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: SZ }, paragraph: { spacing: { before: 0, after: 0, line: 240, lineRule: LR }, indent: { left: 240 } } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 22, bold: true, color: '000000' }, paragraph: { spacing: { before: 140, after: 80, line: 240, lineRule: LR }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: 'bullets', levels: [
      { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } }, run: { font: FONT } } },
      { level: 1, format: LevelFormat.BULLET, text: '◦', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1134, hanging: 283 } }, run: { font: FONT } } } ] },
    { reference: 'numbers', levels: [
      { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 360 } }, run: { font: FONT } } } ] },
  ] },
  sections: [{
    properties: { titlePage: true, page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 708, footer: 708 } } },
    footers: {
      default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] })] }),
      first: new Footer({ children: [new Paragraph({ children: [] })] }),
    },
    children,
  }],
});
Packer.toBuffer(doc).then(buf => { fs.writeFileSync(OUT, buf); console.log('wrote', OUT, 'figs', figs.length, 'tabs', tabs.length, 'refs', citeOrder.length, 'secs', Object.keys(secs).length); });
