// Calendar — a day view of hourly appointments and a month view, saved as .CAL files.
import { tw } from '../gfx.js';
import { LINE } from '../font.js';
import { vscroll, scrollMouse, SB } from '../ui.js';
import { TextEdit } from '../textedit.js';
import { Doc } from '../doc.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HEAD = 18, LABEL = 9 * 6; // "12:00 PM " is nine characters
const pad = n => String(n).padStart(2, '0');
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hourLabel = h => `${String(h % 12 || 12).padStart(2)}:00 ${h < 12 ? 'AM' : 'PM'}`;
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const daysIn = d => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
const LEFT = ['...#', '..##', '.###', '####', '.###', '..##', '...#'];
const RIGHT = LEFT.map(r => [...r].reverse().join(''));

export class Calendar extends Doc {
  constructor(path) {
    super('Calendar', 'CAL');
    Object.assign(this, { icon: 'CAL', caret: true, data: {}, day: today(), view: 'day', slot: 9, top: 7, rows: 10 });
    this.ed = new TextEdit('', { single: true, max: 60 });
    if (path) this.tryLoad(path);
    this.sync();
    const view = v => () => { this.view = v; };
    this.menus = [
      this.fileMenu(),
      {
        label: 'Edit', items: () => [
          { label: 'Cut', disabled: !this.ed.hasSel(), action: () => this.wm.setClip(this.onCut()) },
          { label: 'Copy', disabled: !this.ed.hasSel(), action: () => this.wm.setClip(this.onCopy()) },
          { label: 'Paste', disabled: !this.wm.clip, action: () => this.onPaste(this.wm.clip) },
          { label: 'Clear Day', action: () => { delete this.data[dayKey(this.day)]; this.dirty = true; this.sync(); } },
        ],
      },
      {
        label: 'View', items: () => [
          { label: 'Day', checked: this.view === 'day', action: view('day') },
          { label: 'Month', checked: this.view === 'month', action: view('month') },
        ],
      },
      {
        label: 'Show', items: [
          { label: 'Today', action: () => this.go(today()) },
          { label: 'Previous', key: 'PgUp', action: () => this.step(-1) },
          { label: 'Next', key: 'PgDn', action: () => this.step(1) },
          { label: 'Date...', action: () => this.dateDialog() },
        ],
      },
    ];
  }
  get title() { return `${this.kind} - ${this.name}`; }

