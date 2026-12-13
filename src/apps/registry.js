// Which program runs a .EXE, and which program opens each kind of file.
import { baseName, ext } from '../fs.js';
import { Clock } from './clock.js';
import { Notepad } from './notepad.js';
import { Calculator } from './calculator.js';
import { Calendar } from './calendar.js';
import { Cardfile } from './cardfile.js';
import { Paint } from './paint.js';
import { Write } from './write.js';
import { Reversi } from './reversi.js';
import { startTour } from '../tour.js';

const PROGRAMS = {
  'CALC.EXE': () => new Calculator(),
  'CALENDAR.EXE': () => new Calendar(),
  'CARDFILE.EXE': () => new Cardfile(),
  'CLOCK.EXE': () => new Clock(),
  'NOTEPAD.EXE': () => new Notepad(),
  'PAINT.EXE': () => new Paint(),
  'REVERSI.EXE': () => new Reversi(),
  'WRITE.EXE': () => new Write(),
};
const OPENERS = {
  TXT: p => new Notepad(p), BAT: p => new Notepad(p), INI: p => new Notepad(p),
  CAL: p => new Calendar(p),
  CRD: p => new Cardfile(p),
  PNT: p => new Paint(p),
  WRI: p => new Write(p),
};

// Returns { app } on success, or { error: [lines] } to show in a dialog.
export function launch(path) {
  const name = baseName(path), kind = ext(name);
  if (kind === 'EXE') {
    if (name === 'TOUR.EXE') return { run: startTour };
    const make = PROGRAMS[name];
    return make ? { app: make() } : { error: [`Cannot run ${name} yet.`, 'It arrives in a later version.'] };
  }
  const open = OPENERS[kind];
  if (!open) return { error: [`There is no program for .${kind || '(none)'} files.`] };
  const app = open(path);
  return app.loadError ? { error: app.loadError } : { app };
}
