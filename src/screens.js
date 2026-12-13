// Full-screen EGA moments: the boot screen and the credits. The desktop itself
// stays black and white; colour belongs to these screens and the Tour only.
import { W, H, tw } from './gfx.js';

// Our own 6 × 7 glyphs with 2-px stems, for the wordmark. Not taken from any font.
const G = {
  B: ['111110', '110011', '110011', '111110', '110011', '110011', '111110'],
  A: ['011110', '110011', '110011', '111111', '110011', '110011', '110011'],
  C: ['011111', '110000', '110000', '110000', '110000', '110000', '011111'],
  K: ['110011', '110110', '111100', '111000', '111100', '110110', '110011'],
  T: ['111111', '001100', '001100', '001100', '001100', '001100', '001100'],
  O: ['011110', '110011', '110011', '110011', '110011', '110011', '011110'],
  1: ['001100', '011100', '111100', '001100', '001100', '001100', '111111'],
  9: ['011110', '110011', '110011', '011111', '000011', '000110', '011100'],
  8: ['011110', '110011', '110011', '011110', '110011', '110011', '011110'],
  5: ['111111', '110000', '111110', '000011', '000011', '110011', '011110'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
};
export const VERSION = '1.0';
const WORD = 'BACK TO 1985';
export const wordWidth = px => ([...WORD].reduce((a, c) => a + G[c][0].length + 1, 0) - 1 + 1) * px;

// The wordmark: yellow with a light-blue shadow. reveal (0–1) wipes it in from the left.
export function wordmark(g, x, y, px, reveal = 1) {
  const limit = x + wordWidth(px) * reveal;
  for (const [ox, col] of [[1, 'lblue'], [0, 'yellow']]) {
    let cx = 0;
    for (const c of WORD) {
      G[c].forEach((row, j) => [...row].forEach((b, i) => {
        const X = x + (cx + i + ox) * px;
        if (b === '1' && X < limit) g.fill(X, y + (j + ox) * px, px, px, col);
      }));
      cx += G[c][0].length + 1;
    }
  }
}
const center = (g, s, y, col, scale = 1) => g.text(s, (W - tw(s) * scale) >> 1, y, col, scale);
// The sunset band: EGA stripes thinning towards the horizon.
export function band(g, y) {
  [['lmagenta', 6], ['magenta', 5], ['lred', 4], ['yellow', 3], ['lcyan', 2], ['cyan', 1]].reduce((yy, [c, h]) => {
    g.fill(0, yy, W, h, c);
    return yy + h + 2;
  }, y);
}

export class Boot {
  constructor(done) {
    Object.assign(this, { full: true, done, t0: performance.now() });
    this.quick = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
  get t() { return performance.now() - this.t0 + (this.quick ? 1800 : 0); }
  tick() { if (this.t > 9000) this.finish(); return true; }
  finish() { if (!this.over) { this.over = true; this.done(); } }
  key() { this.finish(); }
  down() { this.finish(); }
  draw(g) {
    const t = this.t;
    if (t < 1800) {
      g.fill(0, 0, W, H, 'k');
      const kb = Math.min(640, Math.floor(t / 900 * 640 / 16) * 16);
      g.text(`Memory test: ${String(kb).padStart(3)}K${kb === 640 ? ' OK' : ''}`, 8, 8, 'gray');
      if (t > 1000) {
        const cmd = 'BT1985', n = Math.min(cmd.length, Math.floor((t - 1000) / 90));
        g.text(`C:\\>${cmd.slice(0, n)}${Math.floor(t / 250) % 2 ? '_' : ''}`, 8, 34, 'gray');
      }
      return;
    }
    const s = t - 1800, px = 6, ww = wordWidth(px);
    g.fill(0, 0, W, H, 'blue');
    wordmark(g, (W - ww) >> 1, 64, px, Math.min(1, s / 700));
    if (s > 700) band(g, 132);
    if (s > 1100) {
      center(g, 'Welcome to BT1985.EXE', 186, 'w');
      center(g, 'An ode to the windowing desktop of 1985', 206, 'gray');
      center(g, `Version ${VERSION}`, 226, 'lcyan');
    }
    if (s > 1800 && Math.floor(s / 500) % 2 === 0) center(g, 'Press any key or click to begin', 290, 'yellow');
  }
}

const CREDITS = [
  ['', 'mark'], ['', ''],
  ['An ode to the windowing desktop of 1985,', 'w'], ['built from scratch for the browser.', 'w'], ['', ''],
  ['THE SYSTEM', 'yellow'],
  ['Tiled windows and the Executive,', 'w'], ['Notepad, Calculator, Calendar, Cardfile,', 'w'], ['Clock, Paint, Write, Reversi and the Tour.', 'w'], ['', ''],
  ['MADE FOR THIS PROJECT', 'yellow'],
  ['The type, the icons and the pointer,', 'w'], ['the patterns, the tune and every word.', 'w'], ['', ''],
  ['INSPIRED BY', 'yellow'],
  ['The Windows 1.0 Features Demo (1985).', 'w'], ['', ''],
  ['Windows is a trademark of Microsoft.', 'gray'], ['This project is not affiliated with Microsoft.', 'gray'], ['', ''],
  ['github.com/saulofilho/back-to-1985', 'lcyan'], ['', ''], ['', ''],
  ['Thank you for visiting 1985.', 'yellow'],
];
const ROW = 18;

export class Credits {
  constructor(done) { Object.assign(this, { full: true, done, t0: performance.now() }); }
  get y() { const s = (performance.now() - this.t0) / 1000; return Math.round(H - s * 24); }
  tick() { return true; }
  finish() { if (!this.over) { this.over = true; this.done(); } }
  key() { this.finish(); }
  down() { this.finish(); }
  get rest() { return Math.min(40, H - 80 - (CREDITS.length - 1) * ROW); } // where the roll stops
  draw(g) {
    g.fill(0, 0, W, H, 'blue');
    const y0 = Math.max(this.y, this.rest);
    CREDITS.forEach(([s, col], i) => {
      const y = y0 + i * ROW;
      if (y < -40 || y > H - 36) return; // lines vanish above the stripes
      if (col === 'mark') wordmark(g, (W - wordWidth(3)) >> 1, y, 3);
      else if (s) center(g, s, y, col);
    });
    band(g, H - 18);
    if (y0 === this.rest && Math.floor(performance.now() / 500) % 2 === 0) center(g, 'Press any key', H - 44, 'gray');
  }
}
