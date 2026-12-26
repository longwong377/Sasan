// A horse. Alive, it is one heavy body carried on four legs that are worked out from where the hooves
// stand; dead or thrown, every bone becomes a body of its own.
import { Quaternion, Vector3 } from 'three';
import { J } from './jolt';
import { Layer, Rigid, jr, jv, lumps, makeBody, yawQuat, type PhysCtx } from './rig';
import type JoltNS from 'jolt-physics/wasm-compat';
import type { SimEvent } from './types';
import data from './horse.json';

export interface Bone { n: string; p: number; at: [number, number, number] }
export const BONES = data.bones as Bone[];
export const AT = BONES.map((b) => new Vector3(...b.at));
const ID = Object.fromEntries(BONES.map((b, i) => [b.n, i])) as Record<string, number>;
const TRUNK = AT[0];
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), frac = (a: number) => a - Math.floor(a);
/** Order of the legs: left hind, left fore, right hind, right fore. */
const LEGS = ['HL', 'FL', 'HR', 'FR'] as const;
/** When each hoof lands in the stride, how long it stays down, and how often the stride comes round. */
const GAITS = [
  { v: 1.5, at: [0, 0.25, 0.5, 0.75], duty: 0.64, f: 0.98, lift: 0.07 }, { v: 3.4, at: [0, 0.5, 0.5, 1], duty: 0.44, f: 1.42, lift: 0.12 },
  { v: 6, at: [0.28, 0.66, 0, 0.30], duty: 0.36, f: 1.75, lift: 0.17 }, { v: 11.5, at: [0.12, 0.54, 0, 0.42], duty: 0.25, f: 2.35, lift: 0.22 },
];
/** Where the middle of a rider's hips sits, in the trunk's own frame. */
const SADDLE = new Vector3(0, 0.43, -0.02);
export interface Reins { /** -1 back, 0 stand, 1 full gallop. */ go: number; /** -1 left, 1 right. */ turn: number }

const box = (x: number, y0: number, y1: number, z0: number, z1: number, k = 0.55) => { const o: Vector3[] = [], m = (y0 + y1) / 2; for (const z of [z0, z1]) for (const s of [-1, 1]) o.push(new Vector3(s * x * k, y0, z), new Vector3(s * x * k, y1, z), new Vector3(s * x, m, z)); return o.map((p) => p.sub(TRUNK)); };
const BARREL = () => [...box(0.25, 0.80, 1.46, -0.42, 0.34), ...box(0.17, 0.92, 1.38, -0.70, 0.76)]; export const tube = (a: Vector3, b: Vector3, r: number, o = TRUNK) => { const d = b.clone().sub(a).normalize(), u = new Vector3(1, 0, 0), v = new Vector3().crossVectors(d, u).normalize(), out: Vector3[] = []; for (const p of [a, b]) for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; out.push(p.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r).sub(o)); } return out; };

