// A plain-text editing model with soft word wrap, a caret, a selection and undo.
// Notepad, the Cardfile body and the Calendar slots all use it.
import { LINE } from './font.js';

const isWord = c => /[A-Za-z0-9_']/.test(c);

export class TextEdit {
  constructor(text = '', { single = false, max = 32000 } = {}) {
    Object.assign(this, { single, max, cols: 40, top: 0 });
    this.set(text);
  }
  set(text) {
    this.text = text.replace(/\r/g, '');
    this.caret = this.anchor = 0; this.top = 0; this.goal = null;
    this.undos = []; this.lastKind = null;
  }

  // ---- layout: visual lines { s, e, hard } over the text ----------------------
  // A "hard" line ends at a newline or the end of the text; a soft one wraps.
  layout(cols = this.cols) {
    this.cols = cols = this.single ? 1e6 : Math.max(1, cols); // one-line fields never wrap
    if (this.cache && this.cache.text === this.text && this.cache.cols === cols) return this.cache.lines;
    const t = this.text, lines = [];
    let p = 0;
    for (;;) {
      const nl = t.indexOf('\n', p), pe = nl < 0 ? t.length : nl;
      let s = p;
      if (s === pe) lines.push({ s, e: pe, hard: true });
      while (s < pe) {
        if (pe - s <= cols) { lines.push({ s, e: pe, hard: true }); break; }
        const b = t.lastIndexOf(' ', s + cols);
        if (b < s) { lines.push({ s, e: s + cols, hard: false }); s += cols; }
        else { lines.push({ s, e: b + 1, hard: false }); s = b + 1; }
        if (s === pe) { lines[lines.length - 1].hard = true; }
      }
      if (nl < 0) break;
      p = nl + 1;
    }
    this.cache = { text: t, cols, lines };
    return lines;
  }
  pos(i = this.caret) {
    const L = this.layout();
    for (let r = 0; r < L.length; r++) {
      const l = L[r];
      if (i >= l.s && (i < l.e || (i === l.e && l.hard))) return { row: r, col: i - l.s };
    }
    return { row: L.length - 1, col: 0 };
  }
  at(row, col) {
    const L = this.layout(), l = L[Math.max(0, Math.min(row, L.length - 1))];
    return Math.max(l.s, Math.min(l.s + Math.max(0, col), l.hard ? l.e : l.e - 1));
  }
  // Index under a point, relative to the text origin.
  hit(x, y) { return this.at(this.top + Math.floor(y / LINE), Math.round(x / 6)); }
  reveal(rows) {
    const r = this.pos().row;
    if (r < this.top) this.top = r;
    if (r >= this.top + rows) this.top = r - rows + 1;
    this.top = Math.max(0, Math.min(this.top, Math.max(0, this.layout().length - rows)));
  }

  // ---- selection -----------------------------------------------------------
  sel() { return [Math.min(this.caret, this.anchor), Math.max(this.caret, this.anchor)]; }
  hasSel() { return this.caret !== this.anchor; }
  selected() { const [a, b] = this.sel(); return this.text.slice(a, b); }
  moveTo(i, extend = false) {
    this.caret = Math.max(0, Math.min(this.text.length, i));
    if (!extend) this.anchor = this.caret;
    this.lastKind = null;
  }
  selectAll() { this.anchor = 0; this.caret = this.text.length; }
  selectWord(i) {
    let a = i, b = i;
    while (a > 0 && isWord(this.text[a - 1])) a--;
    while (b < this.text.length && isWord(this.text[b])) b++;
    this.anchor = a; this.caret = b;
  }

  // ---- editing ---------------------------------------------------------------
  snapshot(kind) {
    if (kind !== this.lastKind || (kind !== 'type' && kind !== 'back')) {
      this.undos.push({ text: this.text, caret: this.caret });
      if (this.undos.length > 100) this.undos.shift();
    }
    this.lastKind = kind;
  }
  undo() {
    const s = this.undos.pop();
    if (!s) return false;
    this.text = s.text; this.caret = this.anchor = Math.min(s.caret, s.text.length); this.lastKind = null;
    return true;
  }
  // Replace the selection with str. Returns true if the text changed.
  replace(str, kind = 'type') {
    str = str.replace(/\r/g, '').replace(/\t/g, '    ');
    if (this.single) str = str.replace(/\n/g, ' ');
    const [a, b] = this.sel(), room = this.max - (this.text.length - (b - a));
    if (str.length > room) str = str.slice(0, Math.max(0, room));
    if (!str && a === b) return false;
    this.snapshot(kind);
    this.text = this.text.slice(0, a) + str + this.text.slice(b);
    this.caret = this.anchor = a + str.length; this.goal = null;
    return true;
  }
  // Handle an editing key. rows = visible rows (for Page Up/Down). Returns true if used.
  key(e, rows = 10) {
    const k = e.key, sh = e.shiftKey, L = this.layout(), p = this.pos();
    const vert = d => {
      if (this.goal == null) this.goal = p.col;
      const r = p.row + d, goal = this.goal;
      if (r < 0) this.moveTo(0, sh);
      else if (r >= L.length) this.moveTo(this.text.length, sh);
      else this.moveTo(this.at(r, goal), sh);
      this.goal = goal;
    };
    if (!['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(k)) this.goal = null;
    switch (k) {
      case 'ArrowLeft': this.moveTo(this.hasSel() && !sh ? this.sel()[0] : this.caret - 1, sh); return true;
      case 'ArrowRight': this.moveTo(this.hasSel() && !sh ? this.sel()[1] : this.caret + 1, sh); return true;
      case 'ArrowUp': if (this.single) return false; vert(-1); return true;
      case 'ArrowDown': if (this.single) return false; vert(1); return true;
      case 'PageUp': if (this.single) return false; vert(-rows); return true;
      case 'PageDown': if (this.single) return false; vert(rows); return true;
      case 'Home': this.moveTo(L[p.row].s, sh); return true;
      case 'End': { const l = L[p.row]; this.moveTo(l.hard ? l.e : l.e - 1, sh); return true; }
      case 'Backspace':
        if (!this.hasSel()) { if (!this.caret) return true; this.anchor = this.caret - 1; }
        this.replace('', 'back'); return true;
      case 'Delete':
        if (!this.hasSel()) { if (this.caret >= this.text.length) return true; this.anchor = this.caret + 1; }
        this.replace('', 'del'); return true;
      case 'Enter': if (this.single) return false; this.replace('\n', 'enter'); return true;
      default:
        if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { this.replace(k, 'type'); return true; }
        return false;
    }
  }

  // ---- drawing -----------------------------------------------------------------
  // Draws the visible lines inside a box; returns { cols, rows, lines }.
  draw(g, x, y, w, h, { active = true, caretOn = true } = {}) {
    const cols = Math.max(1, Math.floor(w / 6)), L = this.layout(cols), rows = Math.max(1, Math.floor(h / LINE));
    const [a, b] = this.sel();
    for (let r = 0; r < rows; r++) {
      const l = L[this.top + r];
      if (!l) break;
      const yy = y + r * LINE;
      g.text(this.text.slice(l.s, l.e), x, yy);
      if (active && a !== b) {
        const sa = Math.max(a, l.s), sb = Math.min(b, l.e) + (l.hard && b > l.e && a <= l.e ? 1 : 0);
        if (sb > sa) g.invert(x + (sa - l.s) * 6 - 1, yy, (sb - sa) * 6 + 1, LINE);
      }
    }
    if (active && caretOn && a === b) {
      const p = this.pos();
      if (p.row >= this.top && p.row < this.top + rows) g.vline(x + p.col * 6 - 1, y + (p.row - this.top) * LINE, LINE);
    }
    return { cols, rows, lines: L.length };
  }
}
