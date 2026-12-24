// A fighter as seen: skin, clothes and armour hung on the physical skeleton.
import * as THREE from 'three/webgpu';
import { DIM, PART_NAMES, type PartName, type Rigid } from '../sim/rig';
import type { Fighter } from '../sim/fighter';
import { geometry, pack, shape, type MeshInfo, type Shape } from './assets';
import { hardMaterial, shellMaterial, skinMaterial, Stain, type ShellLook } from './materials';
import type { Kit } from './kits';

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const FINGERS = ['index', 'middle', 'ring', 'little'] as const;
type Xf = { p: THREE.Vector3; q: THREE.Quaternion };
export type Provider = (n: PartName) => Xf | null;

interface Bind { names: string[]; inv: THREE.Matrix4[]; at: Record<string, THREE.Vector3>; rot: Record<string, THREE.Quaternion> }
let bind: Bind;
const shapes = new Map<string, Shape>(), geos = new Map<string, THREE.BufferGeometry>();

/** Loads the body and every piece the given kits need. */
export async function loadFigures(kits: Kit[]) {
  const man = await pack('man');
  if (!bind) {
    const names: string[] = man.meta.bones, inv: THREE.Matrix4[] = [], at: Bind['at'] = {}, rot: Bind['rot'] = {};
    (man.meta.bind as [number[], number[][]][]).forEach(([c, R], i) => {
      const m = new M4().set(R[0][0], R[0][1], R[0][2], c[0], R[1][0], R[1][1], R[1][2], c[1], R[2][0], R[2][1], R[2][2], c[2], 0, 0, 0, 1);
      inv.push(m.clone().invert()); at[names[i]] = new V(...c); rot[names[i]] = new Q().setFromRotationMatrix(m);
    });
    bind = { names, inv, at, rot };
    shapes.set('man', shape(man, man.meta.body as MeshInfo));
  }
  const need = new Set(kits.flatMap((k) => k.pieces.map((p) => p.id)));
  await Promise.all([...need].map(async (id) => { if (!shapes.has(id)) { const p = await pack('g_' + id); shapes.set(id, shape(p, p.meta.mesh as MeshInfo)); } }));
}
export const shapeOf = (id: string) => shapes.get(id)!;
const geo = (id: string) => { let g = geos.get(id); if (!g) { g = geometry(shapes.get(id)!); geos.set(id, g); } return g; };

