// A battle: ranks of men kept as simple points on the field. Whoever comes near the player is given a real body,
// and hands it back when the fight moves on. The rest press, tire, fall and lose heart by plain arithmetic.
import { General } from './general';
import { Quaternion, Vector3 } from 'three';
import type { Mind } from './ai';
import { makeMind } from './bout';
import type { Fighter, Gifts, Style } from './fighter';
import { idleIntent } from './types';
import type { Elephant } from './elephant';
import { KINDS, type Kind } from './ranks';
import type { Horse } from './horse';
import { makeRng } from './rng';
import { lob, type Shaft } from './shafts';
import type { World } from './world';
import { Aim, isAim } from './aims';

export type Order = 'hold' | 'advance' | 'charge' | 'follow';
/** What a captain can shout, and at whom. */
export type Shout = Order | 'there' | 'lock' | 'reserve';
export type Arm = 'all' | 'foot' | 'bows' | 'horse';
export const armOf = (k: Kind): Arm => (k.mount ? 'horse' : k.way === 'bow' ? 'bows' : 'foot');
export interface SquadPlan { /** Belongs to a later stage of the battle; `enter` then counts from its start. */ step?: number; /** Comes onto the field this many seconds in. */ enter?: number; /** Is tied up at this place, and joins in when he is cut loose. */ freed?: number; team: 0 | 1; kind: string; n: number; x: number; z: number; yaw?: number; /** Men in a rank. */ wide?: number; order?: Order; /** Seconds before they move, or fewer if their side is hard pressed. */ wait?: number; /** Obeys the player's orders. */ yours?: boolean; /** Waits out of sight until it is called for. */ call?: boolean; /** They come up over a ladder here, one behind the other. */ climb?: [number, number]; /** Shield locked to shield: nothing much comes through from in front, and it opens when somebody gets round it. */ wall?: boolean; /** The one who leads them, a better man than the rest. */ chief?: { name: string; gifts?: Partial<Gifts>; kit?: string; weapon?: string; shield?: string; might?: number; bot?: string; style?: Style } }
/** A war engine beyond the field that throws fire where the other side stands thickest. */
export interface EnginePlan { team: 0 | 1; x: number; z: number; every: number; wait?: number }
/** Bowmen up on something where nobody can get at them: from x0 to x1, so high. */
export interface PerchPlan { team: 0 | 1; kind: string; n: number; x0: number; x1: number; z: number; y: number }
export interface BeastPlan { team: 0 | 1; x: number; z: number; yaw?: number }
/** What decides the day. */
export type Goal = { kind: 'break' } | { kind: 'hold'; secs: number } | { kind: 'chief' } | { kind: 'beast' } | { kind: 'reach'; z: number }
  /** Stand under each of these until the ground is yours; set fire to each; cut the ropes at each. */ | { kind: 'take'; at: [number, number][]; secs?: number; /** Houses to be emptied, not flags. */ loot?: boolean } | { kind: 'burn'; at: [number, number][] } | { kind: 'free'; at: [number, number][]; /** Who is tied up there, for the page. */ who?: string; /** There is no fence. */ bare?: boolean }
  /** Bring a cart along this road. */ | { kind: 'escort'; path: [number, number][]; what?: string }
  /** Bring the ram along this road to the gate, and strike so many times. */ | { kind: 'ram'; path: [number, number][]; blows: number }
  /** Push the ladders off the wall. */ | { kind: 'topple'; at: [number, number][] }
  /** Go back, past this line, and take your men with you. */ | { kind: 'retire'; z: number };
