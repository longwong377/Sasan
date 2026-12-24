// A battle: ranks of men kept as simple points on the field. Whoever comes near the player is given a real body,
// and hands it back when the fight moves on. The rest press, tire, fall and lose heart by plain arithmetic.
import { Quaternion, Vector3 } from 'three';
import type { Mind } from './ai';
import { makeMind } from './bout';
import type { Fighter } from './fighter';
import { idleIntent } from './types';
import { KINDS, type Kind } from './ranks';
import { makeRng } from './rng';
import { lob, type Shaft } from './shafts';
import type { World } from './world';

export type Order = 'hold' | 'advance' | 'charge' | 'follow';
export interface SquadPlan { team: 0 | 1; kind: string; n: number; x: number; z: number; yaw?: number; /** Men in a rank. */ wide?: number; order?: Order; /** Seconds before they move, or fewer if their side is hard pressed. */ wait?: number; /** Obeys the player's orders. */ yours?: boolean; /** The one who leads them, a better man than the rest. */ chief?: { name: string; kit?: string; weapon?: string; shield?: string; might?: number; bot?: string } }
export interface BattlePlan { squads: SquadPlan[]; /** Most men with real bodies at once, the player aside. */ near?: number }
export type State = 'stand' | 'move' | 'fight' | 'swing' | 'hit' | 'down' | 'flee' | 'cheer' | 'real' | 'gone';
export interface Soldier {
  id: number; k: Kind; team: 0 | 1; squad: Squad; slot: number; x: number; z: number; px: number; pz: number; yaw: number; pyaw: number; v: number; hp: number; st: State; t: number; seed: number;
  foe: Soldier | null; look: number; wait: number; hitDone: boolean; clip: string; at: number; f: Fighter | null; chief: boolean; /** Frozen at the pose he fell in: the picture side keeps it. */ still: number; riderless: boolean; mind: Mind | null; keep: number;
}
export interface Squad { id: number; plan: SquadPlan; k: Kind; team: 0 | 1; men: Soldier[]; x: number; z: number; yaw: number; order: Order; morale: number; broken: boolean; size: number; t: number; wide: number; next: number }
export type Cry = { type: 'clang' | 'fall' | 'volley' | 'rout' | 'horse'; x: number; z: number; team: 0 | 1; squad?: Squad; /** Struck down by the player's own hand. */ mine?: boolean };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), a1 = new Vector3(), a2 = new Vector3(), a3 = new Vector3(), q1 = new Quaternion();
const NEAR = 8.5, FAR = 17;
export class Battle {
  readonly men: Soldier[] = []; readonly squads: Squad[] = []; cries: Cry[] = []; time = 0; over = 0; felled = 0; private rng: () => number; private grid = new Map<number, Soldier[]>(); private by = new Map<number, Soldier>();
  /** The picture side is told when a man takes on a body or lays it down. */
  onJoin: (f: Fighter, s: Soldier) => void = () => {}; onLeave: (f: Fighter, s: Soldier) => void = () => {};
  constructor(readonly w: World, readonly plan: BattlePlan, private pieces: (kit: string) => string[], seed = 1) {
    this.rng = makeRng(seed * 31 + 7);
    for (const p of plan.squads) {
      const k = KINDS[p.kind], yaw = p.yaw ?? (p.team ? Math.PI : 0), q: Squad = { id: this.squads.length, plan: p, k, team: p.team, men: [], x: p.x, z: p.z, yaw, order: p.order ?? 'advance', morale: 1, broken: false, size: p.n, t: 0, wide: p.wide ?? Math.ceil(Math.sqrt(p.n * 3)), next: 2 + this.rng() * 3 }; this.squads.push(q);
      for (let i = 0; i < p.n; i++) { const [x, z] = this.place(q, i), s: Soldier = { id: this.men.length, k, team: p.team, squad: q, slot: i, x, z, px: x, pz: z, yaw, pyaw: yaw, v: 0, hp: k.hp, st: 'stand', t: this.rng() * 3, seed: this.rng(), foe: null, look: this.rng() * 0.4, wait: this.rng() * 2, hitDone: false, clip: 'idle', at: this.rng() * 5, f: null, chief: !!p.chief && i === (q.wide >> 1), still: -1, riderless: false, mind: null, keep: 0 }; if (s.chief) s.hp *= 2; this.men.push(s); q.men.push(s); }
    }
    w.shafts.marks.push({ shot: (s, step) => this.shot(s, step) });
  }
  /** Where the i-th man of a squad belongs. */
  private place(q: Squad, i: number): [number, number] {
    const m = q.k.mount, dx = m ? 2.1 : q.k.way === 'bow' ? 1.5 : 1.02, dz = m ? 3.4 : 1.35, n = Math.max(1, Math.min(q.wide, q.men.length || q.size)), row = Math.floor(i / n), col = i % n - (n - 1) / 2 + (row % 2) * 0.35, x = col * dx, z = row * dz + (m ? Math.abs(col) * 0.7 : 0), c = Math.cos(q.yaw), s = Math.sin(q.yaw);
    return [q.x + x * c + z * s, q.z - x * s + z * c];
  }
  get me() { return this.w.fighters[0]; }
  count(team: 0 | 1) { let n = 0; for (const s of this.men) if (s.team === team && s.st !== 'down' && s.st !== 'flee' && s.st !== 'gone' && !s.riderless) n++; return n; }
  strength(team: 0 | 1) { let n = 0, all = 0; for (const s of this.men) if (s.team === team) { all++; if (s.st !== 'down' && s.st !== 'flee' && s.st !== 'gone' && !s.riderless) n++; } return n / Math.max(1, all); }
  command(o: Order) { for (const q of this.squads) if (q.team === 0 && q.plan.yours && !q.broken) { q.order = o; q.t = 1e3; if (o === 'hold') { const live = q.men.filter((m) => this.up(m)); if (live.length) { q.x = live.reduce((a, m) => a + m.x, 0) / live.length; q.z = live.reduce((a, m) => a + m.z, 0) / live.length; q.yaw = this.me.heading; } } } }
  private up(s: Soldier) { return s.st !== 'down' && s.st !== 'gone' && s.st !== 'flee' && !s.riderless; }
  soldier(f: Fighter) { return this.by.get(f.id) ?? null; }
  name(id: number) { const s = this.by.get(id); return s ? (s.chief ? s.squad.plan.chief!.name : s.k.name) : null; }

