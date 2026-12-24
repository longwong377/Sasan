// Physical bodies: the human skeleton, held weapons, and small helpers over Jolt.
// Bone convention: local +Y points toward the torso end of the bone (up, when standing),
// local X is the hinge axis for elbows and knees. A fighter faces local -Z; right is +X.
// A body can be cut in two along any plane; each half keeps the frame of the part it came from.
import { Quaternion, Vector3, Matrix4 } from 'three';
import { J } from './jolt';
import { ANATOMY } from './anatomy';
import type { Piece, WeaponDef } from './weapons';
import { weaponStats } from './weapons';
import type JoltNS from 'jolt-physics/wasm-compat';

export type JBody = JoltNS.Body;
export type PartName =
  | 'pelvis' | 'chest' | 'head'
  | 'upperArmR' | 'foreArmR' | 'upperArmL' | 'foreArmL'
  | 'thighR' | 'shinR' | 'footR' | 'thighL' | 'shinL' | 'footL';

export const Layer = { STATIC: 0, TORSO: 1, LIMB: 2, LEG: 3, WEAPON: 4, RAGDOLL: 5, DEBRIS: 6 } as const;
export const NUM_LAYERS = 7;

export const DIM = {
  pelvisY: 0.95, spineY: 1.08, chestY: 1.27, neckY: 1.48, headY: 1.63,
  shoulderX: 0.2, shoulderY: 1.43, upperArm: 0.29, foreArm: 0.31,
  hipX: 0.1, hipY: 0.92, thigh: 0.43, shin: 0.41, ankleY: 0.08,
};

interface PartDef { mass: number; pos: [number, number, number]; layer: number }
const D = DIM;
const arm = (s: number): [PartDef, PartDef] => [
  { mass: 2.2, pos: [s * D.shoulderX, D.shoulderY - D.upperArm / 2, 0], layer: Layer.LIMB },
  { mass: 1.7, pos: [s * D.shoulderX, D.shoulderY - D.upperArm - D.foreArm / 2, 0], layer: Layer.LIMB },
];
const leg = (s: number): [PartDef, PartDef, PartDef] => [
  { mass: 8, pos: [s * D.hipX, D.hipY - D.thigh / 2, 0], layer: Layer.LEG },
  { mass: 3.5, pos: [s * D.hipX, D.hipY - D.thigh - D.shin / 2, 0], layer: Layer.LEG },
  { mass: 1, pos: [s * D.hipX, 0.04, -0.06], layer: Layer.LEG },
];
const [uaR, faR] = arm(1), [uaL, faL] = arm(-1);
const [thR, shR, ftR] = leg(1), [thL, shL, ftL] = leg(-1);

export const PARTS: Record<PartName, PartDef> = {
  pelvis: { mass: 11, pos: [0, D.pelvisY, 0], layer: Layer.TORSO },
  chest: { mass: 26, pos: [0, D.chestY, 0], layer: Layer.TORSO },
  head: { mass: 5, pos: [0, D.headY, 0], layer: Layer.LIMB },
  upperArmR: uaR, foreArmR: faR, upperArmL: uaL, foreArmL: faL,
  thighR: thR, shinR: shR, footR: ftR, thighL: thL, shinL: shL, footL: ftL,
};
export const PART_NAMES = Object.keys(PARTS) as PartName[];
export const WEAPON_SUBGROUP = PART_NAMES.length;

