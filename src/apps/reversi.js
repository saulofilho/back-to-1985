// Reversi — you play black against the computer. Outflank a line of the other
// colour to turn it over; most discs at the end wins.
import { tw } from '../gfx.js';
import { LINE } from '../font.js';

const DIRS = [-9, -8, -7, -1, 1, 7, 8, 9];
const WEIGHTS = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, -1, -1, -1, -1, -2, 10,
  5, -2, -1, -1, -1, -1, -2, 5,
  5, -2, -1, -1, -1, -1, -2, 5,
  10, -2, -1, -1, -1, -1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];
const SKILLS = ['Beginner', 'Novice', 'Expert', 'Master'], DEPTHS = [1, 2, 4, 6];
const YOU = 1, CPU = -1, STATUS = 16;

// Discs that playing at i would turn over for side.
export function flips(b, i, side) {
  if (b[i]) return [];
  const out = [];
  for (const d of DIRS) {
    const run = [];
    let j = i + d;
    while (j >= 0 && j < 64 && Math.abs((j % 8) - ((j - d) % 8)) <= 1 && b[j] === -side) { run.push(j); j += d; }
    if (run.length && j >= 0 && j < 64 && Math.abs((j % 8) - ((j - d) % 8)) <= 1 && b[j] === side) out.push(...run);
  }
  return out;
}
export const movesFor = (b, side) => {
  const out = [];
  for (let i = 0; i < 64; i++) { const f = flips(b, i, side); if (f.length) out.push({ i, f }); }
  return out;
};
const play = (b, m, side) => { const n = b.slice(); n[m.i] = side; for (const j of m.f) n[j] = side; return n; };
const count = (b, side) => b.reduce((s, v) => s + (v === side), 0);

function evaluate(b, side) {
  let s = 0;
  for (let i = 0; i < 64; i++) s += b[i] * WEIGHTS[i];
  s += (movesFor(b, 1).length - movesFor(b, -1).length) * 4;
  return s * side;
}
// Alpha-beta search; returns { score, move }.
function search(b, side, depth, alpha, beta) {
  const ms = movesFor(b, side);
  if (!ms.length) {
    if (!movesFor(b, -side).length) return { score: (count(b, side) - count(b, -side)) * 1000 };
    if (depth === 0) return { score: evaluate(b, side) };
    return { score: -search(b, -side, depth - 1, -beta, -alpha).score };
  }
  if (depth === 0) return { score: evaluate(b, side) };
  let best = { score: -Infinity, move: ms[0] };
  ms.sort((p, q) => WEIGHTS[q.i] - WEIGHTS[p.i]);
  for (const m of ms) {
    const s = -search(play(b, m, side), -side, depth - 1, -beta, -alpha).score;
    if (s > best.score) best = { score: s, move: m };
    alpha = Math.max(alpha, s);
    if (alpha >= beta) break;
  }
  return best;
}
export const bestMove = (b, side, depth) => search(b, side, depth, -Infinity, Infinity).move;

export class Reversi {
  constructor() {
    Object.assign(this, { title: 'Reversi', icon: 'REV', skill: 1, cursor: 19, hint: null });
    this.newGame();
    this.menus = [
      {
        label: 'Game', items: () => [
          { label: 'New Game', action: () => this.newGame() },
          { label: 'Hint', disabled: this.turn !== YOU || this.over, action: () => { this.hint = bestMove(this.b, YOU, 2)?.i ?? null; } },
          { label: 'Pass', disabled: !this.mustPass, action: () => this.pass() },
          '-',
          { label: 'Exit', action: () => this.wm.close(this.win) },
        ],
      },
      { label: 'Skill', items: () => SKILLS.map((s, i) => ({ label: s, checked: this.skill === i, action: () => { this.skill = i; } })) },
    ];
  }
  newGame() {
    this.b = new Array(64).fill(0);
    this.b[27] = this.b[36] = CPU; this.b[28] = this.b[35] = YOU;
    Object.assign(this, { turn: YOU, over: false, hint: null, wait: 0, msg: 'Your move. You are black.' });
  }
  get mustPass() { return this.turn === YOU && !this.over && !movesFor(this.b, YOU).length; }
  // Place a disc for whoever's turn it is. Returns true if the move was legal.
  place(i) {
    const f = flips(this.b, i, this.turn);
    if (this.over || !f.length) return false;
    this.b = play(this.b, { i, f }, this.turn);
    this.last = i; this.hint = null;
    this.next();
    return true;
  }
  pass() { if (this.mustPass) { this.turn = CPU; this.wait = 6; this.msg = 'You pass.'; } }
  next() {
    const other = -this.turn;
    if (movesFor(this.b, other).length) {
      this.turn = other;
      this.msg = other === YOU ? 'Your move.' : 'The computer is thinking...';
      if (other === CPU) this.wait = 6;
    } else if (movesFor(this.b, this.turn).length) {
      this.msg = this.turn === YOU ? 'The computer must pass. Your move.' : 'You must pass.';
      if (this.turn === CPU) this.wait = 8;
    } else this.finish();
  }
  finish() {
    this.over = true;
    const y = count(this.b, YOU), c = count(this.b, CPU);
    this.msg = y > c ? `You win, ${y} to ${c}.` : y < c ? `The computer wins, ${c} to ${y}.` : `A tie at ${y} each.`;
  }
  // The computer moves a moment after its turn starts (ticks are 100 ms).
  tick() {
    if (this.over || !this.wait) return false;
    if (--this.wait) return false;
    if (this.turn === CPU) {
      const m = bestMove(this.b, CPU, DEPTHS[this.skill]);
      if (m) this.place(m.i); else this.next();
    } else if (this.mustPass) { this.turn = CPU; this.wait = 6; this.msg = 'You pass.'; }
    return true;
  }

