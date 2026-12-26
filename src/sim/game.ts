// The animals of the hunt. Wild ass and stag run, and turn at bay when there is nowhere left to run to. The boar
// runs until somebody has hurt him or stands too near, and then he does the opposite. The lion has not made up
// his mind about you, and lets you watch him do it. The hounds have made up theirs.
import { Vector3 } from 'three';
import data from './game.json';
import horse from './horse.json';
import type { Fighter } from './fighter';
import { Horse, legsOf, restOf, tube, clamp, wrap, type Bone, type Breed, type Limp, type Where } from './horse';
import type { PhysCtx } from './rig';
import type { SimEvent } from './types';

export type Kind = 'gur' | 'boar' | 'lion' | 'stag' | 'hound';
type Ball = [Where & string, number, number, number, number, number, number];
/** What one kind of them is like: how much of a blow it takes, how near it lets a man come, how it fights. */
interface Nature { tough: number; near: number; /** How far off it can hurt somebody. */ reach: number; /** What makes it turn and come. */ temper: number; bold: number }
const NATURE: Record<Kind, Nature> = { gur: { tough: 1, near: 30, reach: 1.5, temper: 0, bold: 0 }, stag: { tough: 0.85, near: 28, reach: 1.75, temper: 0.25, bold: 0.2 }, boar: { tough: 1.15, near: 17, reach: 1.45, temper: 1, bold: 0.7 }, lion: { tough: 1.5, near: 30, reach: 1.9, temper: 1, bold: 1 }, hound: { tough: 0.4, near: 0, reach: 1.1, temper: 1, bold: 1 } };
const bonesOf = (k: Kind): Bone[] => (horse.bones as Bone[]).map((b, i) => ({ ...b, at: (data as unknown as Record<Kind, [number, number, number][]>)[k][i] }));
const run = (v: number[], f: number[], lift: number, bound = false): Breed['gaits'] => [{ v: v[0], at: [0, 0.25, 0.5, 0.75], duty: 0.62, f: f[0], lift: lift * 0.4 }, { v: v[1], at: [0, 0.5, 0.5, 1], duty: 0.44, f: f[1], lift: lift * 0.6 }, { v: v[2], at: bound ? [0.06, 0.5, 0, 0.44] : [0.28, 0.66, 0, 0.3], duty: 0.36, f: f[2], lift: lift * 0.8 }, { v: v[3], at: bound ? [0.05, 0.5, 0, 0.44] : [0.12, 0.54, 0, 0.42], duty: 0.26, f: f[3], lift }];
const ball = (c: number[], r: number[], o: Vector3) => { const out: Vector3[] = []; for (const y of [-0.8, -0.25, 0.3, 0.8]) for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, k = Math.sqrt(1 - y * y); out.push(new Vector3(c[0] + Math.cos(a) * k * r[0], c[1] + y * r[1], c[2] + Math.sin(a) * k * r[2]).sub(o)); } return out; };
interface Make { mass: number; top: number; push: number; turn: number; spring: number; topple: number; gaits: Breed['gaits']; /** The barrel, the neck and the tip of the nose, in the animal's own standing frame. */ trunk: [number[], number[]]; neck: number; nose: [number, number]; leg: number[]; seat?: number }
const MAKE: Record<Kind, Make> = {
  gur: { mass: 250, top: 12.4, push: 5.2, turn: 2.7, spring: 0.8, topple: 2.8, gaits: run([1.4, 3.2, 6, 12], [1.05, 1.55, 1.95, 2.6], 0.2), trunk: [[0, 1.0, -0.02], [0.23, 0.27, 0.66]], neck: 0.1, nose: [1.3, -1.2], leg: [0.065, 0.05, 0.03] },
  stag: { mass: 180, top: 12, push: 6, turn: 3, spring: 0.9, topple: 2.6, gaits: run([1.4, 3.4, 6, 12], [1.05, 1.5, 1.8, 2.35], 0.3, true), trunk: [[0, 1.04, 0], [0.18, 0.24, 0.62]], neck: 0.08, nose: [1.5, -1.12], leg: [0.05, 0.035, 0.022] },
  boar: { mass: 130, top: 9.6, push: 7, turn: 3.2, spring: 0.55, topple: 2.6, gaits: run([1, 2.4, 4.8, 9], [1.5, 2.3, 2.8, 3.5], 0.11), trunk: [[0, 0.64, 0.02], [0.19, 0.25, 0.56]], neck: 0.12, nose: [0.45, -1.0], leg: [0.055, 0.04, 0.026] },
  lion: { mass: 190, top: 11, push: 8, turn: 3.4, spring: 0.7, topple: 2.2, gaits: run([1.2, 2.8, 5, 11], [1, 1.5, 1.8, 2.35], 0.2, true), trunk: [[0, 0.79, 0.06], [0.16, 0.2, 0.68]], neck: 0.15, nose: [1.0, -1.1], leg: [0.07, 0.055, 0.042] },
  hound: { mass: 27, top: 13, push: 9, turn: 4.6, spring: 0.5, topple: 2, gaits: run([1, 2.4, 5, 12.5], [1.6, 2.3, 2.6, 3.3], 0.13, true), trunk: [[0, 0.49, 0], [0.075, 0.11, 0.3]], neck: 0.045, nose: [0.66, -0.56], leg: [0.028, 0.02, 0.013] },
};
function breed(kind: Kind): Breed & { marks: Ball[]; fore: number } {
  const m = MAKE[kind], bones = bonesOf(kind), at = bones.map((b) => new Vector3(...b.at)), id = Object.fromEntries(bones.map((b, i) => [b.n, i])) as Record<string, number>, T = at[0], [c, r] = m.trunk, nose = new Vector3(0, m.nose[0], m.nose[1]), n1 = at[id.neck1], n2 = at[id.neck2], hd = at[id.head], k = T.y / 1.18;
  const limp: Limp[] = [{ bone: 0, to: -1, pts: ball(c, r, T), m: m.mass * 0.68, cone: 0 }, { bone: id.neck1, to: 0, pts: tube(n1, n2, m.neck * 1.1, n1), m: m.mass * 0.09, cone: 0.6 }, { bone: id.neck2, to: id.neck1, pts: tube(n2, hd, m.neck, n2), m: m.mass * 0.06, cone: 0.5 }, { bone: id.head, to: id.neck2, pts: tube(hd, nose, m.neck * 0.7, hd), m: m.mass * 0.06, cone: 0.7 }, ...legsOf(at, id, m.leg, [m.mass * 0.035, m.mass * 0.018, m.mass * 0.009], () => 0, 0.02)];
  const nm = n1.clone().add(hd).multiplyScalar(0.5).sub(T), hm = hd.clone().add(nose).multiplyScalar(0.5).sub(T), hl = hd.distanceTo(nose) / 2 + 0.05;
  return { name: kind, bones, at, id, gaits: m.gaits, seat: new Vector3(0, r[1], 0), top: m.top, mass: m.mass, push: m.push, turn: m.turn, spring: m.spring * Math.sqrt(k), fold: 1, topple: m.topple, sway: 0.03, rest: restOf(at, id), limp, hulls: [ball(c, r, T), tube(n1, hd, m.neck, T), tube(hd, nose, m.neck * 0.72, T)], fore: n1.z * 0.75,
    marks: [['body', 0, c[1] - T.y, c[2] - T.z, r[0] * 1.08, r[1] * 1.12, r[2] * 1.12], ['front', 0, nm.y, nm.z, m.neck * 1.45, n1.distanceTo(hd) / 2 + m.neck, n1.distanceTo(hd) / 2 + m.neck], ['head', 0, hm.y, hm.z, m.neck * 1.05, Math.max(m.neck, hl * 0.72), hl]] };
}
export const BREEDS = Object.fromEntries((Object.keys(MAKE) as Kind[]).map((k) => [k, breed(k)])) as Record<Kind, ReturnType<typeof breed>>;
export const COATS = ['boar', 'gur', 'hound', 'lion', 'stag'] as const;