interface JointDef { a: PartName; b: PartName; at: [number, number, number]; kind: 'ball' | 'elbow' | 'knee'; cone?: number; twist?: number }
/** Each joint sits on the edge from the chest outward: `up` is the part nearer the chest. */
export const JOINTS: JointDef[] = [
  { a: 'pelvis', b: 'chest', at: [0, D.spineY, 0], kind: 'ball', cone: 0.7, twist: 0.8 },
  { a: 'chest', b: 'head', at: [0, D.neckY, 0], kind: 'ball', cone: 0.8, twist: 1.1 },
  { a: 'chest', b: 'upperArmR', at: [D.shoulderX, D.shoulderY, 0], kind: 'ball', cone: 2.6, twist: 2.2 },
  { a: 'chest', b: 'upperArmL', at: [-D.shoulderX, D.shoulderY, 0], kind: 'ball', cone: 2.6, twist: 2.2 },
  { a: 'upperArmR', b: 'foreArmR', at: [D.shoulderX, D.shoulderY - D.upperArm, 0], kind: 'elbow' },
  { a: 'upperArmL', b: 'foreArmL', at: [-D.shoulderX, D.shoulderY - D.upperArm, 0], kind: 'elbow' },
  { a: 'pelvis', b: 'thighR', at: [D.hipX, D.hipY, 0], kind: 'ball', cone: 1.7, twist: 0.7 },
  { a: 'pelvis', b: 'thighL', at: [-D.hipX, D.hipY, 0], kind: 'ball', cone: 1.7, twist: 0.7 },
  { a: 'thighR', b: 'shinR', at: [D.hipX, D.hipY - D.thigh, 0], kind: 'knee' },
  { a: 'thighL', b: 'shinL', at: [-D.hipX, D.hipY - D.thigh, 0], kind: 'knee' },
  { a: 'shinR', b: 'footR', at: [D.hipX, D.ankleY, 0], kind: 'ball', cone: 0.7, twist: 0.4 },
  { a: 'shinL', b: 'footL', at: [-D.hipX, D.ankleY, 0], kind: 'ball', cone: 0.7, twist: 0.4 },
];
/** The neighbour of each part on the way to the chest, and the joint between them. */
export const TOWARD: Partial<Record<PartName, { part: PartName; joint: number }>> = {};
JOINTS.forEach((j, i) => { if (i === 0) TOWARD.pelvis = { part: 'chest', joint: 0 }; else TOWARD[j.b] = { part: j.a, joint: i }; });

/** Half-space kept by a body that has been cut: points with n.p > d are gone. */
export interface Keep { n: Vector3; d: number }

/** A physics body with its state mirrored into plain vectors each step. */
export class Rigid {
  readonly p = new Vector3();
  readonly q = new Quaternion();
  readonly com = new Vector3();
  readonly v = new Vector3();
  readonly w = new Vector3();
  readonly prevP = new Vector3();
  readonly prevQ = new Quaternion();
  readonly ptr: number;
  part?: PartName;
  chunk = 0;
  hulls: Vector3[][] = [];
  keep: Keep[] = [];
  /** Centre of mass in the body's own frame. */
  readonly comL = new Vector3();
  private readonly invI = new Vector3();
  private readonly iq = new Quaternion();
  /** Once out of the world, using this body is a mistake that shows itself here instead of spoiling the engine's memory. */
  lost = false; lose() { this.lost = true; (this as { body: JBody }).body = null as unknown as JBody; }
  constructor(readonly body: JBody, public mass: number) {
    this.ptr = J.getPointer(body);
    this.refresh();
    this.read();
    this.save();
  }
  /** Re-read mass properties after the shape changed. */
  refresh() {
    const mp = this.body.GetMotionProperties();
    const d = mp.GetInverseInertiaDiagonal();
    this.invI.set(d.GetX(), d.GetY(), d.GetZ());
    const r = mp.GetInertiaRotation();
    this.iq.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
    const c = this.body.GetShape().GetCenterOfMass(); this.comL.set(c.GetX(), c.GetY(), c.GetZ());
    this.mass = 1 / mp.GetInverseMass();
  }
  save() { this.prevP.copy(this.p); this.prevQ.copy(this.q); }
  /** May the engine stop working on this body while nothing touches it? */
  doze(may: boolean) { if (this.body.GetAllowSleeping() !== may) this.body.SetAllowSleeping(may); }
  get still() { return !this.body.IsActive(); }
  read() {
    const b = this.body;
    const p = b.GetPosition(); this.p.set(p.GetX(), p.GetY(), p.GetZ());
    const q = b.GetRotation(); this.q.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
    const c = b.GetCenterOfMassPosition(); this.com.set(c.GetX(), c.GetY(), c.GetZ());
    this.readVel();
  }
  readVel() {
    const v = this.body.GetLinearVelocity(); this.v.set(v.GetX(), v.GetY(), v.GetZ());
    const w = this.body.GetAngularVelocity(); this.w.set(w.GetX(), w.GetY(), w.GetZ());
  }
  writeVel() {
    this.body.SetLinearVelocity(jv(this.v));
    this.body.SetAngularVelocity(jv2(this.w));
  }
  velAt(point: Vector3, out: Vector3): Vector3 {
    return out.copy(point).sub(this.com).applyQuaternionCross(this.w).add(this.v);
  }
  toLocal(world: Vector3, out: Vector3) { return out.copy(world).sub(this.p).applyQuaternion(qi.copy(this.q).conjugate()); }
  toWorld(local: Vector3, out: Vector3) { return out.copy(local).applyQuaternion(this.q).add(this.p); }
  /** out = I^-1 * a (world space). */
  invInertiaMul(a: Vector3, out: Vector3): Vector3 {
    qt.copy(this.q).multiply(this.iq);
    return out.copy(a).applyQuaternion(qi.copy(qt).conjugate()).multiply(this.invI).applyQuaternion(qt);
  }
  /** out = I * a (world space). */
  inertiaMul(a: Vector3, out: Vector3): Vector3 {
    qt.copy(this.q).multiply(this.iq);
    return out.copy(a).applyQuaternion(qi.copy(qt).conjugate()).divide(this.invI).applyQuaternion(qt);
  }
  /** Effective mass felt at a point along a direction. */
  effMass(point: Vector3, dir: Vector3): number {
    rx.copy(point).sub(this.com).cross(dir);
    this.invInertiaMul(rx, ry);
    return 1 / (1 / this.mass + rx.dot(ry));
  }
  /** Move bodily, keeping still relative to itself. */
  shift(by: Vector3) { this.p.add(by); this.com.add(by); mover(this); this.save(); }
  impulse(j: Vector3, at?: Vector3) {
    if (at) this.body.AddImpulse(jv(j), jr(at)); else this.body.AddImpulse(jv(j));
    this.readVel();
  }
}
const qt = new Quaternion(), qi = new Quaternion(), rx = new Vector3(), ry = new Vector3();

