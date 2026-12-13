// Text with character styles (bold, italic, underline) and paragraph formats
// (alignment, size), for Write. It extends the plain TextEdit: same caret,
// selection and keys, but lines have their own height, scale and indent.
import { LINE } from './font.js';
import { TextEdit } from './textedit.js';

export const BOLD = 1, ITALIC = 2, UNDER = 4;
const plainPara = () => ({ align: 'left', large: false });
const count = (s, c = '\n') => { let n = 0; for (const ch of s) if (ch === c) n++; return n; };

export class RichEdit extends TextEdit {
  constructor(text = '', st, paras) {
    super('');
    this.widthPx = 360; this.version = 0; this.cur = 0;
    this.load(text, st, paras);
  }
  load(text, st, paras) {
    this.set(text);
    this.st = st ? Array.from(st) : new Array(this.text.length).fill(0);
    const n = count(this.text) + 1;
    this.paras = (paras || []).slice(0, n).map(p => ({ ...plainPara(), ...p }));
    while (this.paras.length < n) this.paras.push(plainPara());
    this.cur = 0; this.version++;
  }
  paraAt(i) { return count(this.text.slice(0, i)); }

  // ---- layout ----------------------------------------------------------------
  layout() {
    const key = `${this.version}|${this.widthPx}`;
    if (this.cache?.key === key) return this.cache.lines;
    const t = this.text, lines = [];
    let p = 0, y = 0, pi = 0;
    const push = (s, e, hard, para) => {
      const sc = para.large ? 2 : 1, used = t.slice(s, e).replace(/[ \n]+$/, '').length * 6 * sc;
      const x = para.align === 'center' ? Math.max(0, (this.widthPx - used) >> 1) : para.align === 'right' ? Math.max(0, this.widthPx - used) : 0;
      lines.push({ s, e, hard, sc, x, y, h: LINE * sc, pi });
      y += LINE * sc;
    };
    for (;;) {
      const nl = t.indexOf('\n', p), pe = nl < 0 ? t.length : nl, para = this.paras[pi] || plainPara();
      const cols = Math.max(1, Math.floor(this.widthPx / (6 * (para.large ? 2 : 1))));
      let s = p;
      if (s === pe) push(s, pe, true, para);
      while (s < pe) {
        if (pe - s <= cols) { push(s, pe, true, para); break; }
        const b = t.lastIndexOf(' ', s + cols);
        if (b < s) { push(s, s + cols, false, para); s += cols; }
        else { push(s, b + 1, false, para); s = b + 1; if (s === pe) lines[lines.length - 1].hard = true; }
      }
      if (nl < 0) break;
      p = nl + 1; pi++;
    }
    this.cache = { key, lines };
    return lines;
  }
  height() { const L = this.layout(), l = L[L.length - 1]; return l.y + l.h; }
  rowAtY(y) {
    const L = this.layout();
    for (let r = 0; r < L.length; r++) if (y < L[r].y + L[r].h) return r;
    return L.length - 1;
  }
  // x, y are relative to the text origin, with y counted from the scroll position.
  hit(x, y) {
    const L = this.layout(), l = L[this.rowAtY(Math.max(0, y + L[this.top].y))];
    return this.at(L.indexOf(l), Math.round((x - l.x) / (6 * l.sc)));
  }
  colX(row, col) { const l = this.layout()[row]; return l.x + col * 6 * l.sc; }
  reveal(hpx) {
    const L = this.layout(), p = this.pos(), l = L[p.row];
    if (p.row < this.top) this.top = p.row;
    while (this.top < p.row && l.y + l.h - L[this.top].y > hpx) this.top++;
  }
  // The first row to show so that the last row fits; the most the view can scroll.
  maxTop(hpx) {
    const L = this.layout(), end = this.height();
    let r = 0;
    while (r < L.length - 1 && end - L[r].y > hpx) r++;
    return r;
  }