/** Somebody or something near enough to matter to it. */
export interface Near { x: number; z: number; d: number; f?: Fighter; g?: Game }
export type Mood = 'graze' | 'look' | 'run' | 'come' | 'past' | 'stalk' | 'bay' | 'heel' | 'hold';
const v1 = new Vector3();
export class Game extends Horse {
  mood: Mood = 'graze'; private t = 0; private next = 0; private to = 0; private go = 0; private hand: number; private cool = 0; private mind: Near | null = null; private rush = 0; private wide = 0; private roared = 0;
  /** What has been done to it by the man himself: how many times, and where the last one went in. */ hits = 0; last: Where = 'body'; lastBy = -1; /** Hounds hanging on it. */ held = 0; readonly nature: Nature; /** Something it is after, for a hound. */ prey: Game | null = null; since = 0;
  constructor(ctx: PhysCtx, n: number, readonly kind: Kind, x: number, z: number, yaw: number, emit: (e: SimEvent) => void) { super(ctx, n, x, z, yaw, { coat: 0, bard: false, tack: false }, emit, BREEDS[kind]); this.nature = NATURE[kind]; this.hand = n % 2 ? 1 : -1; this.harnessed = true; this.to = yaw; this.next = (n % 5) * 0.4; }
  private say(what: Extract<SimEvent, { type: 'wild' }>['what'], who?: number) { this.emit({ type: 'wild', horse: this.id, what, pos: { x: this.p.x, y: this.p.y, z: this.p.z }, who }); }
  get coming() { return this.mood === 'come'; }
  /** One of its own has bolted. */
  alarm() { if (this.mood === 'graze' || this.mood === 'look') { this.mood = this.kind === 'lion' ? 'stalk' : 'run'; this.t = 0; this.next = 0.1 + 0.05 * (this.id % 7); } }
  override startle(k: number) { this.toss = Math.min(1, this.toss + k); }
  private turnTo(m: Mood) { if (this.mood === m) return; this.mood = m; this.t = 0; if (m === 'come') this.say('come', this.mind?.f?.id); if (m === 'bay') this.say('bay'); }

