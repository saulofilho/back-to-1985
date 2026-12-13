// Calculator — a four-function desk calculator with memory, square root and percent.
import { tw } from '../gfx.js';
import { LINE } from '../font.js';

const KEYS = [
  ['MC', '7', '8', '9', '/', 'C'],
  ['MR', '4', '5', '6', '*', 'CE'],
  ['M+', '1', '2', '3', '-', 'sqrt'],
  ['M-', '0', '.', '+/-', '+', '='],
];
const KW = 30, KH = 16, GAP = 6, DISP = 18;
const WIDTH = KEYS[0].length * KW + (KEYS[0].length - 1) * GAP;
const HEIGHT = DISP + 10 + KEYS.length * KH + (KEYS.length - 1) * GAP;
const KEYMAP = { Enter: '=', '=': '=', Escape: 'C', Delete: 'CE', '@': 'sqrt', F9: '+/-', ',': '.', x: '*', X: '*' };

function fmt(n) {
  if (!Number.isFinite(n)) return null;
  let s = String(Number(n.toPrecision(12)));
  if (s.replace(/[-.]/g, '').length > 13) s = n.toExponential(6);
  return s;
}

export class Calculator {
  constructor() {
    Object.assign(this, { title: 'Calculator', icon: 'CALC', mem: 0, pressed: null });
    this.clear();
    this.menus = [{
      label: 'Edit', items: () => [
        { label: 'Copy', action: () => this.wm.setClip(this.onCopy()) },
        { label: 'Paste', disabled: !this.wm.clip, action: () => this.onPaste(this.wm.clip) },
      ],
    }];
  }
  clear() { Object.assign(this, { acc: null, op: null, cur: '0', fresh: true, err: false }); }
  show(n) {
    const s = fmt(n);
    if (s === null) { this.cur = 'Error'; this.err = true; } else this.cur = s;
    this.fresh = true;
  }
  apply(a, op, b) { return { '+': a + b, '-': a - b, '*': a * b, '/': b === 0 ? NaN : a / b }[op]; }
  get value() { return Number(this.cur) || 0; }

  press(k) {
    if (this.err && k !== 'C' && k !== 'CE') return;
    if (/^[0-9.]$/.test(k)) {
      if (this.fresh) { this.cur = k === '.' ? '0.' : k; this.fresh = false; return; }
      if (k === '.' && this.cur.includes('.')) return;
      if (this.cur.replace(/[-.]/g, '').length >= 13) return;
      this.cur = this.cur === '0' && k !== '.' ? k : this.cur + k;
      return;
    }
    switch (k) {
      case '+': case '-': case '*': case '/':
        if (this.op && !this.fresh) { this.acc = this.apply(this.acc, this.op, this.value); this.show(this.acc); }
        else if (!this.op) this.acc = this.value;
        this.op = k; this.fresh = true; break;
      case '=':
        if (this.op) { this.acc = this.apply(this.acc, this.op, this.value); this.show(this.acc); this.op = null; }
        else this.fresh = true;
        break;
      case '%': this.show(this.op ? (this.acc * this.value) / 100 : this.value / 100); break;
      case 'sqrt': this.show(this.value < 0 ? NaN : Math.sqrt(this.value)); break;
      case '+/-':
        if (this.cur !== '0') this.cur = this.cur.startsWith('-') ? this.cur.slice(1) : `-${this.cur}`;
        break;
      case 'C': this.clear(); break;
      case 'CE': this.cur = '0'; this.fresh = true; this.err = false; break;
      case 'Backspace': if (!this.fresh) this.cur = this.cur.slice(0, -1).replace(/^-?$/, '0'); break;
      case 'MC': this.mem = 0; break;
      case 'MR': this.show(this.mem); break;
      case 'M+': this.mem += this.value; this.fresh = true; break;
      case 'M-': this.mem -= this.value; this.fresh = true; break;
    }
  }

  onCopy() { return this.err ? '' : this.cur; }
  onPaste(text) {
    const n = Number(String(text).replace(/[, ]/g, ''));
    if (Number.isFinite(n)) { this.show(n); this.fresh = false; }
  }

  // ---- drawing and input ---------------------------------------------------
  origin(r) { return { x: r.x + Math.max(4, (r.w - WIDTH) >> 1), y: r.y + Math.max(4, (r.h - HEIGHT) >> 1) }; }
  keyPoint(k) {
    const o = this.origin({ ...this.r, x: 0, y: 0 }), j = KEYS.findIndex(row => row.includes(k)), i = KEYS[j].indexOf(k);
    return [o.x + i * (KW + GAP) + (KW >> 1), o.y + DISP + 10 + j * (KH + GAP) + (KH >> 1)];
  }
  keyAt(x, y) {
    for (let j = 0; j < KEYS.length; j++) for (let i = 0; i < KEYS[j].length; i++) {
      const kx = i * (KW + GAP), ky = DISP + 10 + j * (KH + GAP);
      if (x >= kx && x < kx + KW && y >= ky && y < ky + KH) return KEYS[j][i];
    }
    return null;
  }
  draw(g, r) {
    g.dither(r.x, r.y, r.w, r.h);
    const o = this.origin(r);
    this.o = { x: o.x - r.x, y: o.y - r.y };
    g.fill(o.x, o.y, WIDTH, DISP, 'w'); g.rect(o.x, o.y, WIDTH, DISP);
    g.text(this.cur, o.x + WIDTH - 6 - tw(this.cur), o.y + 3);
    if (this.mem) g.text('M', o.x + 5, o.y + 3);
    KEYS.forEach((row, j) => row.forEach((k, i) => {
      const kx = o.x + i * (KW + GAP), ky = o.y + DISP + 10 + j * (KH + GAP), down = this.pressed === k;
      g.fill(kx + 1, ky + 1, KW - 2, KH - 2, down ? 'k' : 'w');
      g.round(kx, ky, KW, KH);
      g.text(k, kx + ((KW - tw(k)) >> 1), ky + ((KH - LINE) >> 1) + 1, down ? 'w' : 'k');
    }));
  }
  onMouse(type, x, y) {
    if (!this.o) return;
    const k = this.keyAt(x - this.o.x, y - this.o.y);
    if (type === 'down') this.pressed = k;
    else if (type === 'drag' && this.pressed && k !== this.pressed) this.pressed = null;
    else if (type === 'up') { if (k && k === this.pressed) this.press(k); this.pressed = null; }
  }
  onKey(e) {
    const k = KEYMAP[e.key] ?? e.key;
    if (/^[0-9.]$/.test(k) || ['+', '-', '*', '/', '%', '=', 'C', 'CE', 'sqrt', '+/-', 'Backspace'].includes(k)) {
      this.press(k); return true;
    }
    return false;
  }
}
