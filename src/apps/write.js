// Write — a word processor: bold, italic and underlined text, left, centred or
// right paragraphs in two sizes, a ruler, find, and print to a PNG. Saved as .WRI.
import { Gfx } from '../gfx.js';
import { LINE } from '../font.js';
import { vscroll, scrollMouse, SB } from '../ui.js';
import { RichEdit, BOLD, ITALIC, UNDER } from '../richedit.js';
import { Doc } from '../doc.js';

const RULER = 22, PAGE = 432, PAD = 8; // the page is 72 characters wide
const ALIGNS = ['left', 'center', 'right'];
const AICON = {
  left: ['#######', '.......', '####...', '.......', '######.', '.......', '###....'],
  center: ['#######', '.......', '.#####.', '.......', '#######', '.......', '..###..'],
  right: ['#######', '.......', '...####', '.......', '.######', '.......', '....###'],
};

// Styles are stored as runs: "count:style,count:style".
const packRuns = st => {
  const out = [];
  for (let i = 0; i < st.length;) { let j = i; while (j < st.length && st[j] === st[i]) j++; out.push(`${j - i}:${st[i]}`); i = j; }
  return out.join(',');
};
const unpackRuns = s => (s ? s.split(',') : []).flatMap(r => { const [n, v] = r.split(':').map(Number); return new Array(n).fill(v); });

export class Write extends Doc {
  constructor(path) {
    super('Write', 'WRI');
    Object.assign(this, { icon: 'WRI', caret: true, ed: new RichEdit(''), needle: '', viewH: 100 });
    if (path) this.tryLoad(path);
    const sel = () => this.ed.hasSel();
    const ch = (label, bit) => ({ label, checked: !!(this.ed.styleHere() & bit), action: () => this.change(() => this.ed.toggle(bit)) });
    const para = () => this.ed.paras[this.ed.paraAt(this.ed.caret)];
    const al = (label, a) => ({ label, checked: para().align === a, action: () => this.change(() => this.ed.setPara('align', a)) });
    this.menus = [
      { ...this.fileMenu(), items: () => [...this.fileMenu().items().slice(0, 4), { label: 'Print...', action: () => this.print() }, '-', { label: 'Exit', action: () => this.wm.close(this.win) }] },
      {
        label: 'Edit', items: () => [
          { label: 'Undo', disabled: !this.ed.undos.length, action: () => this.change(() => this.ed.undo()) },
          '-',
          { label: 'Cut', disabled: !sel(), action: () => this.wm.setClip(this.onCut()) },
          { label: 'Copy', disabled: !sel(), action: () => this.wm.setClip(this.onCopy()) },
          { label: 'Paste', disabled: !this.wm.clip, action: () => this.onPaste(this.wm.clip) },
          '-',
          { label: 'Select All', action: () => this.ed.selectAll() },
        ],
      },
      {
        label: 'Search', items: () => [
          { label: 'Find...', action: () => this.findDialog() },
          { label: 'Find Next', key: 'F3', disabled: !this.needle, action: () => this.findNext() },
        ],
      },
      {
        label: 'Character', items: () => [
          { label: 'Normal', checked: !this.ed.styleHere(), action: () => this.change(() => this.ed.plain()) },
          '-',
          { ...ch('Bold', BOLD), key: 'Ctrl+B' }, { ...ch('Italic', ITALIC), key: 'Ctrl+I' }, { ...ch('Underline', UNDER), key: 'Ctrl+U' },
        ],
      },
      {
        label: 'Paragraph', items: () => [
          al('Left', 'left'), al('Centered', 'center'), al('Right', 'right'),
          '-',
          { label: 'Normal Size', checked: !para().large, action: () => this.change(() => this.ed.setPara('large', false)) },
          { label: 'Large Size', checked: para().large, action: () => this.change(() => this.ed.setPara('large', true)) },
        ],
      },
    ];
  }

