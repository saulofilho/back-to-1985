// Clock: analog or digital, and a live face on its icon when minimized.
import { tw } from '../gfx.js';
import { LINE } from '../font.js';

export class Clock {
  constructor() {
    this.title = 'Clock'; this.icon = 'CLK'; this.mode = 'analog'; this.last = -1;
    const set = m => () => { this.mode = m; this.wm.dirty = true; };
    this.menus = [{
      label: 'Settings',
      items: () => [
        { label: 'Analog', checked: this.mode === 'analog', action: set('analog') },
        { label: 'Digital', checked: this.mode === 'digital', action: set('digital') },
      ],
    }];
  }
  tick() { const s = Math.floor(Date.now() / 1000); if (s === this.last) return false; this.last = s; return true; }
  draw(g, r) {
    g.fill(r.x, r.y, r.w, r.h, 'w');
    const d = new Date();
    if (this.mode === 'digital') {
      const t = d.toLocaleTimeString('en-US', { hour12: true });
      const s = Math.max(1, Math.min(4, Math.floor((r.w - 16) / tw(t)), Math.floor((r.h - 20) / (LINE * 1.6))));
      g.text(t, r.x + ((r.w - tw(t) * s) >> 1), r.y + ((r.h - LINE * s) >> 1) - 6, 'k', s);
      const day = d.toDateString();
      g.text(day, r.x + ((r.w - tw(day)) >> 1), r.y + ((r.h + LINE * s) >> 1) - 2);
    } else {
      this.face(g, r.x + (r.w >> 1), r.y + (r.h >> 1), Math.max(6, (Math.min(r.w, r.h) >> 1) - 8), d, true);
    }
  }
  face(g, cx, cy, R, d, full) {
    for (let i = 0; i < 60; i++) {
      const a = i * Math.PI / 30, x = Math.round(cx + Math.sin(a) * R), y = Math.round(cy - Math.cos(a) * R);
      if (!full) { if (i % 15 === 0) g.fill(x, y, 1, 1); continue; }
      if (i % 15 === 0) g.fill(x - 2, y - 2, 5, 5);
      else if (i % 5 === 0) g.fill(x - 1, y - 1, 3, 3);
      else if (R > 50) g.fill(x, y, 1, 1);
    }
    const H = (d.getHours() % 12 + d.getMinutes() / 60) * Math.PI / 6;
    const M = (d.getMinutes() + d.getSeconds() / 60) * Math.PI / 30;
    const S = d.getSeconds() * Math.PI / 30;
    const hand = (a, len, b) => g.line(cx, cy, cx + Math.sin(a) * len, cy - Math.cos(a) * len, 'k', b);
    hand(H, R * 0.5, full ? 3 : 1);
    hand(M, R * 0.8, full ? 2 : 1);
    if (full) hand(S, R * 0.9, 1);
  }
  drawIcon(g, x, y, w, h) { this.face(g, x + (w >> 1), y + (h >> 1), (h >> 1) - 3, new Date(), false); }
}