export type Where = 'body' | 'front' | 'head' | 'trunk' | 'eyeR' | 'eyeL' | 'girth' | number;
export interface Limp { bone: number; to: number; pts: Vector3[]; m: number; cone: number }
/** What makes one four-legged animal different from another. */
export interface Breed {
  name: string; bones: Bone[]; at: Vector3[]; id: Record<string, number>; gaits: { v: number; at: number[]; duty: number; f: number; lift: number }[]; seat: Vector3; top: number; hulls: Vector3[][]; mass: number;
  /** How hard it gets going and turns, how much its back swings, how far its feet fold, and how it goes over. */ push: number; turn: number; spring: number; fold: number; topple: number; /** How far the whole beast rolls from side to side as it walks. */ sway: number; limp: Limp[]; /** What of it an arrow can find, as eggs in the trunk's own frame, and where its front half begins. */ marks?: [string, number, number, number, number, number, number][]; fore?: number; rest: Record<'F' | 'H', { a: number[]; l: number[]; phi: number; L: number }>;
}
export const restOf = (at: Vector3[], id: Record<string, number>) => Object.fromEntries((['F', 'H'] as const).map((h) => { const a = [1, 2, 3, 4].map((i) => at[id[`${h}${i}R`]]), an = (p: Vector3, q: Vector3) => Math.atan2(-(q.z - p.z), -(q.y - p.y)), ln = (p: Vector3, q: Vector3) => Math.hypot(q.z - p.z, q.y - p.y); return [h, { a: [an(a[0], a[1]), an(a[1], a[2]), an(a[2], a[3])], l: [ln(a[0], a[1]), ln(a[1], a[2]), ln(a[2], a[3])], phi: an(a[0], a[3]), L: ln(a[0], a[3]) }]; })) as Breed['rest'];
/** Legs as three loose pieces each. */
export const legsOf = (at: Vector3[], id: Record<string, number>, rad: number[], ms: number[], to: (half: string) => number, floor: number): Limp[] => LEGS.flatMap((l) => { const n = [1, 2, 3, 4].map((i) => id[l[0] + i + l[1]]); return [0, 1, 2].map((i) => ({ bone: n[i], to: i ? n[i - 1] : to(l[0]), pts: tube(at[n[i]], i === 2 ? at[n[3]].clone().setY(floor) : at[n[i + 1]], rad[i], at[n[i]]), m: ms[i], cone: i ? 0.9 : 0.6 })); });
export const HORSE: Breed = {
  name: 'horse', bones: BONES, at: AT, id: ID, gaits: GAITS, seat: SADDLE, top: 11.5, mass: 460, push: 3.4, turn: 2.1, spring: 1, fold: 1, topple: 2.6, sway: 0.028, rest: restOf(AT, ID),
  hulls: [BARREL(), tube(AT[ID.neck1], AT[ID.head], 0.12), tube(AT[ID.head], new Vector3(0, 1.50, -1.36), 0.085)],
  limp: [{ bone: 0, to: -1, pts: BARREL(), m: 330, cone: 0 }, { bone: ID.neck1, to: 0, pts: tube(AT[ID.neck1], AT[ID.neck2], 0.12, AT[ID.neck1]), m: 40, cone: 0.7 }, { bone: ID.neck2, to: ID.neck1, pts: tube(AT[ID.neck2], AT[ID.head], 0.095, AT[ID.neck2]), m: 25, cone: 0.6 }, { bone: ID.head, to: ID.neck2, pts: tube(AT[ID.head], new Vector3(0, 1.50, -1.36), 0.08, AT[ID.head]), m: 22, cone: 0.8 },
    ...legsOf(AT, ID, [0.075, 0.06, 0.035], [22, 14, 5], () => 0, 0.03)],
};

export class Horse {
  body: Rigid; heading: number; speed = 0; yawRate = 0; reins: Reins = { go: 0, turn: 0 };
  /** Which fighter rides it, or -1. */ rider = -1; team = -1;
  /** 1 whole, 0 finished; and each leg's hurt, in the order of LEGS. */
  life = 1; readonly legs = [0, 0, 0, 0]; bleeding = 0; wind = 1; dead = false; limp: Rigid[] = []; protected joints: JoltNS.Constraint[] = [];
  /** Iron on the front half. */ barded: boolean;
  rear = 0; toss = 0; protected clock = 0; time = 0; protected fear = 0; protected lean = 0;
  /** How it is going: the turn of the stride, and how much of it is walk, trot and gallop. The rider moves with these. */
  readonly beat = { c: 0, walk: 0, trot: 0, run: 0 }; /** Neck, crest and tail are heavy, and arrive late. */ private late = { neck: 0, neckV: 0, side: 0, sideV: 0, tail: 0, tailV: 0, was: 0, acc: 0 };
  readonly feet: { pos: Vector3; from: Vector3; down: boolean; t: number }[] = [];
  readonly group: number; readonly half = new Map<number, number>();
  constructor(protected ctx: PhysCtx, readonly id: number, x: number, z: number, yaw: number, readonly look: { coat: number; bard: boolean; tack: boolean }, protected emit: (e: SimEvent) => void, readonly k: Breed = HORSE) {
    this.group = 500000 + id; this.heading = yaw; this.barded = look.bard; const q = yawQuat(yaw);
    this.body = new Rigid(makeBody(ctx, lumps(k.hulls)!, new Vector3(x, k.at[0].y, z), q, Layer.TORSO, k.mass, this.group, 0, 0.3, 0), k.mass); this.bones = k.at.map(() => ({ p: new Vector3(), q: new Quaternion() }));
    for (let k = 0; k < 4; k++) { const p = this.rest(k, new Vector3()); this.feet.push({ pos: p, from: p.clone(), down: true, t: 1 }); }
  }
  get p() { return this.body.p; }
  get able() { return !this.dead; }
  /** Rides with this man: the two bodies stop pushing each other. */
  tie(group: number | null) { this.body.body.GetCollisionGroup().SetGroupID(group ?? this.group); }
  /** Where a hoof stands when nothing moves, on the ground. */
  private rest(k: number, out: Vector3) { const a = this.k.at[this.k.id[LEGS[k][0] + '4' + LEGS[k][1]]]; const c = Math.cos(this.heading), s = Math.sin(this.heading); return out.set(this.p.x + a.x * c + a.z * s, 0, this.p.z - a.x * s + a.z * c); }
  /** A stand-in for the saddle, moving with the horse. */
  seat(out: Vector3, vel?: Vector3) { this.body.toWorld(this.k.seat, out); if (vel) this.body.velAt(out, vel); return out; }
  startle(k: number) { this.fear = Math.min(1, this.fear + k); this.toss = 1; if (k > 0.35 && this.rear <= 0 && this.speed < 5) this.rear = 1.25; }

