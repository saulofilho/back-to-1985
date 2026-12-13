// The window manager: tiles windows (never stacks them), runs menus,
// the icon strip and modal dialogs, and routes mouse and keyboard to apps.
//
// An app is a plain object: { title, icon, menus, draw(g, rect, active),
// onMouse(type, x, y, info), onKey(e), onWheel(dir), tick(), drawIcon(...),
// onClose() }. Everything but title and draw is optional.
import { W, H, tw } from './gfx.js';
import { LINE } from './font.js';

export const STRIP = 32, TITLE = 14, MENU = 14, MAX_WINDOWS = 8;
const inside = (r, x, y) => r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
const itemsOf = m => (typeof m.items === 'function' ? m.items() : m.items);
const fit = (s, w) => (tw(s) <= w ? s : s.slice(0, Math.max(0, Math.floor(w / 6) - 3)) + '...');

export class WM {
  constructor(g, onRestart) {
    Object.assign(this, {
      g, onRestart, wins: [], active: null, zoomed: null, menu: null, dlg: null, selIcon: null,
      ended: false, drag: null, dirty: true,
      mouse: { x: -1, y: -1, down: false, in: false }, last: { t: 0, x: 0, y: 0 },
    });
  }

  // ---- windows ---------------------------------------------------------
  get visible() { return this.wins.filter(w => !w.min); }
  open(app) {
    if (this.wins.length >= MAX_WINDOWS) {
      this.alert(['There is no room on the wall', 'for another window.']);
      return null;
    }
    const w = { app, min: false, rect: null };
    app.wm = this; app.win = w;
    this.wins.push(w); this.zoomed = null; this.active = w;
    this.layout();
    return w;
  }
  close(w) {
    if (w.app.onClose?.() === false) return;
    this.wins = this.wins.filter(x => x !== w);
    this.forget(w);
  }
  minimize(w) { w.min = true; this.forget(w); }
  forget(w) {
    if (this.zoomed === w) this.zoomed = null;
    if (this.active === w) this.active = this.visible.at(-1) || null;
    this.layout();
  }
  restore(w) { w.min = false; this.zoomed = null; this.active = w; this.selIcon = null; this.layout(); }
  zoom(w) { this.zoomed = this.zoomed === w ? null : w; this.active = w; this.layout(); }
  focus(w) { if (this.active !== w) { this.active = w; this.dirty = true; } }
  cycle(d) {
    const v = this.visible; if (!v.length) return;
    const n = v[(v.indexOf(this.active) + d + v.length) % v.length];
    if (this.zoomed) { this.zoomed = n; this.active = n; this.layout(); } else this.focus(n);
  }

  // Tiling: one window fills the wall; with more, the first half of the
  // windows stack in the left column and the rest in the right column.
  // Neighbours share their one-pixel border.
  layout() {
    const a = { x: 0, y: 0, w: W, h: H - STRIP + 1 }, v = this.visible;
    v.forEach(w => { w.rect = null; });
    if (this.zoomed) this.zoomed.rect = { ...a };
    else {
      const half = v.length >> 1, cols = half ? [v.slice(0, half), v.slice(half)] : [v], mid = a.x + (a.w >> 1);
      cols.forEach((col, ci) => {
        const x0 = cols.length === 1 || ci === 0 ? a.x : mid;
        const x1 = cols.length === 1 || ci === 1 ? a.x + a.w - 1 : mid;
        col.forEach((w, ri) => {
          const y0 = a.y + Math.round(ri * (a.h - 1) / col.length);
          const y1 = a.y + Math.round((ri + 1) * (a.h - 1) / col.length);
          w.rect = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
        });
      });
    }
    v.forEach(w => w.rect && w.app.resize?.());
    this.dirty = true;
  }
  chrome(w) {
    const r = w.rect, menu = !!w.app.menus?.length, top = r.y + TITLE + (menu ? MENU : 0);
    return {
      ctl: { x: r.x + 2, y: r.y + 2, w: 11, h: 11 },
      zoom: { x: r.x + r.w - 13, y: r.y + 2, w: 11, h: 11 },
      bar: menu ? { x: r.x + 1, y: r.y + TITLE + 1, w: r.w - 2, h: MENU - 1 } : null,
      client: { x: r.x + 1, y: top + 1, w: r.w - 2, h: r.y + r.h - 1 - (top + 1) },
    };
  }
  winAt(x, y) { return this.visible.find(w => inside(w.rect, x, y)); }
  icons() {
    return this.wins.filter(w => w.min).map((w, i) => ({ w, x: 8 + i * 48, y: H - STRIP + 5, wd: 40, h: 23 }));
  }

