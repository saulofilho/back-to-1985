// Which program runs a .EXE, and which program opens each kind of file.
import { fs, baseName, ext } from '../fs.js';
import { Clock } from './clock.js';
import { Reader } from './reader.js';

const PROGRAMS = {
  'CLOCK.EXE': () => new Clock(),
};
const VIEWERS = {
  TXT: (name, text) => new Reader(name, text),
  BAT: (name, text) => new Reader(name, text),
  INI: (name, text) => new Reader(name, text),
};

// Returns { app } on success, or { error: [lines] } to show in a dialog.
export function launch(path) {
  const name = baseName(path), kind = ext(name);
  if (kind === 'EXE') {
    const make = PROGRAMS[name];
    return make ? { app: make() } : { error: [`Cannot run ${name} yet.`, 'It arrives in a later version.'] };
  }
  const view = VIEWERS[kind];
  if (!view) return { error: [`There is no program for .${kind || '(none)'} files.`] };
  return { app: view(name, fs.read(path)) };
}
