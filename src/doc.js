// Shared behaviour for programs that edit one file: the File menu (New, Open,
// Save, Save As, Exit), "Save changes?" before losing work, and error dialogs.
// A subclass provides serialize(), deserialize(text) and reset().
import { fs, FsError, baseName, parent } from './fs.js';

export class Doc {
  constructor(kind, ext) { Object.assign(this, { kind, ext, path: null, dirty: false, loadError: null }); }
  get name() { return this.path ? baseName(this.path) : '(untitled)'; }
  get title() { return `${this.kind} - ${this.name}`; }

  tryLoad(path) {
    try { this.deserialize(fs.read(path)); this.path = fs.normalize(path); this.dirty = false; }
    catch (e) { this.loadError = e instanceof FsError ? [e.message] : [`${baseName(path)} is not a ${this.kind} file.`]; }
  }
  fail(e) {
    if (e instanceof FsError) this.wm.alert([e.message]);
    else if (e instanceof SyntaxError) this.wm.alert([`That is not a ${this.kind} file.`]);
    else throw e;
  }
  fileMenu() {
    return {
      label: 'File', items: () => [
        { label: 'New', action: () => this.guard(() => { this.reset(); this.path = null; this.dirty = false; }) },
        { label: 'Open...', action: () => this.guard(() => this.openDialog()) },
        { label: 'Save', action: () => this.save() },
        { label: 'Save As...', action: () => this.saveAs() },
        '-',
        { label: 'Exit', action: () => this.wm.close(this.win) },
      ],
    };
  }
  // A path the user typed: relative names go to C:\, and get our extension.
  resolve(v) {
    let p = v.includes(':') ? v : `C:\\${v}`;
    if (!baseName(p).includes('.')) p += `.${this.ext}`;
    return fs.normalize(p);
  }
  openDialog() {
    const here = this.path ? parent(this.path) : 'C:\\';
    this.wm.dialog({
      lines: [`Open ${this.kind} file:`], field: { value: here.endsWith('\\') ? here : `${here}\\` },
      onClose: (b, v) => {
        if (b !== 0 || !v) return;
        try {
          const p = this.resolve(v), text = fs.read(p);
          this.deserialize(text); this.path = p; this.dirty = false;
        } catch (e) { this.fail(e); }
      },
    });
  }
  save(then) {
    if (!this.path || this.path.startsWith('A:')) return this.saveAs(then);
    try { fs.write(this.path, this.serialize()); this.dirty = false; then?.(); } catch (e) { this.fail(e); }
  }
  saveAs(then) {
    const value = this.path && !this.path.startsWith('A:') ? this.path : `C:\\${this.path ? baseName(this.path) : `UNTITLED.${this.ext}`}`;
    this.wm.dialog({
      lines: ['Save file as:'], field: { value },
      onClose: (b, v) => {
        if (b !== 0 || !v) return;
        try { const p = this.resolve(v); fs.write(p, this.serialize()); this.path = p; this.dirty = false; then?.(); }
        catch (e) { this.fail(e); }
      },
    });
  }
  // Run fn, but offer to save unsaved changes first.
  guard(fn) {
    if (!this.dirty) return fn();
    this.wm.dialog({
      lines: [`Save changes to ${this.name}?`], buttons: ['Yes', 'No', 'Cancel'], cancel: 2,
      onClose: b => { if (b === 0) this.save(fn); else if (b === 1) fn(); },
    });
  }
  onClose() {
    if (!this.dirty) return true;
    this.guard(() => { this.dirty = false; this.wm.close(this.win); });
    return false;
  }
}