  // ---- file ------------------------------------------------------------------
  serialize() {
    const e = this.ed;
    return JSON.stringify({ write: 1, text: e.text, styles: packRuns(e.st), paras: e.paras.map(p => [p.align, p.large ? 1 : 0]) });
  }
  deserialize(text) {
    const d = JSON.parse(text);
    if (d?.write !== 1 || typeof d.text !== 'string') throw new SyntaxError('not a Write document');
    const st = unpackRuns(d.styles);
    while (st.length < d.text.length) st.push(0);
    this.ed.load(d.text, st.slice(0, d.text.length), (d.paras || []).map(([align, large]) => ({ align: ALIGNS.includes(align) ? align : 'left', large: !!large })));
  }
  reset() { this.ed.load(''); }
  // "Print" lays the document out on a page and saves it as a PNG on the real computer.
  print() {
    const e = this.ed, keep = { top: e.top, w: e.widthPx, a: e.anchor, c: e.caret };
    e.top = 0; e.widthPx = PAGE;
    const M = 48, hgt = Math.max(e.height() + M * 2, Math.round((PAGE + M * 2) * 1.29));
    const c = document.createElement('canvas'), g = new Gfx(c);
    c.width = PAGE + M * 2; c.height = hgt; g.g.imageSmoothingEnabled = false;
    g.fill(0, 0, c.width, c.height, 'w');
    e.draw(g, M, M, PAGE, hgt, { active: false });
    Object.assign(e, { top: keep.top, widthPx: keep.w, anchor: keep.a, caret: keep.c });
    const big = document.createElement('canvas'); big.width = c.width * 2; big.height = c.height * 2;
    const bg = big.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage(c, 0, 0, big.width, big.height);
    const a = document.createElement('a');
    a.download = `${this.name.replace(/\..*$/, '') || 'DOCUMENT'}.png`.toLowerCase();
    a.href = big.toDataURL('image/png'); a.click();
  }

  // ---- editing ---------------------------------------------------------------
  change(fn) {
    const v = this.ed.version;
    fn();
    if (this.ed.version !== v) this.dirty = true;
    this.ed.reveal(this.viewH);
  }
  findDialog() {
    this.wm.dialog({
      lines: ['Find:'], field: { value: this.needle, upper: false },
      onClose: (b, v) => { if (b === 0 && v) { this.needle = v; this.findNext(); } },
    });
  }
  findNext() {
    if (!this.needle) return this.findDialog();
    const t = this.ed.text.toLowerCase(), n = this.needle.toLowerCase();
    let i = t.indexOf(n, this.ed.sel()[1]);
    if (i < 0) i = t.indexOf(n);
    if (i < 0) return this.wm.alert([`Cannot find "${this.needle}".`]);
    this.ed.anchor = i; this.ed.caret = i + n.length;
    this.ed.reveal(this.viewH);
  }
  onCopy() {
    const t = this.ed.selected();
    if (t) this.wm.rich = { text: t, st: this.ed.selectedStyles() };
    return t;
  }
  onCut() { const t = this.onCopy(); if (t) this.change(() => this.ed.replace('', 'del')); return t; }
  // Text copied from Write keeps its styles; anything else comes in plain.
  onPaste(text) {
    const r = this.wm.rich, styles = r && r.text === text.replace(/\r/g, '') ? r.st : new Array(text.length).fill(0);
    this.change(() => this.ed.replace(text, 'paste', styles));
  }
  onShortcut(e) {
    const k = e.key.toLowerCase(), bit = { b: BOLD, i: ITALIC, u: UNDER }[k];
    if (bit) { this.change(() => this.ed.toggle(bit)); return true; }
    if (k === 'a') { this.ed.selectAll(); return true; }
    if (k === 'z') { this.change(() => this.ed.undo()); return true; }
    if (k === 's') { this.save(); return true; }
    if (k === 'f') { this.findDialog(); return true; }
    return false;
  }