  step(dt: number) {
    this.time += dt; const b = this.body; if (this.dead) { this.struggle(dt); return; } b.readVel();
    if (this.bleeding > 0) { this.life -= this.bleeding * dt; if (this.life <= 0) { this.die(); return; } }
    this.nudge.x *= 1 - 6 * dt; this.nudge.z *= 1 - 6 * dt; this.tossed += (this.toss - this.tossed) * Math.min(1, dt * 7); this.reared = this.rear > 0 ? Math.sin(Math.PI * smooth(0, 1.25, 1.25 - this.rear)) : this.reared * (1 - 6 * dt);
    this.fear = Math.max(0, this.fear - 0.25 * dt); this.toss = Math.max(0, this.toss - 1.4 * dt); this.rear = Math.max(0, this.rear - dt);
    const lame = Math.max(...this.legs), hurt = (1 - 0.55 * lame) * (0.6 + 0.4 * this.life), go = this.rear > 0 ? 0 : this.rider < 0 && this.fear > 0.05 && !this.harnessed ? 0.6 : this.reins.go;
    const want = (go < 0 ? 1.4 * go : go * this.k.top * (0.62 + 0.38 * smooth(0, 0.3, this.wind))) * hurt, fast = Math.abs(this.speed);
    this.wind = clamp(this.wind + dt * (fast > 7 ? -0.034 : fast > 5 ? -0.012 : 0.07), 0, 1);
    this.speed += clamp(want - this.speed, -(this.speed > 0 ? 6.5 : 2) * dt, (this.k.push - 0.12 * fast) * dt);
    const rate = this.k.turn / (1 + 0.14 * fast), wantTurn = this.rear > 0 ? 0 : -this.reins.turn * rate; this.yawRate += clamp(wantTurn - this.yawRate, -7 * dt, 7 * dt); this.heading = wrap(this.heading + this.yawRate * dt);
    // What pushed us back since the last step slows us for real.
    const fx = -Math.sin(this.heading), fz = -Math.cos(this.heading), along = b.v.x * fx + b.v.z * fz; if (this.speed > 0.5 && along < this.speed - 1.2) this.speed = Math.max(along + 0.6, this.speed - 30 * dt);
    const dvx = fx * this.speed + this.nudge.x - b.v.x, dvz = fz * this.speed + this.nudge.z - b.v.z, l = Math.hypot(dvx, dvz), most = 26 * dt, k = l > most ? most / l : 1; b.v.x += dvx * k; b.v.z += dvz * k;

    const g = this.gait(fast), moving = fast > 0.2 || Math.abs(this.yawRate) > 0.25; let off = 0; for (let i = 0; i < 4; i++) { const r = this.rest(i, t1); off = Math.max(off, Math.hypot(r.x - this.feet[i].pos.x, r.z - this.feet[i].pos.z)); }
    if (moving || off > 0.14 || this.feet.some((f) => !f.down)) this.clock += g.f * dt * (moving ? 1 : 1.2);
    for (let i = 0; i < 4; i++) {
      const f = this.feet[i], ph = frac(this.clock - g.at[i]), D = moving ? g.duty : 0.7, r = this.rest(i, t1);
      if (this.rear > 0.12 && LEGS[i][0] === 'F') { f.down = false; f.t = 0.5; f.pos.lerp(t2.set(r.x + fx * 0.1, 0.55 + 0.12 * Math.sin(this.time * 9 + i), r.z + fz * 0.1), 1 - Math.exp(-14 * dt)); f.from.copy(f.pos).setY(0); continue; }
      if (ph < D) { if (!f.down) { f.down = true; f.t = 1; f.pos.y = 0; if (Math.hypot(r.x - f.pos.x, r.z - f.pos.z) > 0.9) f.pos.copy(r); this.emit({ type: 'hoof', horse: this.id, leg: i, pos: { x: f.pos.x, y: 0, z: f.pos.z }, hard: fast / this.k.top }); } }
      else {
        if (f.down) { f.down = false; f.from.copy(f.pos); } f.t = (ph - D) / (1 - D); const reach = (D / g.f) * 0.5 * this.speed;
        t2.set(r.x + fx * reach, 0, r.z + fz * reach); f.pos.lerpVectors(f.from, t2, smooth(0, 1, f.t)); f.pos.y = g.lift * Math.sin(Math.PI * Math.min(1, f.t * 1.08)) * (LEGS[i][0] === 'F' ? 1 : 0.8);
      }
    }
    // The trunk rides over the legs: a nod at the walk, a spring at the trot, a rocking chair beyond.
    const c = this.clock * Math.PI * 2, tr = this.k.spring * smooth(2, 3, fast) * (1 - smooth(4, 5.4, fast)), ca = this.k.spring * smooth(4.4, 6, fast), wk = Math.min(1, fast) * (1 - smooth(1.8, 2.8, fast)), up = this.rear > 0 ? Math.sin(Math.PI * smooth(0, 1.25, 1.25 - this.rear)) : 0;
    const bob = 0.012 * wk * Math.cos(2 * c) + 0.034 * tr * Math.cos(2 * c + 0.4) + 0.062 * ca * Math.sin(c + 0.5), pitch = 0.014 * wk * Math.sin(2 * c) + 0.085 * ca * Math.sin(c - 0.9) + 0.72 * up, sway = this.k.sway * (wk * Math.sin(c + 0.6) + 0.5 * tr * Math.sin(c)), sink = 0.02 * ca + 0.10 * lame;
    this.lean += clamp(-this.yawRate * fast * 0.045 - this.lean, -1.5 * dt, 1.5 * dt); const lift = clamp((this.k.at[0].y + bob - sink + 0.36 * up - b.p.y) * 24, -4, 4); b.v.y += clamp(lift - b.v.y, -60 * dt, 60 * dt);
    yawQuat(this.heading, qa).multiply(qb.setFromAxisAngle(X, pitch)).multiply(qb.setFromAxisAngle(Z, sway - this.lean)); err(b.q, qa, t1).multiplyScalar(20); if (t1.length() > 9) t1.setLength(9); t1.y += this.yawRate; b.w.lerp(t1, 0.35); b.writeVel();
    const B = this.beat, L = this.late; B.c = c; B.walk = wk; B.trot = smooth(2, 3, fast) * (1 - smooth(4, 5.4, fast)); B.run = smooth(4.4, 6, fast);
    L.acc += ((this.speed - L.was) / dt - L.acc) * Math.min(1, dt * 12); L.was = this.speed; const pull = (v: 'neck' | 'side' | 'tail', w: 'neckV' | 'sideV' | 'tailV', to: number, k: number, d: number) => { L[w] += ((to - L[v]) * k - L[w] * d) * dt; L[v] = clamp(L[v] + L[w] * dt, -0.6, 0.6); };
    pull('neck', 'neckV', clamp(L.acc * 0.028, -0.2, 0.12) - 0.9 * pitch + 0.8 * bob, 130, 10); pull('side', 'sideV', clamp(this.yawRate * 0.2, -0.35, 0.35), 60, 8); pull('tail', 'tailV', clamp(-this.yawRate * 0.35, -0.5, 0.5) + 0.05 * Math.sin(c), 40, 5);
  }
  private gait(v: number) {
    let i = 0; while (i < 2 && v > (this.k.gaits[i].v + this.k.gaits[i + 1].v) / 2 + 0.2) i++; const a = this.k.gaits[i], b = this.k.gaits[Math.min(3, i + 1)], k = i === 2 ? smooth(6, 11.5, v) : smooth(a.v, b.v, v) * 0.5, m = (x: number, y: number) => x + (y - x) * k;
    // The order of the feet changes smoothly from one gait to the next.
    for (let j = 0; j < 4; j++) { const to = i === 2 ? m(a.at[j], b.at[j]) : a.at[j]; this.order[j] = frac(this.order[j] + clamp(wrapUnit(to - this.order[j]), -0.006, 0.006)); }
    return { at: this.order, duty: m(a.duty, b.duty), f: m(a.f, b.f) * (i === 0 ? 0.55 + 0.45 * Math.min(1, v / 1.4) : 1), lift: m(a.lift, b.lift) };
  }
  protected order = [0, 0.25, 0.5, 0.75];

