// A fighter as seen: skin, clothes and armour hung on the physical skeleton.
import * as THREE from 'three/webgpu';
import { DIM, JOINTS, PARTS, PART_NAMES, twoBone, type PartName, type Rigid } from '../sim/rig';
import { ANATOMY, regionOf, type RegionName } from '../sim/anatomy';
import type { Fighter } from '../sim/fighter';
import type { SimEvent, Vec } from '../sim/types';
import { geometry, pack, shape, type MeshInfo, type Shape } from './assets';
import { uniform } from 'three/tsl';
import { Aside } from './aside';
import { clearView, capMaterial, hardMaterial, shellMaterial, hairMaterial, insideMaterial, skinMaterial, Stain, type ShellLook } from './materials';
import { boneParts, capFor, divide, type Plane } from './cut';
import { loadFlesh } from './flesh';
import { Face, mould, pose, reveal, type Nature } from './faces';
import type { Kit } from './kits';
import { HEM, HIP, LONG, Net, STUFFS, Sheet, bow, clasps, cloakCut, hemRest, ribbonCut, sling, tie, type Stuff } from './drape';

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const FINGERS = ['index', 'middle', 'ring', 'little'] as const;
type Xf = { p: THREE.Vector3; q: THREE.Quaternion };
export type Provider = (n: PartName) => Xf | null;

interface Bind { names: string[]; inv: THREE.Matrix4[]; at: Record<string, THREE.Vector3>; rot: Record<string, THREE.Quaternion> }
let bind: Bind;
const shapes = new Map<string, Shape>(), geos = new Map<string, THREE.BufferGeometry>();
let sewn = 0; let owners: [PartName, number][][] = [], limbs: { a: THREE.Vector3; d: THREE.Vector3; l: number }[] = [], faces = 1;

