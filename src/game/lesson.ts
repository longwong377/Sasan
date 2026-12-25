// The first lesson: a dummy, one thing at a time, and no going on until it has been done.
import type { Input } from './input';
import type { Match } from './match';
import type { Drill } from '../sim/dummy';
import type { SwingReport } from '../sim/measure';
import type { SimEvent } from '../sim/types';
import type { Fighter } from '../sim/fighter';

interface Step { title: string; text: (i: Input) => string; need: number; drill?: Drill; line?: number; swing?: (r: SwingReport) => boolean; /** Said when a try was nearly right. */ hint?: (r: SwingReport) => string; heard?: (e: SimEvent, m: Match) => boolean; walk?: boolean }
const hit = (r: SwingReport) => r.who === 0 && r.hits.length > 0, met = (r: SwingReport) => r.who === 1 && (r.clash === 'parry' || r.clash === 'perfect'), of = (i: Input, k: string) => { const t = i.label(k); return /mouse$/i.test(t) ? `the ${t.toLowerCase()} button` : i.pad.live || /mouse/i.test(t) ? `the ${t.toLowerCase()}` : t; }, cut = (i: Input) => `Hold ${of(i, 'cut')}, ${i.pad.live ? 'push the right stick' : 'move the mouse'}`, guard = (i: Input) => (i.pad.live ? `Hold ${of(i, 'guard')} and push the right stick` : `Hold ${of(i, 'guard')} and move the mouse`);
const missed = (r: SwingReport) => (r.who === 0 && !r.hits.length ? (r.distance > 1.9 ? 'Too far away. Step in as you swing.' : 'It went past. Let go when he is in front of you.') : '');
const late = (r: SwingReport) => (r.who !== 1 || met(r) ? '' : !r.guard ? 'Your guard was down.' : r.guard.up < 0.12 ? 'Too late. Raise it as soon as you see the toothed mark.' : r.thrust ? 'For the point, keep the guard in the middle.' : r.guard.off === null ? 'A guard held in the middle only stops thrusts. Move it to the side of the toothed arc.' : 'Wrong side. Go to the toothed arc.');
export const STEPS: Step[] = [
  { title: 'Stand up straight', text: (i) => (i.pad.live ? 'Walk round him with the left stick.' : `Walk round him with ${['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((k) => i.label(k)).join(' ')}. The mouse turns you.`), need: 4, walk: true, drill: 'stand' },
  { title: 'A cut from your right', text: (i) => `${cut(i)} to the left, and let go. The blade goes the way you moved.`, need: 2, drill: 'stand', swing: (r) => hit(r) && !r.thrust && r.dir.x < -0.4, hint: (r) => (r.who === 0 && r.hits.length && r.dir.x > 0.2 ? 'That one came from the other side.' : missed(r)) },
  { title: 'And one from your left', text: (i) => `${cut(i)} to the right, and let go. Hold it a moment and it hits harder; hold it too long and your arm tires.`, need: 2, drill: 'stand', swing: (r) => hit(r) && !r.thrust && r.dir.x > 0.4, hint: missed },
  { title: 'The point', text: (i) => (i.pad.live ? `Hold ${of(i, 'thrust')} and let go to thrust.` : `Hold ${of(i, 'cut')}, push the mouse up, let go. A thrust is the fastest way through mail.`), need: 2, drill: 'stand', swing: (r) => hit(r) && r.thrust, hint: missed },
  { title: 'Guard your left', text: (i) => `He will cut at your left side. ${guard(i)} left, to the toothed arc.`, need: 2, drill: 'attack', line: 0, swing: met, hint: late },
  { title: 'Guard your right', text: () => 'The same, from the other side.', need: 2, drill: 'attack', line: 1, swing: met, hint: late },
  { title: 'Over your head', text: () => 'Now from above. The guard goes up.', need: 2, drill: 'attack', line: 2, swing: met, hint: late },
  { title: 'A thrust', text: () => 'Four red points closing in mean a thrust. Keep the guard in the middle and still.', need: 2, drill: 'attack', line: 3, swing: met, hint: late },
  { title: 'Answer him', text: () => 'He will come from anywhere. Stop him, then hit him at once, before he has his weapon back.', need: 2, drill: 'mixed', swing: (r) => r.who === 0 && r.hits.length > 0, hint: late },
  { title: 'Get out of the way', text: (i) => `Some blows are too heavy to stop. Hold ${i.pad.live ? 'the left stick' : i.label('KeyA')} to one side and tap ${i.label('ShiftLeft')}.`, need: 2, drill: 'attack', line: 2, heard: (e) => e.type === 'whiff' && e.who === 1 },
  { title: 'The boot', text: (i) => `A man behind a good guard still has knees. Step close and press ${i.label('KeyF')}.`, need: 2, drill: 'guard', line: 0, heard: (e) => e.type === 'kick' && e.who === 0 && e.landed },
];
const el = (t: string, c: string, ...x: (Node | string)[]) => { const e = document.createElement(t); e.className = c; e.append(...x); return e; };
/** Seconds that a piece of advice stays up: long enough for twenty words. */
export const READ = 6;
/** In the first real fight of anybody's story: stop him, then cut him, then do the one after the other. Until he has been stopped twice he sees every cut coming, so it cannot be won by flailing.
 *  When he strikes, time thickens until the guard is where it should be. */
