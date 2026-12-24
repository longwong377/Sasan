// The war elephant. Too big to kill by hacking at it: cut the trunk, blind it, cut the ropes of the
// tower, or bring down a leg. Hurt badly enough it goes mad and no longer cares whose side it is on.
import { Quaternion, Vector3 } from 'three';
import data from './elephant.json';
import { Horse, legsOf, restOf, smooth, clamp, wrap, tube, type Bone, type Breed, type Where } from './horse';
import type { PhysCtx } from './rig';
import type { SimEvent, Vec } from './types';

const bones = data.bones as Bone[], at = bones.map((b) => new Vector3(...b.at)), id = Object.fromEntries(bones.map((b, i) => [b.n, i])) as Record<string, number>, T = at[0];
const ball = (c: [number, number, number], r: [number, number, number], o = T) => { const out: Vector3[] = []; for (const y of [-0.85, -0.35, 0.35, 0.85]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, k = Math.sqrt(1 - y * y); out.push(new Vector3(c[0] + Math.cos(a) * k * r[0], c[1] + y * r[1], c[2] + Math.sin(a) * k * r[2]).sub(o)); } return out; };
const legHull = (half: 'F' | 'H', s: number) => { const a = at[id[`${half}2R`]].clone(), b = at[id[`${half}4R`]].clone(); a.x *= s; b.x *= s; b.y = 0.12; return tube(a, b, 0.185); };
export const ELEPHANT: Breed = {
  name: 'elephant', bones, at, id, seat: new Vector3(0, 0.74, -1.18), top: 5.4, mass: 3600, push: 1.5, turn: 0.85, spring: 0, fold: 0.22, topple: 0.9, sway: 0.05, rest: restOf(at, id),
  gaits: [{ v: 1.3, at: [0, 0.25, 0.5, 0.75], duty: 0.7, f: 0.72, lift: 0.13 }, { v: 2.8, at: [0, 0.25, 0.5, 0.75], duty: 0.6, f: 1.0, lift: 0.17 }, { v: 4.2, at: [0, 0.22, 0.5, 0.72], duty: 0.52, f: 1.35, lift: 0.2 }, { v: 5.6, at: [0, 0.2, 0.5, 0.7], duty: 0.46, f: 1.6, lift: 0.22 }],
  hulls: [ball([0, 1.88, 0.05], [0.72, 0.76, 1.42]), ball([0, 2.28, -1.72], [0.44, 0.60, 0.52]), legHull('F', 1), legHull('F', -1), legHull('H', 1), legHull('H', -1)],
  limp: [{ bone: 0, to: -1, pts: ball([0, 1.88, -0.25], [0.70, 0.74, 1.05]), m: 1500, cone: 0 }, { bone: id.rump, to: 0, pts: ball([0, 1.92, 0.72], [0.60, 0.68, 0.72], at[id.rump]), m: 900, cone: 0.25 }, { bone: id.neck1, to: 0, pts: ball([0, 2.22, -1.25], [0.40, 0.42, 0.32], at[id.neck1]), m: 220, cone: 0.4 },
    { bone: id.head, to: id.neck1, pts: ball([0, 2.28, -1.78], [0.40, 0.56, 0.44], at[id.head]), m: 380, cone: 0.45 },
    ...[1, 2, 3, 4, 5].map((i) => ({ bone: id[`T${i}`], to: i > 1 ? id[`T${i - 1}`] : id.head, pts: tube(at[id[`T${i}`]], i < 5 ? at[id[`T${i + 1}`]] : new Vector3(0, 0.3, -2.25), [0.17, 0.14, 0.12, 0.1, 0.08][i - 1], at[id[`T${i}`]]), m: [40, 28, 20, 14, 9][i - 1], cone: 0.7 })),
    ...legsOf(at, id, [0.2, 0.17, 0.17], [170, 90, 45], (h) => (h === 'F' ? 0 : id.rump), 0.05)],
};
/** Where the men stand, in the animal's own frame: two bowmen in the tower, one driver on the neck. */
export const CREW = [new Vector3(0.27, 0.83, -0.28), new Vector3(-0.27, 0.83, 0.34), new Vector3(0, 0.36, -1.12)];
const WIND = 0.62, SWEEP = 0.34, REST_ = 0.7;
const [v1, v2, v3] = [0, 0, 0].map(() => new Vector3());
export type Quarry = { x: number; z: number; d: number };

