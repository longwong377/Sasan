// Physical bodies: the human ragdoll, held weapons, and small helpers over Jolt.
// Bone convention: local +Y points toward the torso end of the bone (up, when standing),
// local X is the hinge axis for elbows and knees. A fighter faces local -Z; right is +X.
import { Quaternion, Vector3, Matrix4 } from 'three';
import { J } from './jolt';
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

interface PartDef {
  half: [number, number, number]; // box half extents, or [r, halfCyl, r] for capsules
  capsule: boolean; mass: number; pos: [number, number, number]; layer: number;
}

const D = DIM;
const arm = (s: number): [PartDef, PartDef] => [
  { capsule: true, half: [0.048, 0.1, 0.048], mass: 2.2, pos: [s * D.shoulderX, D.shoulderY - D.upperArm / 2, 0], layer: Layer.LIMB },
  { capsule: true, half: [0.04, 0.115, 0.04], mass: 1.7, pos: [s * D.shoulderX, D.shoulderY - D.upperArm - D.foreArm / 2, 0], layer: Layer.LIMB },
];
const leg = (s: number): [PartDef, PartDef, PartDef] => [
  { capsule: true, half: [0.07, 0.145, 0.07], mass: 8, pos: [s * D.hipX, D.hipY - D.thigh / 2, 0], layer: Layer.LEG },
  { capsule: true, half: [0.05, 0.155, 0.05], mass: 3.5, pos: [s * D.hipX, D.hipY - D.thigh - D.shin / 2, 0], layer: Layer.LEG },
  { capsule: false, half: [0.045, 0.035, 0.12], mass: 1, pos: [s * D.hipX, 0.04, -0.06], layer: Layer.LEG },
];
const [uaR, faR] = arm(1), [uaL, faL] = arm(-1);
const [thR, shR, ftR] = leg(1), [thL, shL, ftL] = leg(-1);

export const PARTS: Record<PartName, PartDef> = {
  pelvis: { capsule: false, half: [0.155, 0.1, 0.1], mass: 11, pos: [0, D.pelvisY, 0], layer: Layer.TORSO },
  chest: { capsule: false, half: [0.17, 0.19, 0.11], mass: 26, pos: [0, D.chestY, 0], layer: Layer.TORSO },
  head: { capsule: true, half: [0.09, 0.035, 0.09], mass: 5, pos: [0, D.headY, 0], layer: Layer.LIMB },
  upperArmR: uaR, foreArmR: faR, upperArmL: uaL, foreArmL: faL,
  thighR: thR, shinR: shR, footR: ftR, thighL: thL, shinL: shL, footL: ftL,
};
export const PART_NAMES = Object.keys(PARTS) as PartName[];
export const WEAPON_SUBGROUP = PART_NAMES.length;