  // ---- drawing -------------------------------------------------------------
  geom(r) {
    const size = Math.max(16, Math.floor(Math.min(r.w - 8, r.h - STATUS - 6) / 8)) ;
    return { size, x: (r.w - size * 8) >> 1, y: Math.max(2, (r.h - STATUS - size * 8) >> 1) };
  }
  cellPoint(i) { const q = this.geom(this.r); return [q.x + (i % 8) * q.size + (q.size >> 1), q.y + Math.floor(i / 8) * q.size + (q.size >> 1)]; }
  disc(g, cx, cy, rad, side) {
    for (let dy = -rad; dy <= rad; dy++) {
      const half = Math.floor(Math.sqrt(rad * rad - dy * dy + rad * 0.8));
      g.fill(cx - half, cy + dy, half * 2 + 1, 1, 'k');
      if (side === YOU) continue;
      const inner = Math.floor(Math.sqrt(Math.max(0, (rad - 1) ** 2 - dy * dy + rad * 0.8)));
      if (Math.abs(dy) < rad) g.fill(cx - inner + 1, cy + dy, Math.max(0, inner * 2 - 1), 1, 'w');
    }
  }
  draw(g, r, active) {
    this.r = r;
    const q = this.geom(r), s = q.size, ox = r.x + q.x, oy = r.y + q.y;
    g.dither(r.x, r.y, r.w, r.h - STATUS);
    g.fill(ox, oy, s * 8 + 1, s * 8 + 1, 'w');
    for (let k = 0; k <= 8; k++) { g.hline(ox, oy + k * s, s * 8 + 1); g.vline(ox + k * s, oy, s * 8 + 1); }
    for (let i = 0; i < 64; i++) {
      const cx = ox + (i % 8) * s + (s >> 1), cy = oy + Math.floor(i / 8) * s + (s >> 1);
      if (this.b[i]) this.disc(g, cx, cy, Math.max(3, (s >> 1) - 3), this.b[i]);
      if (i === this.hint || (active && i === this.cursor && this.keyed)) {
        const x = ox + (i % 8) * s, y = oy + Math.floor(i / 8) * s;
        for (let k = 2; k < s - 1; k += 2) { g.invert(x + k, y + 2, 1, 1); g.invert(x + k, y + s - 2, 1, 1); g.invert(x + 2, y + k, 1, 1); g.invert(x + s - 2, y + k, 1, 1); }
      }
    }
    const sy = r.y + r.h - STATUS;
    g.fill(r.x, sy, r.w, STATUS, 'w'); g.hline(r.x, sy, r.w);
    g.text(this.msg, r.x + 4, sy + 2);
    const score = `You ${count(this.b, YOU)}  Computer ${count(this.b, CPU)}`;
    if (tw(this.msg) + tw(score) + 16 < r.w) g.text(score, r.x + r.w - 4 - tw(score), sy + 2);
  }
  drawIcon(g, x, y, w, h) {
    const cx = x + (w >> 1), cy = y + (h >> 1);
    this.disc(g, cx - 5, cy, 4, YOU); this.disc(g, cx + 5, cy, 4, CPU);
  }

  // ---- input -----------------------------------------------------------------
  onMouse(type, x, y) {
    if (type !== 'down' || !this.r || this.turn !== YOU) return;
    const q = this.geom(this.r), col = Math.floor((x - q.x) / q.size), row = Math.floor((y - q.y) / q.size);
    if (col < 0 || col > 7 || row < 0 || row > 7) return;
    this.keyed = false;
    if (!this.place(row * 8 + col) && !this.over) this.msg = 'You cannot play there.';
  }
  onKey(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
    if (step) {
      const c = this.cursor + step;
      if (c >= 0 && c < 64 && !(Math.abs(step) === 1 && Math.floor(c / 8) !== Math.floor(this.cursor / 8))) this.cursor = c;
      this.keyed = true; return true;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (this.turn === YOU && !this.place(this.cursor) && !this.over) this.msg = 'You cannot play there.';
      return true;
    }
    return false;
  }
}