export class Elephant extends Horse {
  /** Harm to the trunk (1: cut through), to each eye, and to the ropes that hold the tower. */ trunk = 0; eyes = [0, 0]; ropes = 0; tower = true;
  readonly crew = [true, true, true]; readonly loose = [2, 3.4]; private cool = 1.5; private aimT = 0; mark: Quarry | null = null;
  /** The blow of the trunk: time since it began, from which side, and whom it has met. */ swat: { t: number; side: number; met: Set<number> } | null = null;
  private away_ = 0; private quakeT = 0; private wild = 1;
  constructor(ctx: PhysCtx, n: number, x: number, z: number, yaw: number, emit: (e: SimEvent) => void) { super(ctx, n, x, z, yaw, { coat: 0, bard: false, tack: true }, emit, ELEPHANT); this.wild = n % 2 ? 1 : -1; }
  private say(what: Extract<SimEvent, { type: 'tusker' }>['what'], pos: Vec = this.p, who?: number) { this.emit({ type: 'tusker', horse: this.id, what, pos: { x: pos.x, y: pos.y, z: pos.z }, who }); }
  get blind() { return this.eyes[0] >= 1 && this.eyes[1] >= 1; }
  /** Whether the trunk is moving fast enough to hurt. */ get lashing() { return !!this.swat && this.swat.t > WIND && this.swat.t < WIND + SWEEP && this.trunk < 1; }
  rage(t: number) { if (this.dead) return; if (this.mad <= 0) { this.say('mad'); this.away_ = 1.5; } this.mad = Math.max(this.mad, t); }

  /** Decide where to go and whom to strike. `seek` finds the nearest man it may hurt. */
  live(dt: number, seek: (mad: boolean) => Quarry | null, shoot: (from: Vector3, who: number) => boolean) {
    if (this.dead) return; const f = this.p, fx = -Math.sin(this.heading), fz = -Math.cos(this.heading); this.cool -= dt; this.mad = Math.max(0, this.mad - dt); this.away_ -= dt;
    if ((this.aimT -= dt) <= 0) { this.aimT = 0.35; this.mark = seek(this.mad > 0); }
    const m = this.mark; let go = 0, turn = 0;
    if (this.mad > 0 && this.away_ > 0) { turn = this.wild; go = 0.9; } // wheels about first, whoever is there
    else if (this.blind) { turn = Math.sin(this.time * 0.6 + this.id) * 0.7; go = 0.7; }
    else if (m) { const a = wrap(Math.atan2(-(m.x - f.x), -(m.z - f.z)) - this.heading); turn = clamp(-a * 1.8, -1, 1); go = Math.abs(a) > 1.2 ? 0.18 : m.d > 9 && this.mad <= 0 ? 0.34 : 0.72; if (this.swat && this.swat.t < WIND + SWEEP) go *= 0.35; }
    this.reins.go = go; this.reins.turn = turn;
    if (this.swat) { this.swat.t += dt; if (this.swat.t > WIND + SWEEP + REST_) this.swat = null; }
    else if (m && this.cool <= 0 && this.trunk < 1 && !this.blind) { const lx = (m.x - f.x) * -fz + (m.z - f.z) * fx, ahead = (m.x - f.x) * fx + (m.z - f.z) * fz; if (ahead > 1.6 && ahead < 4.3 && Math.abs(lx) < 1.9) { this.swat = { t: 0, side: lx > 0 ? 1 : -1, met: new Set() }; this.cool = 2.1 + (this.id % 3) * 0.3; this.say('trumpet', this.bones[id.head].p); } }
    if (this.tower) for (let k = 0; k < 2; k++) if (this.crew[k] && (this.loose[k] -= dt) <= 0) { this.loose[k] = shoot(this.body.toWorld(v1.copy(CREW[k]).setY(CREW[k].y + 1.45), v2), k) ? 3 + ((this.time * 7.3) % 1.6) : 0.8; }
    if (!this.crew[2] && this.mad <= 0 && (this.quakeT += dt) > 5) { this.quakeT = 0; this.rage(14); }
  }

