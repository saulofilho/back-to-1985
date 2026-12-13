// Boot: build the screen, wire mouse and keyboard, and redraw only when something changed.
import { Gfx, W, H } from './gfx.js';
import { WM } from './wm.js';
import { Executive } from './apps/executive.js';
import { Clock } from './apps/clock.js';
import { Reader } from './apps/reader.js';
import { fs } from './fs.js';

const cv = document.getElementById('screen');
const g = new Gfx(cv);
let wm;

function boot() {
  wm = new WM(g, boot);
  const exec = wm.open(new Executive());
  wm.open(new Reader('README.TXT', fs.read('A:\\README.TXT')));
  wm.open(new Clock());
  wm.focus(exec);
  window.wm = wm; // handy from the console
}
boot();

// Integer scaling only: 1×, 2×, 3×… whatever fits.
function fit() {
  const s = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H)));
  cv.style.width = `${W * s}px`; cv.style.height = `${H * s}px`;
}
addEventListener('resize', fit); fit();

const pos = e => {
  const r = cv.getBoundingClientRect();
  return [Math.floor((e.clientX - r.left) * W / r.width), Math.floor((e.clientY - r.top) * H / r.height)];
};
cv.addEventListener('pointerdown', e => {
  cv.focus(); cv.setPointerCapture(e.pointerId);
  const [x, y] = pos(e); wm.move(x, y); wm.down(x, y); e.preventDefault();
});
cv.addEventListener('pointermove', e => wm.move(...pos(e)));
cv.addEventListener('pointerup', e => wm.up(...pos(e)));
cv.addEventListener('pointerleave', () => { wm.mouse.in = false; wm.dirty = true; });
cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = pos(e); wm.wheel(x, y, Math.sign(e.deltaY)); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());

// Alt pressed and released on its own opens the menu bar, as in 1985.
let altAlone = false;
addEventListener('keydown', e => {
  if (e.key === 'Alt') { altAlone = true; e.preventDefault(); return; }
  altAlone = false;
  if (e.metaKey || e.ctrlKey) return;
  if (wm.key(e)) e.preventDefault();
});
addEventListener('keyup', e => { if (e.key === 'Alt' && altAlone) { altAlone = false; wm.altMenu(); } });

setInterval(() => wm.tick(), 200);
(function loop() { if (wm.dirty) wm.draw(); requestAnimationFrame(loop); })();