  // ---- menus ---------------------------------------------------------
  labels(w) {
    const c = this.chrome(w); let x = c.bar.x + 4;
    return w.app.menus.map(m => { const l = { label: m.label, x, w: tw(m.label) }; x += l.w + 12; return l; });
  }
  // A "label" is anything that opens a menu: the control box (index -1)
  // or a name on a window's menu bar.
  labelAt(x, y) {
    for (const w of this.visible) {
      if (!w.rect) continue;
      const c = this.chrome(w);
      if (inside(c.ctl, x, y)) return { win: w, index: -1 };
      if (c.bar && inside(c.bar, x, y)) {
        const i = this.labels(w).findIndex(l => x >= l.x - 3 && x < l.x + l.w + 3);
        if (i >= 0) return { win: w, index: i };
      }
    }
    return null;
  }
  ctlItems(w) {
    const z = this.zoomed === w;
    return [
      { label: 'Restore', disabled: !z, action: () => this.zoom(w) },
      { label: 'Icon', action: () => this.minimize(w) },
      { label: 'Zoom', disabled: z, action: () => this.zoom(w) },
      '-',
      { label: 'Close', action: () => this.close(w) },
    ];
  }
  items() { const m = this.menu; return m.index < 0 ? this.ctlItems(m.win) : itemsOf(m.win.app.menus[m.index]); }
  openMenu(win, index, kb = false) {
    this.focus(win);
    this.menu = { win, index, hover: -1 };
    if (kb) this.menu.hover = this.step(-1, 1);
    this.dirty = true;
  }
  drop() {
    const m = this.menu, c = this.chrome(m.win), it = this.items();
    const w = Math.max(...it.map(i => (i === '-' ? 0 : tw(i.label) + (i.key ? tw(i.key) + 16 : 0)))) + 24;
    const h = it.reduce((a, i) => a + (i === '-' ? 5 : LINE), 4);
    let x, y;
    if (m.index < 0) { x = c.ctl.x; y = c.ctl.y + c.ctl.h + 2; } else { x = this.labels(m.win)[m.index].x - 3; y = c.bar.y + c.bar.h; }
    return { x: Math.min(x, W - w - 3), y, w, h, it };
  }
  // null = outside the drop-down; -1 = on a separator; otherwise the index.
  itemAt(x, y) {
    const d = this.drop();
    if (!inside(d, x, y)) return null;
    let yy = d.y + 2;
    for (let i = 0; i < d.it.length; i++) {
      const hh = d.it[i] === '-' ? 5 : LINE;
      if (y >= yy && y < yy + hh) return d.it[i] === '-' || d.it[i].disabled ? -1 : i;
      yy += hh;
    }
    return -1;
  }
  step(from, d) {
    const it = this.items(), n = it.length, start = from < 0 ? (d > 0 ? -1 : n) : from;
    for (let k = 1; k <= n; k++) {
      const i = (((start + d * k) % n) + n) % n;
      if (it[i] !== '-' && !it[i].disabled) return i;
    }
    return -1;
  }
  activate(i) {
    const it = this.items()[i];
    if (!it || it === '-' || it.disabled) return;
    this.menu = null; this.dirty = true;
    it.action?.();
  }
  altMenu() {
    if (this.dlg || this.ended) return;
    if (this.menu) { this.menu = null; this.dirty = true; return; }
    const a = this.active;
    if (a?.rect) this.openMenu(a, a.app.menus?.length ? 0 : -1, true);
  }