  // ---- editing ---------------------------------------------------------------
  moveTo(i, extend = false) { super.moveTo(i, extend); this.cur = this.st[this.caret - 1] ?? this.st[this.caret] ?? 0; }
  snapshot(kind) {
    if (kind !== this.lastKind || (kind !== 'type' && kind !== 'back')) {
      this.undos.push({ text: this.text, caret: this.caret, st: this.st.slice(), paras: this.paras.map(p => ({ ...p })) });
      if (this.undos.length > 100) this.undos.shift();
    }
    this.lastKind = kind;
  }
  undo() {
    const s = this.undos.pop();
    if (!s) return false;
    Object.assign(this, { text: s.text, st: s.st, paras: s.paras });
    this.caret = this.anchor = Math.min(s.caret, s.text.length); this.lastKind = null; this.version++;
    return true;
  }
  // styles: an array as long as str, or nothing to use the current typing style.
  replace(str, kind = 'type', styles) {
    str = str.replace(/\r/g, '').replace(/\t/g, '    ');
    const [a, b] = this.sel(), room = this.max - (this.text.length - (b - a));
    if (str.length > room) str = str.slice(0, Math.max(0, room));
    if (!str && a === b) return false;
    this.snapshot(kind);
    const pi = this.paraAt(a), gone = count(this.text.slice(a, b)), added = count(str);
    const fresh = Array.from({ length: added }, () => ({ ...this.paras[pi] }));
    this.paras.splice(pi + 1, gone, ...fresh);
    const ins = styles ? styles.slice(0, str.length) : new Array(str.length).fill(this.cur);
    this.st.splice(a, b - a, ...ins);
    this.text = this.text.slice(0, a) + str + this.text.slice(b);
    this.caret = this.anchor = a + str.length; this.goal = null; this.version++;
    return true;
  }
  selectedStyles() { const [a, b] = this.sel(); return this.st.slice(a, b); }
  // Character style at the caret, or of the whole selection (bits set in every char).
  styleHere() {
    if (!this.hasSel()) return this.cur;
    return this.selectedStyles().reduce((m, s) => m & s, 7);
  }
  toggle(bit) {
    if (!this.hasSel()) { this.cur ^= bit; return false; }
    const on = !(this.styleHere() & bit), [a, b] = this.sel();
    this.snapshot('style');
    for (let i = a; i < b; i++) this.st[i] = on ? this.st[i] | bit : this.st[i] & ~bit;
    this.version++;
    return true;
  }
  plain() {
    this.cur = 0;
    if (!this.hasSel()) return false;
    const [a, b] = this.sel();
    this.snapshot('style'); this.st.fill(0, a, b); this.version++;
    return true;
  }
  // Paragraphs the selection touches.
  paraRange() { const [a, b] = this.sel(); return [this.paraAt(a), this.paraAt(b)]; }
  setPara(key, value) {
    const [p0, p1] = this.paraRange();
    this.snapshot('para');
    for (let p = p0; p <= p1; p++) this.paras[p][key] = value;
    this.version++;
  }
  key(e, rows = 10) {
    const k = e.key, d = { ArrowUp: -1, ArrowDown: 1, PageUp: -rows, PageDown: rows }[k];
    if (!d) { this.goal = null; return super.key(e, rows); }
    const L = this.layout(), p = this.pos();
    if (this.goal == null) this.goal = this.colX(p.row, p.col);
    const r = p.row + d, goal = this.goal;
    if (r < 0) this.moveTo(0, e.shiftKey);
    else if (r >= L.length) this.moveTo(this.text.length, e.shiftKey);
    else this.moveTo(this.at(r, Math.round((goal - L[r].x) / (6 * L[r].sc))), e.shiftKey);
    this.goal = goal;
    return true;
  }

  // ---- drawing -------------------------------------------------------------------
  draw(g, x, y, w, h, { active = true, caretOn = true } = {}) {
    this.widthPx = Math.max(60, w);
    const L = this.layout(), [a, b] = this.sel(), y0 = L[this.top]?.y ?? 0;
    for (let r = this.top; r < L.length; r++) {
      const l = L[r], ly = y + l.y - y0;
      if (ly >= y + h) break;
      let i = l.s;
      while (i < l.e) {
        let j = i + 1;
        while (j < l.e && this.st[j] === this.st[i]) j++;
        const s = this.st[i], run = this.text.slice(i, j).replace(/\n/g, '');
        g.styled(run, x + l.x + (i - l.s) * 6 * l.sc, ly, { scale: l.sc, bold: !!(s & BOLD), italic: !!(s & ITALIC), under: !!(s & UNDER) });
        i = j;
      }
      if (active && a !== b) {
        const sa = Math.max(a, l.s), sb = Math.min(b, l.e) + (l.hard && b > l.e && a <= l.e ? 1 : 0);
        if (sb > sa) g.invert(x + l.x + (sa - l.s) * 6 * l.sc - 1, ly, (sb - sa) * 6 * l.sc + 1, l.h);
      }
    }
    if (active && caretOn && a === b) {
      const p = this.pos(), l = L[p.row];
      if (p.row >= this.top) g.vline(x + l.x + p.col * 6 * l.sc - 1, y + l.y - y0, l.h);
    }
  }
}