  /** Place every bone, for a trunk at p, q. */
  readonly bones: { p: Vector3; q: Quaternion }[];
  pose(a = 1) {
    const B = this.bones; if (this.dead) { this.fallen(a); return B; }
    const b = this.body, v = Math.abs(this.speed), c = this.clock * Math.PI * 2, ca = smooth(4.4, 6, v), ga = smooth(5, 11, v), wk = Math.min(1, v) * (1 - smooth(1.8, 2.8, v)), T = B[0]; T.p.lerpVectors(b.prevP, b.p, a); T.q.slerpQuaternions(b.prevQ, b.q, a);
    const idle = Math.sin(this.time * 0.7 + this.id) * (1 - Math.min(1, v)), up = this.reared;
    const kid = (n: string, rx: number, ry = 0, rz = 0) => { const i = this.k.id[n], d = this.k.bones[i], P = B[d.p]; t1.copy(this.k.at[i]).sub(this.k.at[d.p]).applyQuaternion(P.q).add(P.p); B[i].p.copy(t1); B[i].q.copy(P.q).multiply(qa.setFromAxisAngle(Y, ry)).multiply(qa.setFromAxisAngle(X, rx)); if (rz) B[i].q.multiply(qa.setFromAxisAngle(Z, rz)); };
    const L = this.late, tr = this.beat.trot; kid('rump', -0.15 * ca * Math.sin(c - 0.4) + 0.02 * wk * Math.sin(2 * c), -L.side * 0.35, 0.055 * wk * Math.sin(c + 0.2) + 0.03 * tr * Math.sin(c)); const turn = L.side, nod = 0.085 * wk * Math.sin(2 * c + 0.8) + 0.035 * tr * Math.sin(2 * c) + 0.13 * ca * Math.sin(c + 2.4) + L.neck, low = -0.10 * wk - 0.24 * ga, toss = this.tossed * 0.3 * Math.sin(this.time * 9) + 0.25 * up;
    kid('neck1', low + nod + 0.03 * idle + toss * 0.4, turn + 0.05 * Math.sin(this.time * 0.43 + this.id * 2) * (1 - Math.min(1, v))); kid('neck2', 0.14 * ga + nod * 0.5 + toss * 0.3, turn * 0.8); kid('head', 0.32 * ga - nod * 0.8 + 0.05 * idle + toss, turn * 0.5);
    const sw = Math.sin(this.time * 1.9 + this.id), wind = 0.25 * smooth(1, 9, v); kid('tail1', wind + 0.08 * ca * Math.sin(c), 0.09 * sw + L.tail); kid('tail2', wind * 1.6 + 0.12 * ca * Math.sin(c - 1), 0.16 * Math.sin(this.time * 1.9 + this.id - 0.8) + L.tail * 1.3, 0.10 * sw + L.tail * 0.5);
    for (let k = 0; k < 4; k++) this.limb(k, B);
    return B;
  }
  protected limb(k: number, B: Horse['bones']) {
    const [half, side] = LEGS[k] as unknown as string[], fore = half === 'F', n = [1, 2, 3, 4].map((i) => this.k.id[half + i + side]), P = B[this.k.bones[n[0]].p], f = this.feet[k], inv = qc.copy(P.q).conjugate();
    const root = t2.copy(this.k.at[n[0]]).sub(this.k.at[this.k.bones[n[0]].p]).applyQuaternion(P.q).add(P.p), roll = f.down ? 0 : Math.sin(Math.PI * Math.min(1, f.t));
    t3.set(f.pos.x, f.pos.y + this.k.at[n[3]].y + 0.03 * roll, f.pos.z).sub(root).applyQuaternion(inv); const side_ = Math.atan2(t3.x - (this.k.at[n[3]].x - this.k.at[n[0]].x), -t3.y), y = t3.y, z = t3.z;
    const ang = (yy: number, zz: number) => Math.atan2(-zz, -yy), R = this.k.rest[half as 'F' | 'H'], L = Math.hypot(y, z), phi = ang(y, z), short = Math.max(0, (R.L - L) / R.L); let a0: number, a1: number, a2: number;
    a0 = R.a[0] + (fore ? 0.5 : 0.5) * (phi - R.phi) + (fore ? 0.9 : 1.25) * short; const ey = -Math.cos(a0) * R.l[0], ez = -Math.sin(a0) * R.l[0], dy = y - ey, dz = z - ez, d = clamp(Math.hypot(dy, dz), 0.12, R.l[1] + R.l[2] - 1e-3), psi = ang(dy, dz), al = Math.acos(clamp((R.l[1] ** 2 + d * d - R.l[2] ** 2) / (2 * R.l[1] * d), -1, 1));
    a1 = psi + (fore ? al : -al); const ky = ey - Math.cos(a1) * R.l[1], kz = ez - Math.sin(a1) * R.l[1]; a2 = ang(y - ky, z - kz);
    const put = (i: number, th: number, from: number) => { const o = B[n[i]]; o.q.copy(P.q).multiply(qa.setFromAxisAngle(Z, side_)).multiply(qa.setFromAxisAngle(X, th)); if (i === 0) o.p.copy(root); else { const q = B[n[from]]; o.p.copy(this.k.at[n[i]]).sub(this.k.at[n[from]]).applyQuaternion(q.q).add(q.p); } };
    put(0, a0 - R.a[0], 0); put(1, a1 - R.a[1], 0); put(2, a2 - R.a[2], 1);
    // The hoof: flat while it stands, folded under as it swings, toe up as it comes down.
    const hoof = f.down ? 0 : this.k.fold * (fore ? -1.5 : -1.2) * Math.sin(Math.PI * clamp(f.t * 1.25, 0, 1)) + 0.25 * smooth(0.75, 1, f.t); const o = B[n[3]]; o.p.copy(this.k.at[n[3]]).sub(this.k.at[n[2]]).applyQuaternion(B[n[2]].q).add(B[n[2]].p); yawQuat(this.heading, o.q).multiply(qa.setFromAxisAngle(X, hoof));
  }

