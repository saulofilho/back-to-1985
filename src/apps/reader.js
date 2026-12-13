// A read-only text window with word wrap and a working scroll bar. Opens .TXT, .BAT, .INI.
// Notepad (Phase 3) will grow from this.
import { LINE } from '../font.js';
import { vscroll, scrollHit, SB } from '../ui.js';

function wrap(text, cols) {
  const out = [];
  for (const para of text.split('\n')) {
    if (!para) { out.push(''); continue; }
    let line = '';
    for (const word of para.split(' ')) {
      if (line && line.length + 1 + word.length > cols) { out.push(line); line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out;
}

export class Reader {
  constructor(name, text) {
    this.title = name; this.icon = 'TXT'; this.text = text; this.top = 0;
    this.menus = [{ label: 'File', items: [{ label: 'Close', action: () => this.wm.close(this.win) }] }];
  }
  fit(r) {
    const cols = Math.max(8, Math.floor((r.w - SB - 8) / 6));
    if (cols !== this.cols) { this.cols = cols; this.lines = wrap(this.text, cols); }
    this.rows = Math.max(1, Math.floor((r.h - 4) / LINE));
    this.max = Math.max(0, this.lines.length - this.rows);
    this.top = Math.max(0, Math.min(this.top, this.max));
  }
  scroll(n) { this.top = Math.max(0, Math.min(this.max ?? 0, this.top + n)); }
  draw(g, r) {
    this.fit(r);
    g.fill(r.x, r.y, r.w, r.h, 'w');
    this.lines.slice(this.top, this.top + this.rows).forEach((l, i) => g.text(l, r.x + 4, r.y + 2 + i * LINE));
    this.sb = vscroll(g, r, this.top, this.max);
  }
  onMouse(type, x, y) {
    const sb = this.sb;
    if (type === 'down') {
      const part = scrollHit(sb, x, y);
      if (part === 'up') this.scroll(-1);
      else if (part === 'down') this.scroll(1);
      else if (part === 'pageup') this.scroll(-this.rows);
      else if (part === 'pagedown') this.scroll(this.rows);
      this.dragging = part === 'thumb' ? y - sb.thumb : null;
    } else if (type === 'drag' && this.dragging !== null && this.dragging !== undefined) {
      const t = (y - this.dragging - sb.top) / Math.max(1, sb.len - 13);
      this.top = Math.round(Math.max(0, Math.min(1, t)) * this.max);
    } else if (type === 'up') this.dragging = null;
  }
  onWheel(dir) { this.scroll(dir * 3); }
  onKey(e) {
    const k = { ArrowUp: -1, ArrowDown: 1, PageUp: -this.rows, PageDown: this.rows, Home: -1e9, End: 1e9 }[e.key];
    if (k === undefined) return false;
    this.scroll(k); return true;
  }
}
