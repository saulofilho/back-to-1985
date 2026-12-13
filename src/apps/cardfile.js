// Cardfile — a stack of index cards, sorted by their index line, saved as .CRD files.
// The front card is editable; the cards behind it show their index lines and can be
// clicked to bring them to the front.
import { LINE } from '../font.js';
import { TextEdit } from '../textedit.js';
import { Doc } from '../doc.js';

const COLS = 40, BODY = 11, STEP = 14;
const blank = () => ({ title: '', body: '' });

export class Cardfile extends Doc {
  constructor(path) {
    super('Cardfile', 'CRD');
    Object.assign(this, { icon: 'CARD', caret: true, cards: [blank()], i: 0, needle: '' });
    this.ed = new TextEdit('', { max: COLS * BODY });
    if (path) this.tryLoad(path);
    this.sync();
    this.menus = [
      this.fileMenu(),
      {
        label: 'Edit', items: () => [
          { label: 'Undo', disabled: !this.ed.undos.length, action: () => this.edit(() => this.ed.undo()) },
          '-',
          { label: 'Cut', disabled: !this.ed.hasSel(), action: () => this.wm.setClip(this.onCut()) },
          { label: 'Copy', disabled: !this.ed.hasSel(), action: () => this.wm.setClip(this.onCopy()) },
          { label: 'Paste', disabled: !this.wm.clip, action: () => this.onPaste(this.wm.clip) },
          '-',
          { label: 'Index...', key: 'F6', action: () => this.indexDialog() },
        ],
      },
      {
        label: 'Card', items: () => [
          { label: 'Add...', key: 'F7', action: () => this.addDialog() },
          { label: 'Delete...', action: () => this.deleteDialog() },
          { label: 'Duplicate', action: () => this.duplicate() },
          '-',
          { label: 'Next', key: 'PgDn', action: () => this.goto(this.i + 1) },
          { label: 'Previous', key: 'PgUp', action: () => this.goto(this.i - 1) },
        ],
      },
      {
        label: 'Search', items: () => [
          { label: 'Go To...', key: 'F4', action: () => this.gotoDialog() },
          { label: 'Find...', action: () => this.findDialog() },
          { label: 'Find Next', key: 'F3', disabled: !this.needle, action: () => this.findNext() },
        ],
      },
    ];
  }
  get card() { return this.cards[this.i]; }

  // ---- data ------------------------------------------------------------------
  serialize() { return JSON.stringify({ cards: this.cards }); }
  deserialize(text) {
    const d = JSON.parse(text);
    if (!Array.isArray(d?.cards)) throw new SyntaxError('not a cardfile');
    this.cards = d.cards.map(c => ({ title: String(c.title ?? ''), body: String(c.body ?? '') }));
    if (!this.cards.length) this.cards.push(blank());
    this.sort(); this.i = 0; this.sync();
  }
  reset() { this.cards = [blank()]; this.i = 0; this.sync(); }
  sync() { this.ed.set(this.card.body); }
  sort(keep) {
    this.cards.sort((a, b) => a.title.localeCompare(b.title));
    if (keep) this.i = this.cards.indexOf(keep);
  }
  goto(i) { const n = this.cards.length; this.i = ((i % n) + n) % n; this.sync(); }
  edit(fn) { fn(); this.ed.reveal(BODY); if (this.ed.text !== this.card.body) { this.card.body = this.ed.text; this.dirty = true; } }

  // ---- cards -------------------------------------------------------------------
  ask(lines, value, then) {
    this.wm.dialog({ lines, field: { value, upper: false, width: COLS }, onClose: (b, v) => { if (b === 0) then(v ?? ''); } });
  }
  addDialog() {
    this.ask(['Index line for the new card:'], '', v => {
      const c = { title: v, body: '' };
      // An untouched blank card is replaced instead of kept.
      if (this.cards.length === 1 && !this.card.title && !this.card.body) this.cards = [];
      this.cards.push(c); this.sort(c); this.sync(); this.dirty = true;
    });
  }
  indexDialog() {
    this.ask(['Index line:'], this.card.title, v => { const c = this.card; c.title = v; this.sort(c); this.dirty = true; });
  }
  deleteDialog() {
    this.wm.dialog({
      lines: [`Delete "${this.card.title || '(no index)'}"?`],
      onClose: b => {
        if (b !== 0) return;
        this.cards.splice(this.i, 1);
        if (!this.cards.length) this.cards.push(blank());
        this.goto(Math.min(this.i, this.cards.length - 1)); this.dirty = true;
      },
    });
  }
  duplicate() { const c = { ...this.card }; this.cards.push(c); this.sort(c); this.sync(); this.dirty = true; }
  gotoDialog() {
    this.ask(['Go to the card whose index has:'], '', v => {
      const n = v.toLowerCase(), i = this.cards.findIndex(c => c.title.toLowerCase().includes(n));
      if (i < 0) this.wm.alert([`Cannot find "${v}".`]); else this.goto(i);
    });
  }
  findDialog() { this.ask(['Find in the cards:'], this.needle, v => { if (v) { this.needle = v; this.findNext(); } }); }
  findNext() {
    const n = this.needle.toLowerCase(), N = this.cards.length;
    for (let k = 0; k <= N; k++) {
      const i = (this.i + k) % N, body = this.cards[i].body.toLowerCase();
      const from = k === 0 ? this.ed.sel()[1] : 0, at = body.indexOf(n, from);
      if (at >= 0 && (k > 0 || at >= from)) {
        if (i !== this.i) this.goto(i);
        this.ed.anchor = at; this.ed.caret = at + n.length;
        return;
      }
    }
    this.wm.alert([`Cannot find "${this.needle}".`]);
  }

