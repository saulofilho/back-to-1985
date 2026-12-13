# Back to 1985

An ode to the 1985 windowing desktop, built from scratch for the browser. Windows never
overlap: each new one takes its share of the wall, like a tile. Only menus and dialogs float
on top. The screen is 640 × 350 in pure black and white, scaled up by whole pixels only.

It is not an emulator and copies nothing: the font, icons, pointer and words were all made
for this project. Inspired by the *Windows 1.0 Features Demo* (1985). Not affiliated with
Microsoft.

## Run it

Any static server works. From this folder:

```bash
python3 -m http.server 8997
```

Then open <http://localhost:8997/>.

## What works (version 0.5 — Phases 1 to 5)

- **Boot screen** in EGA colours: a memory test, then the BACK TO 1985 wordmark. Any key
  or click skips it; add `?noboot` to the address to start straight on the desktop.
- **The Tour** (`TOUR.EXE`): an automatic demonstration that plays the real system on its
  own: its pointer opens programs, types, draws the pie chart, sets a memo in Write and
  plays Reversi, with captions on the icon strip and an original Web Audio tune. About two
  minutes; any key or click leaves it, M turns the music on or off.
- **Reversi:** you play black against the computer, at four skill levels (search depth
  1, 2, 4 and 6), with a hint; mouse or arrows and Enter.
- **Credits** from the Executive's Special menu, and at the end of the Tour.

- **Tiling:** one window fills the wall; more windows split into two columns automatically.
- **Title bars** with the Control menu (Restore, Icon, Zoom, Close) and a zoom box.
- **Drop-down menus**: click to open and click to choose, or press, slide and release.
- **Icon strip** at the bottom: minimized windows live there; double-click to restore.
- **Dialogs** with a default button (Enter), a cancel button (Esc) and, when needed, a text
  field.
- **Two drives:** A: is a write-protected system disk with the programs and some sample
  files; C: is a 10 MB "hard disk" kept in the browser's localStorage. File names follow
  the DOS 8.3 rule.
- **Executive:** browse drives and directories, short or long listings sorted by name,
  date, size or kind; run programs, open text files, copy, rename, delete, create and change
  directories, and format drive C:.
- **Notepad:** edits .TXT, .BAT and .INI files with word wrap, mouse and Shift selection,
  undo, Find and Find Next, and a time stamp (F5).
- **Calculator:** four functions, square root, percent, sign, and memory (MC, MR, M+, M−),
  by mouse or keyboard.
- **Calendar:** a day of hourly appointments and a month view that marks busy days; saved as
  .CAL files. Try `A:\SAMPLES\NOV1985.CAL`.
- **Cardfile:** a stack of index cards sorted by their index line; add, duplicate, delete,
  go to and find; saved as .CRD files. Try `A:\SAMPLES\CONTACTS.CRD`.
- **Paint:** a 1-bit drawing program with 14 tools (select, scroll, text, spray, pencil,
  brush, eraser, fill, line, polygon, rectangles and ovals, outlined or filled), five line
  widths and 16 patterns. Select, move, cut, copy and paste parts of a picture; invert and
  flip them; type in bold, italic, underlined or large text; undo up to 20 steps. Shift
  keeps lines at 45° and shapes square. Saved as .PNT files; Print saves a PNG. Try
  `A:\SAMPLES\CHART.PNT`, the pie chart drawn in Paint for this phase.
- **Write:** a word processor with bold, italic and underlined text, left, centred or
  right paragraphs in normal or large size, a ruler, Find, and Print to a PNG page. Text
  copied inside Write keeps its styles. Saved as .WRI files. Try `A:\SAMPLES\INVITE.WRI`.
- **Clock:** analog or digital, with a live face on its icon.
- **Saving:** File → New, Open, Save, Save As. Files on A: are saved as a copy on C:, and a
  program asks to save changes before it closes.
- **Clipboard:** Cut, Copy and Paste share the computer's own clipboard (Cmd or Ctrl with
  C, X and V), so text moves in and out of the system.
- **End Session** from the Executive, and back.

## Keys

| Key | Does |
|---|---|
| Tab / Shift+Tab | Next / previous window |
| Alt or F10 | Open the menu bar |
| Arrows, Enter, Esc | Move in menus, choose, close |
| Arrows + Enter (Executive) | Pick a file and open it |
| Backspace / Delete (Executive) | Go up a directory / delete the selected file |
| A letter (Executive) | Jump to the next name that starts with it |
| Cmd/Ctrl + C, X, V, A, Z, S | Copy, cut, paste, select all, undo, save |
| Shift + arrows (Notepad) | Select |
| F3 / F5 (Notepad) | Find next / type the time and date |
| Page Up/Down (Calendar) | Previous / next day (or month) |
| F7 / F6 / Page Up/Down (Cardfile) | Add a card / edit the index line / flip |
| Enter, Esc, @ (Calculator) | Equals, clear, square root |
| Cmd/Ctrl + B, I, U (Write) | Bold, italic, underline |
| Shift while drawing (Paint) | Lines at 45°, squares and circles |
| Arrows (Paint) | Nudge a selection, or scroll the picture |
| Arrows + Enter (Reversi) | Pick a square and play |
| M (Tour) | Music on or off; any other key leaves the Tour |

## Layout

```
index.html          the page: one canvas
src/font.js         the hand-drawn bitmap font
src/gfx.js          1-bit drawing: rects, dither, lines, text, pointer
src/wm.js           window manager: tiling, menus, icons, dialogs, input
src/ui.js           shared widgets (scroll bar)
src/textedit.js     text editing: wrap, caret, selection, undo
src/doc.js          the shared File menu: New, Open, Save, Save As
src/richedit.js     styled text for Write: character styles, paragraph formats
src/bitmap.js       1-bit pictures for Paint: patterns, lines, shapes, fill, text
src/samples.js      the sample picture on drive A:
src/screens.js      the EGA boot screen, wordmark and credits
src/tour.js         the Tour: a scripted pointer that drives the real system
src/music.js        the Tour's original tune, in Web Audio
src/fs.js           virtual file system: drive A: (built in) and C: (localStorage)
src/texts.js        the text files on the disks
src/apps/           Executive, Notepad, Calculator, Calendar, Cardfile, Clock, Paint, Write, Reversi
moodboard/          visual direction and reference frames
PLAN.md             phases and rules
```

The plan for the next phases (the release on GitHub Pages) is in [PLAN.md](PLAN.md).
