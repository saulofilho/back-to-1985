// Notepad — a plain-text editor with word wrap, find, and the clipboard.
import { LINE } from '../font.js';
import { vscroll, scrollMouse, SB } from '../ui.js';
import { TextEdit } from '../textedit.js';
import { Doc } from '../doc.js';

export class Notepad extends Doc {
  constructor(path) {
    super('Notepad', 'TXT');
    Object.assign(this, { icon: 'NOTE', caret: true, ed: new TextEdit(''), needle: '', rows: 10 });
    if (path) this.tryLoad(path);
    const sel = () => this.ed.hasSel();
    this.menus = [
      this.fileMenu(),
      {
        label: 'Edit', items: () => [
          { label: 'Undo', disabled: !this.ed.undos.length, action: () => this.change(() => this.ed.undo()) },
          '-',
          { label: 'Cut', disabled: !sel(), action: () => this.wm.setClip(this.onCut()) },
          { label: 'Copy', disabled: !sel(), action: () => this.wm.setClip(this.onCopy()) },
          { label: 'Paste', disabled: !this.wm.clip, action: () => this.onPaste(this.wm.clip) },
          { label: 'Delete', key: 'Del', disabled: !sel(), action: () => this.change(() => this.ed.replace('', 'del')) },
          '-',
          { label: 'Select All', action: () => this.ed.selectAll() },
          { label: 'Time/Date', key: 'F5', action: () => this.stamp() },
        ],
      },
      {
        label: 'Search', items: () => [
          { label: 'Find...', action: () => this.findDialog() },
          { label: 'Find Next', key: 'F3', disabled: !this.needle, action: () => this.findNext() },
        ],
      },
    ];
  }
  serialize() { return this.ed.text; }
  deserialize(text) { this.ed.set(text); }
  reset() { this.ed.set(''); }

  // Apply an edit and keep the caret in view; mark the file changed if the text changed.
  change(fn) {
    const before = this.ed.text;
    fn();
    if (this.ed.text !== before) this.dirty = true;
    this.ed.reveal(this.rows);
  }
  stamp() {
    const d = new Date();
    this.change(() => this.ed.replace(`${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} ${d.toLocaleDateString('en-US')}`, 'paste'));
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
    this.ed.reveal(this.rows);
  }

  // ---- clipboard -------------------------------------------------------------
  onCopy() { return this.ed.selected(); }
  onCut() { const t = this.ed.selected(); if (t) this.change(() => this.ed.replace('', 'del')); return t; }
  onPaste(text) { this.change(() => this.ed.replace(text, 'paste')); }
  onShortcut(e) {
    const k = e.key.toLowerCase();
    if (k === 'a') { this.ed.selectAll(); return true; }
    if (k === 'z') { this.change(() => this.ed.undo()); return true; }
    if (k === 's') { this.save(); return true; }
    if (k === 'f') { this.findDialog(); return true; }
    return false;
  }

  // ---- drawing and input -----------------------------------------------------
  box(r) { return { x: r.x + 4, y: r.y + 2, w: r.w - SB - 6, h: r.h - 4 }; }
  draw(g, r, active) {
    this.r = r;
    g.fill(r.x, r.y, r.w, r.h, 'w');
    const b = this.box(r), info = this.ed.draw(g, b.x, b.y, b.w, b.h, { active, caretOn: this.wm.blinkOn !== false });
    this.rows = info.rows;
    this.max = Math.max(0, info.lines - info.rows);
    this.sb = vscroll(g, r, this.ed.top, this.max);
  }
  onMouse(type, x, y, { dbl, shift } = {}) {
    const top = scrollMouse(this, type, x, y, this.ed.top, this.max ?? 0, this.rows);
    if (top != null) { this.ed.top = top; return; }
    const i = this.ed.hit(x - 4, y - 2);
    if (type === 'down') {
      if (dbl) this.ed.selectWord(i); else this.ed.moveTo(i, shift);
      this.selecting = !dbl;
    } else if (type === 'drag' && this.selecting) {
      this.ed.moveTo(i, true);
      if (y < 2) this.ed.top = Math.max(0, this.ed.top - 1);
      else if (y > this.r.h - 2) this.ed.top = Math.min(this.max, this.ed.top + 1);
    } else if (type === 'up') this.selecting = false;
  }
  onWheel(dir) { this.ed.top = Math.max(0, Math.min(this.max ?? 0, this.ed.top + dir * 3)); }
  onKey(e) {
    if (e.key === 'F3') { this.findNext(); return true; }
    if (e.key === 'F5') { this.stamp(); return true; }
    if (e.key === 'Tab') return false; // Tab still moves between windows
    let used = false;
    this.change(() => { used = this.ed.key(e, this.rows); });
    return used;
  }
}
