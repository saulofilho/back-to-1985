// The Tour: an automatic demonstration that plays the real system on its own.
// Its pointer glides, presses and types through the window manager like a
// person would; captions float at the bottom of the wall. Any key or click
// leaves it (M turns the music on or off). Our own words, our own tune.
import { W, H, tw } from './gfx.js';
import { LINE } from './font.js';
import { STRIP } from './wm.js';
import { wordmark, wordWidth, band, Credits } from './screens.js';
import { Music } from './music.js';
import { Executive } from './apps/executive.js';
import { bestMove } from './apps/reversi.js';

const STOP = Symbol('stop');
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function startTour(wm) {
  const busy = wm.wins.find(w => w.app.dirty);
  if (busy) return wm.alert(['Save your work before the Tour:', `${busy.app.name} has changes.`]);
  wm.dialog({
    lines: ['The Tour clears the wall and plays', 'on its own, with music. Any key or', 'click leaves it. Start the Tour?'],
    onClose: b => { if (b === 0) new Tour(wm).run(); },
  });
}

class Tour {
  constructor(wm) { Object.assign(this, { wm, pointer: true, full: false, passing: false, cap: null, card: null, music: new Music() }); }
  get cursor() { return false; }

  async run() {
    const wm = this.wm;
    wm.setLayer(this);
    Object.assign(wm, { wins: [], active: null, zoomed: null, dlg: null, selIcon: null });
    wm.layout();
    Object.assign(wm.mouse, { x: W >> 1, y: 150, in: true });
    this.music.start();
    try { await this.script(); } catch (e) { if (e !== STOP) console.error(e); }
    this.music.stop();
    wm.setLayer(null);
    wm.restart(); // a fresh desktop, as after End Session
  }

  // ---- the layer -----------------------------------------------------------
  stop() { this.stopped = true; }
  down() { this.stop(); }
  key(e) { if (e.key === 'm' || e.key === 'M') this.music.toggle(); else this.stop(); }
  tick() { return this.full; }
  draw(g) {
    if (this.full) return this.card(g);
    if (!this.cap) return;
    // Captions sit on the icon strip, where they never cover a window.
    const w = Math.max(...this.cap.map(tw)) + 24, h = STRIP - 3;
    const x = Math.max(this.wm.icons().reduce((m, i) => Math.max(m, i.x + i.wd + 6), 0), (W - w) >> 1), y = H - STRIP + 2;
    g.fill(x, y, w, h, 'blue'); g.rect(x, y, w, h, 'yellow'); g.rect(x + 2, y + 2, w - 4, h - 4, 'lblue');
    const top = y + ((h - this.cap.length * LINE) >> 1);
    this.cap.forEach((s, i) => g.text(s, x + ((w - tw(s)) >> 1), top + i * LINE, i ? 'w' : 'yellow'));
  }
  say(...lines) { this.cap = lines.length ? lines : null; this.wm.dirty = true; }