  // ---- clipboard -------------------------------------------------------------
  onCopy() { return this.ed.selected(); }
  onCut() { const t = this.ed.selected(); if (t) this.edit(() => this.ed.replace('', 'del')); return t; }
  onPaste(text) { this.edit(() => this.ed.replace(text, 'paste')); }
  onShortcut(e) {
    const k = e.key.toLowerCase();
    if (k === 'a') { this.ed.selectAll(); return true; }
    if (k === 'z') { this.edit(() => this.ed.undo()); return true; }
    if (k === 's') { this.save(); return true; }
    return false;
  }

  // ---- drawing -----------------------------------------------------------------
  // Front card at the bottom left; the next cards climb up and to the right.
  geometry(r) {
    const cw = Math.min(r.w - 8, COLS * 6 + 10), ch = Math.min(r.h - 8, 16 + BODY * LINE + 6);
    const behind = Math.max(0, Math.min(this.cards.length - 1, Math.floor((r.h - ch - 8) / STEP), Math.floor((r.w - cw - 8) / STEP)));
    return { cw, ch, behind, fx: 4, fy: 4 + behind * STEP };
  }
  draw(g, r, active) {
    this.r = r;
    g.dither(r.x, r.y, r.w, r.h);
    const q = this.geometry(r), n = this.cards.length;
    this.hits = [];
    for (let j = q.behind; j >= 0; j--) {
      const c = this.cards[(this.i + j) % n], x = r.x + q.fx + j * STEP, y = r.y + q.fy - j * STEP;
      g.fill(x, y, q.cw, q.ch, 'w'); g.rect(x, y, q.cw, q.ch);
      g.text(c.title, x + 4, y + 1);
      g.hline(x, y + 14, q.cw); g.hline(x, y + 16, q.cw);
      if (j) this.hits.push({ x: x - r.x, y: y - r.y, w: q.cw, h: STEP, i: (this.i + j) % n });
    }
    const bx = r.x + q.fx + 4, by = r.y + q.fy + 18;
    this.body = { x: bx - r.x, y: by - r.y };
    g.clip(bx - 1, by, q.cw - 6, q.ch - 20, () => this.ed.draw(g, bx, by, COLS * 6, q.ch - 20, { active, caretOn: this.wm.blinkOn !== false }));
    const count = `${n} Card${n === 1 ? '' : 's'}`;
    if (q.cw + 14 + count.length * 6 < r.w - 4) {
      const cx = r.x + r.w - 6 - count.length * 6, cy = r.y + r.h - LINE - 4;
      g.fill(cx - 3, cy - 1, count.length * 6 + 5, LINE + 2, 'w'); g.rect(cx - 3, cy - 1, count.length * 6 + 5, LINE + 2);
      g.text(count, cx, cy);
    }
  }

  // ---- input -----------------------------------------------------------------
  onMouse(type, x, y, { dbl, shift } = {}) {
    if (type === 'down') {
      const h = this.hits?.find(t => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h);
      if (h) { this.goto(h.i); return; }
      const b = this.body;
      if (!b) return;
      if (y < b.y && y >= b.y - 18) { if (dbl) this.indexDialog(); return; }
      const i = this.ed.hit(x - b.x, y - b.y);
      if (dbl) this.ed.selectWord(i); else this.ed.moveTo(i, shift);
      this.selecting = true;
    } else if (type === 'drag' && this.selecting && this.body) this.ed.moveTo(this.ed.hit(x - this.body.x, y - this.body.y), true);
    else if (type === 'up') this.selecting = false;
  }
  onWheel(dir) { this.goto(this.i + dir); }
  onKey(e) {
    const k = e.key;
    if (k === 'PageDown' || k === 'PageUp') { this.goto(this.i + (k === 'PageDown' ? 1 : -1)); return true; }
    if (k === 'F3') { this.needle ? this.findNext() : this.findDialog(); return true; }
    if (k === 'F4') { this.gotoDialog(); return true; }
    if (k === 'F6') { this.indexDialog(); return true; }
    if (k === 'F7') { this.addDialog(); return true; }
    if (k === 'Tab') return false;
    let used = false;
    this.edit(() => { used = this.ed.key(e, BODY); });
    return used;
  }
}