declare module 'three' {
  interface Vector3 { applyQuaternionCross(w: Vector3): Vector3 }
}
/** this = w x this */
Vector3.prototype.applyQuaternionCross = function (w: Vector3) { return this.crossVectors(w, this); };

// Shared scratch Jolt vectors, so per-step calls allocate nothing.
let sv: JoltNS.Vec3, sv2: JoltNS.Vec3, sr: JoltNS.RVec3;
export function initScratch() {
  if (sv) return;
  sv = new J.Vec3(0, 0, 0); sv2 = new J.Vec3(0, 0, 0); sr = new J.RVec3(0, 0, 0);
}
export const jv = (a: Vector3) => { sv.Set(a.x, a.y, a.z); return sv; };
export const jv2 = (a: Vector3) => { sv2.Set(a.x, a.y, a.z); return sv2; };
export const jr = (a: Vector3) => { sr.Set(a.x, a.y, a.z); return sr; };

let mover: (r: Rigid) => void = () => {};
/** Lets bodies be moved without passing the physics engine round everywhere. */
export const setMover = (bi: JoltNS.BodyInterface) => { mover = (r) => bi.SetPosition(r.body.GetID(), jr(r.p), J.EActivation_Activate); };

export interface PhysCtx {
  system: JoltNS.PhysicsSystem; bi: JoltNS.BodyInterface;
  aliveFilter: JoltNS.GroupFilterTable; limpFilter: JoltNS.GroupFilterTable;
  /** Hands out collision group numbers for pieces that come loose. */
  nextGroup: number;
}

export function makeFilters() {
  const n = PART_NAMES.length + 1;
  const alive = new J.GroupFilterTable(n), limp = new J.GroupFilterTable(n);
  alive.AddRef(); limp.AddRef();
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) alive.DisableCollision(i, k);
  const idx = (p: PartName) => PART_NAMES.indexOf(p);
  const off = (a: number, b: number) => limp.DisableCollision(Math.min(a, b), Math.max(a, b));
  for (const j of JOINTS) off(idx(j.a), idx(j.b));
  // Near neighbours overlap at rest.
  off(idx('thighR'), idx('thighL')); off(idx('chest'), idx('thighR')); off(idx('chest'), idx('thighL'));
  off(idx('upperArmR'), idx('head')); off(idx('upperArmL'), idx('head')); off(idx('chest'), idx('foreArmR')); off(idx('chest'), idx('foreArmL'));
  off(idx('upperArmR'), idx('pelvis')); off(idx('upperArmL'), idx('pelvis')); off(idx('pelvis'), idx('shinR')); off(idx('pelvis'), idx('shinL'));
  for (let i = 0; i < n - 1; i++) off(i, n - 1);
  return { alive, limp };
}