const t1 = new V(), t2 = new V(), t3 = new V(), a1 = new V(), a2 = new V(), a3 = new V(), q1 = new Q(), q2 = new Q(), q3 = new Q(), q4 = new Q(), mm = new M4(), ONE = new V(1, 1, 1), Yv = new V(0, 1, 0), Zv = new V(0, 0, 1);
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Bone matrices for one connected piece of a body. */
export class Skeleton {
  readonly bones: THREE.Bone[];
  readonly skel: THREE.Skeleton;
  private ix: Record<string, number> = {};
  /** How tightly each hand is closed, 0..1. */
  grip = [1, 0.35];
  readonly skirt: { v: THREE.Vector3; p: THREE.Vector3 }[] = [];
  constructor() {
    this.bones = bind.names.map((n, i) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; this.ix[n] = i; return b; });
    this.skel = new THREE.Skeleton(this.bones, bind.inv);
    for (let i = 0; i < 8; i++) this.skirt.push({ v: new V(), p: new V(0, -9, 0) });
  }
  private put(n: string, p: THREE.Vector3, q: THREE.Quaternion) { this.bones[this.ix[n]].matrixWorld.compose(p, q, ONE); }
  /** hand(right): rotation wanted by whatever that hand is holding, or null. */
  solve(get: Provider, hand: (right: boolean, fore: Xf, out: THREE.Quaternion) => boolean, dt: number) {
    const x: Partial<Record<PartName, Xf>> = {};
    let any: Xf | null = null;
    for (const n of PART_NAMES) { const g = get(n); if (g) { x[n] = g; any ??= g; this.put(n, g.p, g.q); } }
    if (!any) return;
    const half = (n: string, a: PartName, la: [number, number, number], b: PartName, lb: [number, number, number], k = 0.5) => {
      const A = x[a], B = x[b];
      if (A && B) {
        t1.set(...la).applyQuaternion(A.q).add(A.p); t2.set(...lb).applyQuaternion(B.q).add(B.p); q1.copy(A.q).slerp(B.q, k); this.put(n, t1.lerp(t2, 0.5), q1);
      } else if (A) { t1.set(...la).applyQuaternion(A.q).add(A.p); this.put(n, t1, A.q); } else if (B) { t2.set(...lb).applyQuaternion(B.q).add(B.p); this.put(n, t2, B.q); }
    };
    half('waist', 'pelvis', [0, DIM.spineY - DIM.pelvisY, 0], 'chest', [0, DIM.spineY - DIM.chestY, 0]);
    half('neck', 'chest', [0, DIM.neckY - DIM.chestY, 0], 'head', [0, DIM.neckY - DIM.headY, 0]);
    for (const s of [1, -1]) {
      const S = s > 0 ? 'R' : 'L', ua = ('upperArm' + S) as PartName, fa = ('foreArm' + S) as PartName, th = ('thigh' + S) as PartName, sh = ('shin' + S) as PartName;
      half('shoulder' + S, 'chest', [s * DIM.shoulderX, DIM.shoulderY - DIM.chestY, 0], ua, [0, DIM.upperArm / 2, 0]);
      half('elbow' + S, ua, [0, -DIM.upperArm / 2, 0], fa, [0, DIM.foreArm / 2, 0]);
      half('hip' + S, 'pelvis', [s * DIM.hipX, DIM.hipY - DIM.pelvisY, 0], th, [0, DIM.thigh / 2, 0]);
      half('knee' + S, th, [0, -DIM.thigh / 2, 0], sh, [0, DIM.shin / 2, 0]);
      const F = x[fa]; if (F) this.arm(s, S, F, hand);
    }
    if (x.pelvis) this.hang(x, dt);
  }
  private arm(s: number, S: string, F: Xf, hand: (right: boolean, fore: Xf, out: THREE.Quaternion) => boolean) {
    // Hand: as the held thing wants it, within what a wrist can do; the forearm shares the twist.
    q2.copy(F.q);
    const holds = hand(s > 0, F, q3);
    if (holds) {
      q1.copy(F.q).conjugate().multiply(q3); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
      const tw = 2 * Math.atan2(q1.y, q1.w); q2.setFromAxisAngle(Yv, tw); q4.copy(q1).multiply(q2.conjugate()); // q1 = swing * twist
      const ang = 2 * Math.acos(Math.min(1, Math.abs(q4.w))), most = 1.05; if (ang > most) { q2.identity(); q4.copy(q2.slerp(q4, most / ang)); }
      q2.copy(F.q).multiply(q4).multiply(q1.setFromAxisAngle(Yv, tw)); q3.copy(F.q).multiply(q1.setFromAxisAngle(Yv, tw * 0.5));
    } else { q2.copy(F.q); q3.copy(F.q); }
    t1.set(0, DIM.foreArm / 2 - 0.16, 0).applyQuaternion(F.q).add(F.p); this.put('twist' + S, t1, q3);
    // The fist closes around the grip point at the end of the forearm.
    t1.set(0, -DIM.foreArm / 2, 0).applyQuaternion(F.q).add(F.p); t2.set(0, -0.065, 0).applyQuaternion(q2); t1.sub(t2); this.put('hand' + S, t1, q2);
    const g = this.grip[s > 0 ? 0 : 1], wrist = bind.at['hand' + S], R = bind.rot['hand' + S], inv = q4.copy(R).conjugate();
    const chain = (names: string[], bends: number[]) => {
      let p0 = a1.copy(t1), qn = q1.copy(q2), from = a2.copy(wrist);
      names.forEach((n, i) => {
        const at = bind.at[n + S]; a3.copy(at).sub(from).applyQuaternion(inv).applyQuaternion(qn).add(p0); p0.copy(a3); from.copy(at);
        qn.multiply(q3.setFromAxisAngle(Zv, -s * bends[i])); this.put(n + S, p0, qn);
      });
    };
    for (const f of FINGERS) chain([f + '0', f + '1', f + '2'], [-0.12 + 1.12 * g, -0.30 + 1.25 * g, -0.22 + 0.72 * g]);
    chain(['thumb0', 'thumb1'], [0.05 + 0.25 * g, 0.75 * g]);
  }
  /** Skirts of mail and cloth: eight weighted flaps that swing from the hips and rest on the legs. */
  private hang(x: Partial<Record<PartName, Xf>>, dt: number) {
    const P = x.pelvis!, L = 0.30, h = Math.min(dt, 1 / 30);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, f = this.skirt[i], b = bind.at['skirt' + i];
      const root = t1.copy(b); root.y -= DIM.pelvisY; root.applyQuaternion(P.q).add(P.p);
      const down = t2.set(Math.sin(a) * 0.16, -1, -Math.cos(a) * 0.16).normalize().applyQuaternion(P.q);
      if (f.p.y < -5 || f.p.distanceToSquared(root) > 1) { f.p.copy(root).addScaledVector(down, L); f.v.set(0, 0, 0); }
      f.v.y -= 9.8 * h * 1.4; f.v.multiplyScalar(Math.exp(-3.2 * h)); t3.copy(root).addScaledVector(down, L).sub(f.p); f.v.addScaledVector(t3, 14 * h);
      f.p.addScaledVector(f.v, h);
      // Keep outside both thighs.
      for (const n of ['thighR', 'thighL', 'shinR', 'shinL'] as PartName[]) {
        const T = x[n]; if (!T) continue;
        const l = n[0] === 't' ? DIM.thigh : DIM.shin; a1.set(0, l / 2, 0).applyQuaternion(T.q).add(T.p); a2.set(0, -l / 2, 0).applyQuaternion(T.q).add(T.p).sub(a1);
        const u = Math.min(1, Math.max(0, a3.copy(f.p).sub(a1).dot(a2) / a2.lengthSq())); a1.addScaledVector(a2, u); a3.copy(f.p).sub(a1); const d = a3.length(), r = n[0] === 't' ? 0.125 : 0.10;
        if (d < r && d > 1e-4) { a3.multiplyScalar((r - d) / d); f.p.add(a3); f.v.addScaledVector(a3, 0.35 / Math.max(h, 1e-3) * 0.25); }
      }
      t3.copy(f.p).sub(root); const l = t3.length() || 1; t3.multiplyScalar(1 / l); f.p.copy(root).addScaledVector(t3, L);
      const rad = f.v.dot(t3); f.v.addScaledVector(t3, -rad);
      q1.setFromUnitVectors(down, t3).multiply(P.q); this.put('skirt' + i, root, q1);
    }
  }
}

