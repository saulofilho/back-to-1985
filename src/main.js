// Boot: build the screen, wire mouse and keyboard, and redraw only when something changed.
import { Gfx, W, H } from './gfx.js';
import { WM } from './wm.js';
import { Executive } from './apps/executive.js';
import { Clock } from './apps/clock.js';
import { Notepad } from './apps/notepad.js';
import { Boot, Credits } from './screens.js';
import { startTour } from './tour.js';

const cv = document.getElementById('screen');
const g = new Gfx(cv);
let wm;

function boot(first = false) {
  wm = new WM(g, () => boot());
  const exec = wm.open(new Executive());
  wm.open(new Notepad('A:\\README.TXT'));
  wm.open(new Clock());
  wm.focus(exec);
  wm.credits = () => wm.setLayer(new Credits(() => wm.setLayer(null)));
  if (first && !new URLSearchParams(location.search).has('noboot')) wm.setLayer(new Boot(() => wm.setLayer(null)));
  window.wm = wm; // handy from the console
}
boot(true);

// Integer scaling only: 1×, 2×, 3×… whatever fits. Screens smaller than
// 640 × 350 (phones) are the one exception: there the screen shrinks to fit.
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H), s = k >= 1 ? Math.floor(k) : k;
  cv.style.width = `${W * s}px`; cv.style.height = `${H * s}px`;
}
addEventListener('resize', fit); fit();

const pos = e => {
  const r = cv.getBoundingClientRect();
  return [Math.floor((e.clientX - r.left) * W / r.width), Math.floor((e.clientY - r.top) * H / r.height)];
};
cv.addEventListener('pointerdown', e => {
  wm.shift = e.shiftKey;
  cv.focus(); cv.setPointerCapture(e.pointerId);
  const [x, y] = pos(e); wm.move(x, y); wm.down(x, y, e.shiftKey); e.preventDefault();
});
cv.addEventListener('pointermove', e => { wm.shift = e.shiftKey; wm.move(...pos(e)); });
cv.addEventListener('pointerup', e => wm.up(...pos(e)));
cv.addEventListener('pointerleave', () => { wm.mouse.in = false; wm.dirty = true; });
cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = pos(e); wm.wheel(x, y, Math.sign(e.deltaY)); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());

// On a small or touch screen, a notice says what to expect (drawn by Cellframe
// in index.html). While it is open the keyboard belongs to it, not the desktop.
const notice = document.getElementById('notice');
const noticeOpen = () => notice && !notice.hidden;
function showNotice() {
  const q = new URLSearchParams(location.search);
  const small = innerWidth < W || innerHeight < H || matchMedia('(pointer: coarse)').matches;
  let seen = false;
  try { seen = sessionStorage.getItem('b1985.notice') === '1'; } catch { /* private mode */ }
  if (!notice || !window.Cellframe || !(q.has('notice') || (small && !seen))) return;
  const over = document.getElementById('over');
  over.classList.add('on');
  notice.addEventListener('cf-close', () => {
    over.classList.remove('on');
    try { sessionStorage.setItem('b1985.notice', '1'); } catch { /* private mode */ }
    cv.focus();
  }, { once: true });
  document.getElementById('notice-tour').addEventListener('click', () => {
    if (wm.layer) wm.setLayer(null); // skip the boot screen, then ask about the Tour
    startTour(wm);
  }, { once: true });
  window.Cellframe.open(notice);
}
// Cellframe (a defer script) draws its parts on DOMContentLoaded, after this module runs.
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', showNotice, { once: true });
else showNotice();

// Alt pressed and released on its own opens the menu bar, as in 1985.
let altAlone = false;
addEventListener('keydown', e => {
  if (noticeOpen()) return;
  if (e.key === 'Alt') { altAlone = true; e.preventDefault(); return; }
  altAlone = false;
  if (e.metaKey || e.ctrlKey) { if (wm.shortcut(e)) e.preventDefault(); return; }
  if (wm.key(e)) e.preventDefault();
});
addEventListener('keyup', e => { if (e.key === 'Alt' && altAlone && !noticeOpen()) { altAlone = false; wm.altMenu(); } });

// The system clipboard: Cmd/Ctrl+C, X and V reach the active window through these events.
document.addEventListener('copy', e => { const t = wm.copy(false); if (t != null) { e.clipboardData.setData('text/plain', t); e.preventDefault(); } });
document.addEventListener('cut', e => { const t = wm.copy(true); if (t != null) { e.clipboardData.setData('text/plain', t); e.preventDefault(); } });
document.addEventListener('paste', e => { wm.paste(e.clipboardData.getData('text/plain')); e.preventDefault(); });

setInterval(() => wm.tick(), 100);
(function loop() { if (wm.dirty) wm.draw(); requestAnimationFrame(loop); })();