function hullShape(points: Vector3[]): JoltNS.ShapeSettings {
  const s = new J.ConvexHullShapeSettings();
  for (const p of points) s.mPoints.push_back(jv(p));
  s.mMaxConvexRadius = 0.004; return s;
}
/** One shape from several convex lumps. Returns null when nothing solid is left. */
export function lumps(hulls: Vector3[][]): JoltNS.Shape | null {
  const good: JoltNS.Shape[] = [];
  for (const h of hulls) {
    if (h.length < 4) continue;
    const s = hullShape(h), r = s.Create();
    if (!r.HasError()) { const sh = r.Get(); sh.AddRef(); good.push(sh); }
  }
  if (!good.length) return null;
  if (good.length === 1) return good[0];
  const c = new J.StaticCompoundShapeSettings(), id = new J.Quat(0, 0, 0, 1);
  for (const g of good) c.AddShapeShape(new J.Vec3(0, 0, 0), id, g, 0);
  const r = c.Create(); if (r.HasError()) return good[0];
  const out = r.Get(); out.AddRef(); return out;
}

export function makeBody(ctx: PhysCtx, shape: JoltNS.Shape, p: Vector3, q: Quaternion, layer: number, mass: number,
  group: number, sub: number, friction: number, restitution: number, filter = ctx.aliveFilter): JBody {
  const jq = new J.Quat(q.x, q.y, q.z, q.w);
  const s = new J.BodyCreationSettings(shape, jr(p), jq, J.EMotionType_Dynamic, layer);
  s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia;
  s.mMassPropertiesOverride.mMass = mass;
  s.mFriction = friction; s.mRestitution = restitution;
  s.mLinearDamping = 0.02; s.mAngularDamping = 0.05;
  s.mMaxAngularVelocity = 60; s.mAllowSleeping = false;
  s.mCollisionGroup.SetGroupFilter(filter);
  s.mCollisionGroup.SetGroupID(group); s.mCollisionGroup.SetSubGroupID(sub);
  const body = ctx.bi.CreateBody(s);
  ctx.bi.AddBody(body.GetID(), J.EActivation_Activate);
  J.destroy(s); J.destroy(jq);
  return body;
}

export function yawQuat(yaw: number, out = new Quaternion()) {
  return out.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
}

/** Cut a cloud of points (standing for its convex hull) by a plane. gap shaves the new face so halves do not start in contact. */
export function clipHull(pts: Vector3[], n: Vector3, d: number, away: boolean, gap = 0.002): Vector3[] {
  const s = away ? 1 : -1, val = pts.map((p) => s * (p.dot(n) - d) - gap), out: Vector3[] = [], face: Vector3[] = [];
  pts.forEach((p, i) => { if (val[i] > 0) out.push(p.clone()); });
  if (!out.length) return [];
  for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) if (val[i] > 0 !== val[k] > 0) face.push(pts[i].clone().lerp(pts[k], val[i] / (val[i] - val[k])));
  // Keep only the outline of the new face.
  if (face.length > 14) {
    const a = new Vector3(n.y, n.z, n.x).cross(n).normalize(), b = new Vector3().crossVectors(n, a), pick = new Set<number>();
    for (let k = 0; k < 14; k++) { const t = (k / 14) * Math.PI * 2, c = Math.cos(t), w = Math.sin(t); let best = 0, bv = -1e9; face.forEach((p, i) => { const v = p.dot(a) * c + p.dot(b) * w; if (v > bv) { bv = v; best = i; } }); pick.add(best); }
    for (const i of pick) out.push(face[i]);
  } else out.push(...face);
  return out;
}

interface Joint { def: number; a: Rigid; b: Rigid; c: JoltNS.Constraint }
export interface Split { stay: Rigid; away: Rigid; chunk: number; from: number; lost: PartName[]; /** Every part that went with the new piece, whole. */ moved: PartName[]; made: Rigid | null; /** Points from what stays to what left, in the cut part's frame. */ n: Vector3 }