  // ------------------------------------------------------------------ minds of the real ones, every physics step
  think() { for (const s of this.men) if (s.f && s.mind) { const f = s.f; f.intent = f.foe ? s.mind.think(f, f.foe, this.w.weapons, this.w.here) : this.wander(s, f); } }
  /** A stand-in for the player: seeks the thick of it. For films and tests. */
  stray(f: Fighter) { let t: Soldier | null = null, bd = 1e9; for (const o of this.men) { if (o.team === f.team || !this.up(o)) continue; const d = Math.hypot(o.x - f.pos.x, o.z - f.pos.z); if (d < bd) { bd = d; t = o; } } return this.wander({ foe: t, team: f.team, seed: 0.5 } as Soldier, f); }
  /** Nobody real to fight: go where the line goes. */
  private wander(s: Soldier, f: Fighter) { const i = idleIntent(f.heading), me = this.me, t = s.foe && this.up(s.foe) ? s.foe : null, tx = t ? t.x : s.team === 0 ? me.pos.x + (s.seed - 0.5) * 6 : me.pos.x, tz = t ? t.z : s.team === 0 ? me.pos.z + 2 : me.pos.z, dx = tx - f.pos.x, dz = tz - f.pos.z, d = Math.hypot(dx, dz); i.yaw = Math.atan2(-dx, -dz); if (f.mount) i.reins = { go: d > 5 ? 0.6 : 0, turn: Math.max(-1, Math.min(1, wrap(i.yaw - f.mount.heading) * 2)) }; else { i.moveZ = d > 2.6 ? 1 : 0; i.run = d > 6; i.guard = d < 5; } return i; }