  override where(l: Vector3): Where {
    if (l.y < -0.62) return (l.x > 0 ? 2 : 0) + (l.z < 0 ? 1 : 0); if (l.z < -1.25) { for (const s of [1, -1]) if (Math.hypot(l.x - s * 0.36, l.y - 0.32, l.z + 2.0) < 0.2) return s > 0 ? 'eyeR' : 'eyeL'; return 'head'; }
    if (Math.abs(l.z - 0.02) < 0.68 && l.y < 0.5) return 'girth'; return l.z < -0.6 ? 'front' : 'body';
  }
  override hit(where: Where, joules: number, keen: number, by: number, pos: Vector3): number {
    if (this.dead) return 0; const j = Math.max(0, joules - 14); let harm = 0;
    if (typeof where === 'number') { harm = j / 760; this.legs[where] = Math.min(1, this.legs[where] + harm); this.life -= harm * 0.12; if (this.legs[where] > 0.55 && this.mad <= 0) this.rage(9); }
    else if (where === 'trunk') { harm = (j / 380) * (0.35 + 0.65 * keen); const was = this.trunk; this.trunk += harm; this.life -= harm * 0.12; if (was < 1 && this.trunk >= 1) { this.say('trunk', pos, by); this.bleeding += 0.006; this.rage(30); } }
    else if (where === 'eyeR' || where === 'eyeL') { const k = where === 'eyeR' ? 1 : 0; harm = j / 70; const was = this.eyes[k]; this.eyes[k] = Math.min(1, was + harm); if (was < 1 && this.eyes[k] >= 1) { this.say('blind', pos, by); this.rage(this.blind ? 60 : 7); } }
    else if (where === 'girth' && keen > 0.5) { harm = j / 3800; this.life -= harm; if (this.tower) { this.ropes += j / 330; if (this.ropes >= 1) this.shedTower(by); } }
    else { harm = (j / (where === 'head' ? 2100 : 3600)) * (0.6 + 0.5 * keen); this.life -= harm; }
    this.bleeding += 0.0012 * keen * Math.min(1, harm * 2); this.emit({ type: 'beast', horse: this.id, by, pos: { x: pos.x, y: pos.y, z: pos.z }, harm: Math.min(0.6, harm + 0.05), stopped: false, dead: false });
    if (this.life < 0.45 && this.mad <= 0 && this.bleeding > 0) this.rage(12); if (this.life <= 0 || (typeof where === 'number' && this.legs[where] >= 1)) this.die(); return harm;
  }
  /** The ropes part, and the box with everyone in it slides off. */
  shedTower(by = -1) { if (!this.tower) return; this.tower = false; this.say('tower', this.body.toWorld(v3.set(0, 1.1, 0), new Vector3()), by); this.crew[0] = this.crew[1] = false; this.rage(8); }
  override die() { if (this.dead) return; const was = this.tower; super.die(); this.bleeding = 0; this.crew.fill(false); if (was) { this.tower = false; this.say('tower', this.body.toWorld(v3.set(0, 1.1, 0), new Vector3())); } this.say('quake'); }
  override startle() { /* nothing makes it rear */ }

  override shot(p: Vector3, d: Vector3, step: number) {
    if (this.dead) return null; const b = this.body, o = b.toLocal(p, v1), v = v2.copy(d).applyQuaternion(b.q.clone().conjugate()); if (o.lengthSq() > (4 + step) ** 2) return null; let best: { t: number; where: Where } | null = null;
    const ell = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => { const ox = (o.x - cx) / rx, oy = (o.y - cy) / ry, oz = (o.z - cz) / rz, dx = v.x / rx, dy = v.y / ry, dz = v.z / rz, A = dx * dx + dy * dy + dz * dz, B = ox * dx + oy * dy + oz * dz, C = ox * ox + oy * oy + oz * oz - 1, D = B * B - A * C; if (D < 0) return -1; const t = (-B - Math.sqrt(D)) / A; return t >= 0 && t <= step ? t : -1; };
    // The crew first: they stand in the open.
    CREW.forEach((c, k) => { if (!this.crew[k]) return; const t = ell(c.x, c.y + 0.95, c.z, 0.22, 0.75, 0.22); if (t >= 0 && (!best || t < best.t)) best = { t, where: `crew${k}` as unknown as Where }; });
    for (const e of [[0, -0.02, 0.05, 0.72, 0.76, 1.42], [0, 0.38, -1.72, 0.42, 0.58, 0.5]]) { const t = ell(...(e as [number, number, number, number, number, number])); if (t >= 0 && (!best || t < best.t)) best = { t, where: this.where(v3.copy(o).addScaledVector(v, t)) }; }
    return best;
  }
  slay(k: number, by: number) { if (!this.crew[k]) return; this.crew[k] = false; this.say('crew', this.body.toWorld(v3.copy(CREW[k]).setY(CREW[k].y + 1), new Vector3()), by); }