export class Rig {
  /** The body holding each part; after a cut this is the half still joined to the chest, if any. */
  readonly parts = {} as Record<PartName, Rigid>;
  readonly list: Rigid[] = [];
  /** Only the bodies still joined to the chest. */
  main: Rigid[] = [];
  readonly joints: Joint[] = [];
  /** Which connected piece each number refers to; 0 holds the chest. */
  chunks = 1;
  limp = false;
  constructor(private ctx: PhysCtx, readonly group: number, x: number, z: number, yaw: number, pieces: string[] = []) {
    const q = yawQuat(yaw), base = new Vector3(x, 0, z);
    PART_NAMES.forEach((name, i) => {
      const d = PARTS[name], hulls = partHulls(name, pieces);
      const r = new Rigid(makeBody(ctx, lumps(hulls)!, new Vector3(...d.pos).applyQuaternion(q).add(base), q, d.layer, d.mass, group, i, 0.6, 0), d.mass);
      r.part = name; r.hulls = hulls; this.parts[name] = r; this.list.push(r);
    });
    JOINTS.forEach((_, i) => this.link(i, this.parts[JOINTS[i].a], this.parts[JOINTS[i].b]));
    this.main = [...this.list];
  }
  /** Out of the world for good. */
  remove() { for (const j of [...this.joints]) this.unlink(j); for (const r of this.list) { this.ctx.bi.RemoveBody(r.body.GetID()); this.ctx.bi.DestroyBody(r.body.GetID()); r.lose(); } this.list.length = 0; this.main = []; }
  /** Still joined to the chest? */
  has(p: PartName) { return this.parts[p].chunk === 0; }
  /** Is a hand still there at the end of that arm? */
  hasHand(right: boolean) { const r = this.parts[right ? 'foreArmR' : 'foreArmL']; return r.chunk === 0 && !r.keep.some((k) => -0.13 * k.n.y > k.d); }
  private link(def: number, ra: Rigid, rb: Rigid) {
    const j = JOINTS[def], pt = (r: Rigid, p: PartName) => { const o = PARTS[p].pos; return new J.RVec3(j.at[0] - o[0] - r.comL.x, j.at[1] - o[1] - r.comL.y, j.at[2] - o[2] - r.comL.z); };
    const down = () => new J.Vec3(0, -1, 0), right = () => new J.Vec3(1, 0, 0);
    let c;
    if (j.kind === 'ball') {
      const s = new J.SwingTwistConstraintSettings(); s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
      s.mPosition1 = pt(ra, j.a); s.mPosition2 = pt(rb, j.b);
      s.mTwistAxis1 = down(); s.mTwistAxis2 = down(); s.mPlaneAxis1 = right(); s.mPlaneAxis2 = right();
      s.mNormalHalfConeAngle = s.mPlaneHalfConeAngle = j.cone!;
      s.mTwistMinAngle = -j.twist!; s.mTwistMaxAngle = j.twist!;
      s.mMaxFrictionTorque = j.b === 'chest' ? 12 : 3;
      c = s.Create(ra.body, rb.body); J.destroy(s);
    } else {
      const s = new J.HingeConstraintSettings(); s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
      s.mPoint1 = pt(ra, j.a); s.mPoint2 = pt(rb, j.b);
      s.mHingeAxis1 = right(); s.mHingeAxis2 = right(); s.mNormalAxis1 = down(); s.mNormalAxis2 = down();
      // Elbows close forward, knees close backward.
      s.mLimitsMin = j.kind === 'elbow' ? -0.05 : -2.6; s.mLimitsMax = j.kind === 'elbow' ? 2.6 : 0.05;
      s.mMaxFrictionTorque = 2;
      c = s.Create(ra.body, rb.body); J.destroy(s);
    }
    this.ctx.system.AddConstraint(c); this.joints.push({ def, a: ra, b: rb, c });
  }
  private unlink(j: Joint) { this.ctx.system.RemoveConstraint(j.c); this.joints.splice(this.joints.indexOf(j), 1); }

