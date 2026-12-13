// The virtual file system. Drive A: is a read-only system disk built into the
// program; drive C: is a "hard disk" kept in localStorage. Paths look like DOS
// paths ("C:\DOCS\NOTES.TXT") and names follow the 8.3 rule.
import { README, LETTER, MEMO, SALES, WELCOME, AUTOEXEC, CONTACTS, PLANNER, INVITE } from './texts.js';
import { chart } from './samples.js';

const KEY = 'bt1985.drive-c.v1';
const RELEASE = new Date(1985, 10, 20, 12, 0).getTime();
const CAPACITY = { A: 368640, C: 10485760 }; // a 360 KB floppy and a 10 MB disk

export class FsError extends Error {}

const file = (data, t = RELEASE, size) => ({ data, t, ...(size ? { size } : {}) });
const dir = (kids = {}, t = RELEASE) => ({ dir: true, kids, t });
const program = size => file('', RELEASE, size); // program stub: only its size matters

const SYSTEM_DISK = dir({
  'CALC.EXE': program(9472), 'CALENDAR.EXE': program(18176), 'CARDFILE.EXE': program(16384),
  'CLOCK.EXE': program(5120), 'NOTEPAD.EXE': program(11264), 'PAINT.EXE': program(41472),
  'README.TXT': file(README), 'REVERSI.EXE': program(7680), 'TOUR.EXE': program(24576),
  'WRITE.EXE': program(53248),
  SAMPLES: dir({
    'CONTACTS.CRD': file(CONTACTS), 'LETTER.TXT': file(LETTER), 'MEMO.TXT': file(MEMO),
    'CHART.PNT': file(chart()), 'INVITE.WRI': file(INVITE), 'NOV1985.CAL': file(PLANNER), 'SALES.TXT': file(SALES),
  }),
});

function freshDiskC() {
  const t = Date.now();
  return dir({ 'AUTOEXEC.BAT': file(AUTOEXEC, t), DOCS: dir({ 'WELCOME.TXT': file(WELCOME, t) }, t) }, t);
}

const NAME = /^[A-Z0-9_$#&@!%'(){}~^-]{1,8}(\.[A-Z0-9_$#&@!%'(){}~^-]{1,3})?$/;
export const validName = s => NAME.test(s);
export const join = (p, name) => (p.endsWith('\\') ? p + name : `${p}\\${name}`);
export const parent = p => { const i = p.lastIndexOf('\\'); return i <= 2 ? p.slice(0, 3) : p.slice(0, i); };
export const baseName = p => p.slice(p.lastIndexOf('\\') + 1);
export const ext = name => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : '');
export const sizeOf = n => (n.dir ? 0 : n.size ?? n.data.length);
export const commas = n => n.toLocaleString('en-US');

export class FS {
  constructor() { this.drives = { A: SYSTEM_DISK, C: this.load() }; }
  load() {
    try { const j = localStorage.getItem(KEY); if (j) return JSON.parse(j); } catch { /* fall through */ }
    return freshDiskC();
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.drives.C)); }
    catch { throw new FsError('The disk is full.'); }
  }
  // "c:\docs\" -> { drive: 'C', parts: ['DOCS'] }
  parse(path) {
    const m = /^([A-Za-z]):\\?(.*)$/.exec(path.trim());
    if (!m) throw new FsError(`Not a valid path: ${path}`);
    const drive = m[1].toUpperCase();
    if (!this.drives[drive]) throw new FsError(`Drive ${drive}: is not ready.`);
    return { drive, parts: m[2].toUpperCase().split('\\').filter(Boolean) };
  }
  normalize(path) { const { drive, parts } = this.parse(path); return `${drive}:\\${parts.join('\\')}`; }
  node(path) {
    const { drive, parts } = this.parse(path);
    let n = this.drives[drive];
    for (const p of parts) { n = n.dir ? n.kids[p] : null; if (!n) return null; }
    return n;
  }
  exists(path) { return !!this.node(path); }
  isDir(path) { return !!this.node(path)?.dir; }
  writable(path) {
    const { drive } = this.parse(path);
    if (drive === 'A') throw new FsError('Drive A: is write-protected.');
  }
  // The directory that holds path, plus the name inside it.
  slot(path) {
    this.writable(path);
    const p = this.normalize(path), d = this.node(parent(p)), name = baseName(p);
    if (!d?.dir) throw new FsError(`Path not found: ${parent(p)}`);
    return { d, name, p };
  }
  list(path) {
    const n = this.node(path);
    if (!n?.dir) throw new FsError(`Path not found: ${path}`);
    return Object.entries(n.kids).map(([name, k]) => ({ name, dir: !!k.dir, size: sizeOf(k), t: k.t }));
  }
  read(path) {
    const n = this.node(path);
    if (!n || n.dir) throw new FsError(`File not found: ${path}`);
    return n.data;
  }
  write(path, data) {
    const { d, name } = this.slot(path);
    if (!validName(name)) throw new FsError(`${name} is not a valid file name.`);
    if (d.kids[name]?.dir) throw new FsError(`${name} is a directory.`);
    d.kids[name] = file(data, Date.now());
    this.save();
  }
  mkdir(path) {
    const { d, name } = this.slot(path);
    if (!validName(name)) throw new FsError(`${name} is not a valid directory name.`);
    if (d.kids[name]) throw new FsError(`${name} already exists.`);
    d.kids[name] = dir({}, Date.now());
    this.save();
  }
  rename(path, to) {
    const { d, name } = this.slot(path);
    to = to.trim().toUpperCase();
    if (!d.kids[name]) throw new FsError(`File not found: ${name}`);
    if (!validName(to)) throw new FsError(`${to || 'That'} is not a valid name.`);
    if (to === name) return;
    if (d.kids[to]) throw new FsError(`${to} already exists.`);
    d.kids[to] = d.kids[name]; delete d.kids[name];
    this.save();
  }
  remove(path) {
    const { d, name } = this.slot(path), n = d.kids[name];
    if (!n) throw new FsError(`File not found: ${name}`);
    if (n.dir && Object.keys(n.kids).length) throw new FsError(`${name} is not empty.`);
    delete d.kids[name];
    this.save();
  }
  // Copy a file or directory. If the destination is a directory, copy into it.
  copy(src, dst) {
    const s = this.node(src);
    if (!s) throw new FsError(`File not found: ${src}`);
    let to = this.normalize(dst);
    if (this.isDir(to)) to = join(to, baseName(this.normalize(src)));
    if (to === this.normalize(src)) throw new FsError('A file cannot be copied onto itself.');
    const { d, name } = this.slot(to);
    if (!validName(name)) throw new FsError(`${name} is not a valid name.`);
    if (d.kids[name]?.dir) throw new FsError(`${name} is a directory.`);
    const copy = structuredClone(s); copy.t = Date.now();
    d.kids[name] = copy;
    this.save();
    return to;
  }
  used(n) { return n.dir ? Object.values(n.kids).reduce((a, k) => a + this.used(k), 0) : sizeOf(n); }
  free(drive) { return Math.max(0, CAPACITY[drive] - this.used(this.drives[drive])); }
  format() { this.drives.C = dir({}, Date.now()); this.save(); }
}

export const fs = new FS();
