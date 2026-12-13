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

## What works (version 0.2 — Phases 1 and 2)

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
- **Programs:** Clock (analog or digital, with a live face on its icon) and a text reader
  for .TXT, .BAT and .INI files, with a working scroll bar.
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
| Arrows, Page Up/Down (README) | Scroll |

## Layout

```
index.html          the page: one canvas
src/font.js         the hand-drawn bitmap font
src/gfx.js          1-bit drawing: rects, dither, lines, text, pointer
src/wm.js           window manager: tiling, menus, icons, dialogs, input
src/ui.js           shared widgets (scroll bar)
src/fs.js           virtual file system: drive A: (built in) and C: (localStorage)
src/texts.js        the text files on the disks
src/apps/           Executive, Clock, text reader, and the program registry
moodboard/          visual direction and reference frames
PLAN.md             phases and rules
```

The plan for the next phases (accessories, Paint and Write, the Tour) is in [PLAN.md](PLAN.md).