export class Coach {
  over = false; private at = 0; private n = 0; private note = ''; private stopped = -9; private shown = ''; private key = ''; private age = 0; private after = 0; private wary: Fighter | null = null; /** The man says his piece first. */ private lead = 2.6; private walked = 0; private px: number | null = null; private pz = 0;
  constructor(private m: Match, private input: Input, private box: HTMLElement, private good: () => void, private end: () => void) { m.heard = (e) => this.hear(e); box.classList.add('coach'); this.guarded(true); }
  private guarded(on: boolean) { const m = this.m, i = m.world.fighters.findIndex((f) => f.team !== m.me.team), d = m.mind(i); if (d) d.keen = on; if (on && !this.wary && i > 0) { this.wary = m.world.fighters[i]; this.wary.gifts.skin *= 3; } else if (!on && this.wary) { this.wary.gifts.skin /= 3; this.wary = null; } }
  private step() { this.n++; this.note = ''; this.good(); if (this.n < WAY[this.at].need) return; this.n = 0; this.at++; if (this.at === 2) this.guarded(false); }
  private hear(e: SimEvent) {
    if (this.over || this.at >= WAY.length) return; const now = this.m.world.time, mine = e.type === 'clash' && e.defender === 0 && (e.result === 'parry' || e.result === 'perfect' || e.result === 'shield');
    if (mine) { this.stopped = now; if (this.at === 1) this.step(); else if (this.at === 3) this.note = 'Now. Cut.'; }
    else if (e.type === 'hit' && e.attacker === 0) { if (this.at === 2 || (this.at === 3 && now - this.stopped < 2.6) || (this.at === 4 && e.kind === 'thrust')) this.step(); else if (this.at === 4) this.note = 'That was the edge. Push the mouse straight up while you hold.'; else if (this.at === 3) this.note = 'Stop his blow first. That is when he is open.'; }
    else if (e.type === 'hit' && e.victim === 0 && e.attacker > 0) this.note = e.kind === 'thrust' ? 'That was the point. When four red points close in, hold the guard still in the middle.' : 'That one got through. Raise the guard when the toothed arc appears, and push it to the same side.';
    else if (e.type === 'clash' && e.defender > 0 && this.at === 1) this.note = 'He saw that coming. Wait for him: a man who has just been stopped is open.';
  }
  close() { if (this.over) return; this.over = true; this.guarded(false); this.m.heard = null; this.m.ease = 1; this.box.hidden = true; this.box.classList.remove('coach'); }
  skip() { this.close(); this.end(); }
  frame(dt: number) {
    if (this.over) return; const m = this.m, me = m.me, foe = me.foe; if (m.over) { this.close(); return; }
    const coming = !!foe && foe.able && (foe.phase === 'windup' || foe.phase === 'release') && Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) < 2.6, want = coming && me.cover < 0.5 && me.able && me.phase !== 'release' ? (this.at === 1 ? (this.n ? 0.45 : 0.28) : 1) : 1; m.ease += (want - m.ease) * Math.min(1, dt * 14);
    if ((this.lead -= dt) > 0) { this.box.hidden = true; return; } this.box.hidden = false; if (this.at === 0) { const p = me.pos; if (this.px !== null) this.walked += Math.hypot(p.x - this.px, p.z - this.pz); this.px = p.x; this.pz = p.z; if (this.walked > 1.6) this.step(); }
    if (this.at >= WAY.length) { this.after += dt; if (this.after > 0.9) { this.close(); this.end(); } return; }
    const s = WAY[this.at], text = s.text(this.input), key = [this.at, this.n, text, this.note].join('|'), fresh = key !== this.key; if (fresh) { this.key = key; this.age = 0; } else this.age += dt;
    /* Read once, the words fold away to their heading; they come back if he is getting nowhere and nobody is swinging at him. */ if (this.age > READ + 9 && !coming) this.age = 0; const brief = this.age > READ, look = key + brief; if (look === this.shown) return; this.shown = look;
    const pips = el('span', 'pips'); for (let i = 0; i < s.need; i++) pips.append(el('i', i < this.n ? 'on' : '')); this.box.replaceChildren(el('div', 'now', el('b', '', s.title), pips), el('p', '', text), el('p', 'hint', this.note), el('small', '', `${this.input.pad.live ? 'Back' : 'Backspace'} puts this away`)); if (brief) this.box.replaceChildren(this.box.firstChild!);
  }
}
const WAY: { title: string; need: number; text: (i: Input) => string }[] = [
  { title: 'Walk', need: 1, text: (i) => (i.pad.live ? 'The left stick walks. You always face the man you are fighting.' : `${['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((k) => i.label(k)).join(' ')} walk. You always face the man you are fighting.`) },
  { title: 'Stop his blow', need: 2, text: (i) => `${guard(i)} to the toothed arc on his chest.` },
  { title: 'Cut him', need: 2, text: (i) => `${cut(i)}, and let go. The blade goes the way you moved.` },
  { title: 'Stop, then answer', need: 1, text: () => 'Stop his next blow and cut at once, before he has his weapon back.' },
  { title: 'The point', need: 1, text: (i) => (i.pad.live ? `Hold ${of(i, 'thrust')} and let go. A thrust goes through mail that a cut slides off.` : `Hold ${of(i, 'cut')}, push the mouse up, let go. A thrust goes through mail that a cut slides off.`) },
];
/** Things worth knowing, said once each, at the moment they would help. */
interface Tip { id: string; when: (me: Fighter, m: Match) => boolean; title: string; text: (i: Input) => string; /** Done, so it can go. */ till?: (me: Fighter) => boolean; /** The moment has passed: take it down, and say it again another time. */ past?: (me: Fighter) => boolean }
const near = (me: Fighter, m: Match, r: number) => m.world.enemies(me).filter((o) => o.able && Math.hypot(o.pos.x - me.pos.x, o.pos.z - me.pos.z) < r);
const TIPS: Tip[] = [
  { id: 'finish', when: (me) => !!me.prey, title: 'He is finished', text: (i) => `Press ${i.label('KeyE')}. A man whose red bar is under the line can be ended the next time he reels.`, till: (me) => !!me.fin, past: (me) => !me.prey && !me.fin },
  { id: 'bind', when: (me) => me.vit.flow > 0.012 && me.linen > 0 && !me.mount, title: 'You are bleeding', text: (i) => `Get out of his reach, hold ${i.label('KeyB')} and stand still. It takes two or three seconds.`, till: (me) => me.vit.flow < 0.006 },
  { id: 'breath', when: (me) => me.stamina < 0.28, title: 'Out of breath', text: () => 'The pale bar beside your figure is your breath. Tired arms strike slower and guard worse. Step back, lower the weapon and it comes back.', till: (me) => me.stamina > 0.7 },
  { id: 'many', when: (me, m) => !m.battle && near(me, m, 5).length > 1, title: 'More than one', text: (i) => `Step round them until they stand in a line, and only the first can reach you. ${i.label('Tab')} changes the man you face.` },
  { id: 'kick', when: (me) => !!me.foe && !me.mount && me.foe.cover > 0.4 && me.foe.phase === 'ready' && Math.hypot(me.foe.pos.x - me.pos.x, me.foe.pos.z - me.pos.z) < 1.7, title: 'He will not lower his guard', text: (i) => `Come close and press ${i.label('KeyF')}. A boot opens any guard. Or start a cut on one side, call it off with ${i.label('KeyQ')}, and strike the other.` },
  { id: 'aside', when: (me) => Object.values(me.wounds).filter((w) => (w ?? 0) > 0.12).length > 1 && !me.mount, title: 'You need not stop everything', text: (i) => `${i.label('ShiftLeft')} and a step to the side springs out of the way. ${i.label('KeyC')} ducks under a high cut.` },
  { id: 'lance', when: (me) => !!me.mount && !!me.weapon?.def.couch, title: 'The lance', text: (i) => `Get the horse to a gallop, hold ${of(i, 'cut')} well before you meet, and keep the point on him.` },
  { id: 'bow', when: (me) => !!me.weapon?.def.bow, title: 'The bow', text: (i) => `Hold ${of(i, 'cut')} until the string is back, aim a little above him if he is far, and let go. ${i.label('KeyZ')} draws your sword.` },
  { id: 'heavy', when: (me) => !!me.foe && me.foe.able && me.foe.shield !== null && me.struck.has('S' + me.foe.id), title: 'A shield', text: (i) => `Come close and press ${i.label('KeyF')}: a boot goes under it. Or cut low, or at the side it does not cover. Boards break in the end.` },
];
/** Somebody in reach is in the middle of a blow. */
const pressed = (me: Fighter) => !!me.foe && me.foe.able && (me.foe.phase === 'windup' || me.foe.phase === 'release') && Math.hypot(me.foe.pos.x - me.pos.x, me.foe.pos.z - me.pos.z) < 3.2;
export class Tips {
  private now: Tip | null = null; private t = 0; private late = 0; private rest = 5; private again = new Set<string>(); private seen: Set<string>;
  constructor(private m: Match, private input: Input, private box: HTMLElement, seen: string | null, private told: (l: string) => void, private good: () => void) { this.seen = new Set((seen ?? '').split(',')); }
  close() { if (this.now) { this.now = null; this.box.hidden = true; this.box.classList.remove('coach'); } }
  frame(dt: number) {
    const m = this.m, me = m.me; if (m.over || !me.able) { this.close(); return; } this.t += dt;
    if (this.now) { this.late = this.now.past?.(me) ? this.late + dt : 0; if (this.late > 0.5) { this.seen.delete(this.now.id); this.close(); this.rest = 1.5; return; }
      /* A blow is on its way: eyes on the man, not on the words. What had not been read yet is said once more, later. */ if (this.t > 1.2 && pressed(me)) { if (this.t < READ * 0.6 && !this.again.has(this.now.id)) { this.again.add(this.now.id); this.seen.delete(this.now.id); } this.close(); this.rest = 5; return; }
      const learnt = this.t > 2.5 && !!this.now.till?.(me); if (this.t > READ || learnt) { if (learnt) this.good(); this.close(); this.rest = 7; } return; }
    if ((this.rest -= dt) > 0 || pressed(me)) return; const tip = TIPS.find((q) => !this.seen.has(q.id) && q.when(me, m)); if (!tip) { this.rest = 0.3; return; }
    this.now = tip; this.t = this.late = 0; this.seen.add(tip.id); this.told([...this.seen].filter(Boolean).join(',')); this.box.classList.add('coach'); this.box.hidden = false; this.box.replaceChildren(el('div', 'now', el('b', '', tip.title)), el('p', '', tip.text(this.input)));
  }
}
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
