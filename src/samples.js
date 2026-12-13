// Sample pictures for drive A:, drawn with the same raster operations Paint uses.
import { Bitmap, patBit } from './bitmap.js';

const PW = 576, PH = 256;
const ink = p => (x, y) => patBit(p, x, y);

// The sales pie chart, as drawn by hand in Paint during Phase 4.
export function chart() {
  const b = new Bitmap(PW, PH), cx = 150, cy = 128, R = 100, rad = d => d * Math.PI / 180;
  b.ellipse(cx - R, cy - R, cx + R, cy + R, 2);
  for (const d of [-90, 36, 144, 216]) b.line(cx, cy, Math.round(cx + Math.cos(rad(d)) * (R - 2)), Math.round(cy + Math.sin(rad(d)) * (R - 2)), 2, () => 1);
  const pats = [2, 9, 12, 1], names = ['North 35%', 'South 30%', 'East 20%', 'West 15%'];
  [-27, 90, 180, 243].forEach((d, i) => b.flood(Math.round(cx + Math.cos(rad(d)) * R * 0.6), Math.round(cy + Math.sin(rad(d)) * R * 0.6), ink(pats[i])));
  names.forEach((n, i) => {
    b.rect(300, 80 + i * 30, 322, 98 + i * 30, 2, ink(pats[i]));
    b.text(n, 332, 89 + i * 30 - 6, { bold: true });
  });
  b.text('SALES BY REGION', 300, 34 - 13, { bold: true, scale: 2 });
  b.text('Fiscal year 1985', 300, 210 - 6, { italic: true });
  return `BT1985 PAINT\n${PW} ${PH}\n${b.pack()}`;
}