  // ---------------------------------------------------------------- hurt
  /** A blow of so many joules; `keen` is how well it cuts. Returns the harm done. */
  hit(where: Where, joules: number, keen: number, by: number, pos: Vector3): number {
    if (this.dead) return 0; const iron = this.barded && (where === 'front' || where === 'head'), j = Math.max(0, joules - (iron ? 95 : 12)); let harm = 0; const mine = this.rider === 0;
    if (typeof where === 'number') { harm = Math.min(j / 95, mine ? 0.55 : 2); this.legs[where] = Math.min(1, this.legs[where] + harm); this.bleeding += 0.004 * keen * Math.min(1, harm); }
    else { harm = (j / (where === 'head' ? 210 : 420)) * (0.7 + 0.5 * keen); /* a horse under a good rider is hardly ever killed by one blow: he feels it coming and she turns */ harm = Math.min(harm, mine ? 0.42 : where === 'head' ? 2 : 0.85); this.life -= harm; this.bleeding += 0.028 * keen * Math.min(1, harm * 1.5); }
    this.emit({ type: 'beast', horse: this.id, by, pos: { x: pos.x, y: pos.y, z: pos.z }, harm, stopped: iron && j < 20, dead: false });
    if (this.life <= 0 || (typeof where === 'number' && this.legs[where] >= 1)) this.die(); else if (harm > 0.03) this.startle(0.25 + harm); return harm;
  }
  /** Taken out of the world. */ away = false; /** Between the shafts of a cart: nobody rides it, and it cannot bolt. */ harnessed = false;
  owns(r: Rigid) { return r === this.body || this.limp.includes(r); }
  remove() {
    if (this.away) return; this.away = true; for (const c of this.joints) this.ctx.system.RemoveConstraint(c); this.joints.length = 0; const bi = this.ctx.bi;
    if (!this.dead) bi.RemoveBody(this.body.body.GetID()); bi.DestroyBody(this.body.body.GetID()); this.body.lose(); for (const r of this.limp) { bi.RemoveBody(r.body.GetID()); bi.DestroyBody(r.body.GetID()); r.lose(); } this.limp.length = 0;
  }
  die() {
    if (this.dead) return; const B = this.pose(1), v = this.body.v.clone(), w = this.body.w.clone(); this.dead = true; this.bleeding = 0; this.emit({ type: 'beast', horse: this.id, by: -1, pos: { x: this.p.x, y: 1, z: this.p.z }, harm: 1, stopped: false, dead: true });
    const add = (bone: number, pts: Vector3[], m: number) => { const o = B[bone], r = new Rigid(makeBody(this.ctx, lumps([pts])!, o.p, o.q, Layer.RAGDOLL, m, this.group, 0, 0.7, 0), m); r.v.copy(v).add(t1.copy(r.com).sub(this.p).applyQuaternionCross(w)); r.w.copy(w); r.writeVel(); this.limp.push(r); this.half.set(bone, this.limp.length - 1); return r; };
    this.ctx.bi.RemoveBody(this.body.body.GetID());
    const made = new Map<number, Rigid>(); for (const l of this.k.limp) { const r = add(l.bone, l.pts, l.m); made.set(l.bone, r); if (l.to >= 0) this.link(made.get(l.to)!, r, l.bone, l.cone); } const T = made.get(0)!;
    // Down on its side, still going the way it went.
    T.w.add(t1.set(0, 0, (this.id % 2 ? 1 : -1) * this.k.topple).applyQuaternion(T.q)); T.v.y -= 0.5; T.writeVel();
  }
  private still = 0;
  /** It does not die at once: the legs go on running for a little, and the head comes up and drops. */
  private struggle(dt: number) {
    this.still += dt; const t = this.still, k = smooth(0.35, 0.8, t) * (1 - smooth(2.2, 4.6, t)); if (k < 0.02 || this.k.fold < 1) return; for (const r of this.limp) this.ctx.bi.ActivateBody(r.body.GetID()); const beat = Math.sin(t * 7.5 + this.id) > 0.2 ? 1 : 0.25;
    LEGS.forEach((l, i) => { for (const [n, m] of [['1', 1], ['2', -1.5]] as const) { const h = this.half.get(this.k.id[l[0] + n + l[1]]); if (h === undefined) continue; const r = this.limp[h]; r.readVel(); r.w.addScaledVector(t1.set(1, 0, 0).applyQuaternion(r.q), Math.sin(t * 8 + i * 1.7) * 420 * m * beat * k * dt); r.writeVel(); } });
    for (const n of ['neck1', 'neck2']) { const h = this.half.get(this.k.id[n]); if (h === undefined) continue; const r = this.limp[h], up = Math.max(0, Math.sin(t * 2.4 + 0.5)) * k; r.readVel(); r.v.y += up * 34 * dt; r.writeVel(); }
  }
  private link(a: Rigid, b: Rigid, bone: number, cone: number) {
    const s = new J.SwingTwistConstraintSettings(); s.mSpace = J.EConstraintSpace_WorldSpace; const p = this.bones[bone].p, v = t1.set(0, -1, 0).applyQuaternion(b.q), h = t2.set(1, 0, 0).applyQuaternion(b.q); s.mPosition1 = s.mPosition2 = jr(p); s.mTwistAxis1 = s.mTwistAxis2 = jv(v); s.mPlaneAxis1 = s.mPlaneAxis2 = jv(h);
    s.mNormalHalfConeAngle = cone; s.mPlaneHalfConeAngle = cone * 0.4; s.mTwistMinAngle = -0.25; s.mTwistMaxAngle = 0.25; s.mMaxFrictionTorque = 40; const c = s.Create(a.body, b.body); J.destroy(s); this.ctx.system.AddConstraint(c); this.joints.push(c);
  }
  private fallen(a: number) {
    const B = this.bones; for (let i = 0; i < this.k.bones.length; i++) { const h = this.half.get(i); if (h !== undefined) { const r = this.limp[h]; B[i].p.lerpVectors(r.prevP, r.p, a); B[i].q.slerpQuaternions(r.prevQ, r.q, a); continue; } const d = this.k.bones[i], P = B[d.p]; B[i].p.copy(this.k.at[i]).sub(this.k.at[d.p]).applyQuaternion(P.q).add(P.p); B[i].q.copy(P.q); if (d.n === 'tail2' && B[i].p.y < 0.5) B[i].q.multiply(qa.setFromAxisAngle(X, 1.2)); }
  }
  save() { if (this.dead) for (const r of this.limp) r.save(); else this.body.save(); }
  read() { if (this.dead) { for (const r of this.limp) r.read(); this.body.p.copy(this.limp[0].p); this.body.q.copy(this.limp[0].q); } else this.body.read(); }
  /** Which part of the animal a point in its own frame belongs to. */
  where(l: Vector3): Where { return l.z < -0.85 && l.y > 0.35 ? 'head' : l.z < -0.42 ? 'front' : 'body'; }
  /** Something the reins do not ask for. */ mad = 0;
  /** Pushed aside by another animal. */ readonly nudge = { x: 0, z: 0 }; private tossed = 0; private reared = 0;
  /** Two animals never share the same ground: they shoulder each other apart and turn their heads away. */
  crowd(o: Horse, dt: number) {
    const big = (h: Horse) => h.k.fold < 1, dx0 = this.p.x - o.p.x, dz0 = this.p.z - o.p.z; if (dx0 * dx0 + dz0 * dz0 > (big(this) || big(o) ? 30 : 12)) return; let px = 0, pz = 0, ta = 0, tb = 0; const spots = (h: Horse) => (big(h) ? [-1.9, -0.8, 0.2, 1.1] : [-1.15, -0.6, 0, 0.6]), wide = (h: Horse, i: number) => (big(h) ? (i ? 0.95 : 0.6) : i ? 0.36 : 0.24);
    spots(this).forEach((za, i) => spots(o).forEach((zb, j) => { const ax = Math.sin(this.heading) * za, az = Math.cos(this.heading) * za, bx = Math.sin(o.heading) * zb, bz = Math.cos(o.heading) * zb, dx = this.p.x + ax - o.p.x - bx, dz = this.p.z + az - o.p.z - bz, d = Math.hypot(dx, dz) || 0.01, deep = wide(this, i) + wide(o, j) - d; if (deep <= 0) return; const x = (dx / d) * deep, z = (dz / d) * deep; px += x; pz += z; ta += az * x - ax * z; tb -= bz * x - bx * z; }));
    if (!px && !pz) return; const l = Math.hypot(px, pz), k = Math.min(3.2, l * 14) / l, a = big(this) ? 0.05 : big(o) ? 1.6 : 1, b = big(o) ? 0.05 : big(this) ? 1.6 : 1; this.nudge.x += (px * k * a - this.nudge.x) * 0.2; this.nudge.z += (pz * k * a - this.nudge.z) * 0.2; o.nudge.x += (-px * k * b - o.nudge.x) * 0.2; o.nudge.z += (-pz * k * b - o.nudge.z) * 0.2;
    this.heading = wrap(this.heading + clamp(ta * 6, -1.6, 1.6) * a * dt); o.heading = wrap(o.heading + clamp(tb * 6, -1.6, 1.6) * b * dt);
  }
  /** An arrow's path: how far along the step it strikes, or -1. */
  shot(p: Vector3, d: Vector3, step: number): { t: number; where: Where } | null {
    if (this.dead) return null; const b = this.body; t1.copy(p).sub(b.p); if (t1.lengthSq() > (2 + step) ** 2) return null; const q = qa.copy(b.q).conjugate(), o = t1.applyQuaternion(q), v = t2.copy(d).applyQuaternion(q);
    const ell = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => { const ox = (o.x - cx) / rx, oy = (o.y - cy) / ry, oz = (o.z - cz) / rz, dx = v.x / rx, dy = v.y / ry, dz = v.z / rz, A = dx * dx + dy * dy + dz * dz, Bq = ox * dx + oy * dy + oz * dz, C = ox * ox + oy * oy + oz * oz - 1, D = Bq * Bq - A * C; if (D < 0) return -1; const t = (-Bq - Math.sqrt(D)) / A; return t >= 0 && t <= step ? t : -1; };
    let best: { t: number; where: 'body' | 'front' | 'head' } | null = null; for (const [w, ...e] of (this.k.marks ?? [['body', 0, -0.05, 0.05, 0.26, 0.33, 0.78], ['front', 0, 0.30, -0.66, 0.12, 0.42, 0.26], ['head', 0, 0.52, -1.20, 0.09, 0.26, 0.2]]) as ['body', number, number, number, number, number, number][]) { const t = ell(...e); if (t >= 0 && (!best || t < best.t)) best = { t, where: w === 'body' && o.z + v.z * t < (this.k.fore ?? -0.45) ? 'front' : w }; } return best;
  }
}
const wrapUnit = (a: number) => a - Math.round(a);
export { smooth, clamp, wrap, frac, yawQuat };
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), [t1, t2, t3] = [0, 0, 0].map(() => new Vector3()), [qa, qb, qc, qe] = [0, 0, 0, 0].map(() => new Quaternion());
function err(from: Quaternion, to: Quaternion, out: Vector3) { qe.copy(to).multiply(qb.copy(from).conjugate()); const s = qe.w < 0 ? -1 : 1, l = Math.hypot(qe.x, qe.y, qe.z); if (l < 1e-6) return out.set(0, 0, 0); return out.set(qe.x, qe.y, qe.z).multiplyScalar((s * 2 * Math.atan2(l, Math.abs(qe.w))) / l); }
