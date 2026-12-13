# Back to 1985 — plan

An ode to Windows 1.0 (1985) that runs in the browser. It is not an emulator and not a copy:
it is a new system, written from scratch, that follows the rules of that era — **tiled**
windows (never overlapping), a 640 × 350 monochrome screen, a bitmap font, icons in a strip at
the bottom, and a handful of desk accessories.

**Name:** *Back to 1985*. Folder and repo: `back-to-1985`; inside the system (8.3 file names)
the executable is `BT1985.EXE`. The wordmark is set in our own bitmap font — chunky,
fixed-width, the way 1985 PC type looked — in EGA yellow on EGA blue. It never imitates the
Microsoft logo or the *Back to the Future* logo.

**Reference:** the *Windows 1.0 Features Demo* (YouTube `xiKwErpPwMs`), already cut into 51
frames in `../videos/xiKwErpPwMs/mudancas/`. The 17 most useful ones are in `moodboard/refs/`.

**Language:** the whole project is in English — UI, docs, code and site.

---

## 1. What Windows 1.0 was (what we are paying tribute to)

From the demo, frame by frame:

| Trait | How it shows up in the demo | How it enters Back to 1985 |
|---|---|---|
| Tiled windows | 2–4 windows share the screen, no overlap | Tiling manager: opening a window splits the space; closing gives it back |
| Only dialogs float | Thick black-bordered boxes on top ("Start Page Numbers At:") | Dialogs and captions are the only overlapping layer |
| Icon strip | Dithered grey footer holding icons of minimized apps | Minimize = become an icon in the footer; double-click restores |
| Black title bar | Centred white title, boxes in the corners | Same structure, our own glyphs |
| Per-window menu bar | File Edit Search… inside each window | Drop-down menus that open on press-and-hold |
| Thick scroll bars | Arrows and a grey "thumb" | Working scrolling in every text app |
| MS-DOS Executive | File list in columns + drives A B C | "Executive" — our shell, over a virtual file system |
| Accessories | Calendar, Cardfile, Clock, Calculator, Notepad, Terminal, Paint, Write | Our own versions, same spirit (see Phases 3–4) |
| Colour opening | EGA blue background, yellow text, drawn monitors | Boot sequence and the "Tour", in EGA |

## 2. System rules (never break)

1. **640 × 350 logical resolution**, scaled by integers only (2×, 3×…) with `image-rendering:
   pixelated`. No sub-pixel, no anti-aliasing. (One exception: screens smaller than
   640 × 350, such as phones, shrink it to fit.)
2. **Two palettes, and only two:** the desktop is black and white (+ 50 % dither for grey);
   the boot/Tour screens use the 16 EGA colours.
3. **Tile, never stack.** Only dialogs, open menus and captions sit on top.
4. **All ours:** font, icons, logo and texts are drawn/written for the project. No Microsoft
   logo or the "Microsoft Windows" name in the UI; the inspiration is credited in the credits.
5. **Mouse and keyboard:** everything works with both, as in 1985 (Alt opens the menu, arrows
   navigate, Tab switches window).
6. **Runs offline**, no dependencies, an `index.html` + JS — publishable on GitHub Pages.

## 3. Technique (recommendation)

- **Render to a 640 × 350 `<canvas>`.** Pixel-exact, with full control over the bitmap font
  and dithers. Editable text (Notepad, Write) is drawn on the canvas with our own caret; input
  comes from a hidden `<textarea>` for keyboard, IME and paste.
- **Vanilla JS in ES modules**, no build step. Each app is a module with `draw()`, `onKey()`,
  `onMouse()` and `menus`.
- **Virtual file system** in `localStorage` (drive C:) plus a read-only drive A: with sample
  files.
- **Our own bitmap font**, hand-drawn in `src/font.js`: 5-px-wide glyphs, 9-px caps,
  2-px descenders, in a 6 × 13 cell (about 106 columns × 26 lines on the 640 × 350 screen).

Alternative considered: build everything in DOM/CSS. Faster for text, but hard to keep pixel
exactness and dithers at every zoom. Canvas wins.

## 4. Phases

| Phase | Deliverable | Done when |
|---|---|---|
| **0** | Plan + mood board (this file and `moodboard/`) | You approve the visual direction and the name |
| **1** ✅ | Core: canvas, integer scaling, bitmap font, cursor, tiler, icon strip, title bar, drop-down menus, dialog | Open/close/minimize 3 empty windows and they tile themselves |
| **2** ✅ | **Executive** (MS-DOS Executive–style shell) + virtual file system | Browse drives/folders, open a file in the right app, rename, delete |
| **3** ✅ | Accessories: Clock, Calculator, Notepad, Calendar, Cardfile | Each one truly usable and saving to the virtual FS |
| **4** ✅ | Paint (line/rectangle/ellipse/fill/text tools, 8 × 8 patterns) and Write (bold/italic text, ruler, print = download PNG) | Draw the demo's pie chart from scratch inside the system |
| **5** ✅ | The ode: EGA boot, the **Tour** (an automatic demo that recreates the video's pacing with our own lines), a board game (Reversi) and the credits screen | The Tour plays on its own from start to end |
| **6** ✅ | Release: GitHub Pages, README, GIFs | Public link works |

## 5. Open decisions

1. ~~**Phase 1 in canvas** (recommended) or DOM.~~ Decided: canvas.
2. ~~**Tour soundtrack?**~~ Decided: an original eight-bar tune in Web Audio
   (`src/music.js`); M turns it on or off during the Tour.
