// What a battle can be about besides killing: things on the ground that have to be taken, burned, opened or brought through, and the art of going backwards.
import type { Battle, Goal } from './battle';
import type { Horse } from './horse';

/** A place that matters, and how far along it is, 0 to 1. */
export interface Spot { x: number; z: number; k: number; done: boolean; /** Somebody is at it now. */ busy: boolean; /** Enemies too close for it. */ shut: boolean }
/** Pulled by a horse, along a road, at the pace of the people who guard it. */
export interface Cart { x: number; z: number; yaw: number; /** Metres of road behind it. */ gone: number; all: number; horse: Horse | null; rolls: boolean; shut: boolean; /** The ram: half its length and width, how many times it has struck, and how far the beam is drawn back, 0 to 1. */ half: [number, number]; blows: number; beat: number }
export type AimGoal = Extract<Goal, { kind: 'take' | 'burn' | 'free' | 'escort' | 'retire' | 'ram' | 'topple' }>;
export const isAim = (g: Goal): g is AimGoal => g.kind === 'take' || g.kind === 'burn' || g.kind === 'free' || g.kind === 'escort' || g.kind === 'retire' || g.kind === 'ram' || g.kind === 'topple';
/** How near one must be, and how long it takes one man. */
const NEAR = { take: 4.2, burn: 2.6, free: 2.3, topple: 2 }, SECS = { take: 7, burn: 2.6, free: 3, topple: 2.4 }, CLEAR = { take: 4.6, burn: 2.4, free: 2.4, topple: 1.7 };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Aim {
  readonly spots: Spot[] = []; cart: Cart | null = null; met = false; /** Men alive when it began, and those brought back. */ men0 = 0; saved = 0; private wait = 0; private startZ = 0; private stuck = 0;
  /** Something has just been finished, and which: for the shout, the fire and the men who come out. */ news: { what: AimGoal['kind']; i: number; left: number }[] = [];
  constructor(private b: Battle, readonly goal: AimGoal) {
    if (goal.kind === 'take' || goal.kind === 'burn' || goal.kind === 'free' || goal.kind === 'topple') for (const [x, z] of goal.kind === 'topple' ? goal.at.map(([x, z]) => [x - Math.sign(x) * 0.9, z]) : goal.at) this.spots.push({ x, z, k: 0, done: false, busy: false, shut: false });
    if (goal.kind === 'escort' || goal.kind === 'ram') { const [[x, z], [u, v]] = goal.path, yaw = Math.atan2(-(u - x), -(v - z)); let all = 0; for (let i = 1; i < goal.path.length; i++) all += Math.hypot(goal.path[i][0] - goal.path[i - 1][0], goal.path[i][1] - goal.path[i - 1][1]); this.cart = { x, z, yaw, gone: 0, all, horse: goal.kind === 'ram' ? null : b.w.foal(x - Math.sin(yaw) * 2.9, z - Math.cos(yaw) * 2.9, yaw, { coat: 3, bard: false, tack: true }), rolls: false, shut: false, half: goal.kind === 'ram' ? [2.5, 1.25] : [1.35, 0.85], blows: 0, beat: 0 }; if (this.cart.horse) this.cart.horse.harnessed = true; }
    if (goal.kind === 'retire') { this.men0 = b.count(0); this.startZ = b.me.pos.z; for (const q of b.squads) if (q.team === 0 && !q.broken && !q.k.mount) { q.order = 'follow'; q.t = 1e3; } else if (q.team === 1 && q.come) q.order = 'charge'; }
  }
  /** How many of a side stand within `r` of a spot; the captain counts for three. */
  private about(x: number, z: number, r: number, team: 0 | 1) { let n = 0; for (const s of this.b.men) if (s.team === team && !s.k.meek && (s.st === 'real' ? !!s.f?.able : s.st !== 'down' && s.st !== 'flee' && s.st !== 'gone' && !s.riderless && !(s.rise > 0)) && Math.hypot(s.x - x, s.z - z) < r) n++; const me = this.b.me; if (!team && me.able && Math.hypot(me.pos.x - x, me.pos.z - z) < r) n += 3; return n; }
  step(dt: number) {
    const g = this.goal, me = this.b.me; if (this.met || !me.able) return;
    if (g.kind === 'escort' || g.kind === 'ram') return this.road(g, dt);
    if (g.kind === 'retire') {
      const home = me.pos.z > g.z; let back = 0, all = 0; for (const s of this.b.men) if (s.team === 0 && (s.st === 'real' ? !!s.f?.able : s.st !== 'down' && s.st !== 'flee' && s.st !== 'gone')) { all++; if (s.z > g.z - 5) back++; } this.saved = back; this.wait = home ? this.wait + dt : 0; if (!home) return; if (back >= all * 0.8 || this.wait > 9) { this.met = true; for (const q of this.b.squads) if (q.team === 0 && !q.broken) { q.order = 'hold'; const live = q.men.filter((m) => m.st !== 'down' && m.st !== 'gone'); if (live.length) { q.x = live.reduce((a, m) => a + m.x, 0) / live.length; q.z = Math.max(g.z + 1, live.reduce((a, m) => a + m.z, 0) / live.length); q.yaw = 0; } } } return;
    }
    // One man can do it alone with nobody at his back. Taking a standard is a matter of who has more men under it.
    const secs = g.kind === 'take' ? g.secs ?? SECS.take : SECS[g.kind], my = Math.hypot; for (const [i, s] of this.spots.entries()) {
      if (s.done) continue; const mine = my(me.pos.x - s.x, me.pos.z - s.z) < NEAR[g.kind], own = this.about(s.x, s.z, NEAR[g.kind], 0), foe = this.about(s.x, s.z, CLEAR[g.kind], 1); s.busy = mine; s.shut = g.kind === 'take' ? foe >= own : foe > 0;
      const thrown = g.kind === 'burn' && !!this.b.w.fires.at(s.x, s.z, 0.9), on = thrown || (g.kind === 'take' ? (mine || own >= 3) && !s.shut : !s.shut && (((g.kind === 'free' || g.kind === 'topple') && own >= 4) || mine) && (!mine || own >= 7 || Math.hypot(me.rig.parts.pelvis.v.x, me.rig.parts.pelvis.v.z) < 1.6));
      s.k = on ? Math.min(1, s.k + (thrown ? 1 : g.kind === 'take' ? 0.7 + 0.1 * Math.min(5, own - foe) : 1) * dt / secs) : Math.max(0, s.k - (g.kind === 'take' && foe > own ? 0.5 : g.kind === 'take' ? 0 : 0.15) * dt / secs * (mine ? 1 : 1.5));
      if (s.k >= 1 || (thrown && s.k > 0.25)) { s.k = 1; s.done = true; const left = this.spots.filter((q) => !q.done).length; this.news.push({ what: g.kind, i, left }); if (g.kind === 'burn') this.b.w.fires.light(s.x, s.z, 1.7, 45, 0); if (g.kind === 'topple') this.b.topple(g.at[i][0], g.at[i][1]); for (const q of this.b.squads) { if (q.team) { if (!q.broken) q.morale -= 0.10; } else q.morale = Math.min(1.1, q.morale + 0.08); if (q.plan.freed === i && !q.come) this.b.enter(q, s.x, s.z); } }
    }
    this.met = this.spots.every((s) => s.done);
  }
  private road(g: Extract<Goal, { kind: 'escort' | 'ram' }>, dt: number) {
    const c = this.cart!, me = this.b.me, mine = me.able && Math.hypot(me.pos.x - c.x, me.pos.z - c.z) < 9, own = this.about(c.x, c.z, 7, 0), /* measured from the horse's nose */ foe = this.about(c.x - Math.sin(c.yaw) * 4.4, c.z - Math.cos(c.yaw) * 4.4, 3.4, 1); c.shut = foe > 2 || (foe > 0 && foe * 1.5 >= own - (mine ? 2 : 0)); c.rolls = (mine || own >= 4) && !c.shut;
    let left = c.gone + 3.4, [x, z] = g.path[0], tx = x, tz = z; for (let i = 1; i < g.path.length; i++) { const [u, v] = g.path[i], l = Math.hypot(u - x, v - z); if (left <= l || i === g.path.length - 1) { const k = left / l; tx = x + (u - x) * k; tz = z + (v - z) * k; break; } left -= l; x = u; z = v; }
    const h = c.horse && !c.horse.dead && !c.horse.away ? c.horse : null; let v = c.rolls ? (h ? 1.35 : g.kind === 'ram' ? 1.05 + 0.05 * Math.min(8, own) : 0.8) : 0;
    if (h) { const dx = tx + Math.sin(c.yaw) * 0.4 - h.p.x, dz = tz + Math.cos(c.yaw) * 0.4 - h.p.z, d = Math.hypot(dx, dz), to = Math.atan2(-dx, -dz), off = wrap(to - h.heading), ahead = Math.cos(off) * d; h.reins.go = c.rolls ? Math.max(0, Math.min(0.32, 0.17 + 0.14 * (ahead - 0.5))) : 0; h.reins.turn = c.rolls && d > 0.6 ? Math.max(-1, Math.min(1, -off * 1.8)) : 0; const gap = Math.hypot(h.p.x - c.x, h.p.z - c.z); v = c.rolls ? Math.max(0, Math.min(1.45, (gap - 2.75) * 2.2)) : 0; }
    c.gone = Math.min(c.all, c.gone + v * dt); let at = c.gone; [x, z] = g.path[0]; for (let i = 1; i < g.path.length; i++) { const [u, w] = g.path[i], l = Math.hypot(u - x, w - z); if (at <= l || i === g.path.length - 1) { c.x = x + ((u - x) * at) / l; c.z = z + ((w - z) * at) / l; break; } at -= l; x = u; z = w; }
    const face = h ? Math.atan2(-(h.p.x - c.x), -(h.p.z - c.z)) : Math.atan2(-(tx - c.x), -(tz - c.z)); c.yaw += Math.max(-dt, Math.min(dt, wrap(face - c.yaw))); this.stuck = c.rolls ? 0 : this.stuck + dt; this.push(c); if (g.kind === 'ram') { if (c.gone < c.all - 0.05) return; /* there it stands, and the beam goes back and forward as long as somebody is under the roof to swing it */ const was = c.beat; if (c.rolls) c.beat += dt / 2.3; if (was < 1 && c.beat >= 1) { c.beat = 0; c.blows++; this.b.cries.push({ type: 'blow', x: c.x - Math.sin(c.yaw) * 3.4, z: c.z - Math.cos(c.yaw) * 3.4, team: 0 }); for (const q of this.b.squads) q.morale += q.team ? -0.02 : 0.02; if (c.blows >= g.blows) { this.met = true; this.b.cries.push({ type: 'gate', x: c.x, z: c.z, team: 0 }); } } return; } if (c.gone >= c.all - 0.6) { this.met = true; if (h) h.reins.go = h.reins.turn = 0; }
  }
  /** It is made of wood, and nobody walks through it. */
  private push(c: Cart) {
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), out = (x: number, z: number, r: number): [number, number] | null => { const dx = x - c.x, dz = z - c.z, a = dx * fx + dz * fz, s = dx * -fz + dz * fx, L = c.half[0] + r, W = c.half[1] + r; if (Math.abs(a) > L || Math.abs(s) > W) return null; return W - Math.abs(s) < L - Math.abs(a) ? [-fz * Math.sign(s || 1) * (W - Math.abs(s)), fx * Math.sign(s || 1) * (W - Math.abs(s))] : [fx * Math.sign(a) * (L - Math.abs(a)), fz * Math.sign(a) * (L - Math.abs(a))]; };
    for (const s of this.b.men) if (!s.f && s.st !== 'gone' && s.st !== 'down') { const o = out(s.x, s.z, 0.3); if (o) { s.x += o[0] * 0.3; s.z += o[1] * 0.3; } }
    for (const f of this.b.w.here) if (f.able && !f.mount) { const o = out(f.pos.x, f.pos.z, 0.28); if (o) for (const r of f.rig.main) { r.v.x += Math.max(-1, Math.min(1, o[0] * 4)); r.v.z += Math.max(-1, Math.min(1, o[1] * 4)); r.writeVel(); } }
  }
  /** 0 to 1. */
  get done() { const g = this.goal, me = this.b.me; if (g.kind === 'ram') return 0.6 * this.cart!.gone / this.cart!.all + 0.4 * (this.cart!.blows + this.cart!.beat) / g.blows; if (this.cart) return this.cart.gone / this.cart.all; if (g.kind === 'retire') return Math.max(0, Math.min(1, (me.pos.z - this.startZ) / (g.z - this.startZ || 1))); return this.spots.reduce((a, s) => a + s.k, 0) / Math.max(1, this.spots.length); }
  /** Where to go next. */
  get at(): { x: number; z: number } | null { const g = this.goal, me = this.b.me; if (this.cart) return { x: this.cart.x, z: this.cart.z }; if (g.kind === 'retire') return { x: me.pos.x * 0.5, z: g.z }; let best: Spot | null = null, bd = 1e9; for (const s of this.spots) { const d = Math.hypot(s.x - me.pos.x, s.z - me.pos.z) - s.k * 4; if (!s.done && d < bd) { bd = d; best = s; } } return best; }
  /** He is doing what he was sent to do, whether or not anybody is near enough to hit him. */
  get heeding() { const g = this.goal, me = this.b.me; return g.kind === 'retire' || (this.cart ? this.cart.rolls && Math.hypot(me.pos.x - this.cart.x, me.pos.z - this.cart.z) < 12 : this.spots.some((s) => !s.done && Math.hypot(s.x - me.pos.x, s.z - me.pos.z) < 9)); }
}
