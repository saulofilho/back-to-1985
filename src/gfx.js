// 1-bit drawing on a 640 × 350 canvas. Every primitive lands on whole pixels,
// in black or white only; grey is always a 50 % checker dither.
import { ADV, LINE, CHARS, rows } from './font.js';

export const W = 640, H = 350;
// Black and white run the desktop; the EGA colours appear only in the boot
// screen, the Tour and the credits.
export const COL = {
  k: '#000', w: '#fff',
  blue: '#0000AA', green: '#00AA00', cyan: '#00AAAA', red: '#AA0000', magenta: '#AA00AA', brown: '#AA5500', gray: '#AAAAAA',
  dgray: '#555555', lblue: '#5555FF', lgreen: '#55FF55', lcyan: '#55FFFF', lred: '#FF5555', lmagenta: '#FF55FF', yellow: '#FFFF55',
};
export const tw = s => [...s].length * ADV;

function atlas(color) {
  const c = document.createElement('canvas');
  c.width = CHARS.length * ADV; c.height = LINE;
  const g = c.getContext('2d');
  g.fillStyle = color;
  CHARS.forEach((ch, i) => rows(ch).forEach((r, y) => {
    for (let x = 0; x < r.length; x++) if (r[x] === '#') g.fillRect(i * ADV + x, y + 1, 1, 1);
  }));
  return c;
}

// Arrow pointer, drawn for this project: '#' black outline, 'o' white fill.
const CURSOR = [
  '#', '##', '#o#', '#oo#', '#ooo#', '#oooo#', '#ooooo#', '#oooooo#', '#ooooooo#',
  '#oooooooo#', '#ooooo####', '#oo#oo#', '#o# #oo#', '##  #oo#', '#    #oo#', '      ##',
];

export class Gfx {
  constructor(canvas) {
    canvas.width = W; canvas.height = H;
    this.g = canvas.getContext('2d');
    this.g.imageSmoothingEnabled = false;
    this.font = { k: atlas('#000'), w: atlas('#fff') };
    this.idx = new Map(CHARS.map((c, i) => [c, i]));
    this.patK = this.pattern('#000');
    this.patW = this.pattern('#fff');
  }
  pattern(color) {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    const g = c.getContext('2d'); g.fillStyle = color;
    g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1);
    return this.g.createPattern(c, 'repeat');
  }
  fill(x, y, w, h, col = 'k') { this.g.fillStyle = COL[col] ?? col; this.g.fillRect(x, y, w, h); }
  hline(x, y, w, col = 'k') { this.fill(x, y, w, 1, col); }
  vline(x, y, h, col = 'k') { this.fill(x, y, 1, h, col); }
  rect(x, y, w, h, col = 'k') {
    this.hline(x, y, w, col); this.hline(x, y + h - 1, w, col);
    this.vline(x, y, h, col); this.vline(x + w - 1, y, h, col);
  }
  dither(x, y, w, h) { this.fill(x, y, w, h, 'w'); this.g.fillStyle = this.patK; this.g.fillRect(x, y, w, h); }
  // Knock out half of whatever is already there: disabled menu items, grey text.
  gray(x, y, w, h) { this.g.fillStyle = this.patW; this.g.fillRect(x, y, w, h); }
  // Rounded button outline (one pixel cut from each corner).
  round(x, y, w, h, col = 'k') {
    this.hline(x + 2, y, w - 4, col); this.hline(x + 2, y + h - 1, w - 4, col);
    this.vline(x, y + 2, h - 4, col); this.vline(x + w - 1, y + 2, h - 4, col);
    for (const [px, py] of [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]]) this.fill(px, py, 1, 1, col);
  }
  // bold = the 1985 trick: strike each glyph twice, one pixel apart.
  text(s, x, y, col = 'k', scale = 1, bold = false) {
    const a = this.font[col] ??= atlas(COL[col] ?? col), q = this.idx.get('?');
    for (const ch of s) {
      const i = this.idx.get(ch) ?? q;
      this.g.drawImage(a, i * ADV, 0, ADV, LINE, x, y, ADV * scale, LINE * scale);
      if (bold) this.g.drawImage(a, i * ADV, 0, ADV, LINE, x + scale, y, ADV * scale, LINE * scale);
      x += ADV * scale;
    }
  }
  // Styled text for Write: bold strikes twice; italic slides the top rows right;
  // underline sits on the last row of the cell.
  styled(s, x, y, { col = 'k', scale = 1, bold = false, italic = false, under = false } = {}) {
    if (!italic) this.text(s, x, y, col, scale, bold);
    else {
      const a = this.font[col], q = this.idx.get('?');
      let cx = x;
      for (const ch of s) {
        const i = this.idx.get(ch) ?? q;
        for (const [y0, y1, dx] of [[0, 4, 2], [4, 8, 1], [8, LINE, 0]])
          for (const b of bold ? [0, scale] : [0])
            this.g.drawImage(a, i * ADV, y0, ADV, y1 - y0, cx + (dx + 0) * scale + b, y + y0 * scale, ADV * scale, (y1 - y0) * scale);
        cx += ADV * scale;
      }
    }
    if (under) this.fill(x, y + (LINE - 1) * scale, tw(s) * scale, scale, col);
  }
  line(x0, y0, x1, y1, col = 'k', b = 1) {
    [x0, y0, x1, y1] = [x0, y0, x1, y1].map(Math.round);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, o = b >> 1;
    let e = dx + dy;
    this.g.fillStyle = COL[col] ?? col;
    for (;;) {
      this.g.fillRect(x0 - o, y0 - o, b, b);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  // Swap black and white inside a box (selections).
  invert(x, y, w, h) {
    const g = this.g; g.save(); g.globalCompositeOperation = 'difference';
    g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.restore();
  }
  bitmap(lines, x, y, map = { '#': 'k', o: 'w' }) {
    lines.forEach((r, j) => [...r].forEach((c, i) => { if (map[c]) this.fill(x + i, y + j, 1, 1, map[c]); }));
  }
  cursor(x, y) { this.bitmap(CURSOR, x, y); }
  clip(x, y, w, h, fn) {
    const g = this.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    try { fn(); } finally { g.restore(); }
  }
}