export interface Layer { id: string; mesh: THREE.SkinnedMesh }
export class Figure {
  readonly group = new THREE.Group();
  readonly stain = new Stain();
  readonly body = new Skeleton();
  readonly layers: Layer[] = [];
  private mats: THREE.Material[] = [];
  constructor(readonly f: Fighter, readonly kit: Kit) {
    this.add('man', skinMaterial('man', this.stain, kit.skin));
    for (const p of kit.pieces) this.add(p.id, p.look ? shellMaterial('g_' + p.id, this.stain, p.look as ShellLook) : hardMaterial('g_' + p.id, this.stain, p.tint));
  }
  private add(id: string, mat: THREE.Material) {
    const m = new THREE.SkinnedMesh(geo(id), mat); m.bindMode = THREE.DetachedBindMode; m.bind(this.body.skel, new M4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false; this.mats.push(mat); this.layers.push({ id, mesh: m }); this.group.add(m);
  }
  private xf = Object.fromEntries(PART_NAMES.map((n) => [n, { p: new V(), q: new Q() }])) as Record<PartName, Xf>;
  private seen: Provider = (n) => this.xf[n];
  sync(alpha: number, dt: number) {
    const parts = this.f.rig.parts, lerp = (r: Rigid, o: Xf) => { o.p.lerpVectors(r.prevP, r.p, alpha); o.q.slerpQuaternions(r.prevQ, r.q, alpha); };
    for (const n of PART_NAMES) lerp(parts[n], this.xf[n]);
    const w = this.f.weapon; if (w) lerp(w, this.wx);
    this.body.solve(this.seen, this.hold, dt); this.stain.flush();
  }
  private wx: Xf = { p: new V(), q: new Q() };
  /** The weapon hand: thumb side toward the blade, knuckles in line with the edge. */
  private hold = (right: boolean, fore: Xf, out: THREE.Quaternion) => {
    if (!this.f.weapon || (this.f.side > 0) !== right) return false;
    const y = t3.set(1, 0, 0).applyQuaternion(this.wx.q), z = a3.set(0, -1, 0).applyQuaternion(this.wx.q); // hand z = away from the blade
    if (y.dot(t2.set(0, 1, 0).applyQuaternion(fore.q)) < 0) y.negate();
    out.setFromRotationMatrix(mm.makeBasis(a2.crossVectors(y, z), y, z)); return true;
  };
  dispose() { for (const m of this.mats) m.dispose(); this.stain.map.dispose(); }
}
export { smooth };