/** The next thing to be done, and what is shouted when it comes to that. */
export interface Step { goal: Goal; say: string }
export interface BattlePlan { goal?: Goal; /** The whole line listens to him, and not only his own. */ leads?: boolean; /** What follows when the first task is done. */ then?: Step[]; engines?: EnginePlan[]; perches?: PerchPlan[]; /** War elephants. */ beasts?: BeastPlan[]; squads: SquadPlan[]; /** Most men with real bodies at once, the player aside. */ near?: number }
export type State = 'stand' | 'move' | 'fight' | 'swing' | 'hit' | 'down' | 'flee' | 'cheer' | 'real' | 'gone';
export interface Soldier {
  id: number; k: Kind; team: 0 | 1; squad: Squad; slot: number; x: number; z: number; px: number; pz: number; yaw: number; pyaw: number; v: number; hp: number; st: State; t: number; seed: number;
  foe: Soldier | null; look: number; wait: number; hitDone: boolean; clip: string; at: number; f: Fighter | null; chief: boolean; /** Frozen at the pose he fell in: the picture side keeps it. */ still: number; riderless: boolean; mind: Mind | null; keep: number; /** Seconds until he is over the top of the ladder, and how far below it he is: metres above the ground, for the picture. */ rise: number; lift: number; /** What became of one who was no soldier: killed by the captain, killed by his men, on his knees and left there, or away. */ end?: 'mine' | 'men' | 'let' | 'away';
}
export interface Squad { id: number; plan: SquadPlan; k: Kind; team: 0 | 1; men: Soldier[]; x: number; z: number; yaw: number; order: Order; morale: number; broken: boolean; size: number; t: number; wide: number; next: number; /** On the field yet. */ come: boolean; /** How far off the nearest enemy squad is. */ near: number; /** Horse against horse: in with the lances, out the other side, and back into line. */ ride: 'in' | 'out' | 'form'; rt: number; met: number; /** They have the captain at the point of the wedge. */ with: boolean; pace: number; /** Until when their wall stands open; how long somebody has been behind it; whether you have been told of it. */ open: number; turned: number; shown: boolean }
export type Cry = { type: 'fresh' | 'engine' | 'clang' | 'fall' | 'volley' | 'rout' | 'horse' | 'shirk' | 'remount' | /** A squad is sent to stop what you are doing; the last of them is spent; a leader steadies his line. */ 'sent' | 'reserve' | 'rally' | /** Shields are locked in front of you; and somebody has got round them. */ 'wall' | 'opened' | /** The ram strikes; the gate is in; a ladder goes over. */ 'blow' | 'gate' | 'topple'; x: number; z: number; team: 0 | 1; squad?: Squad; /** Struck down by the player's own hand. */ mine?: boolean };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), a1 = new Vector3(), a2 = new Vector3(), a3 = new Vector3(), q1 = new Quaternion();
const NEAR = 8.5, FAR = 17;
/** How deadly the ranks are to each other. Low, so that a line holds for minutes and the player's own arm decides it. */
const PACE = 0.3;
/** A horse from nose to tail: how far along him, and how thick he is there. */
const SPINE = [1.25, 0.45, -0.25, -0.8], GIRTH = [0.30, 0.50, 0.52, 0.50];
export class Battle {
  readonly beasts: Elephant[] = []; readonly men: Soldier[] = []; readonly squads: Squad[] = []; /** Those on the wall above, whom no blade reaches. */ readonly high: Soldier[] = []; cries: Cry[] = []; time = 0; over = 0; felled = 0; private rng: () => number; private grid = new Map<number, Soldier[]>(); private by = new Map<number, Soldier>();
  /** The picture side is told when a man takes on a body or lays it down. */
  onJoin: (f: Fighter, s: Soldier) => void = () => {}; onLeave: (f: Fighter, s: Soldier) => void = () => {};
  constructor(readonly w: World, readonly plan: BattlePlan, private pieces: (kit: string, kind: string, seed: number) => string[], seed = 1) {
    this.rng = makeRng(seed * 31 + 7);
    for (const p of plan.squads) {
      const k = KINDS[p.kind], yaw = p.yaw ?? (p.team ? Math.PI : 0), q: Squad = { id: this.squads.length, plan: p, k, team: p.team, men: [], x: p.x, z: p.z, yaw, order: p.order ?? 'advance', morale: 1, broken: false, size: p.n, t: 0, wide: p.wide ?? Math.ceil(Math.sqrt(p.n * 3)), next: 2 + this.rng() * 3, come: !p.enter && !p.step && !p.call && p.freed === undefined, near: 99, ride: 'in', rt: 0, met: 0, with: false, pace: 0, open: 0, turned: 0, shown: false }; this.squads.push(q);
      for (let i = 0; i < p.n; i++) { const [x, z] = this.place(q, i), s: Soldier = { id: this.men.length, k, team: p.team, squad: q, slot: i, x, z, px: x, pz: z, yaw, pyaw: yaw, v: 0, hp: k.hp, st: p.enter || p.step || p.call || p.freed !== undefined ? 'gone' : 'stand', t: this.rng() * 3, seed: this.rng(), foe: null, look: this.rng() * 0.4, wait: this.rng() * 2, hitDone: false, clip: 'idle', at: this.rng() * 5, f: null, chief: !!p.chief && i === (q.wide >> 1), still: -1, riderless: false, mind: null, keep: 0, rise: 0, lift: 0 }; if (s.chief) s.hp *= 2; this.men.push(s); q.men.push(s); }
      if (p.freed !== undefined) { const g = [plan.goal, ...(plan.then ?? []).map((t) => t.goal)].find((g) => g?.kind === 'free') ?? null, at = g?.kind === 'free' ? g.at[p.freed] : null; if (at) q.men.forEach((s, i) => this.ring(s, i, at[0], at[1])); }
    }
    for (const p of plan.perches ?? []) { const k = KINDS[p.kind], yaw = p.team ? Math.PI : 0, q = { id: -1, plan: { ...p, x: 0 }, k, team: p.team, men: [], x: p.x0, z: p.z, yaw, order: 'hold', morale: 1, broken: false, size: p.n, come: true } as unknown as Squad; for (let i = 0; i < p.n; i++) { const x = p.x0 + ((p.x1 - p.x0) * (i + 0.5)) / p.n + (this.rng() - 0.5) * 0.5; this.high.push({ id: 5000 + this.high.length, k, team: p.team, squad: q, slot: i, x, z: p.z, px: x, pz: p.z, yaw, pyaw: yaw, v: 0, hp: 1, st: 'stand', t: 0, seed: this.rng(), foe: null, look: 0, wait: 2 + this.rng() * 7, hitDone: false, clip: 'idle', at: this.rng() * 5, f: null, chief: false, still: -1, riderless: false, mind: null, keep: 0, rise: 0, lift: p.y }); } }
    w.shafts.marks.push({ shot: (s, step) => this.shot(s, step) });
    for (const p of plan.beasts ?? []) this.beasts.push(w.tusker(p.x, p.z, p.yaw ?? (p.team ? Math.PI : 0), p.team));
    for (const q of this.squads) if (q.come && q.plan.climb) q.men.forEach((s, i) => { s.rise = 0.6 + i * 0.95; s.lift = -s.rise * 1.55; s.x = s.px = q.plan.climb![0] + Math.sign(q.plan.climb![0]) * 0.75; s.z = s.pz = q.plan.climb![1]; });
    w.quarry = (x, z, team) => { let best: { x: number; z: number; d: number } | null = null; for (const s of this.men) { if (s.f || s.team === team || !this.up(s)) continue; const d = Math.hypot(s.x - x, s.z - z); if (!best || d < best.d) best = { x: s.x, z: s.z, d }; } return best; };
  }
  /** Shields locked, just now. */ locked(q: Squad) { return !!q.plan.wall && q.come && !q.broken && this.time >= q.open; }
  /** Does this point lie before the wall, and not beside or behind it? */ private before(q: Squad, s: { x: number; z: number }, x: number, z: number) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1; return (dx * -Math.sin(q.yaw) + dz * -Math.cos(q.yaw)) / d > 0.15; }
  /** They have somebody at their backs. Everyone looks round, and the wall is only men with shields again. */
  private burst(q: Squad) { q.open = this.time + 16; q.turned = 0; q.morale -= 0.16; this.cries.push({ type: 'opened', x: q.x, z: q.z, team: q.team, squad: q }); }
  private watch(q: Squad, live: Soldier[], dt: number) {
    if (!q.plan.wall || !this.locked(q)) return; if (live.length < 6) { this.burst(q); return; } let a = 0, b = 0; const c = Math.cos(q.yaw), n = Math.sin(q.yaw), me = this.me, mean = [0, 0]; for (const m of live) { mean[0] += m.x / live.length; mean[1] += m.z / live.length; }
    // The mass of them has a front, two ends and a back; whoever stands past an end or behind it, close, is counted.
    let half = 0; for (const m of live) half = Math.max(half, Math.abs((m.x - mean[0]) * c - (m.z - mean[1]) * n)); half = Math.min(half, q.wide * 0.5 + 1); const round = (x: number, z: number) => { const dx = x - mean[0], dz = z - mean[1], along = dx * c - dz * n, deep = -(dx * n + dz * c); return Math.abs(along) < half + 3 && deep > -5 && (deep < -0.9 || (Math.abs(along) > half + 0.3 && deep < 0.8)); };
    if (me.able && q.team === 1) { const d = Math.hypot(me.pos.x - mean[0], me.pos.z - mean[1]); if (!q.shown && d < 15) { q.shown = true; this.cries.push({ type: 'wall', x: q.x, z: q.z, team: 1, squad: q }); } if (round(me.pos.x, me.pos.z)) a++; }
    this.near(mean[0], mean[1], half + 4, (o) => { if (o.team !== q.team && this.up(o) && round(o.x, o.z)) b++; }); if (this.w.fires.at(mean[0], mean[1], half)) b += 3;
    q.turned = a || b > 2 ? q.turned + dt : Math.max(0, q.turned - dt); if (q.turned > 0.7) this.burst(q);
  }
  /** Where the i-th man of a squad belongs. */
  private place(q: Squad, i: number): [number, number] {
    const m = q.k.mount, dx = m ? 2.1 : q.k.way === 'bow' ? 1.5 : this.locked(q) ? 0.8 : 1.02, dz = m ? 3.4 : this.locked(q) ? 1.05 : 1.35, n = Math.max(1, Math.min(q.wide, q.men.length || q.size)), row = Math.floor(i / n), col = i % n - (n - 1) / 2 + (row % 2) * 0.35, /* nobody stands quite where he was told, and the line sags between its best men */ luck = (k: number) => { const h = Math.sin((i + 1) * 12.9898 + q.size * 3.7 + k * 78.233) * 43758.5453; return h - Math.floor(h) - 0.5; }, x = col * dx + (m ? 0 : luck(1) * 0.42), z = row * dz + (m ? 0 : luck(2) * 0.55 + 0.24 * Math.sin(col * 0.8 + q.size)) + (m ? Math.abs(col) * 0.7 : 0) + (q.with ? (Math.abs(col) < 1 ? dz : 0) : 0), c = Math.cos(q.yaw), s = Math.sin(q.yaw);
    return [q.x + x * c + z * s, q.z - x * s + z * c];
  }
  /** Seconds since the player was last anywhere near the fighting. A line without its captain does not hold for ever. */ idle = 0; private near0 = 99;
  /** Enough men still stand in the way out. */ get barred() { const g = this.goal; if (g.kind !== 'reach') return false; let n = 0, all = 0; for (const s of this.men) if (s.team === 1 && s.squad.come && (s.squad.plan.step ?? 0) <= this.stage) { all++; if (this.up(s) || s.st === 'real') n++; } return n > Math.max(2, all * (this.deeds < 4 ? 0.12 : 0.45)); }
  private shirk(dt: number) {
    const me = this.me; let d = 99, any = false; for (const s of this.men) if (s.team === 1 && !s.k.meek && s.squad.come && (this.up(s) || (s.st === 'real' && s.f?.able))) { any = true; d = Math.min(d, Math.hypot(s.x - me.pos.x, s.z - me.pos.z)); } for (const e of this.beasts) if (e.team === 1 && !e.dead) { any = true; d = Math.min(d, Math.hypot(e.p.x - me.pos.x, e.p.z - me.pos.z) - 4); }
    const mine = this.felled, closing = d < this.near0 - 0.01; this.near0 = d; if (!any || !me.able || this.aim?.heeding || d < (me.mount ? 18 : 8) || mine !== this.fell0 || closing) this.idle = Math.max(0, this.idle - dt * (d < 8 ? 4 : 1)); else this.idle += dt; this.fell0 = mine; if (d < (me.mount ? 9 : 4.5)) this.brawl += dt;
    if (this.idle > 12) { for (const q of this.squads) if (q.team === 0 && !q.broken) q.morale -= dt * 0.022; for (const q of this.squads) if (q.team === 1 && q.come && !q.broken) q.order = 'charge'; }
    if (this.idle > 6) { if (Math.floor(this.idle / 9) !== Math.floor((this.idle - dt) / 9)) this.cries.push({ type: 'shirk', x: me.pos.x, z: me.pos.z, team: 0 }); }
  }
  private fell0 = 0; private brawl = 0;
  /** What the player has put into the day himself: men felled, and time spent within reach of their spears. */ get deeds() { return this.felled + this.brawl / 14; }
  get me() { return this.w.fighters[0]; }
  count(team: 0 | 1) { let n = 0; for (const s of this.men) if (s.team === team && !s.k.meek && s.st !== 'down' && s.st !== 'flee' && s.st !== 'gone' && !s.riderless) n++; return n; }
  strength(team: 0 | 1) { let n = 0, all = 0; for (const s of this.men) if (s.team === team && !s.k.meek && (s.squad.plan.step ?? 0) <= this.stage && (s.squad.come || (s.squad.plan.freed === undefined && !s.squad.plan.call))) { all++; if (s.st !== 'down' && s.st !== 'flee' && s.st !== 'gone' && !s.riderless) n++; } return n / Math.max(1, all); }
  /** Those who will do as he says. */ obeys(q: Squad, who: Arm = 'all') { return q.team === 0 && !q.broken && !q.k.meek && !!(q.plan.yours || this.plan.leads) && (who === 'all' || armOf(q.k) === who); }
  /** Which arms he has on the field. */ arms(): Arm[] { return (['foot', 'bows', 'horse'] as Arm[]).filter((a) => this.squads.some((q) => q.come && this.obeys(q, a) && q.men.some((m) => this.up(m)))); }
  get reserve() { return this.squads.some((q) => q.plan.call && !q.come); }
  /** Says whether there was anybody to hear it. */
  command(say: Shout, who: Arm = 'all', at?: { x: number; z: number }): boolean {
    if (say === 'reserve') { const l = this.squads.filter((q) => q.plan.call && !q.come); for (const q of l) { this.enter(q); q.order = 'charge'; q.t = 1e3; } return l.length > 0; }
    const l = this.squads.filter((q) => q.come && this.obeys(q, who) && q.men.some((m) => this.up(m))); if (!l.length) return false; const o: Order = say === 'there' || say === 'lock' ? 'hold' : say;
    /* Shoulder to shoulder needs a shield on each of them, and hands that are not full of bow. */ if (say === 'lock' && !l.some((q) => armOf(q.k) === 'foot' && q.size > 5)) return false; for (const q of l) { if (say === 'lock') { if (armOf(q.k) !== 'foot') continue; if (q.size > 5) { q.plan.wall = true; q.open = this.time + 1.2; } } else if (q.plan.wall && say !== 'hold' && say !== 'there') q.plan.wall = false; this.tell(q, o); }
    if (say === 'there' && at) { /* side by side across the way he is looking, the bows a little behind and the horse out on the ends */ const yaw = this.me.heading, c = Math.cos(yaw), s = Math.sin(yaw), foot = l.filter((q) => armOf(q.k) === 'foot'), all = foot.reduce((a, q) => a + Math.min(q.wide, q.size) + 1.5, 0); let x = -all / 2; let end = 0; for (const q of l) { const w = Math.min(q.wide, q.size) + 1.5, a = armOf(q.k); let u = 0, v = 0; if (a === 'foot') { u = x + w / 2; x += w; } else if (a === 'bows') v = 7; else { u = (end++ % 2 ? -1 : 1) * (Math.min(all, 18) / 2 + 6); v = 3; } const B = this.w.bound; q.yaw = yaw; q.x = Math.max(-B.x + 2, Math.min(B.x - 2, at.x + u * c + v * s)); q.z = Math.max(-B.z + 2, Math.min(B.z - 2, at.z - u * s + v * c)); } }
    return true;
  }
  private tell(q: Squad, o: Order) { q.order = o; q.t = 1e3; if (o === 'hold') { const live = q.men.filter((m) => this.up(m)); if (live.length) { q.x = live.reduce((a, m) => a + m.x, 0) / live.length; q.z = live.reduce((a, m) => a + m.z, 0) / live.length; q.yaw = this.me.heading; } } }
  private up(s: Soldier) { return s.st !== 'down' && s.st !== 'gone' && s.st !== 'flee' && !s.riderless; }
  soldier(f: Fighter) { return this.by.get(f.id) ?? null; }
  name(id: number) { const s = this.by.get(id); return s ? (s.chief ? s.squad.plan.chief!.name : s.k.name) : null; }

  /** What sort of man that was. */
  kind(id: number) { return this.by.get(id)?.k.id ?? null; }

  // ------------------------------------------------------------------ minds of the real ones, every physics step
  think() { for (const s of this.men) if (s.f && s.mind) { if (s.k.meek) { s.f.intent = this.quail(s, s.f); continue; } const f = s.f, far = !f.foe || Math.hypot(f.foe.pos.x - f.pos.x, f.foe.pos.z - f.pos.z) > 17; f.intent = far && f.mount && s.squad.with ? this.beside(s, f) : !f.mount && this.locked(s.squad) ? this.shut(s, f) : f.foe ? s.mind.think(f, f.foe, this.w.weapons, this.w.here) : this.wander(s, f); } }
  /** A stand-in for the player: seeks the thick of it. For films and tests. */
  stray(f: Fighter) { let t: Soldier | null = null, bd = 1e9; for (const o of this.men) { if (o.team === f.team || !this.up(o)) continue; const d = Math.hypot(o.x - f.pos.x, o.z - f.pos.z); if (d < bd) { bd = d; t = o; } } return this.wander({ foe: t, team: f.team, seed: 0.5 } as Soldier, f); }
  /** One stone of the wall: he keeps his place and his face to the front, and strikes only at what comes within reach. */
  private shut(s: Soldier, f: Fighter) {
    const q = s.squad, [x, z] = this.place(q, s.slot), dx = x - f.pos.x, dz = z - f.pos.z, d = Math.hypot(dx, dz), t = f.foe, td = t ? Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) : 99, i = t && td < 4 ? s.mind!.think(f, t, this.w.weapons, this.w.here) : idleIntent(q.yaw), c = Math.cos(f.heading), n = Math.sin(f.heading), k = d < 0.35 ? 0 : Math.min(1, d) / d;
    if (!t || td >= 4 || !this.before(q, { x: f.pos.x, z: f.pos.z }, t.pos.x, t.pos.z)) i.yaw = q.yaw; i.moveX = (dx * c - dz * n) * k; i.moveZ = (-dx * n - dz * c) * k; i.run = d > 4; i.dodge = i.kick = i.grab = false; if (!i.attack && !i.thrust && f.phase === 'ready') i.guard = true; return i;
  }
  /** In his place in the wedge, at the captain's pace. */
  private beside(s: Soldier, f: Fighter) {
    const q = s.squad, h = f.mount!, me = this.me, [x, z] = this.place(q, s.slot), v = me.mount?.speed ?? 0, i = idleIntent(f.heading), ahead = (x - f.pos.x) * -Math.sin(q.yaw) + (z - f.pos.z) * -Math.cos(q.yaw), gap = Math.hypot(x - f.pos.x, z - f.pos.z), lead = Math.max(3, v * 0.9), to = v > 2.5 ? Math.atan2(-(x - Math.sin(q.yaw) * lead - f.pos.x), -(z - Math.cos(q.yaw) * lead - f.pos.z)) : gap > 1.5 ? Math.atan2(-(x - f.pos.x), -(z - f.pos.z)) : q.yaw;
    i.yaw = q.yaw; i.reins = { go: v > 2.5 ? Math.max(0.1, Math.min(1, (v + ahead * 0.6) / 10.5)) : gap > 1.5 ? 0.35 : 0, turn: Math.max(-1, Math.min(1, -wrap(to - h.heading) * 2.2)) }; return i;
  }
  /** Away from whoever is nearest with iron in his hand. Some get as far as a corner and go down on their knees. */
  private quail(s: Soldier, f: Fighter) {
    const me = this.me; let x = me.pos.x, z = me.pos.z, d = me.team !== s.team && me.able ? Math.hypot(x - f.pos.x, z - f.pos.z) : 99; this.near(f.pos.x, f.pos.z, 7, (o) => { if (o.team === s.team || !this.up(o)) return; const l = Math.hypot(o.x - f.pos.x, o.z - f.pos.z); if (l < d) { d = l; x = o.x; z = o.z; } });
    const [ax, az] = this.away(s, f.pos.x, f.pos.z, x, z), i = idleIntent(Math.atan2(-(ax - f.pos.x), -(az - f.pos.z))); if (d < 11) { /* he is not used to running for his life, and he keeps looking back */ i.moveZ = 0.55 + 0.35 * s.seed; i.run = (this.time * 0.6 + s.seed * 5) % 1 > 0.25; } else i.yaw = Math.atan2(-(x - f.pos.x), -(z - f.pos.z)); if (d < 2.4 && s.seed < 0.45 && f.phase === 'ready') i.yield = true; return i;
  }
  /** Which way to run: down the street, or round him if he stands in it. */
  private away(s: Soldier, x: number, z: number, hx: number, hz: number): [number, number] { const B = this.w.bound, out = z < hz ? -1 : 1, shut = Math.abs(z) > B.z - 2.5 && s.seed < 0.7, side = x > hx ? 1 : -1; return shut ? [side * (B.x - 1), z - out * 5] : [Math.max(-B.x + 1, Math.min(B.x - 1, x + side * 1.4 + (s.seed - 0.5) * 2)), z + out * 6]; }
  /** What became of the people of the town. */
  get folk() { const t = { mine: 0, men: 0, let: 0, away: 0 }; for (const s of this.men) if (s.k.meek && s.squad.come) t[s.f ? (s.f.alive && !s.f.dying ? 'let' : s.f.lastBy === 0 ? 'mine' : 'men') : s.end ?? 'away']++; return t; }
  /** Nobody real to fight: go where the line goes. */
  private wander(s: Soldier, f: Fighter) { const i = idleIntent(f.heading), me = this.me, t = s.foe && this.up(s.foe) ? s.foe : null, tx = t ? t.x : s.team === 0 ? me.pos.x + (s.seed - 0.5) * 6 : me.pos.x, tz = t ? t.z : s.team === 0 ? me.pos.z + 2 : me.pos.z, dx = tx - f.pos.x, dz = tz - f.pos.z, d = Math.hypot(dx, dz); i.yaw = Math.atan2(-dx, -dz); if (f.mount) i.reins = { go: d > 5 ? 0.6 : 0, turn: Math.max(-1, Math.min(1, -wrap(i.yaw - f.mount.heading) * 2)) }; else { i.moveZ = d > 2.6 ? 1 : 0; i.run = d > 6; i.guard = d < 5; } return i; }

  // ------------------------------------------------------------------ the field, sixty times a second
  step(dt: number) {
    this.time += dt; if (this.over) this.over += dt; const me = this.me; this.grid.clear(); this.reap();
    for (const s of this.men) { if (s.f) { s.px = s.x; s.pz = s.z; s.pyaw = s.yaw; s.x = s.f.pos.x; s.z = s.f.pos.z; s.yaw = s.f.heading; } if (s.st === 'gone' || s.st === 'down' || s.rise > 0) continue; const k = this.cell(s.x, s.z), c = this.grid.get(k); if (c) c.push(s); else this.grid.set(k, [s]); }
    this.arrive(); this.general.step(dt); if (!this.over) this.shirk(dt); for (const q of this.squads) this.lead(q, dt);
    for (const s of this.men) if (s.rise > 0) this.climb(s, dt); else this.act(s, dt); for (const s of this.high) this.snipe(s, dt);
    this.engines(dt); this.groom(dt); this.reach(); for (const e of this.beasts) this.stampede(e, dt); this.swap(me); this.task(dt); this.judge();
  }
  /** Somebody stands behind the line with the captain's second horse, and brings it up when he has lost the first. */ private spare: Horse | null = null; private own: Horse['look'] | null = null; private afoot = 0;
  private groom(dt: number) {
    const me = this.me, h = this.spare; if (me.mount) { this.own ??= { ...me.mount.look }; if (h && me.mount === h) this.spare = null; this.afoot = Math.min(0, this.afoot); }
    if (!this.own || this.over || !me.able) return; const dx = me.pos.x - (h?.p.x ?? 0), dz = me.pos.z - (h?.p.z ?? 0), d = Math.hypot(dx, dz);
    if (h) { if (h.dead || h.away || h.rider >= 0) { this.spare = null; this.afoot = -8; return; } if (me.mount) { h.reins.go = h.reins.turn = 0; return; } const to = Math.atan2(-dx, -dz), off = wrap(to - h.heading); h.reins.turn = d > 2.6 ? Math.max(-1, Math.min(1, -off * 2.2)) : 0; h.reins.go = d > 9 ? (Math.abs(off) < 1 ? 0.7 : 0.25) : d > 2.6 ? 0.22 : 0; return; }
    if (me.mount || (this.afoot += dt) < 5) return; const B = this.w.bound; let x = me.pos.x + (me.pos.x > 0 ? -5 : 5), z = Math.min(B.z - 3, me.pos.z + 24); if (z - me.pos.z < 12) x = me.pos.x + (me.pos.x > 0 ? -20 : 20);
    this.spare = this.w.foal(x, z, Math.atan2(-(me.pos.x - x), -(me.pos.z - z)), { ...this.own, tack: true }); this.afoot = 0; this.cries.push({ type: 'remount', x, z, team: 0 });
  }
  private shots: number[] = []; private lastPot = -9;
  private engines(dt: number) {
    const F = this.w.fires; (this.plan.engines ?? []).forEach((e, i) => { this.shots[i] ??= e.wait ?? e.every * (0.5 + 0.5 * this.rng()); if (this.over || (this.shots[i] -= dt) > 0) return; this.shots[i] = e.every * (0.7 + 0.6 * this.rng()); const m = this.men.filter((s) => s.team !== e.team && (this.up(s) || s.f)), t = this.rng() < 0.16 && e.team === 1 && this.me.able && this.time - this.lastPot > 14 ? (this.lastPot = this.time, this.me.pos) : m[Math.floor(this.rng() * m.length)]; if (t) { const x = t.x + (this.rng() - 0.5) * 5, z = t.z + (this.rng() - 0.5) * 5; F.drop(x, z, 2.7, e.team, e, 1.6); this.cries.push({ type: 'engine', x, z, team: e.team }); } });
    if (F.patches.length) for (const s of this.men) { if (s.f || !(this.up(s) || s.st === 'flee')) continue; const q = F.at(s.x, s.z, 0.7); if (!q) continue; const dx = s.x - q.x, dz = s.z - q.z, l = Math.hypot(dx, dz) || 0.1; if (l < q.r) { if (this.rng() < dt * 0.9 * F.heat(q)) { this.hurt(s, 3, q.by === 0); s.squad.morale -= 0.01; } } s.x += (dx / l) * dt * 2.6; s.z += (dz / l) * dt * 2.6; }
  }
  /** What an elephant does to a line of men: crushes those under it, sweeps those before it, frightens the rest. */
  private stampede(e: Elephant, dt: number) {
    if (e.dead) return; const mad = e.mad > 0, fx = -Math.sin(e.heading), fz = -Math.cos(e.heading), fast = Math.abs(e.speed) > 0.7, B = e.bones, T3 = e.k.id.T3;
    this.near(e.p.x + fx * 1.2, e.p.z + fz * 1.2, 7, (s) => {
      if (s.f || !(this.up(s) || s.st === 'flee')) return; const foe = s.team !== e.team, lx = (s.x - e.p.x) * -fz + (s.z - e.p.z) * fx, ahead = (s.x - e.p.x) * fx + (s.z - e.p.z) * fz;
      // Everybody gets out from under its feet if he can.
      if (Math.abs(lx) < 1.15 && ahead > -1.7 && ahead < 2.7) { const out = (lx || s.seed - 0.5) > 0 ? 1 : -1; s.x += -fz * out * dt * 2.4; s.z += fx * out * dt * 2.4; if (fast && (foe || mad) && Math.abs(lx) < 0.85 && ahead < 2.1 && this.rng() < dt * 2.6) { this.hurt(s, 9); this.hews.push({ x: s.x, y: 0.4, z: s.z, dx: fx * 3, dz: fz * 3, by: -1, blunt: true, dead: true }); } }
      if (e.lashing && (foe || mad) && !e.swat!.met.has(-1 - s.id)) for (let i = 0; i < 3; i++) if (Math.hypot(B[T3 + i].p.x - s.x, B[T3 + i].p.z - s.z) < 0.85) { e.swat!.met.add(-1 - s.id); const k = e.swat!.side; s.x += -fz * k * 1.3; s.z += fx * k * 1.3; this.hurt(s, 4); this.hews.push({ x: s.x, y: 1.1, z: s.z, dx: -fz * k * 6, dz: fx * k * 6, by: -1, blunt: true, dead: s.st === 'down' }); break; }
      if (foe || mad) s.squad.morale -= dt * 0.0011;
      // Now and then somebody gets a point into it.
      if (foe && s.st !== 'flee' && Math.hypot(lx, ahead) < 2.9 && this.rng() < dt * (this.goal.kind === 'beast' && e.team === 1 ? 0.27 : 0.16) /* when it is what they came for */) { s.st = 'swing'; s.t = 0; s.hitDone = true; e.hit(this.rng() < 0.12 ? 'trunk' : this.rng() < 0.2 ? (Math.floor(this.rng() * 4)) : 'body', 150, 1, -1, a3.set(s.x, 1.4, s.z)); }
    });
  }
  private cell(x: number, z: number) { return (Math.floor(x / 2.4) + 500) * 1000 + Math.floor(z / 2.4) + 500; }
  private near(x: number, z: number, R: number, f: (s: Soldier) => void) { const n = Math.ceil(R / 2.4), cx = Math.floor(x / 2.4) + 500, cz = Math.floor(z / 2.4) + 500; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const c = this.grid.get((cx + i) * 1000 + cz + j); if (c) for (const s of c) f(s); } }
  /** Real men who have fallen, fled or yielded are struck from the roll. */
  private reap() {
    for (const s of this.men) { const f = s.f; if (!f || s.st !== 'real') continue; if (!f.alive || f.dying || f.phase === 'yield') { s.st = 'down'; s.t = 0; this.lost(s, f.lastBy === 0); } }
  }
  private lost(s: Soldier, mine: boolean) {
    if (s.k.meek) { if (!s.f) s.end = mine ? 'mine' : 'men'; this.cries.push({ type: 'fall', x: s.x, z: s.z, team: s.team, mine }); return; }
    const q = s.squad; q.morale -= (1.35 / q.size) * (s.chief ? 7 : 1) * (mine ? 1.8 : 1) * (this.heart(s) > 1 ? 0.6 : 1) * (s.team === 1 && !mine && this.deeds < 4 ? 0.2 : 1); if (mine) { this.felled++; for (const o of this.squads) if (o.team === 0) o.morale = Math.min(1.1, o.morale + 0.03); }
    this.cries.push({ type: 'fall', x: s.x, z: s.z, team: s.team, mine }); if (s.k.mount && !s.f && this.rng() < 0.5) this.cries.push({ type: 'horse', x: s.x, z: s.z, team: s.team });
  }
  private lead(q: Squad, dt: number) {
    if (!q.come || q.k.meek) return; q.t += dt; const live = q.men.filter((m) => this.up(m)); if (!live.length) return;
    if (!q.broken && (q.morale < 0.22 || live.length < q.size * (q.k.mount && q.size > 7 && (q.team === 0 || this.deeds > 1.5) ? 0.36 : 0.12))) { q.broken = true; this.cries.push({ type: 'rout', x: q.x, z: q.z, team: q.team, squad: q }); for (const o of this.squads) if (o !== q) o.morale += o.team === q.team ? -0.12 : 0.08; for (const m of live) if (!m.f && m.k.way !== 'bow') { m.st = 'flee'; m.t = 0; } else if (!m.f) m.st = 'flee'; }
    if (q.broken) return; let mx = 0, mz = 0; for (const m of live) { mx += m.x; mz += m.z; } mx /= live.length; mz /= live.length; this.watch(q, live, dt); const slow = this.locked(q) ? 0.3 : 1;
    const wait = q.plan.wait ?? 0, held = q.t < wait && this.strength(q.team) > 0.75; let speed = 0, foe: Squad | null = null, fd = 1e9;
    q.near = 99; for (const o of this.squads) { if (o.team === q.team || o.broken) continue; let ox = 0, oz = 0, n = 0; for (const m of o.men) if (this.up(m)) { ox += m.x; oz += m.z; n++; } if (!n) continue; const d = Math.hypot(ox / n - mx, oz / n - mz); if (d < fd) { fd = q.near = d; foe = o; a1.set(ox / n, 0, oz / n); } }
    // With nobody left to face, they come for the last man standing.
    if (!foe && q.team === 1 && this.me.able) { fd = Math.hypot(this.me.pos.x - mx, this.me.pos.z - mz); foe = q; a1.set(this.me.pos.x, 0, this.me.pos.z); }
    if (q.k.mount && q.k.way === 'lance' && this.lances(q, live, mx, mz, foe, fd, held, dt)) return;
    if (q.order === 'follow') { const me = this.me, back = q.k.mount ? 5 : 2.4; q.yaw += wrap(me.heading - q.yaw) * Math.min(1, dt * 1.5); q.x = me.pos.x + Math.sin(me.heading) * back; q.z = me.pos.z + Math.cos(me.heading) * back; }
    else if (foe && !held && q.order !== 'hold') {
      const want = Math.atan2(-(a1.x - mx), -(a1.z - mz)); q.yaw += Math.max(-dt * 0.6 * slow, Math.min(dt * 0.6 * slow, wrap(want - q.yaw))); const stop = q.k.way === 'bow' ? 30 : q.k.way === 'saddlebow' ? 14 : 0; speed = fd < stop ? 0 : q.order === 'charge' || (q.k.mount && fd < 38) || fd < 13 || (q.team === 0 && this.me.able && (this.me.pos.x - mx) * -Math.sin(q.yaw) + (this.me.pos.z - mz) * -Math.cos(q.yaw) > -0.5) ? (slow < 1 ? q.k.walk * 0.8 : q.k.run * 0.92) : q.k.walk; // nobody lets his captain arrive alone
      const lag = Math.hypot(q.x - mx, q.z - mz); if (lag < 4 + q.size * 0.12) { q.x -= Math.sin(q.yaw) * speed * dt; q.z -= Math.cos(q.yaw) * speed * dt; }
      if (!stop && fd < 9) { q.x += (mx - q.x) * dt * 0.5; q.z += (mz - q.z) * dt * 0.5; }
    } else if (foe) q.yaw += Math.max(-dt * 0.4 * slow, Math.min(dt * 0.4 * slow, wrap(Math.atan2(-(a1.x - mx), -(a1.z - mz)) - q.yaw)));
    if (Math.floor(q.t) !== Math.floor(q.t - dt) && Math.floor(q.t) % 3 === 0) { live.sort((a, b) => a.slot - b.slot); live.forEach((m, i) => (m.slot = i)); }
    // Bowmen loose together.
    if ((q.k.way === 'bow' || q.k.way === 'saddlebow') && foe && fd < 62 && fd > 7 && !held) { q.next -= dt; if (q.next <= 0) { q.next = 4.2 + this.rng() * 2.4; this.cries.push({ type: 'volley', x: mx, z: mz, team: q.team }); for (const m of live) if (!m.f && m.st !== 'fight') { m.wait = this.rng() * 0.5; m.st = 'swing'; m.t = -m.wait; m.hitDone = false; } } }
  }
  /** Armoured horse does not stand and fence. The lines gallop together, crash, go through, turn, dress their ranks and come again; and ours do it at their captain's shoulder. */
  private lances(q: Squad, live: Soldier[], mx: number, mz: number, foe: Squad | null, fd: number, held: boolean, dt: number) {
    const me = this.me, h = me.mount, mine = q.team === 0 && !!h && me.able && q.order !== 'hold' && Math.hypot(me.pos.x - mx, me.pos.z - mz) < 60, B = this.w.bound, was = q.with; q.rt += dt; q.with = false; q.pace = 0;
    if (!foe || !foe.k.mount || held) { if (!mine || (foe && fd < 26)) return false; } if (q.order === 'hold' || (this.over && q.team === 0)) return false;
    const to = Math.atan2(-(a1.x - mx), -(a1.z - mz)), gap = () => live.reduce((a, m) => { const [x, z] = this.place(q, m.slot); return a + Math.min(12, Math.hypot(x - m.x, z - m.z)); }, 0) / live.length, turn = (yaw: number, most: number) => (q.yaw += Math.max(-dt * most, Math.min(dt * most, wrap(yaw - q.yaw))));
    if (foe && foe.k.mount && q.ride === 'in' && fd < 13) q.met += dt; const passed = !!foe && q.met > 0.6 && ((a1.x - mx) * -Math.sin(q.yaw) + (a1.z - mz) * -Math.cos(q.yaw) < -5 || q.met > 5);
    if (q.ride === 'in' && passed) { q.ride = 'out'; q.rt = 0; const X = B.x - 9, Z = B.z - 9; q.x = Math.max(-X, Math.min(X, mx - Math.sin(q.yaw) * 24)); q.z = Math.max(-Z, Math.min(Z, mz - Math.cos(q.yaw) * 24)); }
    if (q.ride === 'out') { q.pace = q.k.run; if (gap() < 5 || q.rt > 5.5) { q.ride = 'form'; q.rt = 0; } if (!mine || q.rt < 2) return true; q.ride = 'form'; q.rt = 0; }
    // The captain leads: the line keeps his pace and his heading, a length behind, spread out on either hand of him.
    if (mine) {
      const go = h!.speed > 5.5 && (!foe || Math.abs(wrap(h!.heading - to)) < 1.2); if (q.ride === 'form' && ((go && q.rt > 1.5) || q.rt > 14 || (fd < 22 && q.rt > 3))) { q.ride = 'in'; q.met = 0; q.rt = 0; }
      if (q.ride === 'form' || fd > 9) { q.with = true; if (!was) q.rt = 0; turn(h!.speed > 2.5 || q.ride === 'in' ? h!.heading : foe ? to : h!.heading, 1.6); q.x = me.pos.x + Math.sin(q.yaw) * 1.2; q.z = me.pos.z + Math.cos(q.yaw) * 1.2; q.pace = Math.max(q.k.run, h!.speed + 1.6); return true; }
    }
    if (!foe || !foe.k.mount) return false; turn(to, q.ride === 'form' ? 1.4 : 0.8);
    if (q.ride === 'form') { q.pace = q.k.run * 0.7; if ((gap() < 3 && q.rt > 3) || q.rt > 8 || (fd < 24 && foe.ride === 'in' && q.rt > 1.2)) { q.ride = 'in'; q.met = 0; q.rt = 0; } return true; }
    const v = q.order === 'charge' || fd < 46 ? q.k.run * 0.95 : q.k.walk; if (Math.hypot(q.x - mx, q.z - mz) < 5 + q.size * 0.12) { q.x -= Math.sin(q.yaw) * v * dt; q.z -= Math.cos(q.yaw) * v * dt; } q.pace = q.k.run * 1.1; return true;
  }
  /** Lance against lance at full gallop: one touch, and somebody may be on his back. */
  private joust(s: Soldier, o: Soldier) { if (s.keep > this.time || s.k.way !== 'lance') return; s.keep = this.time + 2.2; this.cries.push({ type: 'clang', x: o.x, z: o.z, team: s.team }); if (this.rng() < 0.2 * this.heart(s) * (s.k.skill / 0.5) ** 0.5) this.hurt(o, 6); else if (this.rng() < 0.3) { o.st = 'hit'; o.t = 0; } }
  /** Hand over hand, with a shield on his back, and at the top he is over in one step. */
  private climb(s: Soldier, dt: number) {
    if (s.st === 'gone' || s.st === 'down') return; const [x, z] = s.squad.plan.climb!, out = Math.sign(x) || 1; s.rise = Math.max(0, s.rise - dt); s.px = s.x; s.pz = s.z; s.pyaw = s.yaw; s.at += dt; /* a ladder leans */ s.x = x + out * (0.95 + s.rise * 1.55 * 0.33); s.z = z + (s.seed - 0.5) * 0.12; s.yaw = (out * Math.PI) / 2; s.v = 1; s.st = 'move'; this.clip(s, 'walk'); s.lift = -s.rise * 1.55;
    if (s.rise > 0) return; s.lift = 0; s.x = s.px = x - out * 0.7; s.pz = s.z; s.t = 0;
  }
  /** The ladder is off the wall, and so is everybody who was on it, or meant to be. */
  topple(x: number, z: number) { for (const q of this.squads) { const c = q.plan.climb; if (!c || Math.hypot(c[0] - x, c[1] - z) > 0.6) continue; if (!q.come) { q.come = true; for (const s of q.men) { s.st = 'gone'; s.rise = 0; } } else for (const s of q.men) if (s.rise > 0 && s.st !== 'gone') { if (s.rise < 4.5) this.cries.push({ type: 'fall', x: s.x, z: s.z, team: s.team }); s.rise = 0; s.st = 'gone'; q.morale -= 0.05; } } this.cries.push({ type: 'topple', x, z, team: 1 }); }
  /** Up there one has time to choose. */
  private snipe(s: Soldier, dt: number) {
    s.px = s.x; s.pz = s.z; s.t += dt; s.at += dt; if (s.st === 'swing') { this.clip(s, 'swing'); s.at = s.t; if (!s.hitDone && s.t > 1.3) { s.hitDone = true; this.loose(s); } if (s.t > 2) { s.st = 'stand'; s.wait = 5 + this.rng() * 7; } return; }
    this.clip(s, this.over ? 'idle' : 'ready'); if (!this.over && (s.wait -= dt) <= 0) { s.st = 'swing'; s.t = 0; s.hitDone = false; }
  }
  private act(s: Soldier, dt: number) {
    if (s.st === 'gone' || s.f) return; s.px = s.x; s.pz = s.z; s.pyaw = s.yaw; s.t += dt; s.at += dt; const k = s.k, q = s.squad; if (s.st === 'down') { this.clip(s, s.k.mount ? 'die' : ['die', 'die2', 'die3'][Math.floor(s.seed * 3)]); return; }
    let tx = s.x, tz = s.z, pace = 0, face = s.yaw, back = false; const B = this.w.bound;
    if (k.meek && !this.over && s.st !== 'flee') {
      if (s.st === 'hit') { if (s.t > 0.4) s.st = 'move'; this.clip(s, 'hit'); return; }
      if ((s.look -= dt) <= 0) { s.look = 0.3 + this.rng() * 0.3; s.foe = this.pick(s); } const f = s.foe && this.up(s.foe) ? s.foe : null, d = f ? Math.hypot(f.x - s.x, f.z - s.z) : 99; s.st = d < 10 || s.seed >= 0.55 ? 'move' : 'stand'; if (f && d < 10) { [tx, tz] = this.away(s, s.x, s.z, f.x, f.z); pace = k.run * (0.85 + 0.25 * s.seed); if (Math.abs(s.z) > B.z - 1.2 && s.seed >= 0.7) { s.st = 'gone'; s.end = 'away'; return; } } else if (s.seed >= 0.55) { /* here and there, and back, with no idea where to go */ const u = Math.floor(this.time * 0.35 + s.seed * 9); tx = s.x + Math.sin(s.seed * 60 + u * 2.4) * 4; tz = s.z + Math.cos(s.seed * 90 + u * 1.7) * 4; pace = k.run * 0.7; }
      this.go(s, tx, tz, pace, face, dt); return;
    }
    if (s.st === 'flee' || s.riderless) { const out = s.team ? -1 : 1; tx = s.x * 1.02 + (s.seed - 0.5) * 2; tz = s.z + out * 6; pace = k.run * (0.9 + 0.2 * s.seed); if (Math.abs(s.z) > B.z - 2) { s.st = 'gone'; if (k.meek) s.end = 'away'; return; } }
    else if (this.over && s.team === (this.won ? 0 : 1)) { this.clip(s, k.mount ? 'idle' : 'cheer'); s.st = 'cheer'; s.v = 0; return; }
    else {
      if ((s.look -= dt) <= 0) { s.look = 0.3 + this.rng() * 0.25; s.foe = this.pick(s); }
      const f = s.foe && (this.up(s.foe) || s.foe.st === 'flee') ? s.foe : null, d = f ? Math.hypot(f.x - s.x, f.z - s.z) : 1e9, reach = k.mount ? 2.2 : 1.55, loose = !k.mount || q.order !== 'hold';
      if (s.st === 'hit') { if (s.t > 0.55) { s.st = 'fight'; s.t = 0; s.wait = 0.6 + this.rng(); } this.clip(s, 'hit'); return; }
      if (s.st === 'swing') { this.swing(s, f, d, reach, dt); if (s.st === 'swing') { if (k.mount) this.ride(s, dt); return; } }
      const drill = q.pace > 0, melee = drill ? (q.ride === 'in' && !q.with ? 6 : 0) : k.way !== 'bow' && k.way !== 'saddlebow' ? (q.order === 'charge' ? 12 : 5.2) : 2.4;
      if (f && loose && d < melee) {
        // Against someone with a real body, wait your turn at the edge of the ring.
        const ring = f.f || f.id < 0 ? 3.1 + s.seed * 1.4 : reach * 0.86; face = Math.atan2(-(f.x - s.x), -(f.z - s.z)); if (s.st !== 'fight') { s.st = 'fight'; s.t = 0; s.wait = 0.3 + this.rng() * 1.4; }
        if (k.mount && drill) { tx = s.x - Math.sin(q.yaw) * 12 + (f.x - s.x) * 0.25; tz = s.z - Math.cos(q.yaw) * 12; pace = k.run; }
        else if (k.mount) { tx = f.x + (f.x - s.x) * 2; tz = f.z + (f.z - s.z) * 2; pace = k.run * 0.8; if (d < 2.4 && s.wait < s.t) { s.st = 'swing'; s.t = 0; s.hitDone = false; } }
        else if (d > ring) { tx = f.x; tz = f.z; pace = d > 3 && !f.f ? k.run : k.walk; } else if (d < ring - 0.7) { tx = s.x - (f.x - s.x); tz = s.z - (f.z - s.z); pace = 0.9; back = true; }
        // The ones waiting their turn do not stand and watch: they shift along the ring, and make as if to come in.
        else if (!k.mount && (f.f || f.id < 0)) { if (s.t > s.wait + 0.9) { s.st = 'swing'; s.t = 0; s.hitDone = true; s.v = 0; s.wait = 0; return; } const w = s.seed > 0.5 ? 1 : -1; tx = s.x - (f.z - s.z) * w; tz = s.z + (f.x - s.x) * w; pace = 0.55; back = true; }
        if (!k.mount && d < reach + 0.2 && s.t > s.wait && !f.f) { s.st = 'swing'; s.t = 0; s.hitDone = false; s.v = 0; return; }
      } else { const [x, z] = this.place(q, s.slot), gap = Math.hypot(x - s.x, z - s.z); tx = x; tz = z; face = q.yaw; s.st = gap > 0.35 ? 'move' : 'stand'; pace = gap > 0.35 ? Math.min(gap > 3.5 ? k.run : k.walk * 1.15, gap * 2.2) : 0;
        // A horse keeps the pace of the line, a little more when he is behind his place and a little less when he is before it.
        if (drill && k.mount) { const lead = q.with ? Math.max(0, this.me.mount?.speed ?? 0) : q.ride === 'in' ? k.run * 0.9 : 0, ahead = (x - s.x) * -Math.sin(q.yaw) + (z - s.z) * -Math.cos(q.yaw); if (lead > 2) { tx = x - Math.sin(q.yaw) * 7; tz = z - Math.cos(q.yaw) * 7; pace = Math.max(0, Math.min(q.pace + 1.5, lead + ahead * 0.55)); face = q.yaw; s.st = 'move'; } else pace = gap > 0.8 ? Math.min(q.pace, gap * 0.9) : 0; if (pace > 1.2 || gap > 1.4) { this.go(s, tx, tz, pace, face, dt); return; } this.go(s, tx, tz, 0, q.yaw, dt); return; }
        // Nobody turns his back on men who are close enough to stab it: he looks at them, and finds his place backwards.
        if (f && d < 14) { face = Math.atan2(-(f.x - s.x), -(f.z - s.z)); if (!k.mount && gap < 5) { back = true; pace = Math.min(pace, k.walk * 1.1); } } else if (!k.mount && q.near < 18 && gap < 4) { back = true; pace = Math.min(pace, k.walk * 1.2); } }
    }
    this.go(s, tx, tz, pace, face, dt, true, back);
  }
  /** Horses keep moving while their riders strike. */
  private ride(s: Soldier, dt: number) { this.go(s, s.x - Math.sin(s.yaw) * 5, s.z - Math.cos(s.yaw) * 5, Math.max(3, s.v), s.yaw, dt, false); }
  private go(s: Soldier, tx: number, tz: number, pace: number, face: number, dt: number, show = true, back = false) {
    const k = s.k, dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz) || 1, m = !!k.mount; s.v += Math.max(-dt * (m ? 6 : 9), Math.min(dt * (m ? 3.4 : 5), pace - s.v)); if (pace > 0.6 && !back) face = Math.atan2(-dx, -dz);
    const most = dt * (m ? 1.9 / (1 + 0.05 * s.v) : 5); s.yaw += Math.max(-most, Math.min(most, wrap(face - s.yaw))); let mx = m ? -Math.sin(s.yaw) : dx / d, mz = m ? -Math.cos(s.yaw) : dz / d; mx *= s.v * dt; mz *= s.v * dt;
    // Elbow room.
    const R = m ? 1.7 : 0.78; this.near(s.x, s.z, m ? 4.6 : 1.8, (o) => { if (o === s) return; const ox = s.x - o.x, oz = s.z - o.z, l = Math.hypot(ox, oz) || 0.01, r = Math.max(R, o.k.mount ? 1.25 : 0.78); if (m && o.k.mount) { this.rump(s, o, dt); /* and he sees what is in front of him */ if (s.v > 1 && l < 4.6) { const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), on = -(ox * fx + oz * fz), by = ox * -fz + oz * fx; if (on > 0.8 && Math.abs(by) < 1.25) s.yaw -= (by < 0 || (by === 0 && s.id < o.id) ? -1 : 1) * dt * 1.5 * (1 - l / 4.8); } if (o.team !== s.team && !o.f && s.v > 4.5 && this.up(o) && l < 2.4) this.joust(s, o); return; } if (l < r) { const p = ((r - l) / l) * Math.min(1, dt * (o.st === 'real' ? 7 : 4)); mx += ox * p; mz += oz * p; } if (m && s.v > 4.5 && o.team !== s.team && l < 1.1 && !o.f && this.up(o)) this.trample(s, o); });
    const me = this.me, ox = s.x - me.pos.x, oz = s.z - me.pos.z, l = Math.hypot(ox, oz) || 0.01, r = me.mount ? 1.4 : 0.9; if (l < r && me.alive) { mx += ((r - l) / l) * ox * 0.2; mz += ((r - l) / l) * oz * 0.2; }
    s.x += mx; s.z += mz; const B = this.w.bound, X = B.x - 0.4; s.x = Math.max(-X, Math.min(X, s.x)); s.z = Math.max(-B.z + 0.5, Math.min(B.z - 0.5, s.z)); for (const [x0, x1, z0, z1] of B.blocks ?? []) if (s.x > x0 - 0.4 && s.x < x1 + 0.4 && s.z > z0 - 0.4 && s.z < z1 + 0.4) { const w = [s.x - x0 + 0.4, x1 + 0.4 - s.x, s.z - z0 + 0.4, z1 + 0.4 - s.z], j = w.indexOf(Math.min(...w)); if (j < 2) s.x += j ? w[1] : -w[0]; else s.z += j > 2 ? w[3] : -w[2]; }
    if (show) { const w = m ? 5.5 : 2.5; this.clip(s, s.v > w ? (k.way === 'lance' && s.st === 'fight' && !s.riderless ? 'charge' : 'run') : s.v > 0.35 ? 'walk' : !m && (s.st === 'fight' || (s.squad.near < 17 && (this.time * 0.11 + s.seed * 7.3) % 1 > 0.22)) ? 'ready' : 'idle'); }
  }
  private clip(s: Soldier, c: string) { if (s.clip !== c) { s.clip = c; s.at = c === 'idle' || c === 'walk' || c === 'ready' || c === 'cheer' ? s.seed * 2 : 0; } }
  private pick(s: Soldier): Soldier | null {
    let best: Soldier | null = null, bd = s.squad.order === 'charge' ? 16 : 8; const see = (o: Soldier) => { if (o.team === s.team || !this.up(o)) return; const d = Math.hypot(o.x - s.x, o.z - s.z) + (o.f ? 1.5 : 0) + (o.foe && o.foe !== s && o.foe.team === s.team ? 0.5 : 0); if (d < bd) { bd = d; best = o; } };
    this.near(s.x, s.z, bd, see); const me = this.me; if (s.team === 1 && me.able) { const d = Math.hypot(me.pos.x - s.x, me.pos.z - s.z); if (d < bd) { this.stand.x = me.pos.x; this.stand.z = me.pos.z; best = this.stand; } } return best;
  }
  /** The player, as the men of the line see him. */
  private stand = { id: -1, x: 0, z: 0, st: 'real', team: 0, f: null } as unknown as Soldier;
  private swing(s: Soldier, f: Soldier | null, d: number, reach: number, _dt: number) {
    const bow = s.k.way === 'bow' || s.k.way === 'saddlebow', len = bow ? 2 : 1.2, at = bow ? 1.3 : 0.62; if (s.t < 0) return; this.clip(s, s.seed * 7 % 1 > 0.5 && !bow && !s.k.mount ? 'swing2' : 'swing'); s.at = s.t;
    if (!s.hitDone && s.t > at) {
      s.hitDone = true; if (bow) this.loose(s); else if (f && f.id >= 0 && !f.f && d < reach + 0.7) { this.cries.push({ type: 'clang', x: f.x, z: f.z, team: s.team }); const back = Math.cos(wrap(s.yaw - f.yaw)) > 0.4 ? 1.7 : 1; if (this.rng() < s.k.skill * PACE * back * (s.chief ? 1.5 : 1) * this.heart(s) * (this.locked(f.squad) && this.before(f.squad, f, s.x, s.z) ? 0.3 : 1)) this.hurt(f, s.k.mount ? 3 : 1); }
    }
    if (s.t > len) { s.st = bow ? 'stand' : 'fight'; s.t = 0; s.wait = 1.5 + this.rng() * 2.8; }
  }
  /** Men fight better beside a captain who is still standing. */
  private heart(s: Soldier) { const me = this.me; return s.team === 0 && me.able && Math.hypot(s.x - me.pos.x, s.z - me.pos.z) < 16 ? 1.45 : 1; }
  hurt(s: Soldier, by: number, mine = false) { if (!this.up(s) && s.st !== 'flee') return; if (s.chief && !mine) by = Math.min(by, Math.max(0, s.hp - 1)); /* a leader is not lost to some nobody in the press */ s.hp -= by; if (s.hp <= 0) { s.st = 'down'; s.t = 0; s.v = 0; this.lost(s, mine); } else { s.st = 'hit'; s.t = 0; } }
  /** Horses are long: each is four circles from the nose to the tail, and none goes through another. */
  private rump(s: Soldier, o: Soldier, dt: number) {
    const sx = -Math.sin(s.yaw), sz = -Math.cos(s.yaw), ox = -Math.sin(o.yaw), oz = -Math.cos(o.yaw); let px = 0, pz = 0, worst = 0, block = 0;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const A = SPINE[a], B = SPINE[b], R = GIRTH[a] + GIRTH[b], dx = s.x + sx * A - o.x - ox * B, dz = s.z + sz * A - o.z - oz * B, l = Math.hypot(dx, dz) || 0.01; if (l >= R) continue; const k = (R - l) / l; px += dx * k; pz += dz * k; worst = Math.max(worst, R - l); if (a < 2) block = Math.max(block, R - l); }
    const l = Math.hypot(px, pz); if (!worst) return;
    /* sideways is the way out for a horse: he gives a little ground and swings his shoulder clear */ const f = px * sx + pz * sz, side = (px * -sz + pz * sx) || (s.id > o.id ? 0.01 : -0.01), g = Math.min(worst, 7 * dt) * (o.f ? 1 : 0.6); if (l > 1e-4) { s.x += (px / l) * g; s.z += (pz / l) * g; } s.x += -sz * Math.sign(side) * g * 0.7; s.z += sx * Math.sign(side) * g * 0.7;
    s.yaw -= Math.sign(side) * Math.min(0.9, worst * 3) * dt; if (block > 0.12 && f < 0) s.v = Math.max(o.v * 0.5, s.v - 22 * dt);
  }
  private trample(s: Soldier, o: Soldier) { if (o.k.mount || o.st === 'down' || s.keep > this.time) return; s.keep = this.time + 0.45;
    // A man facing the horse behind a spear can stop it; a man with his back turned is simply ridden over.
    const facing = Math.cos(wrap(s.yaw - o.yaw)) < -0.3, braced = facing && (o.k.way === 'spear' || this.locked(o.squad)) && o.st !== 'flee'; s.v *= braced ? 0.35 : facing ? 0.6 : 0.82; if (braced && this.rng() < 0.4) this.hurt(s, 2); if (this.rng() < (braced ? 0.08 : facing ? 0.2 : 0.5)) this.hurt(o, braced ? 1 : 2); this.cries.push({ type: 'clang', x: o.x, z: o.z, team: s.team }); }
  /** A bowman of the line lets fly, high, at the nearest mass of men. */
  private loose(s: Soldier) {
    let t: Soldier | null = null, bd = 70; for (let k = 0; k < 24; k++) { const o = this.men[Math.floor(this.rng() * this.men.length)]; if (o.team === s.team || !this.up(o)) continue; const d = Math.hypot(o.x - s.x, o.z - s.z) + this.rng() * 14; if (d < bd && d > 5) { bd = d; t = o; } } if (!t) return;
    const y = (s.k.mount ? 2.3 : 1.55) + s.lift; a1.set(s.x, y, s.z); a2.set(t.x + (this.rng() - 0.5) * 2.6, 1.0, t.z + (this.rng() - 0.5) * 2.6); const v = 26 + 0.42 * bd; lob(a1, a2, v, a3); a1.addScaledVector(a3, 0.9 / v); this.w.shafts.loose(a1, a3, -1, s.team, 0.8); this.w.events.push({ type: 'loose', who: -1, pos: { x: a1.x, y: a1.y, z: a1.z }, pull: 0.6 });
  }
  /** An arrow among the ranks. */
  private shot(s: Shaft, step: number) {
    if (s.p.y > 2.9) return -1; let hit = -1; this.near(s.p.x, s.p.z, 1, (o) => { if (hit >= 0 || o.f || o.team === s.team || !this.up(o)) return; const y = o.k.mount ? 1.0 : 0, dx = s.p.x - o.x, dz = s.p.z - o.z; if (dx * dx + dz * dz > (o.k.mount ? 0.3 : 0.075) || s.p.y < y * 0.4 || s.p.y > y + 1.78) return; hit = Math.min(step, 0.01); if (this.rng() < (this.locked(o.squad) && -s.d.x * -Math.sin(o.squad.yaw) + -s.d.z * -Math.cos(o.squad.yaw) > 0.2 ? 0.985 : 0.45 + 0.55 * o.k.cover)) { this.w.shafts.drop(s, a1.copy(s.d).multiplyScalar(-1.5).setY(1)); this.cries.push({ type: 'clang', x: o.x, z: o.z, team: o.team }); } else { s.state = 'rest'; s.p.y = -5; this.hurt(o, s.by === 0 ? 4 : 2, s.by === 0); } }); return hit;
  }
  /** Real steel swung among men who have no bodies yet. */
  private reach() {
    for (const f of this.w.here) {
      const w = f.weapon; if (!w || !f.able) continue; const lance = f.lancing; if (!(f.phase === 'release' && f.peakTip > 5 && !w.def.bow) && !lance) { if (f.mount && Math.abs(f.mount.speed) > 4) this.over_(f); continue; }
      q1.copy(w.q); a1.set(0, w.def.length, 0).applyQuaternion(q1).add(w.p); a2.copy(w.p); const wide = 0.3 + (lance ? 0.12 : 0.04);
      this.near(a1.x, a1.z, 2.4, (o) => { if (o.f || o.team === f.team || !(this.up(o) || o.st === 'flee') || f.struck.has('c' + o.id) || f.struck.size > 2) return; const h = o.k.mount ? 1 : 0; for (let k = 0.45; k <= 1.001; k += 0.11) { const x = a2.x + (a1.x - a2.x) * k, y = a2.y + (a1.y - a2.y) * k, z = a2.z + (a1.z - a2.z) * k; if (Math.hypot(x - o.x, z - o.z) < wide && y > 0.25 && y < h + 1.8) { f.struck.add('c' + o.id); f.landed = true; f.landedAt = f.phaseT; this.hurt(o, this.locked(o.squad) && this.before(o.squad, o, f.pos.x, f.pos.z) ? (lance ? 2 : 1) : lance ? 6 : f.id === 0 ? 3 : 2, f.id === 0); this.hews.push({ x, y, z, dx: f.tipVel.x, dz: f.tipVel.z, by: f.id, blunt: !w.def.sharp, dead: o.st === 'down' }); break; } } });
      if (f.mount && Math.abs(f.mount.speed) > 4) this.over_(f);
    }
  }
  /** Blows of real steel on the men of the line, for the picture and the ear. */ hews: { x: number; y: number; z: number; dx: number; dz: number; by: number; blunt: boolean; dead: boolean }[] = [];
  private rode = new Map<number, number>();
  private over_(f: Fighter) { const h = f.mount!; const x = h.p.x - Math.sin(h.heading) * 1.1, z = h.p.z - Math.cos(h.heading) * 1.1; this.near(x, z, 1.4, (o) => { if (o.f || o.team === f.team || o.k.mount || !(this.up(o) || o.st === 'flee') || Math.hypot(o.x - x, o.z - z) > 0.85 || (this.rode.get(o.id) ?? -9) > this.time - 1) return; this.rode.set(o.id, this.time); this.hurt(o, 3, f.id === 0); h.speed *= 0.9; this.hews.push({ x: o.x, y: 1, z: o.z, dx: -Math.sin(h.heading) * 6, dz: -Math.cos(h.heading) * 6, by: f.id, blunt: true, dead: o.st === 'down' }); }); }

  // ------------------------------------------------------------------ taking on a body, and laying it down
  private pause = 0;
  /** How many real enemies may be about the captain at once, by how much blood he has left. */
  static press(cap: number, blood: number) { return Math.max(2, Math.round(cap * 0.42) - (blood < 0.8 ? 1 : 0) - (blood < 0.62 ? 1 : 0)); }
  private swap(me: Fighter) {
    if ((this.pause -= 1) > 0) return; const lead = me.mount ? 0.9 : 0.25, cx = me.pos.x + me.rig.parts.pelvis.v.x * lead, cz = me.pos.z + me.rig.parts.pelvis.v.z * lead, cap = this.plan.near ?? 9; let foes = 0, mates = 0, dead: Soldier | null = null, nd = 0;
    for (const s of this.men) {
      const f = s.f; if (!f) continue; const d = Math.hypot(s.x - me.pos.x, s.z - me.pos.z); if (s.st === 'down') { nd++; if (f.phase !== 'yield' && (!f.alive || (f.dying && s.t > 13 && f.pinned <= 0)) && s.t > 4 && (!dead || s.t > dead.t) && (d > 4 || nd > 9)) dead = s; s.t += 1 / 60; continue; }
      if (s.st === 'real') { if (d > (f.mount ? FAR + 13 : FAR) && f.able && f.phase !== 'release') { this.lay(s); this.pause = 4; return; } if (s.team) foes++; else mates++; }
    }
    if (dead && nd > 6) { this.lay(dead); this.pause = 6; return; }
    if (foes + mates >= cap || this.over) return; let best: Soldier | null = null, bd = me.mount ? 24 : NEAR; /* A man who bleeds is pressed by fewer: his own close up round him. */ const maxF = Battle.press(cap, me.blood), maxM = cap - Math.round(cap * 0.42);
    this.near(cx, cz, bd, (s) => { if (s.f || s.st === 'gone' || s.st === 'down' || s.st === 'flee' || s.riderless || (s.team ? foes >= maxF : mates >= maxM || mates > foes)) return; if (me.mount && !s.k.mount && Math.hypot(s.x - cx, s.z - cz) > 13) return; /* two horses close twenty metres in a second: a rider must have a body, and a lance down, well before that */ const d = Math.hypot(s.x - cx, s.z - cz) + (s.team ? 0 : 2) - (s.chief ? 4 : 0) + (s.st === 'swing' ? 1 : 0); if (d < bd) { bd = d; best = s; } }); if (best) { this.raise(best); this.pause = 5; }
  }
  /** Give him a body. */
  private raise(s: Soldier) {
    const k = s.k, c = s.chief ? s.squad.plan.chief! : null, f = this.w.join({ name: c?.name ?? k.name, weapon: c?.weapon ?? k.weapon, spare: k.spare, shield: c ? c.shield : k.shield, armour: this.pieces(c?.kit ?? k.kit, c ? '' : k.id, s.seed), team: s.team, might: c ? c.might ?? 1.1 : k.might ?? 1, grit: c ? 1 : k.grit ?? 1, gifts: c?.gifts, style: c?.style ?? (c ? { arts: ['rush', 'smash'] } : undefined), mount: k.mount && { coat: this.coat(s), bard: k.mount.bard } }, s.x, s.z, s.yaw);
    s.f = f; s.st = 'real'; s.mind = makeMind((c?.bot ?? k.bot) as 'soldier', Math.floor(s.seed * 1e6) + 1); this.by.set(f.id, s); const sp = s.v, dx = -Math.sin(s.yaw) * sp, dz = -Math.cos(s.yaw) * sp; if (f.mount) { f.mount.speed = sp; } else for (const r of f.rig.main) { r.v.set(dx, 0, dz); r.writeVel(); } if (k.meek) { f.scrap(); } if (s.hp < k.hp) f.vit.litres -= 0.25 * (k.hp - s.hp); this.onJoin(f, s);
  }
  coat(s: Soldier) { return (s.k.mount!.coat + (s.seed > 0.55 ? Math.floor(s.seed * 50) % 5 : 0)) % 5; }
  /** Back into the ranks, or onto the heap of the fallen. */
  private lay(s: Soldier) { const f = s.f!; if (s.k.meek && s.st === 'down') s.end = f.alive && !f.dying ? 'let' : f.lastBy === 0 ? 'mine' : 'men'; s.px = s.x; s.pz = s.z; this.onLeave(f, s); if (s.st === 'real') { s.st = 'move'; s.v = 1; s.hp = Math.max(1, Math.min(s.hp, s.k.hp * f.blood)); if (s.k.mount && !f.mount) { s.st = 'flee'; } } this.w.leave(f); if (s.st === 'down') s.t = 99; s.f = null; s.mind = null; }

  // ------------------------------------------------------------------ who holds the field
  won = false; /** Which task the battle has come to, and since when. */ stage = 0; since = 0; /** Told when it moves on. */ onStep: (s: Step) => void = () => {};
  get goal(): Goal { return (this.stage ? this.plan.then![this.stage - 1].goal : this.plan.goal) ?? { kind: 'break' }; }
  /** What there is to do, when it is not killing. */
  /** The man on the other side. */ private general = new General(this);
  aim: Aim | null = null; private aimed = -1; private task(dt: number) { if (this.over) return; const g = this.goal; if (this.aimed !== this.stage) { this.aimed = this.stage; if (this.aim?.goal.kind === 'ram') this.ram = this.aim.cart; this.aim = isAim(g) ? new Aim(this, g) : null; } this.aim?.step(dt); /* it is dragged out of the way as soon as it has done its work */ const r = this.ram; if (r) { r.beat = Math.max(0, r.beat - dt); if (r.z < -22) r.z += dt * 1.9; else if (r.x < 6) { r.x += dt * 1.2; r.z += dt * 0.5; } } }
  /** The ram, when it is no longer wanted. */ ram: Aim['cart'] = null;
  get steps() { return 1 + (this.plan.then?.length ?? 0); }
  /** Everyone meant for this stage has come. */
  private due(q: Squad) { return !q.come && !q.plan.call && q.plan.freed === undefined && (q.plan.step ?? 0) <= this.stage; }
  /** How many of a squad still stand, the wounded aside. */
  left(i: number) { return this.squads[i].men.filter((s) => s.st !== 'down').length; }
  /** Men sent in later step onto the field in their turn. */
  enter(q: Squad, x = q.x, z = q.z) { q.come = true; q.t = 0; q.x = x; q.z = z; q.men.forEach((s, i) => { s.st = 'stand'; s.t = 0; if (q.plan.freed !== undefined) this.ring(s, i, x, z); if (q.plan.climb) { s.rise = 1.4 + i * 0.95 + s.seed * 0.4; s.lift = -9; s.x = s.px = q.plan.climb[0] + Math.sign(q.plan.climb[0]) * 0.75; s.z = s.pz = q.plan.climb[1]; } }); this.cries.push({ type: 'fresh', x: q.x, z: q.z, team: q.team, squad: q }); }
  /** Tied up together, facing every way. */ private ring(s: Soldier, i: number, x: number, z: number) { const a = i * 2.4, r = 0.7 + 0.28 * Math.sqrt(i); s.x = s.px = x + Math.sin(a) * r; s.z = s.pz = z + Math.cos(a) * r; }
  private arrive() { for (const q of this.squads) { if (q.plan.freed !== undefined || q.plan.call) continue; const e = q.plan.enter ?? 0, on = this.time - (q.plan.step ? this.since : 0); if (q.come || (q.plan.step ?? 0) > this.stage || (on < e && !(this.count(1) < 3 && q.team === 1 && on > 4))) continue; this.enter(q); } }
  /** 0 to 1: how near the day's task is to done. */
  /** Where the thing you were sent for is, or the nearest of them when nobody is close. */
  get mark(): { x: number; y: number; z: number; far: number } | null {
    const g = this.goal, me = this.me, to = (x: number, y: number, z: number) => ({ x, y, z, far: Math.hypot(x - me.pos.x, z - me.pos.z) }); if (this.aim) { const a = this.aim.at; return a && to(a.x, this.aim.cart ? 2.3 : 1.5, a.z); } if (g.kind === 'reach') return to(me.pos.x * 0.5, 1.2, g.z);
    if (g.kind === 'beast') { const l = this.beasts.filter((e) => e.team === 1 && !e.dead).map((e) => to(e.p.x, 3.9, e.p.z)).sort((a, b) => a.far - b.far); return l[0] ?? null; }
    let best: ReturnType<typeof to> | null = null; for (const s of this.men) if (s.team === 1 && !s.k.meek && (this.up(s) || s.st === 'real') && (g.kind !== 'chief' || (s.chief && s.squad.come))) { const m = to(s.f ? s.f.pos.x : s.x, (s.f ? !!s.f.mount : !!s.k.mount) ? 3 : 2.25, s.f ? s.f.pos.z : s.z); if (!best || m.far < best.far) best = m; }
    return best && (g.kind === 'chief' || best.far > 14) ? best : null;
  }
  get done() { const g = this.goal, me = this.me; if (this.aim) return this.aim.done; return g.kind === 'hold' ? Math.min(1, this.held / g.secs) : g.kind === 'reach' ? Math.max(0, Math.min(1, (this.startZ - me.pos.z) / (this.startZ - g.z || 1))) : g.kind === 'beast' ? 1 - this.beasts.filter((e) => e.team === 1).reduce((a, e) => a + (e.dead ? 0 : Math.max(0.05, e.life)), 0) / Math.max(1, this.beasts.filter((e) => e.team === 1).length) : 1 - this.strength(1); }
  private startZ = 0;
  /** How long the line has been held. It counts while there is a line, or while you are fighting for it. */ held = 0; private judged = 0; /** Nobody left but you, and you are not doing anything about it. */ lapsed = false;
  private keep() { const dt = this.time - this.judged, me = this.me; this.judged = this.time; if (this.goal.kind !== 'hold') return; let own = 0; for (const s of this.men) if (s.team === 0 && (this.up(s) || (s.st === 'real' && s.f?.able))) own++; const all = this.men.filter((s) => s.team === 0).length; this.lapsed = this.idle > 6 || own <= all * 0.12 && (me.idle > 1.5 || Math.abs(me.pos.z - this.startZ) > 14); if (!this.lapsed) this.held += dt; }
  /** Is this stage of the day decided, and is there another? */
  private judge() {
    if (this.over) return; if (!this.startZ) this.startZ = this.me.pos.z; const g = this.goal, me = this.me; this.keep(); if (!me.able) return;
    const chiefs = this.squads.filter((q) => q.team === 1 && q.plan.chief && (q.plan.step ?? 0) <= this.stage), foe = this.squads.filter((q) => q.team === 1 && !q.k.meek && (q.plan.step ?? 0) <= this.stage);
    const met = this.aim ? this.aim.met : g.kind === 'hold' ? this.held > g.secs : g.kind === 'reach' ? !this.barred && (g.z < this.startZ ? me.pos.z < g.z : me.pos.z > g.z) : g.kind === 'chief' ? chiefs.length > 0 && chiefs.every((q) => q.come) && !this.men.some((s) => s.team === 1 && s.chief && (this.up(s) || s.st === 'real')) : g.kind === 'beast' ? this.beasts.some((e) => e.team === 1) && this.beasts.every((e) => e.team === 0 || e.dead) : false;
    const swept = g.kind !== 'hold' && g.kind !== 'ram' && !(g.kind === 'take' && g.loot) && g.kind !== 'retire' && !(g.kind === 'beast' && this.beasts.some((e) => e.team === 1 && !e.dead)) && !foe.some((q) => this.due(q)) && (this.count(1) === 0 || (foe.every((q) => q.broken || !q.men.some((m) => this.up(m))) && !this.men.some((s) => s.team === 1 && !s.k.meek && s.st === 'real')));
    if (!met && !(swept && (g.kind !== 'reach' || this.stage === this.steps - 1 || this.steps === 1))) return;
    if (met && (!/reach|retire|burn|free|escort|ram|topple/.test(g.kind) || this.stage === this.steps - 1)) for (const q of this.squads) if (q.team === 1 && q.come) { q.broken = true; for (const m of q.men) if (this.up(m) && !m.f) { m.st = 'flee'; m.t = 0; } }
    if (this.stage < this.steps - 1) { this.stage++; this.since = this.time; this.held = 0; this.startZ = me.pos.z || 0.01; for (const q of this.squads) if (q.team === 0 && !q.broken) q.morale = Math.min(1.1, q.morale + 0.3); this.onStep(this.plan.then![this.stage - 1]); return; }
    this.over = 1e-3; this.won = true;
  }
}