  // ---- drawing -----------------------------------------------------------------
  page(r) {
    const avail = r.w - SB - PAD * 2, w = Math.min(PAGE, avail);
    return { x: PAD + Math.max(0, (avail - w) >> 1), y: RULER + 3, w, h: r.h - RULER - 5 };
  }
  draw(g, r, active) {
    this.r = r;
    g.fill(r.x, r.y, r.w, r.h, 'w');
    const p = this.page(r), e = this.ed;
    this.viewH = p.h;
    this.drawRuler(g, r, p);
    g.clip(r.x + p.x - 2, r.y + p.y, p.w + 4, p.h, () => e.draw(g, r.x + p.x, r.y + p.y, p.w, p.h, { active, caretOn: this.wm.blinkOn !== false }));
    this.max = e.maxTop(p.h);
    e.top = Math.min(e.top, this.max);
    this.sb = vscroll(g, r, e.top, this.max);
  }
  drawRuler(g, r, p) {
    const x0 = r.x + p.x, y = r.y + 2, room = Math.min(p.w, r.w - SB - 3 * 14 - 10 - p.x);
    g.hline(r.x, r.y + RULER, r.w - SB);
    g.hline(x0, y + 8, room);
    for (let c = 0; c * 6 <= room; c++) {
      const x = x0 + c * 6, tall = c % 10 === 0 ? 5 : c % 5 === 0 ? 3 : 1;
      g.vline(x, y + 8 - tall, tall);
      if (c % 10 === 0 && c && c * 6 + 8 <= room) g.text(String(c / 10), x + 2, y - 3);
    }
    // left and right margins
    g.bitmap(['#####', '.###.', '..#..'], x0 - 2, y + 9, { '#': 'k' });
    if (p.w <= room) g.bitmap(['#####', '.###.', '..#..'], x0 + p.w - 3, y + 9, { '#': 'k' });
    // alignment boxes at the right end of the ruler
    const cur = this.ed.paras[this.ed.paraAt(this.ed.caret)].align;
    this.alignBoxes = ALIGNS.map((a, i) => {
      const bx = r.w - SB - 3 * 14 - 4 + i * 14, by = 3;
      if (bx < 0) return null;
      g.fill(r.x + bx, r.y + by, 13, 13, a === cur ? 'k' : 'w'); g.rect(r.x + bx, r.y + by, 13, 13);
      g.bitmap(AICON[a], r.x + bx + 3, r.y + by + 3, { '#': a === cur ? 'w' : 'k' });
      return { a, x: bx, y: by };
    });
  }

  // ---- input -----------------------------------------------------------------
  onMouse(type, x, y, { dbl, shift } = {}) {
    if (!this.r) return;
    const top = scrollMouse(this, type, x, y, this.ed.top, this.max ?? 0, 5);
    if (top != null) { this.ed.top = top; return; }
    const p = this.page(this.r);
    if (type === 'down' && y < RULER) {
      const b = this.alignBoxes?.find(q => q && x >= q.x && x < q.x + 13 && y >= q.y && y < q.y + 13);
      if (b) this.change(() => this.ed.setPara('align', b.a));
      return;
    }
    const i = this.ed.hit(x - p.x, y - p.y);
    if (type === 'down') {
      if (dbl) this.ed.selectWord(i); else this.ed.moveTo(i, shift);
      this.selecting = !dbl;
    } else if (type === 'drag' && this.selecting) {
      this.ed.moveTo(i, true);
      if (y < p.y) this.ed.top = Math.max(0, this.ed.top - 1);
      else if (y > p.y + p.h) this.ed.top = Math.min(this.max, this.ed.top + 1);
    } else if (type === 'up') this.selecting = false;
  }
  onWheel(dir) { this.ed.top = Math.max(0, Math.min(this.max ?? 0, this.ed.top + dir * 3)); }
  onKey(e) {
    if (e.key === 'F3') { this.findNext(); return true; }
    if (e.key === 'Tab') return false;
    let used = false;
    this.change(() => { used = this.ed.key(e, Math.max(1, Math.floor(this.viewH / LINE) - 1)); });
    return used;
  }
}