  // ---- data ------------------------------------------------------------------
  serialize() { return JSON.stringify(this.data); }
  deserialize(text) {
    const d = JSON.parse(text);
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new SyntaxError('not a calendar');
    this.data = d;
    // Open on the first day that has appointments when today has none.
    const keys = Object.keys(d).sort();
    if (keys.length && !d[dayKey(this.day)]) { const [y, m, dd] = keys[0].split('-').map(Number); this.day = new Date(y, m - 1, dd); }
    this.sync();
  }
  reset() { this.data = {}; this.day = today(); this.sync(); }
  text(h = this.slot) { return this.data[dayKey(this.day)]?.[h] ?? ''; }
  // Store what the editor holds into the selected slot.
  store() {
    const k = dayKey(this.day), v = this.ed.text.trim() ? this.ed.text : '';
    if (v === this.text()) return;
    if (v) (this.data[k] ||= {})[this.slot] = v;
    else if (this.data[k]) { delete this.data[k][this.slot]; if (!Object.keys(this.data[k]).length) delete this.data[k]; }
    this.dirty = true;
  }
  sync() { this.ed.set(this.text()); this.ed.moveTo(this.ed.text.length); }
  select(h) {
    this.slot = Math.max(0, Math.min(23, h)); this.sync();
    if (this.slot < this.top) this.top = this.slot;
    if (this.slot >= this.top + this.rows) this.top = this.slot - this.rows + 1;
  }
  go(d) { this.day = new Date(d); this.day.setHours(0, 0, 0, 0); this.sync(); }
  addDays(n) { const d = new Date(this.day); d.setDate(d.getDate() + n); this.go(d); }
  addMonths(n) {
    const d = new Date(this.day), keep = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(keep, daysIn(d)));
    this.go(d);
  }
  step(n) { if (this.view === 'day') this.addDays(n); else this.addMonths(n); }
  dateDialog() {
    this.wm.dialog({
      lines: ['Show date (MM-DD-YYYY):'], field: { value: `${pad(this.day.getMonth() + 1)}-${pad(this.day.getDate())}-${this.day.getFullYear()}`, width: 12 },
      onClose: (b, v) => {
        if (b !== 0) return;
        const m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/.exec(v || '');
        let y = m ? Number(m[3]) : 0; if (y < 100) y += 1900;
        const d = m && new Date(y, m[1] - 1, m[2]);
        if (!d || d.getMonth() !== m[1] - 1) return this.wm.alert(['That is not a valid date.']);
        this.go(d);
      },
    });
  }

  // ---- clipboard ---------------------------------------------------------------
  edit(fn) { fn(); this.store(); }
  onCopy() { return this.ed.selected(); }
  onCut() { const t = this.ed.selected(); if (t) this.edit(() => this.ed.replace('', 'del')); return t; }
  onPaste(text) { if (this.view === 'day') this.edit(() => this.ed.replace(text, 'paste')); }

  // ---- drawing -----------------------------------------------------------------
  header(g, r, label) {
    g.bitmap(LEFT, r.x + 6, r.y + 4, { '#': 'k' }); g.rect(r.x + 3, r.y + 2, 11, 13);
    g.bitmap(RIGHT, r.x + 20, r.y + 4, { '#': 'k' }); g.rect(r.x + 17, r.y + 2, 11, 13);
    g.text(label, r.x + 36, r.y + 2);
    g.hline(r.x, r.y + HEAD - 1, r.w);
  }
  draw(g, r, active) {
    this.r = r;
    g.fill(r.x, r.y, r.w, r.h, 'w');
    const d = this.day;
    if (this.view === 'month') return this.drawMonth(g, r);
    this.header(g, r, `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`);
    const L = { x: r.x, y: r.y + HEAD, w: r.w, h: r.h - HEAD };
    this.rows = Math.max(1, Math.floor((L.h - 2) / LINE));
    this.max = Math.max(0, 24 - this.rows);
    this.top = Math.max(0, Math.min(this.top, this.max));
    for (let i = 0; i < this.rows && this.top + i < 24; i++) {
      const h = this.top + i, y = L.y + 1 + i * LINE, x = r.x + 4;
      if (h === this.slot) {
        g.fill(x - 2, y, LABEL - 2, LINE, 'k'); g.text(hourLabel(h), x, y, 'w');
        g.clip(x + LABEL, y, L.w - LABEL - SB - 8, LINE, () => this.ed.draw(g, x + LABEL, y, L.w - LABEL - SB - 8, LINE, { active, caretOn: this.wm.blinkOn !== false }));
      } else {
        g.text(hourLabel(h), x, y);
        g.text(this.text(h), x + LABEL, y);
      }
    }
    this.sb = vscroll(g, L, this.top, this.max);
  }
  drawMonth(g, r) {
    const d = this.day, first = new Date(d.getFullYear(), d.getMonth(), 1).getDay(), n = daysIn(d);
    this.header(g, r, `${MONTHS[d.getMonth()]} ${d.getFullYear()}`);
    const cw = Math.floor((r.w - 8) / 7), ch = Math.max(LINE, Math.floor((r.h - HEAD - LINE - 6) / 6));
    const gx = r.x + 4, gy = r.y + HEAD + LINE + 2, t = today();
    'SMTWTFS'.split('').forEach((c, i) => g.text(c, gx + i * cw + ((cw - 6) >> 1), r.y + HEAD + 1));
    this.cells = { gx: gx - r.x, gy: gy - r.y, cw, ch, first };
    for (let day = 1; day <= n; day++) {
      const i = first + day - 1, cx = gx + (i % 7) * cw, cy = gy + Math.floor(i / 7) * ch;
      const here = new Date(d.getFullYear(), d.getMonth(), day);
      g.rect(cx, cy, cw + 1, ch + 1);
      const sel = day === d.getDate();
      if (sel) g.fill(cx + 1, cy + 1, cw - 1, ch - 1, 'k');
      g.text(String(day), cx + 3, cy + 1, sel ? 'w' : 'k');
      if (+here === +t) g.rect(cx + 2, cy + 2, cw - 3, ch - 3, sel ? 'w' : 'k');
      if (this.data[dayKey(here)] && ch > LINE + 3) g.fill(cx + cw - 7, cy + ch - 6, 4, 4, sel ? 'w' : 'k');
    }
  }

  // ---- input -----------------------------------------------------------------
  onMouse(type, x, y, { dbl, shift } = {}) {
    if (type === 'down' && y < HEAD) {
      if (x >= 3 && x < 14) this.step(-1); else if (x >= 17 && x < 28) this.step(1);
      return;
    }
    if (this.view === 'month') {
      if (type !== 'down' || !this.cells) return;
      const c = this.cells, col = Math.floor((x - c.gx) / c.cw), row = Math.floor((y - c.gy) / c.ch), day = row * 7 + col - c.first + 1;
      if (col < 0 || col > 6 || row < 0 || day < 1 || day > daysIn(this.day)) return;
      this.go(new Date(this.day.getFullYear(), this.day.getMonth(), day));
      if (dbl) this.view = 'day';
      return;
    }
    const top = scrollMouse(this, type, x, y - HEAD, this.top, this.max ?? 0, this.rows);
    if (top != null) { this.top = top; return; }
    if (type === 'down') {
      const h = this.top + Math.floor((y - HEAD - 1) / LINE);
      if (h < 0 || h > 23) return;
      if (h !== this.slot) this.select(h);
      const i = this.ed.hit(x - 4 - LABEL, 0);
      if (dbl) this.ed.selectWord(i); else this.ed.moveTo(i, shift);
      this.selecting = true;
    } else if (type === 'drag' && this.selecting) this.ed.moveTo(this.ed.hit(x - 4 - LABEL, 0), true);
    else if (type === 'up') this.selecting = false;
  }
  onWheel(dir) { if (this.view === 'day') this.top = Math.max(0, Math.min(this.max ?? 0, this.top + dir * 2)); }
  onShortcut(e) {
    const k = e.key.toLowerCase();
    if (k === 's') { this.save(); return true; }
    if (k === 'a' && this.view === 'day') { this.ed.selectAll(); return true; }
    if (k === 'z' && this.view === 'day') { this.edit(() => this.ed.undo()); return true; }
    return false;
  }
  onKey(e) {
    const k = e.key;
    if (k === 'PageUp' || k === 'PageDown') { this.step(k === 'PageUp' ? -1 : 1); return true; }
    if (this.view === 'month') {
      const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[k];
      if (move) { this.addDays(move); return true; }
      if (k === 'Enter') { this.view = 'day'; return true; }
      if (k === 'Home') { this.go(today()); return true; }
      return false;
    }
    if (k === 'ArrowUp' || k === 'ArrowDown') { this.select(this.slot + (k === 'ArrowUp' ? -1 : 1)); return true; }
    if (k === 'Enter') { this.select(this.slot + 1); return true; }
    if (k === 'Tab') return false;
    let used = false;
    this.edit(() => { used = this.ed.key(e, 1); });
    return used;
  }
}
