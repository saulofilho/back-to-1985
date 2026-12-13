// The Tour's tune: an original eight-bar loop for square lead, triangle bass and
// a soft arpeggio, synthesised with Web Audio. Written for this project.
const BPM = 116, EIGHTH = 60 / BPM / 2;
const n = s => s.trim().split(/\s+/).map(x => (x === '-' ? null : Number(x)));
// MIDI notes, eight eighths per bar. Chords: C, Am, F, G, C, Em, F–G, C.
const LEAD = n(
  '76 79 84 79 76 74 72 74  76 81 84 81 76 72 69 72  77 81 84 81 79 77 76 77  79 83 86 83 81 79 77 74 ' +
  '76 79 84 86 88 86 84 79  83 79 76 79 83 86 88 - 81 84 89 84 83 86 91 86  84 79 76 72 - - - -');
const BASS = n(
  '36 48 36 48 36 48 43 48  33 45 33 45 33 45 40 45  29 41 29 41 29 41 36 41  31 43 31 43 31 43 38 43 ' +
  '36 48 36 48 36 48 43 48  28 40 28 40 28 40 35 40  29 41 29 41 31 43 31 43  36 48 43 48 36 - - -');
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [52, 55, 59], [53, 57, 62], [60, 64, 67]];
const hz = m => 440 * 2 ** ((m - 69) / 12);

export class Music {
  constructor() { this.on = false; }
  start() {
    if (this.on) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ac ||= new AC();
    this.ac.resume?.();
    this.out = this.ac.createGain(); this.out.gain.value = 0.12; this.out.connect(this.ac.destination);
    Object.assign(this, { on: true, step: 0, at: this.ac.currentTime + 0.1 });
    this.timer = setInterval(() => this.schedule(), 50);
  }
  stop() {
    if (!this.on) return;
    this.on = false; clearInterval(this.timer);
    const g = this.out, t = this.ac.currentTime;
    g.gain.setTargetAtTime(0, t, 0.08);
    setTimeout(() => g.disconnect(), 600);
  }
  toggle() { if (this.on) this.stop(); else this.start(); }
  note(type, m, t, len, vol) {
    if (m == null) return;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(vol * 0.35, t + len * 0.6);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g); g.connect(this.out);
    o.start(t); o.stop(t + len + 0.02);
  }
  // Schedule notes a little ahead of time so timers never make the tune stumble.
  schedule() {
    while (this.at < this.ac.currentTime + 0.25) {
      const i = this.step % LEAD.length, bar = Math.floor(i / 8), t = this.at;
      this.note('square', LEAD[i], t, EIGHTH * 0.9, 0.22);
      this.note('triangle', BASS[i], t, EIGHTH * 0.95, 0.5);
      const ch = CHORDS[bar];
      this.note('square', ch[i % 3] + 12, t, EIGHTH * 0.4, 0.05);
      this.step++; this.at += EIGHTH;
    }
  }
}