  /**
   * Cut one body along a plane in its own frame. The side nearer the chest stays; whatever hangs from
   * the other side comes away as a new piece. A sliver at a joint goes with its neighbour instead.
   */
  split(r: Rigid, at: Vector3, normal: Vector3): Split | null {
    const n = normal.clone().normalize(); let d = at.dot(n);
    const part = r.part!, o = PARTS[part].pos, anchor = (def: number) => { const a = JOINTS[def].at; return sc1.set(a[0] - o[0], a[1] - o[1], a[2] - o[2]); };
    const mine = this.joints.filter((j) => j.a === r || j.b === r), root = mine.find((j) => JOINTS[j.def][j.a === r ? 'b' : 'a'] === TOWARD[part]?.part) ?? (part === 'chest' ? mine.find((j) => JOINTS[j.def].b === 'head') : undefined);
    const vol = (away: boolean) => { let v = 0; for (const h of r.hulls) { const c = clipHull(h, n, d, away); if (c.length >= 4) { const s = hullShape(c).Create(); if (!s.HasError()) v += s.Get().GetVolume(); } } return v; };
    let va = vol(true), vs = vol(false);
    // The side with the joint toward the chest stays; a loose piece keeps its bigger half.
    if (root ? anchor(root.def).dot(n) > d : va > vs) { n.negate(); d = -d; [va, vs] = [vs, va]; }
    const total = va + vs; if (total <= 0) return null;
    const goes = mine.filter((j) => j !== root && anchor(j.def).dot(n) > d);
    let away: Rigid, made: Rigid | null = null; const from = r.chunk;
    if (root && vs < total * 0.1) { this.unlink(root); away = r; r.keep.push({ n: n.clone().negate(), d: -d }); }
    else if (va < total * 0.1 && goes.length) {
      // Only a rim of this part is taken: cut the joint and leave this body whole.
      const j = goes[0]; away = j.a === r ? j.b : j.a; this.unlink(j); for (const k of goes.slice(1)) this.unlink(k); r.keep.push({ n: n.clone(), d });
    } else {
      if (va < 1.2e-5) return null;
      const ha = r.hulls.map((h) => clipHull(h, n, d, true)).filter((h) => h.length >= 4), hs = r.hulls.map((h) => clipHull(h, n, d, false)).filter((h) => h.length >= 4), sa = lumps(ha), ss = lumps(hs);
      if (!sa || !ss) return null;
      const m = r.mass, ma = Math.max(0.12, (m * va) / total), ms = Math.max(0.3, (m * vs) / total); r.read();
      const f = new Rigid(makeBody(this.ctx, sa, r.p, r.q, Layer.RAGDOLL, ma, this.group, PART_NAMES.indexOf(part), 0.6, 0, this.ctx.limpFilter), ma);
      f.part = part; f.hulls = ha; f.keep = [...r.keep.map((k) => ({ n: k.n.clone(), d: k.d })), { n: n.clone().negate(), d: -d }];
      const v = r.velAt(f.com, new Vector3()); f.v.copy(v); f.w.copy(r.w); f.writeVel();
      const oldCom = r.comL.clone(); r.hulls = hs; r.keep.push({ n: n.clone(), d });
      this.ctx.bi.SetShape(r.body.GetID(), ss, true, J.EActivation_Activate); r.body.GetMotionProperties().ScaleToMass(ms); r.refresh();
      // Joints were anchored from the old centre of mass; hang them again from the new ones.
      void oldCom;
      for (const j of mine) { const { def, a, b } = j, g = goes.includes(j); this.unlink(j); this.link(def, a === r ? (g ? f : r) : a, b === r ? (g ? f : r) : b); }
      this.list.push(f); made = f; away = f;
    }
    // Everything still reachable from the new half belongs to a new piece.
    const chunk = this.chunks++, seen = new Set<Rigid>([away]), queue = [away], lost: PartName[] = [], moved: PartName[] = [];
    for (let k = queue.pop(); k; k = queue.pop()) for (const j of this.joints) { const t = j.a === k ? j.b : j.b === k ? j.a : null; if (t && !seen.has(t)) { seen.add(t); queue.push(t); } }
    const group = this.ctx.nextGroup++;
    for (const k of seen) {
      if (k.chunk === 0 && this.parts[k.part!] === k) lost.push(k.part!);
      if (k !== made) moved.push(k.part!);
      k.chunk = chunk; this.ctx.bi.SetObjectLayer(k.body.GetID(), Layer.RAGDOLL);
      const g = k.body.GetCollisionGroup(); g.SetGroupFilter(this.ctx.limpFilter); g.SetGroupID(group);
    }
    this.main = this.list.filter((k) => k.chunk === 0);
    return { stay: r, away, chunk, from, lost, moved, made, n };
  }
  /** Switch between an upright, self-supporting body and a loose one that collides with the ground. */
  setLimp(limp: boolean) {
    if (limp === this.limp) return;
    this.limp = limp; this.loosen(limp);
    for (const r of this.list) {
      if (r.chunk !== 0) continue;
      this.ctx.bi.SetObjectLayer(r.body.GetID(), limp ? Layer.RAGDOLL : PARTS[r.part!].layer);
      r.body.GetCollisionGroup().SetGroupFilter(limp ? this.ctx.limpFilter : this.ctx.aliveFilter);
    }
  }
  /** Living joints are stiff enough to hold themselves; a dead arm drops. */
  private loosen(limp: boolean) { for (const j of this.joints) { const d = JOINTS[j.def]; if (d.kind === 'ball') { if (d.b !== 'chest') J.castObject(j.c, J.SwingTwistConstraint).SetMaxFrictionTorque(limp ? 0.6 : 3); } else J.castObject(j.c, J.HingeConstraint).SetMaxFrictionTorque(limp ? 0.35 : 2); } }
  /** A helmet has gone: let blades reach the skin again. */
  reshape(part: PartName, pieces: string[]) {
    const r = this.parts[part]; if (r.keep.length) return;
    r.hulls = partHulls(part, pieces); const s = lumps(r.hulls); if (!s) return;
    const m = r.mass; this.ctx.bi.SetShape(r.body.GetID(), s, true, J.EActivation_Activate); r.body.GetMotionProperties().ScaleToMass(m); r.refresh();
    for (const j of this.joints.filter((k) => k.a === r || k.b === r)) { const { def, a, b } = j; this.unlink(j); this.link(def, a, b); }
  }
}
const sc1 = new Vector3();

