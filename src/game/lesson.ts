// The first lesson: a dummy, one thing at a time, and no going on until it has been done.
import type { Input } from './input';
import type { Match } from './match';
import type { Drill } from '../sim/dummy';
import type { SwingReport } from '../sim/measure';
import type { SimEvent } from '../sim/types';

interface Step { title: string; text: (i: Input) => string; need: number; drill?: Drill; line?: number; swing?: (r: SwingReport) => boolean; /** Said when a try was nearly right. */ hint?: (r: SwingReport) => string; heard?: (e: SimEvent, m: Match) => boolean; walk?: boolean }
const hit = (r: SwingReport) => r.who === 0 && r.hits.length > 0, met = (r: SwingReport) => r.who === 1 && (r.clash === 'parry' || r.clash === 'perfect'), cut = (i: Input) => (i.pad.live ? 'Hold the right trigger, push the right stick' : 'Hold the left mouse button, move the mouse'), guard = (i: Input) => (i.pad.live ? 'Hold the left trigger and push the right stick' : 'Hold the right mouse button and move the mouse');
const missed = (r: SwingReport) => (r.who === 0 && !r.hits.length ? (r.distance > 1.9 ? 'Too far away. Step in as you swing.' : 'It went past. Let go when he is in front of you.') : '');
const late = (r: SwingReport) => (r.who !== 1 || met(r) ? '' : !r.guard ? 'Your guard was down.' : r.guard.up < 0.12 ? 'Too late. Raise it as soon as you see the red mark.' : r.thrust ? 'For the point, keep the guard in the middle.' : r.guard.off === null ? 'A guard held in the middle only stops thrusts. Move it to the side of the red arc.' : 'Wrong side. Go to the red arc.');
export const STEPS: Step[] = [
  { title: 'Stand up straight', text: (i) => (i.pad.live ? 'Walk round him with the left stick.' : `Walk round him with ${['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((k) => i.label(k)).join(' ')}. The mouse turns you.`), need: 4, walk: true, drill: 'stand' },
  { title: 'A cut from your right', text: (i) => `${cut(i)} to the left, and let go. The blade goes the way you moved.`, need: 2, drill: 'stand', swing: (r) => hit(r) && !r.thrust && r.dir.x < -0.4, hint: (r) => (r.who === 0 && r.hits.length && r.dir.x > 0.2 ? 'That one came from the other side.' : missed(r)) },
  { title: 'And one from your left', text: (i) => `${cut(i)} to the right, and let go. Hold it longer and it hits harder.`, need: 2, drill: 'stand', swing: (r) => hit(r) && !r.thrust && r.dir.x > 0.4, hint: missed },
  { title: 'The point', text: (i) => (i.pad.live ? 'Hold the right bumper and let go to thrust.' : 'Hold the left button, push the mouse up, let go. A thrust is the fastest way through mail.'), need: 2, drill: 'stand', swing: (r) => hit(r) && r.thrust, hint: missed },
  { title: 'Guard your left', text: (i) => `He will cut at your left side. ${guard(i)} left, to the red arc.`, need: 2, drill: 'attack', line: 0, swing: met, hint: late },
  { title: 'Guard your right', text: () => 'The same, from the other side.', need: 2, drill: 'attack', line: 1, swing: met, hint: late },
  { title: 'Over your head', text: () => 'Now from above. The guard goes up.', need: 2, drill: 'attack', line: 2, swing: met, hint: late },
  { title: 'A thrust', text: () => 'A red diamond means the point is coming. Keep the guard in the middle and still.', need: 2, drill: 'attack', line: 3, swing: met, hint: late },
  { title: 'Answer him', text: () => 'He will come from anywhere. Stop him, then hit him at once, before he has his weapon back.', need: 2, drill: 'mixed', swing: (r) => r.who === 0 && r.hits.length > 0, hint: late },
  { title: 'Get out of the way', text: (i) => `Some blows are too heavy to stop. Hold ${i.pad.live ? 'the left stick' : i.label('KeyA')} to one side and tap ${i.label('ShiftLeft')}.`, need: 2, drill: 'attack', line: 2, heard: (e) => e.type === 'whiff' && e.who === 1 },
  { title: 'The boot', text: (i) => `A man behind a good guard still has knees. Step close and press ${i.label('KeyF')}.`, need: 2, drill: 'guard', line: 0, heard: (e) => e.type === 'kick' && e.who === 0 && e.landed },
];
export class Lesson {
  at = 0; done = 0; over = false; private said = 0; private note = ''; private walked = 0; private px = 0; private pz = 0; private counted = new Set<SwingReport>(); private guarded = -9; private shown = '';
  constructor(private m: Match, private input: Input, private box: HTMLElement, private good: () => void, private end: () => void) { m.heard = (e) => this.hear(e); m.dummy!.follows = true; this.begin(); }
  private get step() { return STEPS[this.at]; }
  private begin() { const s = this.step, d = this.m.dummy!; this.done = 0; this.note = ''; if (s.drill) { d.drill = s.drill; d.line = s.line ?? 0; } const p = this.m.me.pos; this.px = p.x; this.pz = p.z; this.walked = 0; for (const r of this.m.measure!.last) if (r) this.counted.add(r); }
  private hit() { this.done++; this.note = ''; this.good(); if (this.done < this.step.need) return; if (this.at + 1 >= STEPS.length) { this.over = true; this.m.heard = null; this.end(); return; } this.at++; this.begin(); }
  private hear(e: SimEvent) { if (!this.over && this.step.heard?.(e, this.m)) this.hit(); }
  /** Skip what is already known. */
  skip() { if (this.over) return; if (this.at + 1 >= STEPS.length) { this.over = true; this.m.heard = null; this.end(); return; } this.at++; this.begin(); }
  frame(dt: number) {
    if (this.over) return; const s = this.step, p = this.m.me.pos; this.said -= dt;
    if (s.walk) { this.walked += Math.hypot(p.x - this.px, p.z - this.pz); this.px = p.x; this.pz = p.z; if (this.walked >= this.done + 1) this.hit(); }
    for (const r of this.m.measure!.last) if (r && r.done && !this.counted.has(r)) {
      this.counted.add(r); if (met(r)) this.guarded = this.m.world.time; if (!s.swing) continue; const reply = s.drill === 'mixed'; if (reply ? s.swing(r) && this.m.world.time - this.guarded < 2.2 : s.swing(r)) this.hit(); else { const h = s.hint?.(r); if (h) this.note = h; else if (reply && r.who === 0 && r.hits.length) this.note = 'Good, but stop his blow first.'; }
    }
    if (this.over) return; const n = this.step, key = [this.at, this.done, this.note, n.text(this.input)].join('|'); if (key === this.shown) return; this.shown = key; const el = (t: string, c: string, x: string) => { const e = document.createElement(t); e.className = c; e.textContent = x; return e; }; const pips = el('div', 'pips', ''); for (let i = 0; i < n.need; i++) pips.append(el('i', i < this.done ? 'on' : '', ''));
    this.box.replaceChildren(el('small', '', `${this.at + 1} of ${STEPS.length}`), el('h3', '', n.title), el('p', '', n.text(this.input)), pips, el('p', 'note', this.note), el('small', '', `${this.input.pad.live ? 'Back' : 'Backspace'} skips this one`));
  }
}