  // ---- dialogs ---------------------------------------------------------
  // field: optional one-line text box, { value, width (chars), upper (default true) }.
  // onClose(buttonIndex, fieldValue).
  dialog({ lines, field, buttons = ['Ok', 'Cancel'], def = 0, cancel = buttons.length - 1, onClose }) {
    this.menu = null;
    const f = field && { upper: true, ...field, caret: (field.value || '').length };
    if (f) { f.value ||= ''; f.width ||= 30; }
    this.dlg = { lines, field: f, buttons, focus: def, cancel, onClose, pressed: -1 };
    this.dirty = true;
  }
  alert(lines, onClose) { this.dialog({ lines, buttons: ['Ok'], onClose }); }
  dlgClose(i) { const d = this.dlg; this.dlg = null; this.dirty = true; d.onClose?.(i, d.field?.value.trim()); }
  dlgGeom() {
    const d = this.dlg, bws = d.buttons.map(b => Math.max(52, tw(b) + 20));
    const bw = bws.reduce((a, b) => a + b, 0) + 10 * (bws.length - 1);
    const fw = d.field ? d.field.width * 6 + 8 : 0;
    const w = Math.max(...d.lines.map(tw), bw, fw) + 40, h = d.lines.length * LINE + 54 + (d.field ? 22 : 0);
    const x = (W - w) >> 1, y = ((H - STRIP) - h) >> 1;
    let bx = bws.length === 1 ? x + ((w - bw) >> 1) : x + w - 20 - bw;
    const btns = bws.map(b => { const r = { x: bx, y: y + h - 31, w: b, h: 17 }; bx += b + 10; return r; });
    const field = d.field ? { x: x + 20, y: y + 14 + d.lines.length * LINE, w: fw, h: 16 } : null;
    return { x, y, w, h, btns, field };
  }
  // First character of the field that is visible (the field scrolls to keep the caret in view).
  fieldOffset(f) { return Math.max(0, f.caret - f.width + 1); }
  fieldKey(e) {
    const f = this.dlg.field, k = e.key, v = f.value;
    if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (v.length >= 64) return true;
      const c = f.upper ? k.toUpperCase() : k;
      f.value = v.slice(0, f.caret) + c + v.slice(f.caret); f.caret++;
    } else if (k === 'Backspace') { if (f.caret > 0) { f.value = v.slice(0, f.caret - 1) + v.slice(f.caret); f.caret--; } }
    else if (k === 'Delete') f.value = v.slice(0, f.caret) + v.slice(f.caret + 1);
    else if (k === 'ArrowLeft') f.caret = Math.max(0, f.caret - 1);
    else if (k === 'ArrowRight') f.caret = Math.min(v.length, f.caret + 1);
    else if (k === 'Home') f.caret = 0;
    else if (k === 'End') f.caret = v.length;
    else return false;
    this.dirty = true;
    return true;
  }

  // ---- input -----------------------------------------------------------
  // A layer takes the input first: the boot screen, the credits and the Tour.
  // { full, draw(g), key(e), down(x, y), tick() }; full ones hide the desktop.
  setLayer(l) { this.layer = l; this.menu = null; this.dirty = true; }
  // Real input is held back while a layer is up, except the Tour's own events.
  get blocked() { return !!this.layer && !this.layer.passing; }
  down(x, y, shift = false) {
    this.mouse.down = true; this.dirty = true;
    if (this.blocked) { this.layer.down?.(x, y); return; }
    if (this.ended) return this.restart();
    if (this.dlg) {
      const q = this.dlgGeom(), f = this.dlg.field;
      const i = q.btns.findIndex(b => inside(b, x, y));
      if (i >= 0) { this.dlg.pressed = i; this.dlg.focus = i; }
      else if (f && inside(q.field, x, y)) f.caret = Math.min(f.value.length, this.fieldOffset(f) + Math.round((x - q.field.x - 4) / 6));
      return;
    }
    const now = performance.now();
    const dbl = now - this.last.t < 450 && Math.abs(x - this.last.x) < 4 && Math.abs(y - this.last.y) < 4;
    this.last = { t: dbl ? 0 : now, x, y };
    if (this.menu) {
      const i = this.itemAt(x, y);
      if (i !== null) { this.menu.hover = i; return; }
      const l = this.labelAt(x, y), same = l && l.win === this.menu.win && l.index === this.menu.index;
      this.menu = null;
      if (same) return;
    }
    if (y > H - STRIP) {
      const ic = this.icons().find(i => x >= i.x && x < i.x + i.wd && y >= i.y && y < i.y + i.h);
      this.selIcon = ic?.w || null;
      if (ic && dbl) this.restore(ic.w);
      return;
    }
    this.selIcon = null;
    const l = this.labelAt(x, y);
    if (l) return this.openMenu(l.win, l.index);
    const w = this.winAt(x, y);
    if (!w) return;
    this.focus(w);
    const c = this.chrome(w);
    if (inside(c.zoom, x, y)) return this.zoom(w);
    if (inside(c.client, x, y)) {
      this.drag = w;
      w.app.r = c.client; // the app's client rect, even before its first draw
      w.app.onMouse?.('down', x - c.client.x, y - c.client.y, { dbl, shift });
    }
  }
  move(x, y) {
    if (this.layer?.pointer && !this.layer.passing) return; // the Tour drives its own pointer
    Object.assign(this.mouse, { x, y, in: x >= 0 && y >= 0 && x < W && y < H });
    this.dirty = true;
    if (this.blocked) return;
    if (this.menu) {
      // Inside the open drop-down its items win, even where it covers the menu bar
      // (the Control menu drops over its own window's bar).
      const i = this.itemAt(x, y);
      if (i !== null) { this.menu.hover = i; return; }
      const l = this.labelAt(x, y);
      if (l && l.win === this.menu.win && l.index !== this.menu.index) this.openMenu(l.win, l.index);
      else this.menu.hover = -1;
      return;
    }
    const w = this.drag;
    if (w && this.mouse.down && w.rect) {
      const c = this.chrome(w);
      w.app.onMouse?.('drag', x - c.client.x, y - c.client.y, {});
    }
  }
  up(x, y) {
    this.mouse.down = false; this.dirty = true;
    if (this.blocked) return;
    if (this.dlg) {
      const d = this.dlg, b = this.dlgGeom().btns[d.pressed];
      d.pressed = -1;
      if (b && inside(b, x, y)) this.dlgClose(d.focus);
      return;
    }
    if (this.menu) {
      const i = this.itemAt(x, y);
      if (i !== null && i >= 0) return this.activate(i);
      if (i === null && !this.labelAt(x, y)) this.menu = null; // released somewhere else
      return;
    }
    const w = this.drag; this.drag = null;
    if (w?.rect) { const c = this.chrome(w); w.app.onMouse?.('up', x - c.client.x, y - c.client.y, {}); }
  }
  wheel(x, y, dir) {
    if (this.dlg || this.menu || this.blocked) return;
    const w = this.winAt(x, y);
    if (w?.app.onWheel) { w.app.onWheel(dir); this.dirty = true; }
  }
  key(e) {
    if (this.blocked) { this.layer.key?.(e); this.dirty = true; return true; }
    if (this.ended) { this.restart(); return true; }
    const k = e.key;
    if (this.dlg) {
      const d = this.dlg, n = d.buttons.length;
      if (k === 'Enter' && d.field) this.dlgClose(0);
      else if (d.field && k !== 'Enter' && k !== 'Escape' && k !== 'Tab' && this.fieldKey(e)) return true;
      else if (k === 'Enter' || k === ' ') this.dlgClose(d.focus);
      else if (k === 'Escape') this.dlgClose(d.cancel);
      else if (k === 'Tab' || k === 'ArrowRight' || k === 'ArrowLeft') {
        const back = k === 'ArrowLeft' || (k === 'Tab' && e.shiftKey);
        d.focus = (d.focus + (back ? n - 1 : 1)) % n; this.dirty = true;
      }
      return true;
    }
    if (this.menu) {
      const m = this.menu;
      if (k === 'Escape' || k === 'F10') { this.menu = null; this.dirty = true; }
      else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        const order = [-1, ...(m.win.app.menus || []).map((_, i) => i)];
        const p = order.indexOf(m.index), n = order.length;
        this.openMenu(m.win, order[(p + (k === 'ArrowRight' ? 1 : n - 1)) % n], true);
      } else if (k === 'ArrowDown' || k === 'ArrowUp') { m.hover = this.step(m.hover, k === 'ArrowDown' ? 1 : -1); this.dirty = true; }
      else if (k === 'Enter' || k === ' ') { if (m.hover >= 0) this.activate(m.hover); }
      return true;
    }
    if (k === 'F10') { this.altMenu(); return true; }
    const a = this.active;
    if (a?.rect && a.app.onKey?.(e)) { this.dirty = true; return true; }
    if (k === 'Tab') { this.cycle(e.shiftKey ? -1 : 1); return true; }
    return false;
  }
  tick() {
    if (this.layer?.tick?.()) this.dirty = true;
    for (const w of this.wins) if (w.app.tick?.()) this.dirty = true;
    const on = Math.floor(performance.now() / 530) % 2 === 0;
    if (on !== this.blinkOn) { this.blinkOn = on; if (this.active?.app.caret || this.dlg?.field) this.dirty = true; }
  }

  // ---- clipboard and shortcuts (Cmd/Ctrl + key) ----------------------------
  setClip(text) {
    this.clip = text;
    navigator.clipboard?.writeText(text).catch(() => {});
  }
  shortcut(e) {
    if (this.blocked || this.ended || this.dlg || this.menu) return false;
    const a = this.active;
    if (a?.rect && a.app.onShortcut?.(e)) { this.dirty = true; return true; }
    return false;
  }
  // Returns the text that a Copy (or Cut) takes from the active window, or null.
  copy(cut) {
    if (this.blocked || this.ended || this.dlg || this.menu) return null;
    const a = this.active?.app, t = cut ? a?.onCut?.() : a?.onCopy?.();
    if (t == null || t === '') return null;
    this.clip = t; this.dirty = true;
    return t;
  }
  paste(text) {
    if (this.blocked || this.ended || this.menu || !text) return;
    this.clip = text; this.dirty = true;
    const f = this.dlg?.field;
    if (f) {
      const s = text.replace(/\s+/g, ' ').slice(0, 64 - f.value.length), v = f.upper ? s.toUpperCase() : s;
      f.value = f.value.slice(0, f.caret) + v + f.value.slice(f.caret); f.caret += v.length;
      return;
    }
    if (!this.dlg && this.active?.rect) this.active.app.onPaste?.(text);
  }

  // ---- session ---------------------------------------------------------
  end() { Object.assign(this, { ended: true, wins: [], active: null, zoomed: null, menu: null, dlg: null, dirty: true }); }
  restart() { this.ended = false; this.onRestart(); }

  // ---- drawing ---------------------------------------------------------
  draw() {
    const g = this.g;
    if (this.layer?.full) {
      this.layer.draw(g);
      if (this.mouse.in && this.layer.cursor) g.cursor(this.mouse.x, this.mouse.y);
      this.dirty = false;
      return;
    }
    if (this.ended) {
      g.fill(0, 0, W, H, 'k');
      const l1 = 'Your Back to 1985 session has ended.', l2 = 'Press any key or click to start again.';
      g.text(l1, (W - tw(l1)) >> 1, 150, 'w'); g.text(l2, (W - tw(l2)) >> 1, 172, 'w');
    } else {
      g.dither(0, 0, W, H - STRIP);
      for (const w of this.visible) if (w.rect) this.drawWin(w);
      this.drawStrip();
      if (this.menu) this.drawMenu();
      if (this.dlg) this.drawDialog();
      this.layer?.draw(g);
    }
    if (this.mouse.in) g.cursor(this.mouse.x, this.mouse.y);
    this.dirty = false;
  }
  drawWin(w) {
    const g = this.g, r = w.rect, c = this.chrome(w), act = w === this.active;
    g.fill(r.x, r.y, r.w, r.h, 'w');
    g.rect(r.x, r.y, r.w, r.h);
    if (act) g.fill(r.x, r.y, r.w, TITLE + 1, 'k'); else g.hline(r.x, r.y + TITLE, r.w);
    const t = fit(w.app.title, r.w - 36);
    g.text(t, r.x + ((r.w - tw(t)) >> 1), r.y + 1, act ? 'w' : 'k');
    this.box(c.ctl, 'ctl', this.menu?.win === w && this.menu.index < 0);
    this.box(c.zoom, this.zoomed === w ? 'unzoom' : 'zoom', false);
    if (c.bar) {
      g.hline(r.x, r.y + TITLE + MENU, r.w);
      this.labels(w).forEach((l, i) => {
        const open = this.menu?.win === w && this.menu.index === i;
        if (open) g.fill(l.x - 3, c.bar.y, l.w + 6, c.bar.h, 'k');
        g.text(l.label, l.x, c.bar.y, open ? 'w' : 'k');
      });
    }
    g.clip(c.client.x, c.client.y, c.client.w, c.client.h, () => w.app.draw(g, c.client, act));
  }
  box(b, kind, inverted) {
    const g = this.g, fg = inverted ? 'w' : 'k';
    g.fill(b.x, b.y, b.w, b.h, inverted ? 'k' : 'w');
    g.rect(b.x, b.y, b.w, b.h);
    if (kind === 'ctl') { g.fill(b.x + 2, b.y + 4, 7, 3, fg); g.hline(b.x + 3, b.y + 5, 5, inverted ? 'k' : 'w'); }
    else {
      // our zoom glyph: a little arrow pointing out (zoom) or in (unzoom)
      g.line(b.x + 2, b.y + 8, b.x + 8, b.y + 2, fg);
      if (kind === 'zoom') { g.hline(b.x + 5, b.y + 2, 4, fg); g.vline(b.x + 8, b.y + 2, 4, fg); }
      else { g.hline(b.x + 2, b.y + 8, 4, fg); g.vline(b.x + 2, b.y + 5, 4, fg); }
    }
  }
  drawStrip() {
    const g = this.g, y = H - STRIP;
    g.dither(0, y, W, STRIP);
    g.hline(0, y, W);
    for (const ic of this.icons()) {
      const sel = ic.w === this.selIcon, a = ic.w.app;
      g.fill(ic.x, ic.y, ic.wd, ic.h, 'w');
      if (a.drawIcon) g.clip(ic.x, ic.y, ic.wd, ic.h, () => a.drawIcon(g, ic.x, ic.y, ic.wd, ic.h));
      else {
        if (sel) g.fill(ic.x, ic.y, ic.wd, ic.h, 'k');
        const s = (a.icon || a.title).slice(0, 5);
        g.text(s, ic.x + ((ic.wd - tw(s)) >> 1), ic.y + 5, sel ? 'w' : 'k');
      }
      g.rect(ic.x, ic.y, ic.wd, ic.h);
      if (sel) g.rect(ic.x - 2, ic.y - 2, ic.wd + 4, ic.h + 4);
    }
  }
  drawMenu() {
    const g = this.g, d = this.drop();
    g.fill(d.x + 2, d.y + 2, d.w, d.h, 'k'); // hard shadow
    g.fill(d.x, d.y, d.w, d.h, 'w');
    g.rect(d.x, d.y, d.w, d.h);
    let y = d.y + 2;
    d.it.forEach((it, i) => {
      if (it === '-') { g.hline(d.x, y + 2, d.w); y += 5; return; }
      const hi = i === this.menu.hover, col = hi ? 'w' : 'k';
      if (hi) g.fill(d.x + 1, y, d.w - 2, LINE, 'k');
      if (it.checked) g.text('✓', d.x + 4, y, col);
      g.text(it.label, d.x + 14, y, col);
      if (it.key) g.text(it.key, d.x + d.w - 6 - tw(it.key), y, col);
      if (it.disabled) g.gray(d.x + 1, y, d.w - 2, LINE);
      y += LINE;
    });
  }
  drawDialog() {
    const g = this.g, d = this.dlg, q = this.dlgGeom();
    g.fill(q.x, q.y, q.w, q.h, 'k');
    g.fill(q.x + 2, q.y + 2, q.w - 4, q.h - 4, 'w');
    g.rect(q.x + 3, q.y + 3, q.w - 6, q.h - 6);
    d.lines.forEach((l, i) => g.text(l, q.x + 20, q.y + 12 + i * LINE));
    if (q.field) {
      const f = d.field, r = q.field, off = this.fieldOffset(f);
      g.rect(r.x, r.y, r.w, r.h);
      g.text(f.value.slice(off, off + f.width), r.x + 4, r.y + 2);
      g.vline(r.x + 4 + (f.caret - off) * 6 - 1, r.y + 2, LINE);
    }
    q.btns.forEach((b, i) => {
      const pressed = d.pressed === i, label = d.buttons[i];
      g.fill(b.x + 1, b.y + 1, b.w - 2, b.h - 2, pressed ? 'k' : 'w');
      g.round(b.x, b.y, b.w, b.h);
      if (i === d.focus) g.round(b.x + 1, b.y + 1, b.w - 2, b.h - 2, pressed ? 'w' : 'k');
      g.text(label, b.x + ((b.w - tw(label)) >> 1), b.y + 2, pressed ? 'w' : 'k');
    });
  }
}