const ring = (r: number, y: number, z = 0, n = 8) => Array.from({ length: n }, (_, i) => new Vector3(Math.cos((i / n) * 6.2832) * r, y, z + Math.sin((i / n) * 6.2832) * r));
/** Outline of a part with whatever armour lies over it. */
function partHulls(name: PartName, pieces: string[]): Vector3[][] {
  const pts = (ANATOMY.hulls[name] ?? []).map((p) => new Vector3(...p));
  for (const id of pieces) for (const p of ANATOMY.shells[id]?.[name] ?? []) pts.push(new Vector3(...p));
  const out = [pts];
  if (name === 'head') out.push([...ring(0.063, 1.415 - DIM.headY, 0.022), ...ring(0.060, 1.565 - DIM.headY, 0.012)]);
  if (name.startsWith('foreArm')) { const y = -DIM.foreArm / 2; out.push([...ring(0.036, y + 0.045, 0, 6), ...ring(0.047, y, 0, 6), ...ring(0.036, y - 0.045, 0, 6)]); }
  return out;
}

export class Weapon extends Rigid {
  readonly stats;
  holder = -1;
  /** The body whose hand is on the grip: a severed hand can keep hold without anyone wielding it. */
  hand: Rigid | null = null;
  /** Who last let go of it, and when it was thrown. */
  thrower = -1; flying = 0;
  /** Buried in someone: the constraint holding it there. */
  private stuck: JoltNS.Constraint | null = null; stuckIn: Rigid | null = null;
  private grip: JoltNS.Constraint | null = null;
  /** What a shield can still take, in joules. */
  boards: number; snapped = false; get broken() { return this.snapped || (!!this.def.shield && this.boards <= 0); }
  constructor(private ctx: PhysCtx, readonly def: WeaponDef, readonly looseGroup: number, p: Vector3, q: Quaternion) {
    const cs = new J.StaticCompoundShapeSettings();
    const id = new J.Quat(0, 0, 0, 1);
    const flat = new J.Quat(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
    for (const pc of def.pieces) cs.AddShapeShapeSettings(new J.Vec3(pc.x ?? 0, pc.y, pc.z ?? 0), pc.kind === 'disc' ? flat : id, pieceShape(pc), 0);
    const st = weaponStats(def), res = cs.Create(); if (res.HasError()) throw new Error(res.GetError().c_str());
    super(makeBody(ctx, res.Get(), p, q, Layer.DEBRIS, st.mass, looseGroup, WEAPON_SUBGROUP, 0.35, 0.18), st.mass); this.doze(true);
    this.body.SetUseManifoldReduction(true);
    this.stats = st; this.boards = def.shield?.boards ?? 0;
  }
  attach(holder: number, group: number, fore: Rigid) {
    this.free(); this.holder = holder; this.flying = 0; this.doze(false); this.ctx.bi.ActivateBody(this.body.GetID());
    const g = this.body.GetCollisionGroup(); g.SetGroupID(group);
    this.ctx.bi.SetObjectLayer(this.body.GetID(), Layer.WEAPON);
    this.hold(fore);
  }
  private hold(fore: Rigid) {
    if (this.grip) this.ctx.system.RemoveConstraint(this.grip);
    const s = new J.PointConstraintSettings();
    s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
    s.mPoint1 = new J.RVec3(-fore.comL.x, -DIM.foreArm / 2 - fore.comL.y, -fore.comL.z);
    s.mPoint2 = new J.RVec3(-this.comL.x, -this.comL.y, -this.comL.z);
    this.grip = s.Create(fore.body, this.body);
    this.ctx.system.AddConstraint(this.grip); this.hand = fore;
    J.destroy(s);
  }
  /** The forearm holding this was cut: the grip goes with whichever half has the fingers. */
  regrip(s: Split) {
    if (!this.hand || (this.hand !== s.stay && this.hand !== s.away)) return;
    const tip = sc1.set(0, -DIM.foreArm / 2, 0), gone = (r: Rigid) => r.keep.some((k) => tip.dot(k.n) > k.d);
    const r = s.made ? (gone(s.stay) ? s.away : s.stay) : this.hand;
    this.hold(r);
    if (r.chunk !== 0) { this.holder = -1; this.ctx.bi.SetObjectLayer(this.body.GetID(), Layer.DEBRIS); this.body.GetCollisionGroup().SetGroupID(r.body.GetCollisionGroup().GetGroupID()); }
  }
  release() {
    this.doze(true); if (this.grip) { this.ctx.system.RemoveConstraint(this.grip); this.grip = null; }
    this.hand = null; this.holder = -1;
    this.body.GetCollisionGroup().SetGroupID(this.looseGroup);
    this.ctx.bi.SetObjectLayer(this.body.GetID(), Layer.DEBRIS);
  }
  /** Leave the weapon standing in whatever it struck. */
  lodge(r: Rigid) {
    this.free(); const s = new J.FixedConstraintSettings(); s.mAutoDetectPoint = true;
    this.stuck = s.Create(r.body, this.body); this.ctx.system.AddConstraint(this.stuck); this.stuckIn = r; J.destroy(s);
    this.body.GetCollisionGroup().SetGroupID(r.body.GetCollisionGroup().GetGroupID());
  }
  free() { if (this.stuck) { this.ctx.system.RemoveConstraint(this.stuck); this.stuck = null; this.stuckIn = null; this.body.GetCollisionGroup().SetGroupID(this.looseGroup); } }
  /** Out of the world altogether. */
  remove() { this.release(); this.free(); this.ctx.bi.RemoveBody(this.body.GetID()); this.ctx.bi.DestroyBody(this.body.GetID()); this.lose(); }
  place(p: Vector3, q: Quaternion, v: Vector3) {
    const jq = new J.Quat(q.x, q.y, q.z, q.w);
    this.ctx.bi.SetPositionAndRotation(this.body.GetID(), jr(p), jq, J.EActivation_Activate);
    J.destroy(jq);
    this.body.SetLinearVelocity(jv(v)); this.body.SetAngularVelocity(jv2(new Vector3()));
    this.read(); this.save();
  }
}

function pieceShape(p: Piece): JoltNS.ShapeSettings {
  const [a, b, c] = p.half;
  let s: JoltNS.ConvexShapeSettings, vol: number;
  if (p.kind === 'box') { s = new J.BoxShapeSettings(new J.Vec3(a, b, c), 0.004); vol = 8 * a * b * c; }
  else if (p.kind === 'cylinder' || p.kind === 'disc') { s = new J.CylinderShapeSettings(b, a, 0.005); vol = Math.PI * a * a * 2 * b; }
  else { s = new J.SphereShapeSettings(a); vol = (4 / 3) * Math.PI * a ** 3; }
  s.mDensity = p.mass / vol;
  return s;
}

// ---- Two-bone inverse kinematics -------------------------------------------------
const kDir = new Vector3(), kB = new Vector3(), kM = new Vector3(), kX = new Vector3(), kY = new Vector3(), kZ = new Vector3(), kMat = new Matrix4();

function basis(x: Vector3, y: Vector3, out: Quaternion) {
  kZ.crossVectors(x, y);
  return out.setFromRotationMatrix(kMat.makeBasis(x, y, kZ));
}

/** Solve shoulder-elbow-hand or hip-knee-ankle. `bend` is the direction the middle joint should point. */
export function twoBone(p: Vector3, d: Vector3, a: number, b: number, bend: Vector3, knee: boolean, qUpper: Quaternion, qLower: Quaternion) {
  kDir.copy(d).sub(p);
  const len = Math.min(Math.max(kDir.length(), Math.abs(a - b) + 0.02), (a + b) * 0.998);
  kDir.normalize();
  kB.copy(bend).addScaledVector(kDir, -bend.dot(kDir));
  if (kB.lengthSq() < 1e-6) kB.set(kDir.y, kDir.z, kDir.x).addScaledVector(kDir, -(kDir.y * kDir.x + kDir.z * kDir.y + kDir.x * kDir.z));
  kB.normalize();
  const x = (a * a - b * b + len * len) / (2 * len), h = Math.sqrt(Math.max(0, a * a - x * x));
  kM.copy(kDir).multiplyScalar(x).addScaledVector(kB, h); // relative to p
  if (knee) kX.crossVectors(kDir, kB); else kX.crossVectors(kB, kDir);
  kY.copy(kM).multiplyScalar(-1 / a);
  basis(kX, kY, qUpper);
  kY.copy(kDir).multiplyScalar(-len).add(kM).normalize();
  basis(kX, kY, qLower);
}
export { basis };