const JOINTS: { a: PartName; b: PartName; at: [number, number, number]; kind: 'ball' | 'elbow' | 'knee'; cone?: number; twist?: number }[] = [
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
  private readonly invI = new Vector3();
  private readonly iq = new Quaternion();
  constructor(readonly body: JBody, readonly mass: number) {
    this.ptr = J.getPointer(body);
    const mp = body.GetMotionProperties();
    const d = mp.GetInverseInertiaDiagonal();
    this.invI.set(d.GetX(), d.GetY(), d.GetZ());
    const r = mp.GetInertiaRotation();
    this.iq.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
    this.read();
    this.save();
  }
  save() { this.prevP.copy(this.p); this.prevQ.copy(this.q); }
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

export interface PhysCtx {
  system: JoltNS.PhysicsSystem; bi: JoltNS.BodyInterface;
  aliveFilter: JoltNS.GroupFilterTable; limpFilter: JoltNS.GroupFilterTable;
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
  off(idx('upperArmR'), idx('head')); off(idx('upperArmL'), idx('head'));
  for (let i = 0; i < n - 1; i++) off(i, n - 1);
  return { alive, limp };
}

function makeBody(ctx: PhysCtx, shape: JoltNS.ShapeSettings, p: Vector3, q: Quaternion, layer: number, mass: number,
  group: number, sub: number, friction: number, restitution: number): JBody {
  const res = shape.Create();
  if (res.HasError()) throw new Error(res.GetError().c_str());
  const jq = new J.Quat(q.x, q.y, q.z, q.w);
  const s = new J.BodyCreationSettings(res.Get(), jr(p), jq, J.EMotionType_Dynamic, layer);
  s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia;
  s.mMassPropertiesOverride.mMass = mass;
  s.mFriction = friction; s.mRestitution = restitution;
  s.mLinearDamping = 0.02; s.mAngularDamping = 0.05;
  s.mMaxAngularVelocity = 60; s.mAllowSleeping = false;
  s.mCollisionGroup.SetGroupFilter(ctx.aliveFilter);
  s.mCollisionGroup.SetGroupID(group); s.mCollisionGroup.SetSubGroupID(sub);
  const body = ctx.bi.CreateBody(s);
  ctx.bi.AddBody(body.GetID(), J.EActivation_Activate);
  J.destroy(s); J.destroy(jq);
  return body;
}

export function yawQuat(yaw: number, out = new Quaternion()) {
  return out.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
}

export class Rig {
  readonly parts = {} as Record<PartName, Rigid>;
  readonly list: Rigid[] = [];
  limp = false;
  constructor(private ctx: PhysCtx, readonly group: number, x: number, z: number, yaw: number) {
    const q = yawQuat(yaw), base = new Vector3(x, 0, z);
    const toWorld = (a: [number, number, number]) => new Vector3(...a).applyQuaternion(q).add(base);
    PART_NAMES.forEach((name, i) => {
      const d = PARTS[name];
      const shape = d.capsule ? new J.CapsuleShapeSettings(d.half[1], d.half[0])
        : new J.BoxShapeSettings(new J.Vec3(...d.half), 0.02);
      const r = new Rigid(makeBody(ctx, shape, toWorld(d.pos), q, d.layer, d.mass, group, i, 0.6, 0), d.mass);
      this.parts[name] = r; this.list.push(r);
    });
    const ax = (v: [number, number, number]) => { const t = new Vector3(...v).applyQuaternion(q); return new J.Vec3(t.x, t.y, t.z); };
    for (const j of JOINTS) {
      const at = toWorld(j.at), a = this.parts[j.a].body, b = this.parts[j.b].body;
      let c;
      if (j.kind === 'ball') {
        const s = new J.SwingTwistConstraintSettings();
        s.mPosition1 = s.mPosition2 = new J.RVec3(at.x, at.y, at.z);
        s.mTwistAxis1 = s.mTwistAxis2 = ax([0, -1, 0]);
        s.mPlaneAxis1 = s.mPlaneAxis2 = ax([1, 0, 0]);
        s.mNormalHalfConeAngle = s.mPlaneHalfConeAngle = j.cone!;
        s.mTwistMinAngle = -j.twist!; s.mTwistMaxAngle = j.twist!;
        s.mMaxFrictionTorque = j.b === 'chest' ? 12 : 3;
        c = s.Create(a, b); J.destroy(s);
      } else {
        const s = new J.HingeConstraintSettings();
        s.mPoint1 = s.mPoint2 = new J.RVec3(at.x, at.y, at.z);
        s.mHingeAxis1 = s.mHingeAxis2 = ax([1, 0, 0]);
        s.mNormalAxis1 = s.mNormalAxis2 = ax([0, -1, 0]);
        // Elbows close forward, knees close backward.
        s.mLimitsMin = j.kind === 'elbow' ? -0.05 : -2.6; s.mLimitsMax = j.kind === 'elbow' ? 2.6 : 0.05;
        s.mMaxFrictionTorque = 2;
        c = s.Create(a, b); J.destroy(s);
      }
      ctx.system.AddConstraint(c);
    }
  }
  /** Switch between an upright, self-supporting body and a loose one that collides with the ground. */
  setLimp(limp: boolean) {
    if (limp === this.limp) return;
    this.limp = limp;
    PART_NAMES.forEach((n) => {
      const b = this.parts[n].body;
      this.ctx.bi.SetObjectLayer(b.GetID(), limp ? Layer.RAGDOLL : PARTS[n].layer);
      b.GetCollisionGroup().SetGroupFilter(limp ? this.ctx.limpFilter : this.ctx.aliveFilter);
    });
  }
}

export class Weapon extends Rigid {
  readonly stats;
  holder = -1;
  private grip: JoltNS.Constraint | null = null;
  constructor(private ctx: PhysCtx, readonly def: WeaponDef, readonly looseGroup: number, p: Vector3, q: Quaternion) {
    const cs = new J.StaticCompoundShapeSettings();
    const id = new J.Quat(0, 0, 0, 1);
    for (const pc of def.pieces) cs.AddShapeShapeSettings(new J.Vec3(0, pc.y, 0), id, pieceShape(pc), 0);
    const st = weaponStats(def);
    super(makeBody(ctx, cs, p, q, Layer.DEBRIS, st.mass, looseGroup, WEAPON_SUBGROUP, 0.35, 0.18), st.mass);
    this.body.SetUseManifoldReduction(true);
    this.stats = st;
  }
  attach(holder: number, group: number, fore: Rigid) {
    this.holder = holder;
    const g = this.body.GetCollisionGroup(); g.SetGroupID(group);
    this.ctx.bi.SetObjectLayer(this.body.GetID(), Layer.WEAPON);
    const s = new J.PointConstraintSettings();
    s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
    s.mPoint1 = new J.RVec3(0, -DIM.foreArm / 2, 0);
    const c = new Vector3().copy(this.com).sub(this.p).applyQuaternion(this.q.clone().conjugate());
    s.mPoint2 = new J.RVec3(-c.x, -c.y, -c.z);
    this.grip = s.Create(fore.body, this.body);
    this.ctx.system.AddConstraint(this.grip);
    J.destroy(s);
  }
  release() {
    if (this.grip) { this.ctx.system.RemoveConstraint(this.grip); this.grip = null; }
    this.holder = -1;
    this.body.GetCollisionGroup().SetGroupID(this.looseGroup);
    this.ctx.bi.SetObjectLayer(this.body.GetID(), Layer.DEBRIS);
  }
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
  else if (p.kind === 'cylinder') { s = new J.CylinderShapeSettings(b, a, 0.005); vol = Math.PI * a * a * 2 * b; }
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
