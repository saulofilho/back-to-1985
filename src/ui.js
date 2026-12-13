// Shared widgets drawn inside a window's client area.

export const SB = 16; // scroll bar width, including its left border line

const UP = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..'];
const DOWN = [...UP].reverse();

// Vertical scroll bar on the right edge of rect r. Returns its parts for hit tests,
// in coordinates relative to r.
export function vscroll(g, r, pos, max) {
  const x = r.x + r.w - SB, h = r.h, L = h - 28;
  g.vline(x, r.y, h);
  g.fill(x + 1, r.y, SB - 1, h, 'w');
  g.dither(x + 1, r.y + 14, SB - 1, L);
  g.hline(x, r.y + 13, SB); g.hline(x, r.y + h - 14, SB);
  g.bitmap(UP, x + 5, r.y + 4, { '#': 'k' });
  g.bitmap(DOWN, x + 5, r.y + h - 10, { '#': 'k' });
  const ty = max > 0 ? Math.round((L - 13) * pos / max) : 0;
  g.fill(x + 1, r.y + 14 + ty, SB - 1, 13, 'w');
  g.hline(x + 1, r.y + 14 + ty, SB - 1); g.hline(x + 1, r.y + 14 + ty + 12, SB - 1);
  return { x: r.w - SB, up: 13, down: h - 14, top: 14, len: L, thumb: 14 + ty };
}

// Mouse on a scroll bar. st keeps st.sb (from vscroll) and the drag state; y is
// relative to the bar's top. Returns the new top row, or null if not for the bar.
export function scrollMouse(st, type, x, y, top, max, page) {
  if (type === 'drag') {
    if (st.sbDrag == null) return null;
    const t = (y - st.sbDrag - st.sb.top) / Math.max(1, st.sb.len - 13);
    return Math.round(Math.max(0, Math.min(1, t)) * max);
  }
  if (type === 'up') { const was = st.sbDrag != null; st.sbDrag = null; return was ? top : null; }
  const part = scrollHit(st.sb, x, y);
  if (!part) return null;
  if (part === 'thumb') { st.sbDrag = y - st.sb.thumb; return top; }
  return Math.max(0, Math.min(max, top + { up: -1, down: 1, pageup: -page, pagedown: page }[part]));
}

// Which part of a scroll bar a relative point hits.
export function scrollHit(sb, x, y) {
  if (!sb || x < sb.x) return null;
  if (y < sb.up) return 'up';
  if (y > sb.down) return 'down';
  if (y < sb.thumb) return 'pageup';
  if (y >= sb.thumb + 13) return 'pagedown';
  return 'thumb';
}
