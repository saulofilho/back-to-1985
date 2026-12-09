// Executive — the shell. In Phase 1 it lists the programs on drive A: and runs
// the ones that exist; Phase 2 turns it into a real file manager.
import { tw } from '../gfx.js';
import { LINE } from '../font.js';
import { Clock } from './clock.js';
import { Reader, README } from './reader.js';

const FILES = [
  { name: 'CALC.EXE' }, { name: 'CALENDAR.EXE' }, { name: 'CARDFILE.EXE' },
  { name: 'CLOCK.EXE', run: () => new Clock() },
  { name: 'NOTEPAD.EXE' }, { name: 'PAINT.EXE' },
  { name: 'README.TXT', run: () => new Reader('README.TXT', README) },
  { name: 'REVERSI.EXE' }, { name: 'TOUR.EXE' }, { name: 'WRITE.EXE' },
];
const COLW = 90, TOP = 22;

export class Executive {
  constructor() {
    this.title = 'Executive - A:\\'; this.icon = 'EXEC'; this.sel = 3; this.rows = 1;
    this.menus = [
      {
        label: 'File', items: () => [
          { label: 'Run', key: 'Enter', action: () => this.run() },
          '-',
          { label: 'About Back to 1985...', action: () => this.about() },
          { label: 'End Session...', action: () => this.endSession() },
        ],
      },
      { label: 'View', items: [{ label: 'Short', checked: true }, { label: 'Long', disabled: true }, '-', { label: 'By Name', checked: true }, { label: 'By Date', disabled: true }] },
      { label: 'Special', items: [{ label: 'Create Directory...', disabled: true }, { label: 'Change Directory...', disabled: true }, { label: 'Format Data Disk...', disabled: true }] },
    ];
  }
  onClose() { this.endSession(); return false; }
  endSession() {
    this.wm.dialog({ lines: ['This will end your Back to 1985 session.'], onClose: b => b === 0 && this.wm.end() });
  }
  about() {
    this.wm.alert(['Back to 1985', 'An ode to the 1985 windowing desktop.', 'Version 0.1', '', 'Built from scratch. Not affiliated with Microsoft.']);
  }
  run(f = FILES[this.sel]) {
    if (f.run) this.wm.open(f.run());
    else this.wm.alert([`Cannot run ${f.name} yet.`, 'It arrives in a later version.']);
  }
  draw(g, r, active) {
    g.fill(r.x, r.y, r.w, r.h, 'w');
    let x = r.x + 4;
    this.drives = [];
    for (const d of ['A', 'C']) {
      if (d === 'A') { g.fill(x, r.y + 3, 15, LINE, 'k'); g.text(d, x + 5, r.y + 3, 'w'); }
      else { g.rect(x, r.y + 3, 15, LINE); g.text(d, x + 5, r.y + 3); }
      this.drives.push({ d, x: x - r.x, w: 15 });
      x += 20;
    }
    g.text('A:\\', x + 8, r.y + 3);
    g.hline(r.x, r.y + 19, r.w);
    this.rows = Math.max(1, Math.floor((r.h - TOP - 2) / LINE));
    FILES.forEach((f, i) => {
      const fx = r.x + 6 + Math.floor(i / this.rows) * COLW, fy = r.y + TOP + (i % this.rows) * LINE;
      if (i === this.sel && active) { g.fill(fx - 2, fy, tw(f.name) + 4, LINE, 'k'); g.text(f.name, fx, fy, 'w'); }
      else { g.text(f.name, fx, fy); if (i === this.sel) g.rect(fx - 2, fy, tw(f.name) + 4, LINE); }
    });
  }
  onMouse(type, x, y, { dbl } = {}) {
    if (type !== 'down') return;
    if (y >= 3 && y < 3 + LINE) {
      const d = this.drives?.find(v => x >= v.x && x < v.x + v.w);
      if (d?.d === 'C') this.wm.alert(['Drive C: is not ready.']);
      return;
    }
    if (y < TOP) return;
    const col = Math.floor((x - 4) / COLW), row = Math.floor((y - TOP) / LINE), i = col * this.rows + row;
    if (row < this.rows && i >= 0 && i < FILES.length && x - 4 - col * COLW < tw(FILES[i].name) + 4) {
      this.sel = i;
      if (dbl) this.run();
    }
  }
  onKey(e) {
    const n = FILES.length, d = { ArrowDown: 1, ArrowUp: -1, ArrowRight: this.rows, ArrowLeft: -this.rows }[e.key];
    if (d !== undefined) { this.sel = Math.max(0, Math.min(n - 1, this.sel + d)); return true; }
    if (e.key === 'Home') { this.sel = 0; return true; }
    if (e.key === 'End') { this.sel = n - 1; return true; }
    if (e.key === 'Enter') { this.run(); return true; }
    return false;
  }
}