  /** Away from all of them at once, along the nets where there are nets, and never twice the same way. */
  private flight(all: Near[], gx: number, gz: number, rng: () => number) {
    let x = 0, z = 0; for (const n of all) { if (n.g && n.g.kind !== 'hound') continue; const k = 1 / Math.max(2, n.d) ** 1.6; x += ((this.p.x - n.x) / (n.d || 1)) * k; z += ((this.p.z - n.z) / (n.d || 1)) * k; } const l = Math.hypot(x, z) || 1; x /= l; z /= l;
    const m = 16, wall = (p: number, g: number) => { const over = (Math.abs(p) - (g - m)) / m; return over > 0 ? -Math.sign(p) * over * over * 3.2 : 0; }, wx = wall(this.p.x, gx), wz = wall(this.p.z, gz);
    // Driven against the nets it runs along them, and keeps to the side it has chosen.
    if ((wx || wz) && x * wx + z * wz < 0) { const s = Math.hypot(wx, wz), tx = (-wz / s) * this.hand, tz = (wx / s) * this.hand; if (tx * x + tz * z < -0.55) this.hand *= -1; x += tx * 1.7; z += tz * 1.7; } x += wx; z += wz;
    if (this.kind === 'stag' || this.kind === 'gur') { if ((this.wide -= 0.12) < 0) { this.wide = 1 + rng() * 1.6; this.rush = (rng() - 0.5) * (this.kind === 'stag' ? 1.5 : 0.8); } } const a = Math.atan2(-x, -z) + ((all[0]?.d ?? 99) < 16 ? this.rush : 0); return a;
  }
  /** Once a tenth of a second it thinks; the rest of the time it does what it thought. */
  live(dt: number, sense: () => Near[], gx: number, gz: number, rng: () => number, strike: (n: Near) => void) {
    if (this.dead) return; this.t += dt; this.cool -= dt; this.since += dt; const N = this.nature;
    if ((this.next -= dt) <= 0) { this.next = 0.12; this.think(sense(), gx, gz, rng); }
    const a = wrap(this.to - this.heading), m = this.mind; this.reins.turn = clamp(-a * 2.4, -1, 1); this.reins.go = Math.max(0, this.go * (Math.abs(a) > 1.5 ? 0.35 : Math.abs(a) > 0.8 ? 0.7 : 1) * (1 - 0.3 * Math.min(2, this.held)));
    // The last yard.
    if (m && this.cool <= 0 && (this.mood === 'come' || this.mood === 'bay' || this.mood === 'hold')) {
      const x = m.g ? m.g.p.x : m.f!.pos.x, z = m.g ? m.g.p.z : m.f!.pos.z, dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz), ahead = (-Math.sin(this.heading) * dx - Math.cos(this.heading) * dz) / (d || 1), up = m.f?.mount ? 0.45 : m.g ? 0.25 : 0;
      if (this.kind === 'lion' && this.mood === 'come' && d < 4.4 && d > 1.8 && ahead > 0.8 && this.rear <= 0 && this.speed > 3) { this.rear = 0.62; this.body.readVel(); this.body.v.y += 1.6; this.body.writeVel(); }
      if (d < N.reach + up && ahead > (this.kind === 'lion' ? 0.35 : 0.6)) { strike({ ...m, x, z, d }); this.cool = this.kind === 'hound' ? 0.9 + rng() * 0.6 : this.kind === 'lion' ? 1.15 : 1.4; if (this.mood === 'come' && this.kind !== 'lion') this.turnTo('past'); else if (this.kind === 'lion' && this.t > 0.5 && !(m.f && !m.f.able && m.f.alive)) this.turnTo(rng() < 0.55 ? 'past' : 'come'); }
    }
  }
  private at(n: Near) { return Math.atan2(-(n.x - this.p.x), -(n.z - this.p.z)); }
  private think(all: Near[], gx: number, gz: number, rng: () => number) {
    const N = this.nature, men = all.filter((n) => n.f && n.f.alive), dogs = all.filter((n) => n.g?.kind === 'hound'), man = men[0] ?? null, close = all.filter((n) => n.f || n.g?.kind === 'hound')[0] ?? null, hurt = this.hits > 0 || this.life < 0.9; if (this.kind === 'hound') { this.chase(all, man); return; }
    this.held = dogs.filter((n) => n.d < 1.7 && n.g!.mood === 'hold').length; const corner = Math.abs(this.p.x) > gx - 4 && Math.abs(this.p.z) > gz - 4;
    if (this.mood === 'graze' || this.mood === 'look') {
      if (close && (close.d < N.near * (this.mood === 'look' ? 1 : 0.8) || hurt)) { this.mind = man ?? close; if (this.kind === 'lion') this.turnTo('stalk'); else if (this.kind === 'boar' && (hurt || close.d < 7) && man) this.turnTo('come'); else { this.turnTo('run'); this.say('flush'); } return; }
      if (close && close.d < N.near * 1.5) { this.turnTo('look'); this.go = 0; this.to = this.at(close); return; } if (this.t > 2.5 + rng() * 5) { this.t = 0; this.mood = 'graze'; this.go = rng() < 0.5 ? 0 : 0.1; this.to = wrap(this.heading + (rng() - 0.5) * 1.6); if (Math.hypot(this.p.x, this.p.z) > Math.min(gx, gz) * 0.7) this.to = Math.atan2(this.p.x, this.p.z); } return;
    }
    if (this.mood === 'run') {
      if (!close) { this.turnTo('look'); return; } this.to = this.flight(all, gx, gz, rng); const far = close.d; this.go = far > 34 ? 0.35 : far > 22 ? 0.7 : 1; if (far > 46 && this.t > 4) { this.turnTo('look'); return; }
      this.mind = man ?? close; const angry = N.temper > 0 && man && ((hurt && this.t > 1.2 && man.d < 26) || man.d < 5.5 || this.held > 0 || corner); if (this.kind === 'boar' && angry && this.cool <= 0) { this.mind = this.held && dogs[0] && (!man || dogs[0].d < man.d - 1) ? dogs[0] : man; this.turnTo('come'); } else if (this.kind !== 'boar' && this.t > 5 && (this.wind < 0.16 || this.held > 1 || (corner && far < 7)) && far < 14) this.turnTo('bay'); return;
    }
    if (this.mood === 'come') {
      const m = this.mind; if (!m || (m.f && !m.f.alive) || (m.g && m.g.dead)) { this.turnTo(this.kind === 'lion' ? 'stalk' : 'run'); return; } const q = all.find((n) => (m.f ? n.f === m.f : n.g === m.g)) ?? m; this.mind = q; const v = q.f ? (q.f.mount ? q.f.mount.body.v : q.f.rig.parts.pelvis.v) : q.g!.body.v, lead = Math.min(0.7, q.d / Math.max(4, this.speed + 2)); this.to = Math.atan2(-(q.x + v.x * lead - this.p.x), -(q.z + v.z * lead - this.p.z));
      const down = q.f && !q.f.able; this.go = down && q.d < 2.6 ? 0.12 : q.d < 2.2 && this.kind === 'lion' ? 0.35 : 1; if (this.t > (this.kind === 'lion' ? 7 : 4.2) || (this.kind === 'boar' && this.life < 0.22 && this.t > 1)) this.turnTo('past'); return;
    }
    if (this.mood === 'past') { this.go = this.kind === 'lion' ? 0.55 : 0.95; if (this.t < 0.12) this.to = this.heading; const wx = Math.abs(this.p.x) > gx - 6, wz = Math.abs(this.p.z) > gz - 6; if (wx || wz) this.to = Math.atan2(this.p.x, this.p.z); else if (this.t < 0.7) this.to = wrap(this.heading + 0.25 * this.hand); if (this.t > (this.kind === 'lion' ? 1.5 : 1.3)) { this.turnTo(this.kind === 'lion' ? 'stalk' : this.life > 0.25 && man && man.d < 22 && rng() < 0.75 ? 'come' : 'run'); this.mind = man ?? close; } return; }
    if (this.mood === 'stalk') {
      const m = man ?? close; if (!m) { this.turnTo('look'); return; } this.mind = m; if (this.t > 1 && this.roared <= 0 && m.d < 26) { this.say('roar'); this.roared = 9 + rng() * 6; } this.roared -= 0.12; const a = this.at(m), side = m.d > 15 ? 0.35 : m.d > 9 ? 1.15 : 1.7; this.to = wrap(a + side * this.hand); this.go = m.d > 22 ? 0.42 : 0.16; if (Math.abs(this.p.x) > gx - 5 || Math.abs(this.p.z) > gz - 5) { this.hand *= this.t % 1 < 0.13 ? -1 : 1; this.to = a; }
      const back = m.f ? Math.cos(m.f.heading - Math.atan2(-(this.p.x - m.x), -(this.p.z - m.z))) < 0.2 : false; if (m.d < 6 || (this.t > (hurt ? 0.9 : 3.4) && m.d < 24 && rng() < (hurt ? 0.12 : back ? 0.09 : 0.03))) this.turnTo('come'); if (this.held) { this.mind = dogs[0]; this.turnTo('come'); } return;
    }
    if (this.mood === 'bay') { const m = [...men, ...dogs].sort((a, b) => a.d - b.d)[0]; if (!m || m.d > 17 || (this.wind > 0.6 && this.held === 0 && this.t > 3)) { this.turnTo('run'); return; } this.mind = m; this.to = this.at(m); this.go = m.d < 3.4 && this.nature.bold > 0 && this.cool <= 0 ? 0.35 : -0.12; }
  }
  /** The hound: to the nearest of them and round to its flank, and then hang on; if there is nothing, back to his heel. */
  private chase(all: Near[], man: Near | null) {
    const w = all.filter((n) => n.g && n.g.kind !== 'hound' && !n.g.dead).sort((a, b) => a.d + (a.g!.hits ? -20 : 0) - b.d - (b.g!.hits ? -20 : 0)), n = w.find((q) => q.g!.mood !== 'graze' && q.g!.mood !== 'look') ?? w.find((q) => q.d < 26); this.prey = n?.g ?? null;
    if (!n) { this.turnTo('heel'); if (!man) { this.go = 0; return; } this.to = this.at(man); this.go = man.d > 9 ? 0.7 : man.d > 4 ? 0.25 : 0; return; }
    const g = n.g!, side = this.id % 2 ? 1 : -1, fx = -Math.sin(g.heading), fz = -Math.cos(g.heading), back = 0.35 * g.k.at[0].y, wide = 0.42 * g.k.at[0].y + 0.1, x = n.x - fx * back - fz * side * wide, z = n.z - fz * back + fx * side * wide, d = Math.hypot(x - this.p.x, z - this.p.z);
    if (g.coming && g.cool <= 0 && n.d < 4 && g.mind?.g === this) { this.turnTo('heel'); this.to = this.at(n) + 1.9 * side; this.go = 1; return; } this.mind = n; const lead = Math.min(0.8, d / 9); this.to = Math.atan2(-(x + g.body.v.x * lead - this.p.x), -(z + g.body.v.z * lead - this.p.z)); this.turnTo(d < 1.1 ? 'hold' : 'come'); this.go = d < 0.8 ? clamp(g.speed / this.k.top, 0.05, 1) : d < 4 ? 0.85 : 1; if (d < 1.1) this.to = this.at(n);
  }
  override where(l: Vector3): Where { const k = BREEDS[this.kind], h = k.at[k.id.head], T = k.at[0]; return l.z < h.z - T.z + 0.03 ? 'head' : l.z < k.fore ? 'front' : 'body'; }
  /** Behind the shoulder is where the heart is. */
  override hit(where: Where, joules: number, keen: number, by: number, pos: Vector3): number {
    if (this.dead) return 0; const T = this.nature.tough, j = Math.max(0, joules - 7), l = this.body.toLocal(pos, v1); let harm: number;
    if (typeof where === 'number') { harm = Math.min(1.2, j / (70 * T)); this.legs[where] = Math.min(1, this.legs[where] + harm); this.life -= harm * 0.2; }
    else { const heart = where === 'front' || (where === 'body' && l.z < 0.1 * T && l.y < 0.12); harm = Math.min(1.4, (j / ((where === 'head' ? 62 : heart ? 105 : 210) * T)) * (0.6 + 0.6 * keen)); this.life -= harm; }
    this.bleeding += 0.022 * keen * Math.min(1, harm * 1.4); if (by >= 0) { this.hits++; this.last = where; this.lastBy = by; } this.emit({ type: 'beast', horse: this.id, by, pos: { x: pos.x, y: pos.y, z: pos.z }, harm, stopped: false, dead: false });
    if (this.life <= 0) this.die(); else { this.startle(0.3 + harm); if (this.mood === 'graze' || this.mood === 'look') this.next = 0; if (typeof where === 'number' && this.legs[where] >= 1) this.legs[where] = 0.95; } return harm;
  }
}
