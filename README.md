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

## What works (version 0.1 — Phase 1)

- **Tiling:** one window fills the wall; more windows split into two columns automatically.
- **Title bars** with the Control menu (Restore, Icon, Zoom, Close) and a zoom box.
- **Drop-down menus**: click to open and click to choose, or press, slide and release.
- **Icon strip** at the bottom: minimized windows live there; double-click to restore.
- **Dialogs** with a default button (Enter) and a cancel button (Esc).
- **Programs:** Executive (lists and runs programs), Clock (analog or digital, with a live
  face on its icon), README (scrolling text with a working scroll bar).
- **End Session** from the Executive, and back.

## Keys

| Key | Does |
|---|---|
| Tab / Shift+Tab | Next / previous window |
| Alt or F10 | Open the menu bar |
| Arrows, Enter, Esc | Move in menus, choose, close |
| Arrows + Enter (Executive) | Pick a program and run it |
| Arrows, Page Up/Down (README) | Scroll |

## Layout

```
index.html          the page: one canvas
src/font.js         the hand-drawn bitmap font
src/gfx.js          1-bit drawing: rects, dither, lines, text, pointer
src/wm.js           window manager: tiling, menus, icons, dialogs, input
src/ui.js           shared widgets (scroll bar)
src/apps/           Executive, Clock, README reader
moodboard/          visual direction and reference frames
PLAN.md             phases and rules
```

The plan for the next phases (Executive with a virtual file system, accessories, Paint and
Write, the Tour) is in [PLAN.md](PLAN.md).