  // ------------------------------------------------------------------ the field, sixty times a second
  step(dt: number) {
    this.time += dt; if (this.over) this.over += dt; const me = this.me; this.grid.clear(); this.reap();
    for (const s of this.men) { if (s.f) { s.px = s.x; s.pz = s.z; s.pyaw = s.yaw; s.x = s.f.pos.x; s.z = s.f.pos.z; s.yaw = s.f.heading; } if (s.st === 'gone' || s.st === 'down') continue; const k = this.cell(s.x, s.z), c = this.grid.get(k); if (c) c.push(s); else this.grid.set(k, [s]); }
    for (const q of this.squads) this.lead(q, dt);
    for (const s of this.men) this.act(s, dt);
    this.reach(); this.swap(me); this.judge();
  }
  private cell(x: number, z: number) { return (Math.floor(x / 2.4) + 500) * 1000 + Math.floor(z / 2.4) + 500; }
  private near(x: number, z: number, R: number, f: (s: Soldier) => void) { const n = Math.ceil(R / 2.4), cx = Math.floor(x / 2.4) + 500, cz = Math.floor(z / 2.4) + 500; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const c = this.grid.get((cx + i) * 1000 + cz + j); if (c) for (const s of c) f(s); } }
  /** Real men who have fallen, fled or yielded are struck from the roll. */
  private reap() {
    for (const s of this.men) { const f = s.f; if (!f || s.st !== 'real') continue; if (!f.alive || f.dying || f.phase === 'yield') { s.st = 'down'; s.t = 0; this.lost(s, f.lastBy === 0); } }
  }
  private lost(s: Soldier, mine: boolean) {
    const q = s.squad; q.morale -= (1.35 / q.size) * (s.chief ? 7 : 1) * (mine ? 1.8 : 1); if (mine) { this.felled++; for (const o of this.squads) if (o.team === 0) o.morale = Math.min(1.1, o.morale + 0.012); }
    this.cries.push({ type: 'fall', x: s.x, z: s.z, team: s.team, mine }); if (s.k.mount && !s.f && this.rng() < 0.5) this.cries.push({ type: 'horse', x: s.x, z: s.z, team: s.team });
  }
  private lead(q: Squad, dt: number) {
    q.t += dt; const live = q.men.filter((m) => this.up(m)); if (!live.length) return;
    if (!q.broken && (q.morale < 0.22 || live.length < q.size * 0.12)) { q.broken = true; this.cries.push({ type: 'rout', x: q.x, z: q.z, team: q.team, squad: q }); for (const o of this.squads) if (o !== q) o.morale += o.team === q.team ? -0.12 : 0.08; for (const m of live) if (!m.f && m.k.way !== 'bow') { m.st = 'flee'; m.t = 0; } else if (!m.f) m.st = 'flee'; }
    if (q.broken) return; let mx = 0, mz = 0; for (const m of live) { mx += m.x; mz += m.z; } mx /= live.length; mz /= live.length;
    const wait = q.plan.wait ?? 0, held = q.t < wait && this.strength(q.team) > 0.75; let speed = 0, foe: Squad | null = null, fd = 1e9;
    for (const o of this.squads) { if (o.team === q.team || o.broken) continue; let ox = 0, oz = 0, n = 0; for (const m of o.men) if (this.up(m)) { ox += m.x; oz += m.z; n++; } if (!n) continue; const d = Math.hypot(ox / n - mx, oz / n - mz); if (d < fd) { fd = d; foe = o; a1.set(ox / n, 0, oz / n); } }
    if (q.order === 'follow') { const me = this.me, back = q.k.mount ? 5 : 2.4; q.yaw += wrap(me.heading - q.yaw) * Math.min(1, dt * 1.5); q.x = me.pos.x + Math.sin(me.heading) * back; q.z = me.pos.z + Math.cos(me.heading) * back; }
    else if (foe && !held && q.order !== 'hold') {
      const want = Math.atan2(-(a1.x - mx), -(a1.z - mz)); q.yaw += Math.max(-dt * 0.6, Math.min(dt * 0.6, wrap(want - q.yaw))); const stop = q.k.way === 'bow' ? 30 : q.k.way === 'saddlebow' ? 14 : 0; speed = fd < stop ? 0 : q.order === 'charge' || (q.k.mount && fd < 38) || fd < 13 ? q.k.run * 0.92 : q.k.walk;
      const lag = Math.hypot(q.x - mx, q.z - mz); if (lag < 4 + q.size * 0.12) { q.x -= Math.sin(q.yaw) * speed * dt; q.z -= Math.cos(q.yaw) * speed * dt; }
      if (!stop && fd < 9) { q.x += (mx - q.x) * dt * 0.5; q.z += (mz - q.z) * dt * 0.5; }
    } else if (foe) q.yaw += Math.max(-dt * 0.4, Math.min(dt * 0.4, wrap(Math.atan2(-(a1.x - mx), -(a1.z - mz)) - q.yaw)));
    if (Math.floor(q.t) !== Math.floor(q.t - dt) && Math.floor(q.t) % 3 === 0) { live.sort((a, b) => a.slot - b.slot); live.forEach((m, i) => (m.slot = i)); }
    // Bowmen loose together.
    if ((q.k.way === 'bow' || q.k.way === 'saddlebow') && foe && fd < 62 && fd > 7 && !held) { q.next -= dt; if (q.next <= 0) { q.next = 4.2 + this.rng() * 2.4; this.cries.push({ type: 'volley', x: mx, z: mz, team: q.team }); for (const m of live) if (!m.f && m.st !== 'fight') { m.wait = this.rng() * 0.5; m.st = 'swing'; m.t = -m.wait; m.hitDone = false; } } }
  }
  private act(s: Soldier, dt: number) {
    if (s.st === 'gone' || s.f) return; s.px = s.x; s.pz = s.z; s.pyaw = s.yaw; s.t += dt; s.at += dt; const k = s.k, q = s.squad; if (s.st === 'down') { this.clip(s, s.k.mount ? 'die' : ['die', 'die2', 'die3'][Math.floor(s.seed * 3)]); return; }
    let tx = s.x, tz = s.z, pace = 0, face = s.yaw; const B = this.w.bound;
    if (s.st === 'flee' || s.riderless) { const out = s.team ? -1 : 1; tx = s.x * 1.02 + (s.seed - 0.5) * 2; tz = s.z + out * 6; pace = k.run * (0.9 + 0.2 * s.seed); if (Math.abs(s.z) > B.z - 2) { s.st = 'gone'; return; } }
    else if (this.over && s.team === (this.won ? 0 : 1)) { this.clip(s, k.mount ? 'idle' : 'cheer'); s.st = 'cheer'; s.v = 0; return; }
    else {
      if ((s.look -= dt) <= 0) { s.look = 0.3 + this.rng() * 0.25; s.foe = this.pick(s); }
      const f = s.foe && (this.up(s.foe) || s.foe.st === 'flee') ? s.foe : null, d = f ? Math.hypot(f.x - s.x, f.z - s.z) : 1e9, reach = k.mount ? 2.2 : 1.55, loose = !k.mount || q.order !== 'hold';
      if (s.st === 'hit') { if (s.t > 0.55) { s.st = 'fight'; s.t = 0; s.wait = 0.6 + this.rng(); } this.clip(s, 'hit'); return; }
      if (s.st === 'swing') { this.swing(s, f, d, reach, dt); if (s.st === 'swing') { if (k.mount) this.ride(s, dt); return; } }
      const melee = k.way !== 'bow' && k.way !== 'saddlebow' ? (q.order === 'charge' ? 12 : 5.2) : 2.4;
      if (f && loose && d < melee) {
        // Against someone with a real body, wait your turn at the edge of the ring.
        const ring = f.f || f.id < 0 ? 3.1 + s.seed * 1.4 : reach * 0.86; face = Math.atan2(-(f.x - s.x), -(f.z - s.z)); if (s.st !== 'fight') { s.st = 'fight'; s.t = 0; s.wait = 0.3 + this.rng() * 1.4; }
        if (k.mount) { tx = f.x + (f.x - s.x) * 2; tz = f.z + (f.z - s.z) * 2; pace = k.run * 0.8; if (d < 2.4 && s.wait < s.t) { s.st = 'swing'; s.t = 0; s.hitDone = false; } }
        else if (d > ring) { tx = f.x; tz = f.z; pace = d > 3 && !f.f ? k.run : k.walk; } else if (d < ring - 0.7) { tx = s.x - (f.x - s.x); tz = s.z - (f.z - s.z); pace = 0.9; }
        if (!k.mount && d < reach + 0.2 && s.t > s.wait && !f.f) { s.st = 'swing'; s.t = 0; s.hitDone = false; s.v = 0; return; }
      } else { const [x, z] = this.place(q, s.slot), gap = Math.hypot(x - s.x, z - s.z); tx = x; tz = z; face = q.yaw; s.st = gap > 0.35 ? 'move' : 'stand'; pace = gap > 0.35 ? Math.min(gap > 3.5 ? k.run : k.walk * 1.15, gap * 2.2) : 0; }
    }
    this.go(s, tx, tz, pace, face, dt);
  }
  /** Horses keep moving while their riders strike. */
  private ride(s: Soldier, dt: number) { this.go(s, s.x - Math.sin(s.yaw) * 5, s.z - Math.cos(s.yaw) * 5, Math.max(3, s.v), s.yaw, dt, false); }
  private go(s: Soldier, tx: number, tz: number, pace: number, face: number, dt: number, show = true) {
    const k = s.k, dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz) || 1, m = !!k.mount; s.v += Math.max(-dt * (m ? 6 : 9), Math.min(dt * (m ? 3.4 : 5), pace - s.v)); if (pace > 0.6) face = Math.atan2(-dx, -dz);
    const most = dt * (m ? 1.9 / (1 + 0.05 * s.v) : 5); s.yaw += Math.max(-most, Math.min(most, wrap(face - s.yaw))); let mx = m ? -Math.sin(s.yaw) : dx / d, mz = m ? -Math.cos(s.yaw) : dz / d; mx *= s.v * dt; mz *= s.v * dt;
    // Elbow room.
    const R = m ? 1.7 : 0.78; this.near(s.x, s.z, 1.8, (o) => { if (o === s) return; const ox = s.x - o.x, oz = s.z - o.z, l = Math.hypot(ox, oz) || 0.01, r = Math.max(R, o.k.mount ? 1.25 : 0.78); if (l < r) { const p = ((r - l) / l) * Math.min(1, dt * (o.st === 'real' ? 7 : 4)); mx += ox * p; mz += oz * p; } if (m && s.v > 4.5 && o.team !== s.team && l < 1.1 && !o.f && this.up(o)) this.trample(s, o); });
    const me = this.me, ox = s.x - me.pos.x, oz = s.z - me.pos.z, l = Math.hypot(ox, oz) || 0.01, r = me.mount ? 1.4 : 0.9; if (l < r && me.alive) { mx += ((r - l) / l) * ox * 0.2; mz += ((r - l) / l) * oz * 0.2; }
    s.x += mx; s.z += mz; const B = this.w.bound, X = B.x - 0.4; s.x = Math.max(-X, Math.min(X, s.x)); s.z = Math.max(-B.z + 0.5, Math.min(B.z - 0.5, s.z)); for (const [x0, x1, z0, z1] of B.blocks ?? []) if (s.x > x0 - 0.4 && s.x < x1 + 0.4 && s.z > z0 - 0.4 && s.z < z1 + 0.4) { const w = [s.x - x0 + 0.4, x1 + 0.4 - s.x, s.z - z0 + 0.4, z1 + 0.4 - s.z], j = w.indexOf(Math.min(...w)); if (j < 2) s.x += j ? w[1] : -w[0]; else s.z += j > 2 ? w[3] : -w[2]; }
    if (show) { const w = m ? 5.5 : 2.5; this.clip(s, s.v > w ? (k.way === 'lance' && s.st === 'fight' && !s.riderless ? 'charge' : 'run') : s.v > 0.35 ? 'walk' : s.st === 'fight' ? (m ? 'idle' : 'ready') : 'idle'); }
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
      s.hitDone = true; if (bow) this.loose(s); else if (f && f.id >= 0 && !f.f && d < reach + 0.7) { this.cries.push({ type: 'clang', x: f.x, z: f.z, team: s.team }); const back = Math.cos(wrap(s.yaw - f.yaw)) > 0.4 ? 1.7 : 1; if (this.rng() < s.k.skill * back * (s.chief ? 1.5 : 1)) this.hurt(f, s.k.mount ? 3 : 1); }
    }
    if (s.t > len) { s.st = bow ? 'stand' : 'fight'; s.t = 0; s.wait = 1.5 + this.rng() * 2.8; }
  }
  hurt(s: Soldier, by: number, mine = false) { if (!this.up(s) && s.st !== 'flee') return; s.hp -= by; if (s.hp <= 0) { s.st = 'down'; s.t = 0; s.v = 0; this.lost(s, mine); } else { s.st = 'hit'; s.t = 0; } }
  private trample(s: Soldier, o: Soldier) { if (o.k.mount || o.st === 'down' || s.keep > this.time) return; s.keep = this.time + 0.35; s.v *= 0.72; if (this.rng() < 0.5) this.hurt(o, 2); if (o.k.way === 'spear' && this.rng() < 0.3) { this.hurt(s, 2); s.v *= 0.3; } this.cries.push({ type: 'clang', x: o.x, z: o.z, team: s.team }); }
  /** A bowman of the line lets fly, high, at the nearest mass of men. */
  private loose(s: Soldier) {
    let t: Soldier | null = null, bd = 70; for (let k = 0; k < 24; k++) { const o = this.men[Math.floor(this.rng() * this.men.length)]; if (o.team === s.team || !this.up(o)) continue; const d = Math.hypot(o.x - s.x, o.z - s.z) + this.rng() * 14; if (d < bd && d > 5) { bd = d; t = o; } } if (!t) return;
    const y = s.k.mount ? 2.3 : 1.55; a1.set(s.x, y, s.z); a2.set(t.x + (this.rng() - 0.5) * 2.6, 1.0, t.z + (this.rng() - 0.5) * 2.6); const v = 26 + 0.42 * bd; lob(a1, a2, v, a3); a1.addScaledVector(a3, 0.9 / v); this.w.shafts.loose(a1, a3, -1, s.team, 0.8); this.w.events.push({ type: 'loose', who: -1, pos: { x: a1.x, y: a1.y, z: a1.z }, pull: 0.6 });
  }
  /** An arrow among the ranks. */
  private shot(s: Shaft, step: number) {
    if (s.p.y > 2.9) return -1; let hit = -1; this.near(s.p.x, s.p.z, 1, (o) => { if (hit >= 0 || o.f || o.team === s.team || !this.up(o)) return; const y = o.k.mount ? 1.0 : 0, dx = s.p.x - o.x, dz = s.p.z - o.z; if (dx * dx + dz * dz > (o.k.mount ? 0.3 : 0.075) || s.p.y < y * 0.4 || s.p.y > y + 1.78) return; hit = Math.min(step, 0.01); if (this.rng() < o.k.cover) { this.w.shafts.drop(s, a1.copy(s.d).multiplyScalar(-1.5).setY(1)); this.cries.push({ type: 'clang', x: o.x, z: o.z, team: o.team }); } else { s.state = 'rest'; s.p.y = -5; this.hurt(o, s.by === 0 ? 4 : 2, s.by === 0); } }); return hit;
  }
  /** Real steel swung among men who have no bodies yet. */
  private reach() {
    for (const f of this.w.here) {
      const w = f.weapon; if (!w || !f.able) continue; const lance = f.lancing; if (!(f.phase === 'release' && f.peakTip > 5 && !w.def.bow) && !lance) { if (f.mount && Math.abs(f.mount.speed) > 4) this.over_(f); continue; }
      q1.copy(w.q); a1.set(0, w.def.length, 0).applyQuaternion(q1).add(w.p); a2.copy(w.p); const wide = 0.3 + (lance ? 0.12 : 0.04);
      this.near(a1.x, a1.z, 2.4, (o) => { if (o.f || o.team === f.team || !(this.up(o) || o.st === 'flee') || f.struck.has('c' + o.id) || f.struck.size > 2) return; const h = o.k.mount ? 1 : 0; for (let k = 0.45; k <= 1.001; k += 0.11) { const x = a2.x + (a1.x - a2.x) * k, y = a2.y + (a1.y - a2.y) * k, z = a2.z + (a1.z - a2.z) * k; if (Math.hypot(x - o.x, z - o.z) < wide && y > 0.25 && y < h + 1.8) { f.struck.add('c' + o.id); f.landed = true; f.landedAt = f.phaseT; this.hurt(o, lance ? 6 : f.id === 0 ? 3 : 2, f.id === 0); this.hews.push({ x, y, z, dx: f.tipVel.x, dz: f.tipVel.z, by: f.id, blunt: !w.def.sharp, dead: o.st === 'down' }); break; } } });
      if (f.mount && Math.abs(f.mount.speed) > 4) this.over_(f);
    }
  }
  /** Blows of real steel on the men of the line, for the picture and the ear. */ hews: { x: number; y: number; z: number; dx: number; dz: number; by: number; blunt: boolean; dead: boolean }[] = [];
  private rode = new Map<number, number>();
  private over_(f: Fighter) { const h = f.mount!; const x = h.p.x - Math.sin(h.heading) * 1.1, z = h.p.z - Math.cos(h.heading) * 1.1; this.near(x, z, 1.4, (o) => { if (o.f || o.team === f.team || o.k.mount || !(this.up(o) || o.st === 'flee') || Math.hypot(o.x - x, o.z - z) > 0.85 || (this.rode.get(o.id) ?? -9) > this.time - 1) return; this.rode.set(o.id, this.time); this.hurt(o, 3, f.id === 0); h.speed *= 0.9; this.hews.push({ x: o.x, y: 1, z: o.z, dx: -Math.sin(h.heading) * 6, dz: -Math.cos(h.heading) * 6, by: f.id, blunt: true, dead: o.st === 'down' }); }); }

  // ------------------------------------------------------------------ taking on a body, and laying it down
  private pause = 0;
  private swap(me: Fighter) {
    if ((this.pause -= 1) > 0) return; const lead = me.mount ? 0.9 : 0.25, cx = me.pos.x + me.rig.parts.pelvis.v.x * lead, cz = me.pos.z + me.rig.parts.pelvis.v.z * lead, cap = this.plan.near ?? 9; let foes = 0, mates = 0, dead: Soldier | null = null, nd = 0;
    for (const s of this.men) {
      const f = s.f; if (!f) continue; const d = Math.hypot(s.x - me.pos.x, s.z - me.pos.z); if (s.st === 'down') { nd++; if (f.phase !== 'yield' && !f.alive && s.t > 4 && (!dead || s.t > dead.t) && (d > 4 || nd > 9)) dead = s; s.t += 1 / 60; continue; }
      if (s.st === 'real') { if (d > (f.mount ? FAR + 8 : FAR) && f.able && f.phase !== 'release') { this.lay(s); this.pause = 4; return; } if (s.team) foes++; else mates++; }
    }
    if (dead && nd > 6) { this.lay(dead); this.pause = 6; return; }
    if (foes + mates >= cap || this.over) return; let best: Soldier | null = null, bd = me.mount ? 13 : NEAR; const maxF = Math.ceil(cap * 0.62), maxM = cap - maxF;
    this.near(cx, cz, bd, (s) => { if (s.f || s.st === 'gone' || s.st === 'down' || s.st === 'flee' || s.riderless || (s.team ? foes >= maxF : mates >= maxM || mates >= foes)) return; const d = Math.hypot(s.x - cx, s.z - cz) + (s.team ? 0 : 2) - (s.chief ? 4 : 0) + (s.st === 'swing' ? 1 : 0); if (d < bd) { bd = d; best = s; } }); if (best) { this.raise(best); this.pause = 5; }
  }
  /** Give him a body. */
  private raise(s: Soldier) {
    const k = s.k, c = s.chief ? s.squad.plan.chief! : null, f = this.w.join({ name: c?.name ?? k.name, weapon: c?.weapon ?? k.weapon, spare: k.spare, shield: c ? c.shield : k.shield, armour: this.pieces(c?.kit ?? k.kit), team: s.team, might: (c?.might ?? 1) * (k.might ?? 1), mount: k.mount && { coat: this.coat(s), bard: k.mount.bard } }, s.x, s.z, s.yaw);
    s.f = f; s.st = 'real'; s.mind = makeMind((c?.bot ?? k.bot) as 'soldier', Math.floor(s.seed * 1e6) + 1); this.by.set(f.id, s); const sp = s.v, dx = -Math.sin(s.yaw) * sp, dz = -Math.cos(s.yaw) * sp; if (f.mount) { f.mount.speed = sp; } else for (const r of f.rig.main) { r.v.set(dx, 0, dz); r.writeVel(); } if (s.hp < k.hp) f.vit.litres -= 0.25 * (k.hp - s.hp); this.onJoin(f, s);
  }
  coat(s: Soldier) { return (s.k.mount!.coat + (s.seed > 0.55 ? Math.floor(s.seed * 50) % 5 : 0)) % 5; }
  /** Back into the ranks, or onto the heap of the fallen. */
  private lay(s: Soldier) { const f = s.f!; s.px = s.x; s.pz = s.z; this.onLeave(f, s); if (s.st === 'real') { s.st = 'move'; s.v = 1; s.hp = Math.max(1, Math.min(s.hp, s.k.hp * f.blood)); if (s.k.mount && !f.mount) { s.st = 'flee'; } } this.w.leave(f); if (s.st === 'down') s.t = 99; s.f = null; s.mind = null; }

  // ------------------------------------------------------------------ who holds the field
  won = false;
  private judge() { if (this.over) return; const foe = this.squads.filter((q) => q.team === 1), left = this.count(1); if (left === 0 || (foe.every((q) => q.broken || !q.men.some((m) => this.up(m))) && !this.men.some((s) => s.team === 1 && s.st === 'real'))) { this.over = 1e-3; this.won = true; } }
}
