// Every text file shipped on the disks. All written for this project.

export const README = `BACK TO 1985

An ode to the 1985 windowing desktop, built from scratch for the browser.

Windows never overlap here. Each new window takes its share of the wall, like a tile. Only menus and dialogs float on top.

THE EXECUTIVE
- Drive A: is the system disk. It is write-protected.
- Drive C: is your hard disk. What you put there stays in this browser.
- Double-click a directory to go in, or .. to go back up.
- Double-click a program to run it, or a file to open it in its program.
- The File menu copies, renames and deletes. Copy something from A: to C: to make it yours.
- The View menu switches between short and long lists and changes the order.

THE MOUSE
- Click a menu name to open it, then click an item. Or press, slide and release.
- The box at the left of a title bar holds the Control menu: Icon, Zoom, Close.
- The box at the right zooms a window to the whole wall, and back.
- Double-click an icon at the bottom to bring its window back.

THE KEYBOARD
- Tab and Shift+Tab move between windows.
- Alt or F10 opens the menu bar. Arrows move, Enter chooses, Esc closes.
- In the Executive: arrows pick, Enter opens, Backspace goes up, Delete deletes, a letter jumps to the next name that starts with it.
- Cmd or Ctrl with C, X and V copies, cuts and pastes; with A selects all, with Z undoes, with S saves.

THE ACCESSORIES
- Notepad edits text files. Find is in the Search menu; F5 types the time and date.
- Calculator: type numbers and + - * /, Enter for =, Esc to clear, @ for the square root.
- Calendar keeps appointments by the hour. Page Up and Page Down change the day; the View menu shows the whole month. Try A:\SAMPLES\NOV1985.CAL.
- Cardfile keeps a stack of index cards. F7 adds a card, F6 changes its index line, Page Up and Page Down flip through. Try A:\SAMPLES\CONTACTS.CRD.
- Files on A: cannot be changed: Save offers to save a copy on C:.

PAINT AND WRITE
- Paint draws in black and white. Pick a tool on the left, a line width and a pattern at the bottom. Shift keeps lines straight and shapes round. Try A:\SAMPLES\CHART.PNT.
- Write sets text in bold, italic or underline (Cmd or Ctrl with B, I, U), and paragraphs left, centred or right, normal or large. Try A:\SAMPLES\INVITE.WRI.
- Print in both saves a PNG picture of the work on your computer.

THE TOUR AND A GAME
- TOUR.EXE plays the whole system on its own, with music. Any key or click leaves it; M turns the music off.
- REVERSI.EXE: you are black. Outflank the computer's discs to turn them over. The Skill menu sets how hard it thinks.
- The Special menu of the Executive shows the credits.

This is version 1.0.

Inspired by the Windows 1.0 Features Demo (1985). Not affiliated with Microsoft. The type, icons and words here were made for this project.`;

export const LETTER = `November 20, 1985

Dear Ms. Okafor,

Thank you for the order of twelve tape decks. They leave our warehouse on Monday and should reach your store by the end of the week.

The price list for next spring is enclosed. Turntables go down a little; speakers stay where they are.

Sincerely,

R. Almeida
Sound Supply Co.`;

export const MEMO = `MEMO

To: Everyone on the third floor
From: Facilities
Re: The new machines

The new computers arrive on Thursday. Each one has a mouse. Please do not lift the mouse off the desk to point at the screen; it only works on the desk.

Training is Friday at 9:00 in the small meeting room. Coffee will be there.`;

export const SALES = `QUARTERLY SALES          UNITS

Turntables                 412
Tape decks                 918
Speakers                 1,307
Headphones                 655
Accessories                240
                        ------
Total                    3,532

Best month: October.
Worst month: July (the store was closed for two weeks).`;

export const WELCOME = `WELCOME TO DRIVE C:

This is your hard disk. Anything you copy, create or rename here is kept in this browser, and is still here the next time you come back.

To start, copy a file from A:\\SAMPLES to here, then rename it.

To clear the disk, choose Format Data Disk from the Special menu.`;

export const AUTOEXEC = `PROMPT $P$G
PATH C:\\;A:\\
BT1985`;

// A cardfile of (made-up) contacts, saved the way Cardfile saves .CRD files.
export const CONTACTS = JSON.stringify({ cards: [
  { title: 'Almeida, R.', body: 'Sound Supply Co.\n14 Harbor Road\nPortland, ME 04101\n(207) 555-0148\n\nShips on Mondays.' },
  { title: 'Bianchi, Lucia', body: 'Bianchi Records\n220 Elm Street\nChicago, IL 60610\n(312) 555-0193\n\nWants the spring price list.' },
  { title: 'Doyle, Frank', body: 'Doyle & Sons Hi-Fi\n9 Mill Lane\nAustin, TX 78701\n(512) 555-0167' },
  { title: 'Kim, Grace', body: 'Accountant\n(415) 555-0122\n\nQuarterly figures due on the 15th.' },
  { title: 'Okafor, Ada', body: 'Okafor Audio\n71 Pine Avenue\nAtlanta, GA 30303\n(404) 555-0136\n\nOrdered 12 tape decks.' },
  { title: 'Tanaka, Ken', body: 'Repairs\n(206) 555-0181\n\nFixes turntables. Closed Wednesdays.' },
] });

// A calendar file: appointments around November 20, 1985.
export const PLANNER = JSON.stringify({
  '1985-11-18': { 9: 'Staff meeting', 14: 'Call Sound Supply about deck order' },
  '1985-11-19': { 10: 'Dentist', 15: 'Finish quarterly sales figures' },
  '1985-11-20': { 9: 'New computers arrive', 12: 'Lunch with Grace Kim', 16: 'Try the mouse' },
  '1985-11-21': { 11: 'Training in the small meeting room' },
  '1985-11-22': { 9: 'Ship order to Okafor Audio', 17: 'Office party' },
});

// A Write document. Each paragraph: [align, large, [[text, style], ...]];
// style bits: 1 bold, 2 italic, 4 underline.
const wri = paras => {
  let text = '', styles = [];
  paras.forEach(([, , runs], i) => {
    if (i) { text += '\n'; styles.push(0); }
    for (const [t, s] of runs) { text += t; styles.push(...new Array(t.length).fill(s)); }
  });
  const runs = [];
  for (let i = 0; i < styles.length;) { let j = i; while (j < styles.length && styles[j] === styles[i]) j++; runs.push(`${j - i}:${styles[i]}`); i = j; }
  return JSON.stringify({ write: 1, text, styles: runs.join(','), paras: paras.map(([a, l]) => [a, l]) });
};

export const INVITE = wri([
  ['center', 1, [['You are invited', 1]]],
  ['center', 0, [['to the ', 0], ['end of the year', 2], [' office party', 0]]],
  ['left', 0, []],
  ['left', 0, [['When: ', 1], ['Friday, November 22, 1985, at 5:00 PM', 0]]],
  ['left', 0, [['Where: ', 1], ['the big meeting room, second floor', 0]]],
  ['left', 0, []],
  ['left', 0, [['Bring something to share. The new computers will be on show, and everyone gets a turn with the mouse. ', 0], ['Please', 4], [' reply to Grace Kim by Wednesday.', 0]]],
  ['left', 0, []],
  ['right', 0, [['The Office Committee', 2]]],
]);