/** Loads the body and every piece the given kits need. */
export async function loadFigures(kits: Kit[]) {
  const man = await pack('man');
  if (!bind) {
    const names: string[] = [...man.meta.bones], inv: THREE.Matrix4[] = [], at: Bind['at'] = {}, rot: Bind['rot'] = {};
    (man.meta.bind as [number[], number[][]][]).forEach(([c, R], i) => {
      const m = new M4().set(R[0][0], R[0][1], R[0][2], c[0], R[1][0], R[1][1], R[1][2], c[1], R[2][0], R[2][1], R[2][2], c[2], 0, 0, 0, 1);
      inv.push(m.clone().invert()); at[names[i]] = new V(...c); rot[names[i]] = new Q().setFromRotationMatrix(m);
    });
    // After the bones of flesh come those of the cloth that hangs from the hips.
    const R = hemRest(); sewn = names.length; for (let i = 0; i < R.length / 3; i++) { const p = new V(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]); names.push('net' + i); at['net' + i] = p; rot['net' + i] = new Q(); inv.push(new M4().makeTranslation(-p.x, -p.y, -p.z)); }
    bind = { names, inv, at, rot }; owners = boneParts(names); loadFlesh();
    shapes.set('man', shape(man, man.meta.body as MeshInfo)); shapes.set('inside', shape(man, man.meta.inside as MeshInfo)); limbs = [];
    for (const S of ['R', 'L']) for (const [n, l] of [['upperArm', DIM.upperArm], ['foreArm', DIM.foreArm], ['thigh', DIM.thigh], ['shin', DIM.shin]] as const) { const d = new V(0, -1, 0).applyQuaternion(rot[n + S]); limbs.push({ a: at[n + S].clone().addScaledVector(d, -l / 2), d, l: n === 'foreArm' ? 0.245 : l }); }
  }
  const need = new Set([...CUTS, ...kits.flatMap((k) => k.pieces.map((p) => cutOf(k, p.id)))].filter((id) => id !== 'hair' && id !== 'beard'));
  await Promise.all([...need].map(async (id) => { if (!shapes.has(id)) { const p = await pack('g_' + id); const s = shape(p, p.meta.mesh as MeshInfo); if (s.joints && id === 'scabbard') sling(s.joints, s.weights!, sewn); else if (s.joints) tie(s.pos, s.joints, s.weights!, (b) => bind.names[b].startsWith('skirt'), sewn, id === 'gown' ? LONG : undefined); shapes.set(id, s); } }));
}
const STRANDS = ['hair', 'beard', 'brows', 'nape', 'whiskers'];
const CUTS = ['brows', 'nape', 'locks', 'crop', 'knot', 'bunch', 'plait', 'full', 'trim', 'royal', 'tache', 'long'];
/** A tunic with nothing over it is cut loose; under armour the close one is used, which the armour was fitted to. */
const OVER = ['mail', 'quilted', 'longcoat', 'cuirass'], cutOf = (k: Kit, id: string) => k.pieces.find((q) => q.id === id)?.cut ?? (id === 'tunic' && !k.pieces.some((q) => OVER.includes(q.id)) ? 'smock' : id);
export const shapeOf = (id: string) => shapes.get(id)!;
/** How far each layer draws in under another, so nothing pokes through. Baggy trousers go deep into boots but stay clear of the skin elsewhere. */
const TIGHT = ['boots', 'greaves'], TUCK: Record<string, number> = { man: 0.012, trousers: 0.004, tunic: 0.007, smock: 0.007, veil: 0.004, mail: 0.005, quilted: 0.006 };
const tuck = (id: string, over: string) => (id === 'man' && over === 'boots' ? 0.024 : id === 'trousers' ? (over === 'greaves' ? 0.036 : TIGHT.includes(over) ? 0.022 : 0.021) : TUCK[id] ?? 0);
/** Geometry of one layer as worn under the rest of a kit. */
function geo(id: string, over: string[]) {
  const key = `${id}<${over.join()}`; let g = geos.get(key); if (g) return g;
  const s = shapes.get(id)!; g = geometry(s); geos.set(key, g);
  /* the trousers are bloused over the top of the boot, so the boot draws in under them */ if (id === 'boots' && s.nrm) { const pos = s.pos.slice(); for (let i = 0; i < pos.length; i += 3) { const k = smooth(0.335, 0.385, pos[i + 1]) * 0.017; for (let c = 0; c < 3; c++) pos[i + c] -= s.nrm[i + c] * k; } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return g; }
  if (!TUCK[id] || !over.length || !s.joints) return g;
  const n = s.pos.length / 3, hid = new Float32Array(n), p = new V(), d = new V(), into = {} as Record<PartName, THREE.Matrix4>;
  for (const part of PART_NAMES) into[part] = ANATOMY.toRegion[part].clone().multiply(ANATOMY.toBind[part].clone().invert());
  for (let i = 0; i < n; i++) {
    let b = 0; for (let k = 1; k < 4; k++) if (s.weights![i * 4 + k] > s.weights![i * 4 + b]) b = k;
    const part = owners[s.joints[i * 4 + b]][0][0], reg: RegionName = regionOf(part), M = into[part]; p.fromArray(s.pos, i * 3).applyMatrix4(M); d.fromArray(s.nrm, i * 3).transformDirection(M);
    /* a foot in a boot is never seen */ if (id === 'man' && over.includes('boots') && part.startsWith('foot')) hid[i] = 0.024;
    for (let r = 0; r < 7; r++) { for (const o of over) { const k = tuck(id, o); if (k > hid[i] && ANATOMY.covered(o, reg, p.x, p.y, p.z) >= 0) hid[i] = k; } p.addScaledVector(d, 0.009); }
  }
  // A face is never pressed in by what hangs beside it or in front of the nose.
  if (id === 'man' && !over.includes('mask')) for (let i = 0; i < n; i++) { const y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2]; if (y > 1.535 && z < 0) hid[i] *= Math.max(smooth(1.684, 1.700, y), smooth(-0.030, 0, z)); }
  // Ease the change so the edge of a sleeve leaves no step. Points doubled at texture seams move together.
  const at = new Map<string, number>(), same = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(s.pos[i * 3] * 1e4)},${Math.round(s.pos[i * 3 + 1] * 1e4)},${Math.round(s.pos[i * 3 + 2] * 1e4)}`; const f = at.get(k); if (f === undefined) { at.set(k, i); same[i] = i; } else same[i] = f; }
  let h = hid; for (let r = 0; r < 3; r++) { const sum = new Float32Array(n), cnt = new Float32Array(n); for (let t = 0; t < s.idx.length; t += 3) for (let a = 0; a < 3; a++) { const i = same[s.idx[t + a]], j = same[s.idx[t + ((a + 1) % 3)]]; sum[i] += h[j]; cnt[i]++; sum[j] += h[i]; cnt[j]++; } const o = new Float32Array(n); for (let i = 0; i < n; i++) { const k = same[i]; o[i] = cnt[k] ? Math.min(h[k], (h[k] + sum[k]) / (1 + cnt[k])) : h[k]; } h = o; }
  const pos = s.pos.slice(); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] -= s.nrm[same[i] * 3 + k] * h[i];
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return g;
}

/** The same, shaped for one man. Not shared, so whoever asks must give it back. */
function suited(id: string, over: string[], n: Nature) {
  const b = geo(id, over), g = new THREE.BufferGeometry(), m = mould(b.attributes.position.array as Float32Array, b.attributes.normal.array as Float32Array, n, limbs, id === 'inside' ? (i) => shapes.get('inside')!.uv[i * 2] < 1.5 : undefined);
  for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nrm, 3)); g.setIndex(b.index); return g;
}

const t1 = new V(), t2 = new V(), t3 = new V(), a1 = new V(), a2 = new V(), a3 = new V(), q1 = new Q(), q2 = new Q(), q3 = new Q(), q4 = new Q(), mm = new M4(), ONE = new V(1, 1, 1), Xv = new V(1, 0, 0), Yv = new V(0, 1, 0), Zv = new V(0, 0, 1);
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

let longInv: THREE.Matrix4[] | null = null;
/** Bone matrices for one connected piece of a body. */
export class Skeleton {
  readonly bones: THREE.Bone[];
  readonly skel: THREE.Skeleton;
  private ix: Record<string, number> = {};
  /** How tightly each hand is closed, 0..1. */
  grip = [1, 0.35];
  /** What hangs from the hips, how closely it is worked out, and the horse beneath it. */
  readonly hem: Net; care = 3; steed: { p: THREE.Vector3; q: THREE.Quaternion } | null = null;
  private spare: Partial<Record<PartName, Xf>> = {};
  constructor(stuff: Stuff = STUFFS.linen, private low = HEM.low) {
    this.bones = bind.names.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; this.ix[n] = i; return b; });
    this.skel = new THREE.Skeleton(this.bones, low === HEM.low ? bind.inv : (longInv ??= (() => { const R = hemRest(low), l = bind.inv.slice(); for (let i = 0; i < R.length / 3; i++) l[sewn + i] = new M4().makeTranslation(-R[i * 3], -R[i * 3 + 1], -R[i * 3 + 2]); return l; })()));
    this.hem = new Net(HEM.n, HEM.m, true, hemRest(low), (_, j) => j === 0, stuff);
  }
  private set = (n: string, p: THREE.Vector3, q: THREE.Quaternion) => this.put(n, p, q);
  private put(n: string, p: THREE.Vector3, q: THREE.Quaternion) { this.bones[this.ix[n]].matrixWorld.compose(p, q, ONE); }
  /** hand(right): rotation wanted by whatever that hand is holding, or null. */
  solve(get: Provider, hand: (right: boolean, fore: Xf, out: THREE.Quaternion) => boolean, dt: number, face?: Face, feet?: Fighter['feet']) {
    const x: Partial<Record<PartName, Xf>> = {}, rest: Partial<Record<PartName, Xf>> = {};
    let any = false; for (const n of PART_NAMES) { const g = get(n); if (g) { x[n] = rest[n] = g; any = true; this.put(n, g.p, g.q); } }
    if (!any) return; if (x.pelvis) for (const k of [0, 1] as const) { const L = this.legs[k], sole = feet?.[k].sole; L.w = Math.max(0, Math.min(1, L.w + (sole?.on ? dt * 9 : -dt * 7))); if (L.w > 0 && sole) this.plant(k, x, rest, sole, L); }
    // Bones that left still steer a few points at the edge of the cut: keep them stiffly in line.
    for (let r = 0; r < 6; r++) for (const j of JOINTS) for (const [a, b] of [[j.a, j.b], [j.b, j.a]] as [PartName, PartName][]) {
      if (rest[b] || !rest[a]) continue; const A = rest[a]!, pa = PARTS[a].pos, pb = PARTS[b].pos, t = this.spare[b] ??= { p: new V(), q: new Q() };
      t.q.copy(A.q); t.p.set(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]).applyQuaternion(A.q).add(A.p); rest[b] = t; this.put(b, t.p, t.q);
    }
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
    if (rest.head) pose((face ?? QUIET).now, rest.head, bind.at, DIM.headY, this.set); if (x.pelvis) this.hang(x, dt);
  }
  private legs = [0, 1].map(() => ({ w: 0, th: { p: new V(), q: new Q() }, sh: { p: new V(), q: new Q() }, ft: { p: new V(), q: new Q() } }));
  /** Muscle and momentum leave a foot a hand's breadth from where it was set down. The eye forgives that nowhere, so the leg is drawn from the hip to the very spot. */
  private plant(k: 0 | 1, x: Partial<Record<PartName, Xf>>, rest: Partial<Record<PartName, Xf>>, sole: Fighter['feet'][0]['sole'], L: { w: number; th: Xf; sh: Xf; ft: Xf }) {
    const S = k ? 'L' : 'R', tn = ('thigh' + S) as PartName, sn = ('shin' + S) as PartName, fn = ('foot' + S) as PartName, T = x[tn], H = x[sn], F = x[fn], P = x.pelvis!; if (!T || !H || !F) return;
    const hip = a1.set((k ? -1 : 1) * DIM.hipX, DIM.hipY - DIM.pelvisY, 0).applyQuaternion(P.q).add(P.p), was = a2.set(0, DIM.ankleY - 0.04, 0.06).applyQuaternion(F.q).add(F.p), e = L.w * L.w * (3 - 2 * L.w), to = was.lerp(sole.p, e);
    twoBone(hip, to, DIM.thigh, DIM.shin, sole.knee, true, q1, q2); L.th.q.copy(T.q).slerp(q1, e); L.sh.q.copy(H.q).slerp(q2, e); t1.set(0, -DIM.thigh, 0).applyQuaternion(L.th.q); L.th.p.copy(hip).addScaledVector(t1, 0.5); const knee = t1.add(hip); t2.set(0, -DIM.shin, 0).applyQuaternion(L.sh.q); L.sh.p.copy(knee).addScaledVector(t2, 0.5); knee.add(t2);
    L.ft.q.copy(F.q).slerp(sole.q, e); t2.set(0, 0.04 - DIM.ankleY, -0.06).applyQuaternion(L.ft.q); L.ft.p.copy(knee).add(t2); x[tn] = rest[tn] = L.th; x[sn] = rest[sn] = L.sh; x[fn] = rest[fn] = L.ft; this.put(tn, L.th.p, L.th.q); this.put(sn, L.sh.p, L.sh.q); this.put(fn, L.ft.p, L.ft.q);
  }
  /** The middle of a closed fist. */
  fist(S: string, out: THREE.Vector3) { return out.set(0, -0.075, 0).applyMatrix4(this.bones[this.ix['hand' + S]].matrixWorld); }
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
    t1.set(0, -DIM.foreArm / 2, 0).applyQuaternion(F.q).add(F.p); t2.set(-s * 0.012, -0.068, 0).applyQuaternion(q2); t1.sub(t2); this.put('hand' + S, t1, q2);
    const g = this.grip[s > 0 ? 0 : 1], wrist = bind.at['hand' + S], R = bind.rot['hand' + S], inv = q4.copy(R).conjugate();
    const chain = (names: string[], bends: number[], over?: number[]) => {
      let p0 = a1.copy(t1), qn = q1.copy(q2), from = a2.copy(wrist);
      names.forEach((n, i) => {
        const at = bind.at[n + S]; a3.copy(at).sub(from).applyQuaternion(inv).applyQuaternion(qn).add(p0); p0.copy(a3); from.copy(at);
        qn.multiply(q3.setFromAxisAngle(Zv, -s * bends[i])); if (over) qn.multiply(q3.setFromAxisAngle(Xv, over[i])); this.put(n + S, p0, qn);
      });
    };
    FINGERS.forEach((f, i) => { /* they go right round what they hold; in an idle hand the little finger curls most */ const k = (i - 1.5) * (1 - g) * 0.16; chain([f + '0', f + '1', f + '2'], [-0.12 + 1.06 * g + k, -0.30 + 1.86 * g + k, -0.22 + 1.32 * g + k * 0.6]); });
    chain(['thumb0', 'thumb1'], [0.05 + 0.42 * g, 0.50 * g], [-0.42 * g, -0.95 * g]);     // the thumb comes across over the fingers
  }
  /** Skirts of mail and cloth, thrown about by the hips and lying over the legs. */
  private hang(x: Partial<Record<PartName, Xf>>, dt: number) {
    const P = x.pelvis!, N = this.hem, M = mm.compose(P.p, P.q, ONE).multiply(m2.makeTranslation(0, -DIM.pelvisY, 0)), e = M.elements, r = N.rest, go = this.pace.copy(P.p).sub(this.last).multiplyScalar(dt > 0 ? 0.6 / dt : 0); if (go.lengthSq() > 90) { go.set(0, 0, 0); if (this.last.distanceToSquared(P.p) > 0.5) N.fresh = true; } this.last.copy(P.p);
    for (let i = 0; i < HEM.n * 3; i += 3) for (let c = 0; c < 3; c++) N.pin[i + c] = e[c] * r[i] + e[4 + c] * r[i + 1] + e[8 + c] * r[i + 2] + e[12 + c];
    const R = N.rods, O = N.out, off = N.stuff.off ?? 0; R.begin(); let limbs = 0; for (const n of LEGS) { const T = x[n]; if (!T) continue; const up = n[0] === 't', l = up ? DIM.thigh : DIM.shin; t1.set(0, l / 2, 0).applyQuaternion(T.q).add(T.p); t2.set(0, -l / 2, 0).applyQuaternion(T.q).add(T.p); R.add(t1, t2, (up ? 0.106 : 0.090) + off, (up ? 0.090 : 0.074) + off); limbs++; }
    N.inside = limbs; N.up.set(0, 1, 0).applyQuaternion(P.q); for (let i = 0; i < HEM.n; i++) { const a = (i / HEM.n) * Math.PI * 2; t1.set(Math.sin(a), 0, -Math.cos(a)).applyQuaternion(P.q); O[i * 3] = t1.x; O[i * 3 + 1] = t1.y; O[i * 3 + 2] = t1.z; }
    t1.set(-0.055, 0.93 - DIM.pelvisY, 0.004).applyQuaternion(P.q).add(P.p); t2.set(0.055, 0.93 - DIM.pelvisY, 0.004).applyQuaternion(P.q).add(P.p); R.add(t1, t2, 0.112, 0.112);
    if (x.chest && P.p.y < 0.6) R.add(P.p, x.chest.p, 0.13, 0.15);
    if (this.steed) for (const [y, w, l] of BARREL) { t1.set(0, y, -l).applyQuaternion(this.steed.q).add(this.steed.p); t2.set(0, y, l).applyQuaternion(this.steed.q).add(this.steed.p); R.add(t1, t2, w, w); }
    R.end(); if (N.fresh) {
      const from = R.at.slice(0, R.n * 8); let k = 0; for (const n of LEGS) { if (!x[n]) continue; const s = n.endsWith('R') ? 1 : -1, a = n[0] === 't' ? DIM.hipY : DIM.hipY - DIM.thigh, b = n[0] === 't' ? DIM.hipY - DIM.thigh : 0.08; from.set(t1.set(s * DIM.hipX, a, 0).applyMatrix4(M).toArray(), k * 8); from.set(t2.set(s * DIM.hipX, b, 0).applyMatrix4(M).toArray(), k * 8 + 3); k++; }
      N.settle(M, from, ZERO);
    } else N.run(dt, go, this.care);
    N.give(this.bones, sewn); this.flaps(P);
  }
  /** The crowd is dressed for sixteen simple flaps: they follow the net. */
  private flaps(P: Xf) {
    const p = this.hem.p, n = HEM.n, row = Math.round(((HEM.top - bind.at.skirt8.y) / (HEM.top - this.low)) * (HEM.m - 1)) * n, end = (HEM.m - 1) * n;
    for (let i = 0; i < 8; i++) {
      const c = Math.round((i * n) / 8) % n, A = bind.at['skirt' + i], B = bind.at['skirt' + (i + 8)], root = t3.copy(A); root.y -= DIM.pelvisY; root.applyQuaternion(P.q).add(P.p); const down = a3.copy(B).sub(A).normalize().applyQuaternion(P.q);
      t1.fromArray(p, (row + c) * 3); q1.setFromUnitVectors(down, t2.copy(t1).sub(root).normalize()).multiply(P.q); this.put('skirt' + i, root, q1); t2.fromArray(p, (end + c) * 3).sub(t1).normalize(); q1.setFromUnitVectors(down, t2).multiply(P.q); this.put('skirt' + (i + 8), t1, q1);
    }
  }
  private pace = new V(); private last = new V();
}
/** A horse under its rider, as cloth meets it: height, half its breadth, half its length. */
const BARREL = [[0.02, 0.33, 0.55]] as const, ZERO = new V(), m2 = new M4();
const QUIET = new Face(); QUIET.now.jaw = 0.3; QUIET.now.shut = 0.5;
const LEGS: PartName[] = ['thighR', 'thighL', 'shinR', 'shinL'];

type Hit = Extract<SimEvent, { type: 'hit' }>; type Sever = Extract<SimEvent, { type: 'sever' }>;
/** One connected piece of a man: all of him to begin with. */
interface Piece { id: number; body: Skeleton; group: THREE.Group; layers: { id: string; mesh: THREE.SkinnedMesh }[]; parts: Partial<Record<PartName, Rigid>> }
/** Blood finding its way down the body. */
interface Trickle { part: PartName; piece: number; p: THREE.Vector3; left: number; r: number; pace: number }

let pins: THREE.BufferGeometry | null = null, tied: THREE.BufferGeometry | null = null;
const cloakSheet = (cut: ReturnType<typeof cloakCut>, m: THREE.Material, at: { chest: THREE.Vector3; head: THREE.Vector3 }) => new Sheet(cut, m, at);
/** The heaviest thing he wears below the belt decides how it all swings. */
const stuffOf = (k: Kit): Stuff => { const has = (id: string) => k.pieces.some((p) => p.id === id), t = k.pieces.find((p) => p.id === 'longcoat')?.look?.tile; return t && t !== 'linen' ? STUFFS.plates : has('mail') ? STUFFS.mail : has('quilted') ? STUFFS.quilt : STUFFS.linen; };

export class Figure {
  readonly group = new THREE.Group();
  readonly stain = new Stain();
  readonly pieces = new Map<number, Piece>();
  /** Where drops leave the body. */
  onDrip: (p: THREE.Vector3, v: THREE.Vector3) => void = () => {};
  private mats = new Map<string, THREE.Material>(); private cap: THREE.Material | null = null;
  private own = new Set<THREE.BufferGeometry>();
  private trickles: Trickle[] = [];
  private worn: string[];
  /** Has this bone left the body? */
  without(bone: number) { const p = owners[bone]?.[0]?.[0]; return !!p && !this.head.parts[p]; }
  /** Dress another man in the same clothes: clean, whole, and ready to be seen. */
  reuse(f: Fighter) {
    this.f = f; this.lift = 0; this.stain.clear(); this.trickles.length = 0; this.lost = new WeakMap(); for (const [id, p] of this.pieces) if (id) { p.group.removeFromParent(); this.pieces.delete(id); }
    const main = this.head; for (const l of [...main.layers]) { const g = this.whole.get(l.id); if (!g) { l.mesh.removeFromParent(); main.layers.splice(main.layers.indexOf(l), 1); continue; } l.mesh.geometry = g; l.mesh.visible = true; } for (const g of this.own) g.dispose(); this.own.clear(); main.body.hem.fresh = true; for (const s of this.sheets) s.net.fresh = true; this.sort();
  }
  readonly face = new Face(); readonly nature: Nature; private shaped: THREE.BufferGeometry[] = [];
  private whole = new Map<string, THREE.BufferGeometry>();
  constructor(public f: Fighter, readonly kit: Kit) {
    const seen = kit.pieces.filter((p) => !p.under), ids = (this.worn = seen.map((p) => p.id)), main = this.piece(0), who = kit.person, has = (id: string) => ids.includes(id);
    const n = (this.nature = reveal({ folk: kit.folk, skin: kit.skin, beard: has('beard') ? 1 : kit.shaved ? 0.12 : 0.42, scalp: has('hair') ? 1 : 0.5, ...who, seed: who?.seed ?? faces++ * 7919 })), fit = (id: string, over: string[]) => { const g = suited(id, over, n); this.shaped.push(g); return g; };
    n.looks.mien = this.face.now; this.face.habit = n.looks.gaze; this.mats.set('man', skinMaterial('man', this.stain, n.looks)); this.mats.set('inside', insideMaterial(n.looks)); this.dress(main, 'man', fit('man', ids.filter((q) => q !== 'hair' && q !== 'beard'))); this.dress(main, 'inside', fit('inside', []));
    const strands = hairMaterial(this.stain, n.looks), file = (id: string) => (id === 'hair' ? n.looks.mane : id === 'beard' ? n.looks.whiskers : cutOf(kit, id));
    seen.forEach((p, i) => { this.mats.set(p.id, p.id === 'hair' || p.id === 'beard' ? strands : p.look ? shellMaterial('g_' + file(p.id), this.stain, p.look as ShellLook, i) : hardMaterial('g_' + p.id, this.stain, p.tint, i)); this.dress(main, p.id, fit(file(p.id), p.id === 'hair' || p.id === 'beard' ? [] : ids.slice(i + 1))); });
    if (!who?.woman) { this.mats.set('brows', strands); this.dress(main, 'brows', fit('brows', [])); }
    if (!has('hair') && !has('aventail') && !has('neckmail') && !has('mask') && ids.some((q) => q.startsWith('helm') || q === 'turban') && n.looks.scalp > 0.3) { this.mats.set('nape', strands); this.dress(main, 'nape', fit('nape', [])); }
    // A helmet that leaves the face free leaves the beard free too.
    if (!has('beard') && !has('aventail') && !has('mask') && !kit.shaved && !kit.pieces.some((p) => p.under && p.id === 'beard')) { const w = n.looks.whiskers === 'full' || n.looks.whiskers === 'royal' ? 'trim' : n.looks.whiskers; this.mats.set('whiskers', strands); this.dress(main, 'whiskers', fit(w, [])); }
    const at = { chest: bind.at.chest, head: bind.at.head }, hang = (id: string, cut: Parameters<typeof cloakSheet>[0], look: ShellLook) => { const m = this.mats.get(id) ?? shellMaterial('g_' + id, this.stain, look, seen.length + 1); this.mats.set(id, m); const s = cloakSheet(cut, m, at); this.sheets.push(s); this.group.add(s.mesh); };
    if (kit.cloak) { hang('cloak', cloakCut(), kit.cloak); const m = new THREE.MeshStandardNodeMaterial({ color: 0xc79a4a, metalness: 1, roughness: 0.36 }); this.mats.set('clasp', m); this.brooch = new THREE.Mesh((pins ??= clasps()), m); this.brooch.matrixAutoUpdate = false; this.brooch.frustumCulled = false; this.brooch.castShadow = this.brooch.receiveShadow = true; this.group.add(this.brooch); } this.pad = has('cuirass') || has('longcoat') ? 0.030 : has('mail') || has('quilted') ? 0.016 : 0.004; if (kit.ribbons) { for (const c of ribbonCut()) hang('ribbon', c, kit.ribbons); const m = new THREE.MeshStandardNodeMaterial({ color: kit.ribbons.tint ?? 0xffffff, roughness: 0.62 }); m.color.multiplyScalar(0.72); this.mats.set('knotted', m); this.knot = new THREE.Mesh((tied ??= bow()), m); this.knot.matrixAutoUpdate = false; this.knot.frustumCulled = false; this.knot.castShadow = this.knot.receiveShadow = true; this.group.add(this.knot); }
    for (const m of this.mats.values()) clearView(m as THREE.NodeMaterial, 0.7, 1.05, this.veil);
    this.sort();
  }
  private piece(id: number): Piece { const p: Piece = { id, body: new Skeleton(this.kit && stuffOf(this.kit), this.kit?.pieces.some((p) => p.cut === 'gown') ? LONG : undefined), group: new THREE.Group(), layers: [], parts: {} }; this.pieces.set(id, p); this.group.add(p.group); return p; }
  private dress(to: Piece, id: string, g: THREE.BufferGeometry, mat = this.mats.get(id)!) {
    const m = new THREE.SkinnedMesh(g, mat); m.bindMode = THREE.DetachedBindMode; m.bind(to.body.skel, new M4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
    /* a moustache alone would throw a black patch on the chin */ if (id === 'beard' && this.nature.looks.whiskers === 'tache') m.castShadow = false;
    if (STRANDS.includes(id)) m.onBeforeRender = this.thin;
    if (id !== 'cap' && !this.whole.has(id)) this.whole.set(id, g); to.layers.push({ id, mesh: m }); to.group.add(m); return m;
  }
  /** Hair is stored so that any first part of it is a thinner head of hair: far away, and in shadows, that is enough. */
  /** 1 while he stands in the way of the picture and is left out of it. */ readonly veil: any = uniform(0); readonly aside = new Aside();
  private readonly thin = (_r: unknown, _s: unknown, cam: THREE.Camera, g: THREE.BufferGeometry) => {
    const n = g.index?.count ?? 0; if (!n) return; const d = (cam as THREE.PerspectiveCamera).isPerspectiveCamera ? t3.setFromMatrixPosition(cam.matrixWorld).distanceTo(this.f.pos) * (cam as THREE.PerspectiveCamera).fov / 45 : 9, k = Math.max(0.4, Math.min(1, 1.25 - d / 14)); g.setDrawRange(0, Math.ceil(n / 3 * k) * 3);
  };
  /** Which physical body stands for each part, piece by piece. */
  private sort() { for (const p of this.pieces.values()) p.parts = {}; for (const r of this.f.rig.list) { const p = this.pieces.get(r.chunk); if (p) p.parts[r.part!] = r; } }
  get head() { return this.pieces.get(0)!; }

  /** Where the reins run to: the hand that has no weapon in it, unless it has gone to help with a lance, or a bow. */
  rein(out: THREE.Vector3) { const f = this.f, d = f.weapon?.def; return f.able && !(d?.couch && !f.shield) && !(d?.bow && f.phase === 'windup') && f.vit.wits > 0.2 && this.xf ? this.head.body.fist(f.side > 0 ? 'L' : 'R', out) : null; }
  sync(alpha: number, dt: number) {
    if (dt > 0) this.face.run(this.f, dt); const w = this.f.weapon, b = this.f.shield; if (w) this.lerp(w, alpha, this.wx); if (b) this.lerp(b, alpha, this.bx); this.head.body.grip[this.f.side > 0 ? 1 : 0] = b || this.f.mount ? 1 : 0.46;
    const under = this.f.mount?.body; if (under) this.lerp(under, alpha, this.hx);
    for (const p of this.pieces.values()) {
      p.body.steed = under && p.id === 0 ? this.hx : null; p.body.care = this.care; let any = false; for (const n of PART_NAMES) { const r = p.parts[n]; this.here[n] = !!r; if (r) { this.lerp(r, alpha, this.xf[n]); any = true; } }
      p.group.visible = any; if (any) p.body.solve(this.seen, p.id === 0 ? this.hold : NOTHING, dt, this.face, p.id === 0 && this.f.able && !this.lift ? this.f.feet : undefined);
    }
    this.stream(dt); if (dt > 0) { this.run(dt); this.soak(dt); } this.stain.flush(dt);
  }
  /** How exactly his clothes are worked out: 3 close to the eye, less far away. */
  care = 3; private hx: Xf = { p: new V(), q: new Q() };
  /** Cloaks and streamers: they lie on shoulders, arms, back, coat and horse. */
  private get slung() { return this.worn.includes('scabbard'); }
  private brooch: THREE.Mesh | null = null; private knot: THREE.Mesh | null = null; private pad = 0; private sheets: Sheet[] = []; private wake = new V(); private gone = new V();
  private stream(dt: number) {
    if (!this.sheets.length) return; const X = this.xf; if (this.knot) { const h = X.head; this.knot.matrix.compose(h.p, h.q, ONE).multiply(mm.makeTranslation(-bind.at.head.x, -bind.at.head.y, -bind.at.head.z)); this.knot.matrixWorldNeedsUpdate = true; } if (this.brooch) { const c = X.chest; this.brooch.matrix.compose(c.p, c.q, ONE).multiply(mm.makeTranslation(-bind.at.chest.x, -bind.at.chest.y, -bind.at.chest.z)); this.brooch.matrixWorldNeedsUpdate = true; } const C = X.chest, P = X.pelvis, go = this.wake.copy(C.p).sub(this.gone).multiplyScalar(dt > 0 ? 0.5 / dt : 0); if (go.lengthSq() > 90) go.set(0, 0, 0); this.gone.copy(C.p);
    for (const s of this.sheets) {
      const top = s.cut.on(0) === 'head', w = this.pad + (top ? 0.034 : 0), R = s.net.rods, bar = (o: Xf, y0: number, x: number, y: number, z: number, r: number) => { t1.set(-x, y - y0, z).applyQuaternion(o.q).add(o.p); t2.set(x, y - y0, z).applyQuaternion(o.q).add(o.p); R.add(t1, t2, r, r); }, limb = (o: Xf, l: number, r0: number, r1: number) => { t1.set(0, l / 2, 0).applyQuaternion(o.q).add(o.p); t2.set(0, -l / 2, 0).applyQuaternion(o.q).add(o.p); R.add(t1, t2, r0, r1); };
      R.begin(); bar(C, DIM.chestY, 0.128, 1.388, 0.012, 0.097 + w); bar(C, DIM.chestY, 0.070, 1.30, 0.006, 0.144 + w); bar(C, DIM.chestY, 0.064, 1.20, 0.004, 0.142 + w); bar(P, DIM.pelvisY, 0.060, 1.08, 0.0, 0.140 + w); bar(P, DIM.pelvisY, 0.066, 0.97, 0.010, 0.172);
      if (top) { bar(X.head, DIM.headY, 0.002, 1.68, 0.004, 0.124); bar(X.head, DIM.headY, 0.002, 1.60, 0.006, 0.142); bar(X.head, DIM.headY, 0.004, 1.53, 0.010, 0.158); bar(C, DIM.chestY, 0.030, 1.46, 0.016, 0.168); }
      else { const plate = this.worn.includes('shoulders') ? 0.026 : 0; /* the roundest part of a shoulder is a hand's breadth below its joint: any higher and the cloak stands up in two points */ const arm = (o: Xf) => { const l = DIM.upperArm; t1.set(0, l / 2 - 0.036, 0).applyQuaternion(o.q).add(o.p); t2.set(0, -l / 2, 0).applyQuaternion(o.q).add(o.p); R.add(t1, t2, 0.082 + plate, 0.074 + plate); }; arm(X.upperArmR); arm(X.upperArmL); limb(X.foreArmR, DIM.foreArm, 0.080, 0.062); limb(X.foreArmL, DIM.foreArm, 0.080, 0.062); limb(X.thighR, DIM.thigh, 0.130, 0.120); limb(X.thighL, DIM.thigh, 0.130, 0.120); limb(X.shinR, DIM.shin, 0.130, 0.085); limb(X.shinL, DIM.shin, 0.130, 0.085); }
      if (this.slung && !top) { const b = this.head.body.bones; t1.set(0, 0, 0); t2.set(0, 0, 0); for (const k of HIP) { const m = b[sewn + k].matrixWorld, o = bind.at['net' + k]; t1.add(t3.set(-0.2385, 0.895, 0.025).sub(o).applyMatrix4(m)); t2.add(t3.set(-0.321, 0.344, 0.424).sub(o).applyMatrix4(m)); } R.add(t1.multiplyScalar(0.25), t2.multiplyScalar(0.25), 0.052, 0.056); }
      if (this.f.mount) { t1.set(0, 0.02, -0.55).applyQuaternion(this.hx.q).add(this.hx.p); t2.set(0, 0.02, 0.62).applyQuaternion(this.hx.q).add(this.hx.p); R.add(t1, t2, 0.36, 0.36); } R.end();
      s.net.under = top || X.pelvis.p.y < 0.62 ? null : this.head.body.hem; s.net.lee = this.f.mount ? (top ? 0.4 : 0.16) : top ? 1 : 0.7; s.net.over = 0.014 + (this.head.body.hem.stuff.off ?? 0) * 1.6; s.run(X[s.cut.on(0)], dt, go, this.care);
    }
  }
  /** He sits or stands this much above the ground on which the engine keeps him: a throne, a step. */ lift = 0;
  private lerp(r: Rigid, a: number, o: Xf) { o.p.lerpVectors(r.prevP, r.p, a); o.p.y += this.lift; o.q.slerpQuaternions(r.prevQ, r.q, a); }
  private xf = Object.fromEntries(PART_NAMES.map((n) => [n, { p: new V(), q: new Q() }])) as Record<PartName, Xf>; private here = {} as Record<PartName, boolean>;
  private seen: Provider = (n) => (this.here[n] ? this.xf[n] : null);
  private wx: Xf = { p: new V(), q: new Q() }; private bx: Xf = { p: new V(), q: new Q() };
  /** The weapon hand: thumb side toward the blade, knuckles in line with the edge. */
  private hold = (right: boolean, fore: Xf, out: THREE.Quaternion) => {
    const main = (this.f.side > 0) === right, x = main ? this.wx : this.bx; if (main ? !this.f.weapon : !this.f.shield) return false;
    const y = main ? t3.set(1, 0, 0) : t3.set(0, 0, 1), z = a3.set(0, -1, 0).applyQuaternion(x.q); y.applyQuaternion(x.q); // hand z = away from the blade
    if (y.dot(t2.set(0, 1, 0).applyQuaternion(fore.q)) < 0) y.negate();
    out.setFromRotationMatrix(mm.makeBasis(a2.crossVectors(y, z), y, z)); return true;
  };

  /** Open the skin and whatever lay over it, and start the bleeding. */
  open(e: Hit) {
    const M = ANATOMY.toBind[e.part], at = to(e.local).applyMatrix4(M), power = Math.min(1.2, e.harm), sharp = e.kind === 'cut' || e.kind === 'thrust';
    if (e.gash) {
      const g = e.gash, a = to(g.at).applyMatrix4(M), u = to(g.u).transformDirection(M), d = to(g.d).transformDirection(M), state = new Map(e.met.map((m) => [m.id, m.through ? 2 : 1]));
      const half = Math.max(g.depth > 0.004 ? 0.012 : 0.03, e.kind === 'thrust' ? 0.021 : g.half), width = e.kind === 'thrust' ? 0.006 : Math.min(0.012, 0.0025 + 0.07 * g.depth + 0.018 * g.half);
      this.stain.gashes.add(a, u, d, half, g.depth > 0.004 ? g.depth : 0, width, this.worn.map((id) => state.get(id) ?? 0)); at.copy(a);
      if (g.depth > 0.004) for (let k = -1; k <= 1; k += 0.25) this.stain.dab(a.x + u.x * half * k, a.y + u.y * half * k, a.z + u.z * half * k, 0.012 + 0.014 * power, 0.55 * (1 - 0.6 * k * k));
    } else if (!sharp || power < 0.1) this.stain.dab(at.x, at.y, at.z, 0.03 + 0.02 * power, 0.25 + 0.5 * power, 1);
    if (e.kind === 'blunt') this.stain.dab(at.x, at.y, at.z, 0.045, 0.35 + 0.4 * power, 1);
    if (sharp && e.gash && e.gash.depth > 0.004 && !e.safe) this.bleed(e.part, e.chunk, e.gash.at, Math.ceil(2 + 5 * power), power);
  }
  bleed(part: PartName, piece: number, at: Vec, n: number, power: number) {
    for (let k = 0; k < n && this.trickles.length < 46; k++) this.trickles.push({ part, piece, p: new V(at.x + (Math.random() - 0.5) * 0.03, at.y + (Math.random() - 0.5) * 0.03, at.z + (Math.random() - 0.5) * 0.03), left: 0.25 + Math.random() * 0.75 * (0.4 + power), r: 0.0055 + 0.0035 * Math.random(), pace: 0.05 + 0.16 * Math.random() });
  }
  /** Splash from someone else's wound. */
  splash(part: PartName, local: THREE.Vector3, r: number, amount: number) { const p = t1.copy(local).applyMatrix4(ANATOMY.toBind[part]); this.stain.dab(p.x, p.y, p.z, r, amount); }
  private run(dt: number) {
    for (let k = this.trickles.length - 1; k >= 0; k--) {
      const t = this.trickles[k], r = this.pieces.get(t.piece)?.parts[t.part]; if (!r || t.left <= 0) { this.trickles.splice(k, 1); continue; }
      const down = a1.set(0, -1, 0).applyQuaternion(q1.copy(r.q).conjugate()), n = ANATOMY.normal(t.part, t.p, a2), dive = n.dot(down); if (n.lengthSq() < 0.1) { t.left = 0; continue; }
      a3.copy(down).addScaledVector(n, -dive); const slope = a3.length(), go = t.pace * (0.3 + slope) * dt; t.p.addScaledVector(a3, go / Math.max(slope, 0.2)); t.left -= go * 1.3 + dt * 0.02;
      t.p.x += (Math.random() - 0.5) * 0.02 * go * 20; t.p.z += (Math.random() - 0.5) * 0.02 * go * 20;
      const deep = ANATOMY.probe(t.part, t.p).depth; t.p.addScaledVector(n, deep > 0.003 ? Math.min(0.01, deep - 0.002) : deep <= 0 ? -0.004 : 0);
      const b = t1.copy(t.p).applyMatrix4(ANATOMY.toBind[t.part]); this.stain.dab(b.x, b.y, b.z, t.r + 0.0045 * Math.min(3, this.over), 0.16 + 0.2 * Math.random());
      // Hanging from an underside, it falls.
      if (dive > 0.8 && Math.random() < dt * 5) { r.toWorld(t.p, t2); r.velAt(t2, t3); this.onDrip(t2, t3); t.left -= 0.12; }
      // Onto the next part when it runs off this one.
      if (Math.random() < 0.25) { r.toWorld(t.p, t2); let best = deep; for (const j of JOINTS) { const o = j.a === t.part ? j.b : j.b === t.part ? j.a : null; if (!o) continue; const q = this.pieces.get(t.piece)!.parts[o]; if (!q) continue; q.toLocal(t2, t3); const dd = ANATOMY.probe(o, t3).depth; if (dd > best + 0.004) { best = dd; t.part = o; t.p.copy(t3); } } }
    }
  }
  /** Cloth and mail drink from an open wound: the patch spreads while it runs, further downhill than up. */
  private soak(dt: number) {
    if (this.f.safe || (this.drink -= dt) > 0) return; const v = this.f.vit, step = 0.16 - this.drink; this.drink = 0.16;
    for (const l of v.leaks) {
      const flow = l.rate * Math.max(0.1, v.pressure); if (flow < 0.0008) continue; const r = this.pieces.get(l.chunk)?.parts[l.part]; if (!r) continue; const had = (this.lost.get(l) ?? 0) + flow * step; this.lost.set(l, had);
      const M = ANATOMY.toBind[l.part], down = a1.set(0, -1, 0).applyQuaternion(q1.copy(r.q).conjugate()).transformDirection(M); a2.set(l.at.x, l.at.y, l.at.z).applyMatrix4(M); this.stain.flood(a2, 0.022 + 0.17 * Math.cbrt(Math.min(1.2, had)), 0.95, down, 2.4);
    }
  }
  private drink = 0;
  private lost = new WeakMap<object, number>();
  private get over() { return Math.max(0, this.worn.length - 6); }

  /** Part the picture along the plane that parted the bodies. */
  sever(e: Sever) {
    const from = this.pieces.get(e.from); if (!from) { this.sort(); return; }
    const plane: Plane = { part: e.part, at: to(e.at), n: to(e.normal), moved: new Set(e.moved) }, gone = this.piece(e.chunk), bone = bind.names.indexOf(e.part); let cap: THREE.Material | null = null;
    for (const l of [...from.layers]) {
      const g = l.mesh.geometry as THREE.BufferGeometry; if (l.id === 'cap') { this.share(from, gone, l, plane); continue; }
      const h = divide(g, owners, plane); for (const x of [h.stay, h.away]) this.own.add(x);
      if (l.id === 'man' && h.rim.length) { cap = this.cap ??= capMaterial(); for (const away of [false, true]) { const c = capFor(h.stay, h.rim, plane, bone, away); if (c) { this.own.add(c); this.dress(away ? gone : from, 'cap', c, cap); } } }
      l.mesh.geometry = h.stay; if (h.away.index!.count) this.dress(gone, l.id, h.away); if (!h.stay.index!.count) l.mesh.visible = false;
    }
    // Soak both edges.
    const M = ANATOMY.toBind[e.part], c = to(e.at).applyMatrix4(M); for (let k = 0; k < 14; k++) this.stain.dab(c.x + (Math.random() - 0.5) * 0.14, c.y + (Math.random() - 0.5) * 0.05, c.z + (Math.random() - 0.5) * 0.14, 0.022, 0.6);
    this.sort(); for (const t of this.trickles) if (!from.parts[t.part] && gone.parts[t.part]) t.piece = e.chunk;
    this.bleed(e.part, e.from, e.at, 10, 1.1); this.bleed(e.part, e.chunk, e.at, 6, 0.8);
  }
  /** An older raw face goes with whichever piece holds it. */
  private share(from: Piece, gone: Piece, l: { id: string; mesh: THREE.SkinnedMesh }, plane: Plane) { const j = (l.mesh.geometry.attributes.skinIndex as THREE.BufferAttribute), b = j.getX(j.count - 1), part = owners[b][0][0]; if (!plane.moved.has(part)) return; from.layers.splice(from.layers.indexOf(l), 1); l.mesh.removeFromParent(); this.dress(gone, 'cap', l.mesh.geometry, l.mesh.material as THREE.Material); }

  /** Take one worn piece off. Returns a loose copy to throw on the ground. */
  strip(id: string): THREE.Mesh | null {
    let out: THREE.Mesh | null = null;
    for (const p of this.pieces.values()) for (const l of p.layers) if (l.id === id && l.mesh.visible) {
      l.mesh.visible = false; if (out || !id.startsWith('helm')) continue;
      const g = l.mesh.geometry.clone(), M = ANATOMY.toBind.head.clone().invert(); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); void M;
      const look = this.kit.pieces.find((q) => q.id === id); out = new THREE.Mesh(g.applyMatrix4(M), hardMaterial('g_' + id, null, look?.tint)); out.castShadow = out.receiveShadow = true;
    }
    return out;
  }
  hideHead(hide: boolean) { for (const l of this.head.layers) if (['helm_persian', 'helm_roman', 'helm_guard', 'helm_steppe', 'mask', 'aventail', 'neckmail', 'inside', 'whiskers', 'hair', 'beard', 'turban'].includes(l.id)) l.mesh.visible = !hide; }
  dispose() { for (const m of this.mats.values()) m.dispose(); this.cap?.dispose(); for (const g of this.own) g.dispose(); for (const g of this.shaped) { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.index = null; g.dispose(); } this.stain.dispose(); }
}
const NOTHING = () => false;
const to = (v: Vec) => new V(v.x, v.y, v.z);
export { smooth };