  override pose(a = 1) {
    const B = this.bones; if (this.dead) return super.pose(a); const b = this.body, v = Math.abs(this.speed), c = this.clock * Math.PI * 2, wk = Math.min(1, v / 1.2), P = B[0]; P.p.lerpVectors(b.prevP, b.p, a); P.q.slerpQuaternions(b.prevQ, b.q, a);
    P.p.y += 0.02 * wk * Math.cos(2 * c); const q = turnZ(0.022 * wk * Math.sin(c)); P.q.multiply(q);
    const kid = (n: string, rx: number, ry = 0, rz = 0) => { const i = id[n], D = bones[i], Q = B[D.p]; v1.copy(at[i]).sub(at[D.p]).applyQuaternion(Q.q).add(Q.p); B[i].p.copy(v1); B[i].q.copy(Q.q).multiply(turnY(ry)).multiply(turnX(rx)); if (rz) B[i].q.multiply(turnZ(rz)); };
    const t = this.time, idle = 1 - wk, mad = this.mad > 0 ? 1 : 0, lame = Math.max(...this.legs), s = this.swat, turn = clamp(this.yawRate * 0.35, -0.3, 0.3); kid('rump', 0, 0, -0.03 * wk * Math.sin(c));
    // The blow: drawn back to one side and up, then whipped across.
    const wind = s ? (s.t < WIND ? smooth(0, WIND * 0.85, s.t) : Math.max(0, 1 - (s.t - WIND) / 0.1)) : 0, lash = s ? (s.t > WIND ? smooth(WIND, WIND + SWEEP, s.t) * (1 - smooth(WIND + SWEEP, WIND + SWEEP + REST_, s.t)) : 0) : 0, back = s ? -s.side : 0;
    const side = back * wind * 1.0 + -back * lash * 1.15, lift = wind * 0.75 + lash * 0.55 + mad * 0.35 * (1 + Math.sin(t * 3.1)) * 0.5;
    kid('neck1', -0.05 * lame + 0.03 * wk * Math.sin(2 * c), turn - side * 0.16 + 0.05 * idle * Math.sin(t * 0.5)); kid('head', 0.04 * Math.sin(2 * c + 0.7) * wk + 0.10 * wind - 0.12 * lash + mad * 0.10 * Math.sin(t * 5), turn - side * 0.30 + mad * 0.18 * Math.sin(t * 3.7), 0.03 * wk * Math.sin(c + 0.5));
    for (let i = 1; i <= 5; i++) { const lag = i * 0.55; kid(`T${i}`, lift * [0.75, 0.35, 0.15, -0.05, -0.2][i - 1] + 0.055 * Math.sin(2 * c - lag) * wk + 0.06 * idle * Math.sin(t * 1.1 - lag) + (i > 3 ? 0.22 + 0.16 * Math.sin(t * 0.8) : 0) * (1 - Math.min(1, wind + lash)), 0, side * [0.30, 0.34, 0.36, 0.36, 0.34][i - 1] + 0.06 * Math.sin(t * 0.9 - lag) * (1 - wind)); }
    const flap = 0.12 + 0.16 * Math.sin(t * 1.7 + this.id) * (0.6 + 0.4 * Math.sin(t * 0.37)) + 0.55 * Math.max(wind, mad * 0.8); kid('earR', 0, flap); kid('earL', 0, -flap);
    kid('tail1', 0.05, 0.10 * Math.sin(t * 1.3)); kid('tail2', 0.05, 0.16 * Math.sin(t * 1.3 - 0.9), 0.08 * Math.sin(t * 1.1)); for (let k = 0; k < 4; k++) this.limb(k, B); return B;
  }
}
const qx = new Quaternion(), qy = new Quaternion(), qz = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const turnX = (a: number) => qx.setFromAxisAngle(X, a), turnY = (a: number) => qy.setFromAxisAngle(Y, a), turnZ = (a: number) => qz.setFromAxisAngle(Z, a);
