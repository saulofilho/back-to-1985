// Executive — the shell and file manager. Lists a directory of drive A: or C:,
// runs programs, opens files, and copies, renames, deletes and makes directories.
import { tw } from '../gfx.js';
import { LINE } from '../font.js';
import { vscroll, scrollHit, SB } from '../ui.js';
import { fs, FsError, join, parent, ext, commas } from '../fs.js';
import { launch } from './registry.js';

const HEAD = 20, CELL = 90, PAD = 2;
const pad2 = n => String(n).padStart(2, '0');
function stamp(t) {
  const d = new Date(t), h = d.getHours();
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}-${pad2(d.getFullYear() % 100)} ${String(h % 12 || 12).padStart(2)}:${pad2(d.getMinutes())}${h < 12 ? 'a' : 'p'}`;
}
// "LETTER   TXT      364  11-20-85 12:00p"
function longLine(e) {
  if (e.up) return '..';
  const [b, x = ''] = e.name.split('.');
  const size = e.dir ? '<DIR>' : commas(e.size);
  return `${b.padEnd(8)} ${x.padEnd(3)} ${size.padStart(9)}  ${stamp(e.t)}`;
}

export class Executive {
  constructor() {
    Object.assign(this, { icon: 'EXEC', drive: 'A', cwd: { A: 'A:\\', C: 'C:\\' }, sel: 0, top: 0, view: 'short', sort: 'name', items: [] });
    const has = () => this.current() && !this.current().up;
    const view = v => () => { this.view = v; this.top = 0; this.reveal(); };
    const sort = s => () => { const n = this.current()?.name; this.sort = s; this.refresh(n); };
    this.menus = [
      {
        label: 'File', items: () => [
          { label: 'Run...', action: () => this.runDialog() },
          { label: 'Load', key: 'Enter', disabled: !this.current(), action: () => this.open() },
          { label: 'Copy...', disabled: !has(), action: () => this.copyDialog() },
          { label: 'Delete...', key: 'Del', disabled: !has(), action: () => this.deleteDialog() },
          { label: 'Rename...', disabled: !has(), action: () => this.renameDialog() },
          '-',
          { label: 'About Back to 1985...', action: () => this.about() },
        ],
      },
      {
        label: 'View', items: () => [
          { label: 'Short', checked: this.view === 'short', action: view('short') },
          { label: 'Long', checked: this.view === 'long', action: view('long') },
          '-',
          { label: 'By Name', checked: this.sort === 'name', action: sort('name') },
          { label: 'By Date', checked: this.sort === 'date', action: sort('date') },
          { label: 'By Size', checked: this.sort === 'size', action: sort('size') },
          { label: 'By Kind', checked: this.sort === 'kind', action: sort('kind') },
        ],
      },
      {
        label: 'Special', items: () => [
          { label: 'End Session...', action: () => this.endSession() },
          { label: 'Credits', action: () => this.wm.credits?.() },
          '-',
          { label: 'Create Directory...', disabled: this.drive === 'A', action: () => this.mkdirDialog() },
          { label: 'Change Directory...', action: () => this.cdDialog() },
          { label: 'Format Data Disk...', action: () => this.formatDialog() },
        ],
      },
    ];
    this.refresh();
  }
  get path() { return this.cwd[this.drive]; }
  get title() { return `Executive - ${this.path}`; }
  current() { return this.items[this.sel]; }

  // ---- directory listing -------------------------------------------------
  refresh(keep) {
    let list;
    try { list = fs.list(this.path); }
    catch { this.cwd[this.drive] = `${this.drive}:\\`; list = fs.list(this.path); }
    const by = {
      name: (a, b) => a.name.localeCompare(b.name),
      date: (a, b) => b.t - a.t || a.name.localeCompare(b.name),
      size: (a, b) => b.size - a.size || a.name.localeCompare(b.name),
      kind: (a, b) => ext(a.name).localeCompare(ext(b.name)) || a.name.localeCompare(b.name),
    }[this.sort];
    list.sort((a, b) => (b.dir - a.dir) || by(a, b));
    if (this.path.length > 3) list.unshift({ name: '..', dir: true, up: true });
    this.items = list;
    const i = keep ? list.findIndex(e => e.name === keep) : -1;
    this.sel = Math.max(0, Math.min(i >= 0 ? i : this.sel, list.length - 1));
    this.reveal();
  }
  cd(path, from) {
    this.cwd[this.drive] = path; this.sel = 0; this.top = 0;
    this.refresh(from);
  }
  setDrive(d) {
    if (d === 'B') return this.wm.alert(['Drive B: is not ready.']);
    this.drive = d; this.sel = 0; this.top = 0;
    this.refresh();
  }
  // Run something that may throw a file-system error; show the error in a dialog.
  safely(fn) {
    try { fn(); }
    catch (e) { if (e instanceof FsError) this.wm.alert([e.message]); else throw e; }
    this.refresh(this.current()?.name);
  }
  open(e = this.current()) {
    if (!e) return;
    if (e.up) return this.cd(parent(this.path), this.path.slice(this.path.lastIndexOf('\\') + 1));
    const p = join(this.path, e.name);
    if (e.dir) return this.cd(p);
    this.start(p);
  }
  start(p) {
    const r = launch(p);
    if (r.app) this.wm.open(r.app);
    else if (r.run) r.run(this.wm);
    else this.wm.alert(r.error);
  }

  // ---- dialogs ---------------------------------------------------------
  ask(lines, value, then, width) {
    this.wm.dialog({ lines, field: { value, width }, onClose: (b, v) => { if (b === 0) this.safely(() => then(v)); } });
  }
  runDialog() {
    this.ask(['Run:'], '', v => {
      if (!v) return;
      let p = v.includes('.') ? v : `${v}.EXE`;
      if (!p.includes(':')) p = fs.exists(join(this.path, p)) ? join(this.path, p) : join('A:\\', p);
      if (!fs.exists(p)) throw new FsError(`Cannot find ${v}.`);
      this.start(fs.normalize(p));
    });
  }
  copyDialog() {
    const e = this.current();
    this.ask([`Copy ${e.name} to:`], this.drive === 'A' ? 'C:\\' : `${this.path}`, v => {
      const to = fs.copy(join(this.path, e.name), v.includes(':') ? v : join(this.path, v));
      if (to.startsWith(this.path)) this.refresh(to.slice(to.lastIndexOf('\\') + 1));
    });
  }
  renameDialog() {
    const e = this.current();
    this.ask([`Rename ${e.name} to:`], e.name, v => { fs.rename(join(this.path, e.name), v); this.refresh(v); }, 14);
  }
  deleteDialog() {
    const e = this.current(); if (!e || e.up) return;
    this.wm.dialog({ lines: [`Delete ${e.name}?`], onClose: b => b === 0 && this.safely(() => fs.remove(join(this.path, e.name))) });
  }
  mkdirDialog() {
    this.ask(['Create directory:'], '', v => { if (v) { fs.mkdir(join(this.path, v)); this.refresh(v.toUpperCase()); } }, 14);
  }
  cdDialog() {
    this.ask(['Change directory to:'], this.path, v => {
      const p = fs.normalize(v.includes(':') ? v : join(this.path, v));
      if (!fs.isDir(p)) throw new FsError(`Path not found: ${p}`);
      this.drive = p[0]; this.cd(p);
    });
  }
  formatDialog() {
    this.wm.dialog({
      lines: ['Format the data disk in drive C:?', 'Everything on C: will be erased.'],
      def: 1,
      onClose: b => b === 0 && this.safely(() => { fs.format(); this.cwd.C = 'C:\\'; }),
    });
  }
  about() {
    this.wm.alert(['Back to 1985', 'An ode to the 1985 windowing desktop.', 'Version 1.0', '', 'Built from scratch. Not affiliated with Microsoft.']);
  }
  endSession() {
    this.wm.dialog({ lines: ['This will end your Back to 1985 session.'], onClose: b => b === 0 && this.wm.end() });
  }
  onClose() { this.endSession(); return false; }

  // ---- layout ------------------------------------------------------------
  itemPoint(name) {
    this.refresh(true); // the listing may not have been drawn since the last change
    const gr = this.grid(this.r), i = this.items.findIndex(e => e.name === name);
    if (i < 0) return null;
    return [6 + (i % gr.cols) * CELL + (tw(name) >> 1), HEAD + PAD + (Math.floor(i / gr.cols) - this.top) * LINE + 6];
  }
  grid(r) {
    const cols = this.view === 'long' ? 1 : Math.max(1, Math.floor((r.w - SB - 6) / CELL));
    const rows = Math.max(1, Math.floor((r.h - HEAD - PAD * 2) / LINE));
    const total = Math.ceil(this.items.length / cols);
    return { cols, rows, total, max: Math.max(0, total - rows) };
  }
  reveal() {
    if (!this.r) return;
    const { cols, rows, max } = this.grid(this.r), row = Math.floor(this.sel / cols);
    if (row < this.top) this.top = row;
    if (row >= this.top + rows) this.top = row - rows + 1;
    this.top = Math.max(0, Math.min(this.top, max));
  }
  resize() { this.reveal(); }

  draw(g, r, active) {
    this.r = r;
    this.refresh(this.current()?.name); // cheap, and picks up changes made by other windows
    g.fill(r.x, r.y, r.w, r.h, 'w');
    // drives, path and free space
    let x = r.x + 4;
    this.drives = [];
    for (const d of ['A', 'B', 'C']) {
      if (d === this.drive) { g.fill(x, r.y + 3, 15, LINE, 'k'); g.text(d, x + 5, r.y + 3, 'w'); }
      else { g.rect(x, r.y + 3, 15, LINE); g.text(d, x + 5, r.y + 3); }
      this.drives.push({ d, x: x - r.x });
      x += 20;
    }
    g.text(this.path, x + 6, r.y + 3);
    const free = `${commas(fs.free(this.drive))} bytes free`;
    if (x + 6 + tw(this.path) + 12 + tw(free) < r.x + r.w - 4) g.text(free, r.x + r.w - 4 - tw(free), r.y + 3);
    g.hline(r.x, r.y + HEAD - 1, r.w);
    // the list
    const L = { x: r.x, y: r.y + HEAD, w: r.w, h: r.h - HEAD }, gr = this.grid(r);
    this.reveal();
    for (let i = this.top * gr.cols; i < this.items.length && i < (this.top + gr.rows) * gr.cols; i++) {
      const e = this.items[i], row = Math.floor(i / gr.cols) - this.top, col = i % gr.cols;
      const s = this.view === 'long' ? longLine(e) : e.name;
      const fx = L.x + 6 + col * CELL, fy = L.y + PAD + row * LINE, wd = tw(s) + (e.dir ? 1 : 0);
      const sel = i === this.sel;
      if (sel && active) g.fill(fx - 2, fy, wd + 4, LINE, 'k');
      g.text(s, fx, fy, sel && active ? 'w' : 'k', 1, e.dir);
      if (sel && !active) g.rect(fx - 2, fy, wd + 4, LINE);
    }
    this.sb = vscroll(g, L, this.top, gr.max);
  }

  // ---- input ---------------------------------------------------------------
  onMouse(type, x, y, { dbl } = {}) {
    if (type === 'drag' && this.thumb != null) {
      const sb = this.sb, gr = this.grid(this.r), t = (y - HEAD - this.thumb - sb.top) / Math.max(1, sb.len - 13);
      this.top = Math.round(Math.max(0, Math.min(1, t)) * gr.max);
      return;
    }
    if (type === 'up') { this.thumb = null; return; }
    if (type !== 'down') return;
    if (y < HEAD) {
      if (y >= 3 && y < 3 + LINE) { const d = this.drives?.find(v => x >= v.x && x < v.x + 15); if (d) this.setDrive(d.d); }
      return;
    }
    const gr = this.grid(this.r), part = scrollHit(this.sb, x, y - HEAD);
    if (part) {
      if (part === 'thumb') this.thumb = y - HEAD - this.sb.thumb;
      else this.top = Math.max(0, Math.min(gr.max, this.top + { up: -1, down: 1, pageup: -gr.rows, pagedown: gr.rows }[part]));
      return;
    }
    const row = Math.floor((y - HEAD - PAD) / LINE), col = Math.floor((x - 4) / CELL);
    if (row < 0 || row >= gr.rows || col >= gr.cols) return;
    const i = (this.top + row) * gr.cols + col;
    if (i >= this.items.length) return;
    this.sel = i;
    if (dbl) this.open();
  }
  onWheel(dir) { const gr = this.grid(this.r); this.top = Math.max(0, Math.min(gr.max, this.top + dir * 2)); }
  onKey(e) {
    const n = this.items.length, gr = this.r ? this.grid(this.r) : { cols: 1, rows: 10 }, k = e.key;
    const move = {
      ArrowRight: 1, ArrowLeft: -1, ArrowDown: gr.cols, ArrowUp: -gr.cols,
      PageDown: gr.cols * gr.rows, PageUp: -gr.cols * gr.rows, Home: -1e9, End: 1e9,
    }[k];
    if (move !== undefined) { this.sel = Math.max(0, Math.min(n - 1, this.sel + move)); this.reveal(); return true; }
    if (k === 'Enter') { this.open(); return true; }
    if (k === 'Backspace') { if (this.path.length > 3) this.open(this.items[0]); return true; }
    if (k === 'Delete') { this.deleteDialog(); return true; }
    if (k.length === 1 && /[a-z0-9]/i.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const c = k.toUpperCase();
      for (let s = 1; s <= n; s++) {
        const i = (this.sel + s) % n;
        if (this.items[i].name.startsWith(c)) { this.sel = i; this.reveal(); break; }
      }
      return true;
    }
    return false;
  }
}