  // ---- acting like a person ------------------------------------------------
  check() { if (this.stopped) throw STOP; }
  async wait(ms) {
    const end = performance.now() + ms / (window.tourSpeed || 1); // tourSpeed: for testing only
    for (;;) { this.check(); const left = end - performance.now(); if (left <= 0) return; await sleep(Math.min(40, left)); }
  }
  pass(fn) { this.passing = true; try { fn(); } finally { this.passing = false; } this.wm.dirty = true; }
  async glide(x, y, ms = 450) {
    ms /= window.tourSpeed || 1;
    const m = this.wm.mouse, x0 = m.x, y0 = m.y, t0 = performance.now();
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      this.pass(() => this.wm.move(Math.round(x0 + (x - x0) * e), Math.round(y0 + (y - y0) * e)));
      if (k >= 1) return;
      await this.wait(16);
    }
  }
  press() { const m = this.wm.mouse; this.pass(() => this.wm.down(m.x, m.y)); }
  release() { const m = this.wm.mouse; this.pass(() => this.wm.up(m.x, m.y)); }
  async click(x, y, ms) { await this.glide(x, y, ms); this.press(); await this.wait(70); this.release(); await this.wait(140); }
  async dbl(x, y) { await this.glide(x, y); this.press(); this.release(); await sleep(110); this.check(); this.press(); this.release(); await this.wait(250); }
  async drag(x0, y0, x1, y1, ms = 500) { await this.glide(x0, y0); this.press(); await this.glide(x1, y1, ms); this.release(); await this.wait(120); }
  keyPress(key, ctrl = false) { this.pass(() => (ctrl ? this.wm.shortcut({ key, ctrlKey: true }) : this.wm.key({ key, shiftKey: false }))); }
  async type(s, ms = 55) {
    for (const ch of s) { this.keyPress(ch === '\n' ? 'Enter' : ch); await this.wait(ms + Math.random() * 45); }
  }

  // ---- finding things on the wall ------------------------------------------
  find(prefix) { return this.wm.wins.find(w => w.app.title.startsWith(prefix)); }
  client(win) { const c = this.wm.chrome(win).client; win.app.r = c; return c; }
  // A point inside a window: fn runs after the app knows its current client rect.
  at(win, fn) { const c = this.client(win), [x, y] = fn(win.app); return [c.x + x, c.y + y]; }
  async openItem(ex, name) {
    await this.wait(150);
    this.client(ex);
    const p = ex.app.itemPoint(name);
    if (p) await this.dbl(...this.at(ex, () => p));
    await this.wait(300);
  }
  async zoomBox(win) { const z = this.wm.chrome(win).zoom; await this.click(z.x + 5, z.y + 5); await this.wait(300); }
  // Press on a menu name, slide to the item, release.
  async menu(win, label, item) {
    const wm = this.wm, c = wm.chrome(win);
    let lx, ly;
    if (label == null) { lx = c.ctl.x + (c.ctl.w >> 1); ly = c.ctl.y + (c.ctl.h >> 1); }
    else { const l = wm.labels(win).find(q => q.label === label); lx = l.x + (l.w >> 1); ly = c.bar.y + (c.bar.h >> 1); }
    await this.glide(lx, ly, 420); this.press(); await this.wait(280);
    const d = wm.drop();
    let yy = d.y + 2, ty = null;
    for (const it of d.it) { const hh = it === '-' ? 5 : LINE; if (it !== '-' && it.label === item) ty = yy + (hh >> 1); yy += hh; }
    await this.glide(d.x + 12 + (tw(item) >> 1), ty ?? ly, 380); await this.wait(180);
    this.release(); await this.wait(300);
  }
  closeQuietly(win) { if (win) { win.app.dirty = false; this.wm.close(win); } }

  // ---- the cards -------------------------------------------------------------
  titleCard(g) {
    const s = performance.now() - this.t0, px = 6;
    g.fill(0, 0, W, H, 'blue');
    wordmark(g, (W - wordWidth(px)) >> 1, 70, px, Math.min(1, s / 800));
    if (s > 700) band(g, 138);
    const c = (t, y, col, sc = 1) => g.text(t, (W - tw(t) * sc) >> 1, y, col, sc);
    if (s > 1200) c('A TOUR OF THE SYSTEM', 192, 'yellow', 2);
    if (s > 1800) c('Sit back: it plays on its own.', 236, 'w');
    if (s > 1800) c('Any key or click leaves the Tour. M turns the music on or off.', 300, 'gray');
  }

  // ---- the script ------------------------------------------------------------
  async script() {
    const wm = this.wm;
    this.t0 = performance.now(); this.card = g => this.titleCard(g); this.full = true;
    await this.wait(5200);
    this.full = false;

    this.say('This is the wall. Programs run in windows,', 'and the windows never overlap.');
    const ex = wm.open(new Executive());
    await this.wait(3200);

    this.say('Double-click a program to run it.', 'Each new window takes its share of the wall.');
    await this.openItem(ex, 'CLOCK.EXE');
    await this.wait(2400);

    this.say('Notepad keeps plain words.');
    await this.openItem(ex, 'NOTEPAD.EXE');
    await this.type('Dear diary,\nthe computer came today.\nIt has a mouse!');
    await this.wait(1600);

    this.say('The Calculator works like the one on your desk.');
    await this.openItem(ex, 'CALC.EXE');
    const calc = this.find('Calculator');
    for (const k of ['1', '9', '8', '5', '*', '2', '=']) await this.click(...this.at(calc, a => a.keyPoint(k)), 260);
    await this.wait(1600);

    this.say('A window you are not using becomes an icon.', 'Its program keeps running at the bottom.');
    await this.menu(this.find('Clock'), null, 'Icon');
    await this.wait(2400);

    for (const t of ['Notepad', 'Calculator']) this.closeQuietly(this.find(t));
    this.say('Paint draws in black and white,', 'with lines, shapes and sixteen patterns.');
    await this.openItem(ex, 'PAINT.EXE');
    const pw = this.find('Paint');
    await this.zoomBox(pw);
    await this.drawPie(pw);
    await this.wait(2200);
    this.closeQuietly(pw);

    this.say('Write sets type: bold, italic and underlined,', 'in paragraphs that can be centred and large.');
    await this.openItem(ex, 'WRITE.EXE');
    const ww = this.find('Write');
    await this.zoomBox(ww);
    await this.menu(ww, 'Paragraph', 'Centered');
    await this.menu(ww, 'Paragraph', 'Large Size');
    this.keyPress('b', true); await this.type('Memo'); this.keyPress('b', true);
    this.keyPress('Enter');
    await this.menu(ww, 'Paragraph', 'Normal Size');
    await this.type('To all staff: the new computers are here. ');
    this.keyPress('i', true); await this.type('Please'); this.keyPress('i', true);
    await this.type(' take good care of the '); this.keyPress('u', true); await this.type('mouse'); this.keyPress('u', true);
    await this.type('.');
    await this.wait(2200);
    this.closeQuietly(ww);

    this.say('Calendar keeps the hours of your days.');
    await this.openItem(ex, 'SAMPLES');
    await this.openItem(ex, 'NOV1985.CAL');
    const cal = this.find('Calendar');
    for (let i = 0; i < 2; i++) { await this.wait(900); this.keyPress('PageDown'); }
    await this.wait(900);
    await this.menu(cal, 'View', 'Month');
    await this.wait(2000);

    this.say('Cardfile keeps a stack of index cards.');
    await this.openItem(ex, 'CONTACTS.CRD');
    for (let i = 0; i < 3; i++) { await this.wait(900); this.keyPress('PageDown'); }
    await this.wait(1400);
    this.closeQuietly(cal); this.closeQuietly(this.find('Cardfile'));

    this.say('And when the work is done, a game of Reversi.');
    await this.openItem(ex, '..');
    await this.openItem(ex, 'REVERSI.EXE');
    const rv = this.find('Reversi');
    await this.zoomBox(rv);
    for (let n = 0; n < 5 && !rv.app.over; n++) {
      const m = bestMove(rv.app.b, 1, 1);
      if (!m) break;
      await this.click(...this.at(rv, a => a.cellPoint(m.i)), 520);
      for (let t = 0; t < 40 && rv.app.turn !== 1 && !rv.app.over; t++) await this.wait(100);
      await this.wait(500);
    }
    await this.wait(1500);

    this.say();
    const credits = new Credits(() => {});
    this.card = g => credits.draw(g); this.full = true;
    await this.wait(25000);
  }

  // The pie chart from the Phase 4 sample, drawn tool by tool.
  async drawPie(pw) {
    const p = pw.app, P = (x, y) => this.at(pw, a => a.picPoint(x, y));
    const tool = async t => { await this.click(...this.at(pw, a => a.toolPoint(t)), 350); };
    const cx = 150, cy = 128, R = 100, rad = d => d * Math.PI / 180;
    await tool('oval');
    await this.click(...this.at(pw, a => a.widthPoint(1)), 300);
    await this.drag(...P(cx - R, cy - R), ...P(cx + R, cy + R), 900);
    await tool('line');
    for (const d of [-90, 36, 144, 216]) await this.drag(...P(cx, cy), ...P(Math.round(cx + Math.cos(rad(d)) * (R - 2)), Math.round(cy + Math.sin(rad(d)) * (R - 2))), 420);
    await tool('fill');
    const pats = [2, 9, 12, 1];
    for (const [i, d] of [-27, 90, 180, 243].entries()) {
      await this.click(...this.at(pw, a => a.patPoint(pats[i])), 300);
      await this.click(...P(Math.round(cx + Math.cos(rad(d)) * R * 0.6), Math.round(cy + Math.sin(rad(d)) * R * 0.6)), 350);
    }
    await this.menu(pw, 'Text', 'Bold');
    await this.menu(pw, 'Text', 'Large');
    await tool('text');
    await this.click(...P(300, 60), 400);
    await this.type('SALES 1985', 90);
  }
}
