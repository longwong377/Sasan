// Draws the ranks: every man of a kind in one go, each replaying movements recorded from the real fighters.
import * as THREE from 'three/webgpu';
import { Matte } from './skinlight';
import { Discard, Fn, If, abs, attribute, float, fract, instancedBufferAttribute, ivec2, max as tslMax, mix, mx_noise_float, normalGeometry, output, positionGeometry, positionLocal, positionView, smoothstep, step, texture as tex, transformNormalToView, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Battle, Soldier } from '../sim/battle';
import { KINDS } from '../sim/ranks';
import { CREW } from '../sim/elephant';
import { grain as noise } from './finish';
import { pack, picture, texture, type MeshInfo } from './assets';
import type { Figure } from './figure';
import { Aside } from './aside';
import { DARK, FRESH, wet } from './materials';
import { COATS } from './steed';
import { variant, variants } from './kits';

interface Clip { row: number; n: number; fps: number; loop: boolean; horse: number; speed: number }
const CORPSES = 160, { Matrix4: M4, Vector3: V, Quaternion: Q } = THREE;
let man: { t: THREE.DataTexture; data: Float32Array; bones: number; rows: number } | null = null, beast: { t: THREE.DataTexture; bones: number } | null = null; const clips = new Map<string, Clip>(); let next = 0;

const sheet = (raw: Int16Array, bones: number, rows: number, extra: number) => {
  const data = new Float32Array((rows + extra) * bones * 8); for (let i = 0, n = rows * bones; i < n; i++) { for (let k = 0; k < 4; k++) data[i * 8 + k] = raw[i * 7 + k] / 32767; for (let k = 0; k < 3; k++) data[i * 8 + 4 + k] = raw[i * 7 + 4 + k] / 4096; data[i * 8 + 7] = 1; }
  const t = new THREE.DataTexture(data, bones * 2, rows + extra, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return { t, data, bones, rows };
};
type Geo = { near: THREE.BufferGeometry; far: THREE.BufferGeometry; shield?: string };
const geos = new Map<string, Geo>(); let mare: THREE.BufferGeometry | null = null;
/** Undyed, walnut, madder, weld, sheep's own colour: a levy comes in what it has. The other side came out of one dyer's yard, but not in one year. */
const dyes = (l: [number, number, number][]) => l.map((c) => new THREE.Color(...c)), LEVY = dyes([[1, 1, 1], [0.70, 0.54, 0.40], [1.0, 0.62, 0.42], [0.68, 0.65, 0.50], [1.14, 1.08, 0.98], [0.94, 0.76, 0.40], [0.50, 0.43, 0.37], [0.95, 0.80, 0.68]]), REBEL = dyes([[1, 1, 1], [0.62, 0.66, 0.70], [1.30, 1.22, 1.08], [0.82, 1.06, 0.88], [0.95, 0.80, 0.66], [0.48, 0.49, 0.53], [1.16, 1.18, 1.06]]), REST = dyes([[1, 1, 1], [0.86, 0.78, 0.68], [0.70, 0.62, 0.54], [1.06, 0.98, 0.86], [0.78, 0.80, 0.82], [0.94, 0.86, 0.80]]);
export const dyeOf = (kind: string, seed: number) => { const l = kind === 'spearman' || kind === 'bowman' || kind === 'daylamite' ? LEVY : kind === 'rebel' ? REBEL : REST; return l[Math.floor(seed * 97) % l.length]; };
/** The name of a kind of man in one of the ways he dresses. */
const dressed = (kind: string, i: number) => kind + (i ? '_' + i : ''), manOf = (kind: string, seed: number) => dressed(kind, variant(kind, seed));
export async function loadCrowd(kinds: string[]) {
  if (!man) { const p = await pack('crowd'), m = p.meta; man = sheet(p.get(m.man), m.bones, m.rows, CORPSES); beast = sheet(p.get(m.horse), m.hoofed, m.hrows, 0); for (const c of m.clips) clips.set(c.way + ':' + c.name, { row: c.row, n: c.n, fps: c.fps, loop: c.loop, horse: c.horse, speed: c.speed }); }
  await weaves(); await Promise.all([...new Set(kinds)].flatMap((k) => Array.from({ length: variants(k) }, (_, i) => dressed(k, i))).map(async (id) => {
    if (geos.has(id)) return; const p = await pack('c_' + id), make = (m: MeshInfo & { mat: any }) => solid(p.get(m.pos), m, p.get(m.nrm), p.get(m.col as never), p.get(m.mat), p.get(m.joints!), p.get(m.weights!), p.get(m.idx), p.get(m.uv)); if (p.meta.shield) texture(`w_${p.meta.shield}_c`, true); geos.set(id, { shield: p.meta.shield, near: make(p.meta.lods[0]), far: make(p.meta.lods[1]) });
  }));
  if (!mare && kinds.some((k) => KINDS[k].mount)) { const p = await pack('h_low'), m = p.meta.mesh; const n = m.count, mat = new Uint8Array(n * 2); for (let i = 0; i < n; i++) mat[i * 2 + 1] = 150; mare = solid(p.get(m.pos), m, p.get(m.nrm), p.get(m.col), mat, p.get(m.joints), p.get(m.weights), p.get(m.idx)); }
}
function solid(q: Uint16Array, m: MeshInfo, nr: Int8Array, col: Uint8Array, mat: Uint8Array, j: Uint8Array, w: Uint8Array, ix: ArrayLike<number>, uv?: Uint16Array) {
  const n = m.count, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), J = new Float32Array(n * 4); for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { P[i * 3 + k] = m.lo[k] + (q[i * 3 + k] / 65535) * (m.hi[k] - m.lo[k]); N[i * 3 + k] = nr[i * 4 + k] / 127; }
    // The two bones that matter most.
    let a = 0, b = 1; for (let k = 0; k < 4; k++) if (w[i * 4 + k] > w[i * 4 + a]) a = k; b = a ? 0 : 1; for (let k = 0; k < 4; k++) if (k !== a && w[i * 4 + k] > w[i * 4 + b]) b = k; const s = w[i * 4 + a] + w[i * 4 + b] || 1; J.set([j[i * 4 + a], j[i * 4 + b], w[i * 4 + a] / s, 0], i * 4);
  }
  // What each point is made of, and where on that cloth or plate it lies.
  const kind = new Uint8Array(n), U = new Float32Array(n * 2), wide = (m as any).span ?? 1; if (uv) for (let i = 0; i < n; i++) { kind[i] = nr[i * 4 + 3]; for (let k = 0; k < 2; k++) U[i * 2 + k] = (uv[i * 2 + k] / 65535) * (kind[i] ? wide : 1); }
  if (uv) { g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('weave', new THREE.BufferAttribute(kind, 1)); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('tone', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('mat', new THREE.BufferAttribute(mat, 2, true)); g.setAttribute('jw', new THREE.BufferAttribute(J, 4)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(ix), 1)); return g;
}

/** The six things soldiers wear, small, in one stack: how light, how it leans, how much it shines. */
const WEAVE = ['mail', 'lamellar', 'bands', 'quilt', 'linen', 'leather'], WIDE = 256; let weave: THREE.DataArrayTexture | null = null;
async function weaves() {
  if (weave) return; const data = new Uint8Array(WIDE * WIDE * 4 * WEAVE.length), c = Object.assign(document.createElement('canvas'), { width: WIDE, height: WIDE }), x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high';
  const read = async (n: string) => { const im = await picture(n); x.clearRect(0, 0, WIDE, WIDE); x.drawImage(im, 0, 0, WIDE, WIDE); return x.getImageData(0, 0, WIDE, WIDE).data; };
  for (let l = 0; l < WEAVE.length; l++) { const a = await read(`t_${WEAVE[l]}_c`), b = await read(`t_${WEAVE[l]}_n`), n = WIDE * WIDE; let sum = 0; for (let i = 0; i < n; i++) sum += a[i * 4 + 1]; for (let i = 0; i < n; i++) { const o = (l * n + i) * 4; data[o] = Math.min(255, (a[i * 4 + 1] / (sum / n)) * 128); data[o + 1] = b[i * 4]; data[o + 2] = b[i * 4 + 1]; data[o + 3] = 255; } }
  const t = new THREE.DataArrayTexture(data, WIDE, WIDE, WEAVE.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; weave = t;
}

/** One kind of man (or horse) at one level of detail. */
class Rank {
  readonly mesh: THREE.Mesh; readonly at: THREE.InstancedBufferAttribute; readonly pose: THREE.InstancedBufferAttribute; readonly hue: THREE.InstancedBufferAttribute; readonly was: THREE.InstancedBufferAttribute; n = 0; private g: THREE.InstancedBufferGeometry;
  constructor(base: THREE.BufferGeometry, rows: { t: THREE.DataTexture }, max: number, horse: boolean, shadow: boolean, shield?: string) {
    const g = (this.g = new THREE.InstancedBufferGeometry()); g.index = base.index; for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]); g.instanceCount = 0;
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.pose = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.hue = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.was = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); for (const a of [this.at, this.pose, this.hue, this.was]) a.setUsage(THREE.DynamicDrawUsage);
    const m = new Matte(), A: any = instancedBufferAttribute(this.at, 'vec4'), F: any = instancedBufferAttribute(this.pose, 'vec4'), H: any = instancedBufferAttribute(this.hue, 'vec4'), jw: any = attribute('jw', 'vec4'), Q: any = positionGeometry, lot = (k: number): any => (H.w.mul(977.3).add(H.x.mul(431.7)).add(H.y.mul(k)).add(k) as any).sin().mul(4375.85).fract(), /* No two men the same: broad and narrow heads, long and short faces, a beard to the chest or close to the chin. */ P: any = horse ? Q : Fn(() => { const on = smoothstep(1.47, 1.53, Q.y).mul(smoothstep(0.17, 0.13, abs(Q.x))), chin = smoothstep(1.62, 1.52, Q.y).mul(smoothstep(-0.03, -0.09, Q.z)).mul(on), l1 = lot(3.1), l2 = lot(7.7), l3 = lot(13.3); return vec3(Q.x.mul(on.mul(l1.sub(0.5)).mul(0.17).add(1)), Q.y.add(on.mul(Q.y.sub(1.56)).mul(l2.sub(0.5)).mul(0.13)).sub(chin.mul(l3).mul(l3).mul(0.055)), Q.z.add(chin.mul(l3.sub(0.45)).mul(-0.030)).add(on.mul(Q.z).mul(l2.sub(0.5)).mul(0.08))); })(), N: any = normalGeometry;
    const at = (b: any, r: any, k: number): any => (tex(rows.t) as any).load(ivec2(b.mul(2).add(k).toInt(), r.toInt())), turn = (q: any, v: any): any => v.add(q.xyz.cross(q.xyz.cross(v).add(v.mul(q.w))).mul(2));
    const move = (r: any) => { const a = at(jw.x, r, 0).toVar(), b = at(jw.x, r, 1).toVar(), c = at(jw.y, r, 0).toVar(), d = at(jw.y, r, 1).toVar(); return { p: mix(turn(c, P.mul(d.w)).add(d.xyz), turn(a, P.mul(b.w)).add(b.xyz), jw.z).toVar(), n: mix(turn(c, N), turn(a, N), jw.z).toVar() }; };
    const x = move(F.x), y = move(F.y), p = mix(x.p, y.p, F.z), n = mix(x.n, y.n, F.z), cs = (A.w as any).cos(), sn = (A.w as any).sin(), spin = (v: any): any => vec3(v.x.mul(cs).add(v.z.mul(sn)), v.y, v.z.mul(cs).sub(v.x.mul(sn)));
    m.positionNode = spin(p.mul(H.w)).add(vec3(A.x, A.y.floor().div(100), A.z)); { const W: any = instancedBufferAttribute(this.was, 'vec4'), d: any = W.w.sub(A.w), c2 = d.cos(), s2 = d.sin(), q: any = positionLocal.sub(vec3(A.x, A.y.floor().div(100), A.z)); m.userData.was = vec3(q.x.mul(c2).add(q.z.mul(s2)), q.y, q.z.mul(c2).sub(q.x.mul(s2))).add(vec3(W.x, W.y.floor().div(100), W.z)); } const nn: any = varying(transformNormalToView(spin(n).div(n.length().max(0.02)) as never) as any, 'v_cn'); const pb: any = varying(P, 'v_pb'), Mt: any = varying(attribute('mat', 'vec2'), 'v_mat'), ghost: any = varying(A.y.fract(), 'v_ghost'), /* long folds falling from the belt, small ones round the chest and arms */ hang: any = smoothstep(1.10, 0.92, pb.y), at_: any = horse ? pb.mul(vec3(17, 6, 17)) : pb.mul(mix(vec3(13, 6, 13), vec3(23, 1.7, 23), hang)), folds = vec3(mx_noise_float(at_), mx_noise_float(at_.add(7)).mul(horse ? 1 : 0.35), mx_noise_float(at_.add(13))).mul(smoothstep(0.4, 0.1, Mt.x)).mul(horse ? 0.12 : mix(float(0.20), float(0.42), hang)); 
    const kin: any = horse ? null : varying(vec3(lot(19.1), lot(23.9), smoothstep(1.44, 1.49, Q.y).mul(smoothstep(0.19, 0.15, abs(Q.x)))), 'v_kin'), made: any = horse ? null : varying(attribute('weave', 'float'), 'v_weave'), soft: any = horse ? null : made.greaterThan(3.5), S: any = horse ? null : varying(uv() as any, 'v_suv'), /* millimetres to a repeat, as the bodies were laid out */ per: any = horse ? null : made.greaterThan(5.5).select(60, made.greaterThan(4.5).select(24, made.greaterThan(3.5).select(160, made.greaterThan(2.5).select(150, made.greaterThan(1.5).select(208, 96))))), lived: any = horse ? null : soft.select((tex(texture('t_crease', false, true), S.mul(per).div(560)) as any).rgb, (tex(texture('t_steel', false, true), S.mul(per).div(210)) as any).rgb).toVar(), knit: any = horse ? null : (tex(weave!, S.mul(made.greaterThan(5.5).select(0.67, made.greaterThan(4.5).select(0.25, 1)))) as any).depth(made.sub(0.5).max(0).toInt()).toVar(), on: any = horse ? null : step(0.5, made);
    m.normalNode = nn.div(nn.length().max(0.05)).add(horse ? folds : folds.mul(kin.z.mul(0.85).oneMinus())).add(horse ? vec3(0) : vec3(knit.y.sub(0.5), knit.z.sub(0.5), 0).add(vec3(lived.x.sub(0.5), lived.y.sub(0.5), 0).mul(0.55)).mul(on).mul(1.5)).normalize();
    const T: any = varying(attribute('tone', 'vec3'), 'v_tone'), hh: any = varying(H, 'v_hh'), c = T.mul(T), speck = mx_noise_float(pb.mul(vec3(70, 95, 70))).mul(0.5).add(0.5);
    const cloth = Mt.x.lessThan(0.25), tint: any = horse ? mix(mix(hh.xyz, hh.xyz.mul(0.22), T.x), mix(vec3(0.20, 0.022, 0.016), vec3(0.42, 0.27, 0.09), smoothstep(0.03, 0.02, (abs(pb.z.sub(0.04)) as any).sub(0.36).abs()).add(smoothstep(0.03, 0.02, pb.y.sub(1.03).abs())).min(1)), smoothstep(0.40, 0.39, abs(pb.z.sub(0.04))).mul(smoothstep(1.0, 1.01, pb.y))) : ((): any => { /* skin from pale to brown, hair from black through brown to grey */ const lum = c.dot(vec3(0.3, 0.59, 0.11)), hairy = smoothstep(0.085, 0.045, lum), own = mix(mix(vec3(1.06, 1.0, 0.94), vec3(0.62, 0.52, 0.43), kin.x), mix(vec3(0.75, 0.72, 0.72), mix(vec3(2.2, 1.7, 1.2), vec3(7.5, 7.7, 7.6), smoothstep(0.80, 0.98, kin.y)), smoothstep(0.35, 0.80, kin.y)), hairy).mul(mix(float(1), (mx_noise_float(pb.mul(vec3(310, 26, 310))) as any).mul(0.85).add(0.95), hairy)); return c.mul(mix(mix(vec3(1), hh.xyz, smoothstep(0.35, 0.1, Mt.x)), own, kin.z.mul(smoothstep(0.35, 0.1, Mt.x)))); })(), shade = horse ? speck.mul(0.2).add(0.85) : speck.mul(0.24).add(0.88).mul(mix(float(1), knit.x.mul(2).mul(lived.z.sub(0.5).mul(1.5).add(1)), on)); void cloth; const suv: any = shield ? (varying(uv() as any, 'v_suv') as any).mul(2).sub(1) : null, face = (q: any) => (shield ? mix(q, (tex(texture(`w_${shield}_c`, true), suv) as any).rgb, step(0, suv.x).mul(step(0, suv.y)).mul(on.oneMinus())) : q);
    const gore: any = varying(F.w, 'v_gore'), /* one wound, in the neck, the side or the belly by the luck of the man, and what has run down from it */ red = ((): any => { if (horse) return smoothstep(0.12, 0.3, gore.mul(0.8).add(mx_noise_float(pb.mul(vec3(9, 6, 9)).add(hh.x.mul(40))).mul(0.6)).sub(0.42)).mul(step0(gore)).mul(wet); const u: any = fract(hh.w.mul(977.3).add(hh.x.mul(431.7)).sin().mul(4375.85)), v: any = fract(u.mul(7.31)), c: any = vec3(u.sub(0.5).mul(0.26), mix(float(1.05), float(1.50), v), float(-0.12)), d: any = pb.sub(c), run: any = d.y.negate().max(0), ragged: any = mx_noise_float(pb.mul(vec3(26, 11, 26)).add(u.mul(40))).mul(0.5).add(mx_noise_float(pb.mul(vec3(95, 60, 95)).add(u.mul(9))).mul(0.22)), far: any = vec3(d.x.div(run.mul(0.35).add(1)), d.y.add(run.mul(0.55)), d.z).length(); return smoothstep(0.02, -0.03, far.sub(gore.mul(0.20)).add(ragged.mul(0.10))).mul(step0(gore)).mul(wet); })();
    const grain = noise();
    m.colorNode = Fn(() => { If(ghost.greaterThan(grain).or(smoothstep(0.7, 1.1, (positionView as any).length()).lessThan(grain.mul(0.98).add(0.01))), () => { Discard(); }); return mix(face(tint.mul(shade)), horse ? mix(FRESH, DARK, 0.6) : mix(mix(FRESH, DARK, 0.75), tint.mul(vec3(0.30, 0.03, 0.025)), 0.45), red.mul(0.90)); })() as any; m.roughnessNode = mix(Mt.y.max(0.34), float(0.3), red) as any; m.metalnessNode = Mt.x.mul(red.oneMinus()); m.side = THREE.DoubleSide; m.outputNode = vec4((output as any).rgb.clamp(0, 2.2), 1); void vec2;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.userData.held = true;
  }
  /** Where each man was drawn last time, for the finish: see finish.ts. */ private last = new Map<object, [number, number, number, number, number]>(); private turn = 0;
  put(who: object, x: number, y: number, z: number, yaw: number, a: number, b: number, k: number, gore: number, r: number, g: number, bl: number, size: number) { const i = this.n++ * 4, l = this.last.get(who); this.at.array.set([x, y, z, yaw], i); if (l && l[4] === this.turn - 1) { this.was.array.set([l[0], l[1], l[2], l[3]], i); l[0] = x; l[1] = y; l[2] = z; l[3] = yaw; l[4] = this.turn; } else { this.was.array.set([x, y, z, yaw], i); this.last.set(who, [x, y, z, yaw, this.turn]); } this.pose.array.set([a, b, k, gore], i); this.hue.array.set([r, g, bl, size], i); }
  begin() { this.n = 0; this.turn++; } end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const a of [this.at, this.pose, this.hue, this.was]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
const step0 = (g: any) => smoothstep(0.0, 0.02, g);

const tmp = new THREE.Vector3(), crews = new Map<object, object[]>(), CREW_OF = (e: object, k: number) => { let l = crews.get(e); if (!l) { l = [{}, {}, {}, {}]; if (crews.size > 40) crews.clear(); crews.set(e, l); } return l[k]; };
/** Shadows of the men who stand beyond the reach of the real ones: a soft long shape on the ground, away from the sun. */
class Casts {
  readonly mesh: THREE.Mesh; private at: THREE.InstancedBufferAttribute; private n = 0; private g = new THREE.InstancedBufferGeometry(); private away: any = uniform(new THREE.Vector4(0, 0, 1, 0)); private from: any = uniform(new THREE.Vector3());
  constructor(max: number) {
    const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.g.index = q.index; this.g.setAttribute('position', q.attributes.position); this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.at.setUsage(THREE.DynamicDrawUsage);
    const m = new THREE.MeshBasicNodeMaterial(), A: any = instancedBufferAttribute(this.at, 'vec4'), P: any = positionGeometry, d: any = vec3(this.away.x, 0, this.away.y), s: any = vec3(this.away.y.negate(), 0, this.away.x), L: any = A.w.mul(this.away.z), wide: any = A.z.mul(2.2);
    m.positionNode = vec3(A.x, 0.035, A.y).add(d.mul(P.z.add(0.44).mul(L))).add(s.mul(P.x.mul(wide))); const U: any = varying(vec2(P.x.mul(2), P.z.add(0.44).div(0.94)), 'v_cast'), body: any = mix(float(0.42), float(0.62), smoothstep(0.1, 0.5, U.y)).mul(smoothstep(1.02, 0.75, U.y)), k = smoothstep(body, body.mul(0.35), abs(U.x)).mul(smoothstep(-0.05, 0.03, U.y)), far: any = varying(smoothstep(this.from.z.mul(0.72), this.from.z.mul(0.92), (tslMax as any)(abs(A.x.sub(this.from.x)), abs(A.y.sub(this.from.y)))), 'v_castf');
    m.colorNode = vec3(0.012, 0.014, 0.022); m.opacityNode = k.mul(far).mul(this.away.w); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  begin(sun: THREE.Vector3, power: number, x: number, z: number, box: number) { this.n = 0; const l = Math.hypot(sun.x, sun.z) || 1; this.away.value.set(-sun.x / l, -sun.z / l, Math.min(4.5, l / Math.max(0.05, sun.y)), Math.min(1, power / 3) * 0.62); this.from.value.set(x, z, box); }
  put(x: number, z: number, wide: number, tall: number) { this.at.array.set([x, z, wide, tall], this.n++ * 4); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0 && this.away.value.w > 0.03; if (this.n) { this.at.clearUpdateRanges(); this.at.addUpdateRange(0, this.n * 4); this.at.needsUpdate = true; } }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
interface Show { clip: string; row: number; from: number; fade: number; hoof: number }
export class Crowd {
  readonly group = new THREE.Group(); private ranks = new Map<string, [Rank, Rank]>(); private horses: Rank | null = null; private casts: Casts; /** The sun of the place, and how far its real shadows reach. */ sun: { at: THREE.Vector3; power: number; box: number } | null = null; private shows = new Map<Soldier, Show>(); private asides = new Map<Soldier, Aside>(); detail = 26;
  private fallen: { id: string; who: object; x: number; z: number; yaw: number; c: Clip; hue: number }[] = []; private dead = new Map<Soldier, { x: number; z: number }>();
  constructor(readonly b: Battle, edge: { x: number; z: number }) {
    const kinds = new Map<string, number>(); const count = (id: string, n = 1) => kinds.set(id, (kinds.get(id) ?? 0) + n); for (const s of b.men) count(manOf(s.k.id, s.seed));
    if (b.beasts.length) count('bowman', b.beasts.length * 3);
    // Some fell before you came: lancers and footmen lie where the first lines met.
    { let s = b.men.length * 77 + 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, ks = [...new Set(b.men.map((q) => q.k.id))]; for (let i = 0; i < (ks.length ? 22 : 0); i++) { const id = ks[i % ks.length], w = KINDS[id].way, names = [...clips.keys()].filter((k) => k.startsWith(w + ':die')), c = clips.get(names[Math.floor(r() * names.length)]); if (!c) continue; const a = r() * 6.283, d = 9 + r() * 30; const hue = r(), own = manOf(id, hue); this.fallen.push({ id, who: {}, x: Math.abs(Math.cos(a) * d) > edge.x - 0.7 ? (r() - 0.5) * 2 * (edge.x - 0.7) : Math.cos(a) * d, z: Math.max(1 - edge.z, Math.min(edge.z - 1, Math.sin(a) * d)), yaw: r() * 6.283, c, hue }); count(own); } }
    for (const [id, n] of kinds) { const g = geos.get(id)!, r: [Rank, Rank] = [new Rank(g.near, man!, n, false, true, g.shield), new Rank(g.far, man!, n, false, true, g.shield)]; this.ranks.set(id, r); this.group.add(r[0].mesh, r[1].mesh); if (KINDS[id.split('_')[0]].mount) this.horses ??= new Rank(mare!, beast!, b.men.filter((s) => s.k.mount).length + 22, true, true); }
    this.casts = new Casts(b.men.length + 1); this.group.add(this.casts.mesh); if (this.horses) this.group.add(this.horses.mesh); 
  }
  sync(alpha: number, dt: number, eye: THREE.Vector3, cam?: THREE.PerspectiveCamera) {
    // Nobody is drawn who stands well outside the picture. A little slack keeps shadows and lances from popping.
    let cx = 0, cz = 0, wide = -2; if (cam) { cam.getWorldDirection(tmp); const l = Math.hypot(tmp.x, tmp.z); if (l > 0.3) { cx = tmp.x / l; cz = tmp.z / l; wide = Math.cos(Math.min(3, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.14)); } }
    const unseen = (x: number, z: number) => { const dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz); return d > 7 && (dx * cx + dz * cz) / d < wide - 2.5 / d; };
    const me = this.b.me.pos, ex = me.x - eye.x, ez = me.z - eye.z, el = Math.max(0.5, Math.hypot(ex, ez));
    for (const [a, b] of this.ranks.values()) { a.begin(); b.begin(); } this.horses?.begin(); if (this.sun) this.casts.begin(this.sun.at, this.sun.power, me.x, me.z, this.sun.box); const near2 = this.detail ** 2;
    for (const s of this.b.men) {
      if (s.st === 'gone' || (s.f && s.still < 0)) continue; const x = s.px + (s.x - s.px) * alpha, z = s.pz + (s.z - s.pz) * alpha, yaw = s.pyaw + Math.atan2(Math.sin(s.yaw - s.pyaw), Math.cos(s.yaw - s.pyaw)) * alpha, R = this.ranks.get(manOf(s.k.id, s.seed))!, far = (x - eye.x) ** 2 + (z - eye.z) ** 2 > near2, r = R[far ? 1 : 0], h = dyeOf(s.k.id, s.seed), size = 0.96 + 0.08 * ((s.seed * 13) % 1), wounds = s.st === 'down' ? 0.75 : s.hp < s.k.hp ? 0.45 : 0;
      // Anyone between the eye and the player thins out.
      const along = ((x - eye.x) * ex + (z - eye.z) * ez) / el, off = Math.abs((x - eye.x) * ez - (z - eye.z) * ex) / el; let as = this.asides.get(s); if (!as) this.asides.set(s, (as = new Aside())); const veil = Math.min(0.999, as.step(s.st !== 'down', Math.hypot(x - eye.x, z - eye.z), along, off, el, dt));
      if (s.still >= 0) { const c = this.dead.get(s)!; if (unseen(c.x, c.z)) continue; r.put(s, c.x, 0, c.z, 0, s.still, s.still, 0, 1, h.r, h.g, h.b, 1); continue; }
      let c = clips.get(s.k.way + ':' + s.clip) ?? clips.get(s.k.way + ':idle')!; let v = this.shows.get(s); if (!v) this.shows.set(s, (v = { clip: s.clip, row: 0, from: c.row, fade: 1, hoof: 0 })); if (v.clip !== s.clip) { v.clip = s.clip; v.from = v.row; v.fade = 0; }
      const pace = c.speed > 0 ? Math.max(0.5, s.v / c.speed) : 1; if (c.loop) v.hoof += dt * pace; let t = (c.loop ? v.hoof + s.seed * 3 : s.at) * c.fps, a: number, b: number, k: number; if (c.loop) { t %= c.n; a = Math.floor(t); b = (a + 1) % c.n; } else { t = Math.min(t, c.n - 1); a = Math.floor(t); b = Math.min(c.n - 1, a + 1); } k = t - a; const ra = c.row + a, rb = c.row + b; v.row = k > 0.5 ? rb : ra; v.fade = Math.min(1, v.fade + dt * 7); if (unseen(x, z)) continue; if (this.sun && s.st !== 'down' && Math.max(Math.abs(x - me.x), Math.abs(z - me.z)) > this.sun.box * 0.72) this.casts.put(x, z, s.k.mount ? 0.95 : 0.55, s.k.mount ? 2.45 : 1.75);
      if (!s.riderless) { if (v.fade < 1) r.put(s, x, veil, z, yaw, v.from, v.row, v.fade, wounds, h.r, h.g, h.b, size); else r.put(s, x, veil, z, yaw, ra, rb, k, wounds, h.r, h.g, h.b, size); }
      if (this.horses && c.horse >= 0) { const o = COAT[this.b.coat(s)]; this.horses.put(s, x, veil, z, yaw, c.horse + a, c.horse + b, k, s.st === 'down' ? 0.5 : 0, o.r, o.g, o.b, 1); }
    }
    for (const o of this.fallen) { if (unseen(o.x, o.z)) continue; const e = o.c.row + o.c.n - 1, h = dyeOf(o.id, o.hue), far = (o.x - eye.x) ** 2 + (o.z - eye.z) ** 2 > near2; this.ranks.get(manOf(o.id, o.hue))![far ? 1 : 0].put(o.who, o.x, 0, o.z, o.yaw, e, e, 0, 0.8, h.r * 0.8, h.g * 0.78, h.b * 0.75, 1); if (this.horses && o.c.horse >= 0) { const k = COAT[Math.floor(o.hue * 5)], g = o.c.horse + o.c.n - 1; this.horses.put(o.who, o.x, 0, o.z, o.yaw, g, g, 0, 0.6, k.r, k.g, k.b, 1); } }
    // The crews of the elephants ride along.
    for (const e of this.b.beasts) CREW.forEach((c, k) => {
      if (!e.crew[k] || e.dead) return; const B = e.bones[0], p = tmp.copy(c).applyQuaternion(B.q).add(B.p), far = (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 > near2, r = this.ranks.get('bowman')![far ? 1 : 0], h = dyeOf('bowman', ((e.id * 3 + k) * 0.17) % 1); let clip: Clip, t = 0;
      if (k === 2) { clip = clips.get('saddlebow:idle')!; p.y -= 1.61; t = e.time * clip.fps + e.id * 9; } else { const u = e.loose[k]; clip = clips.get(u < 1.3 || u > 2.5 ? 'bow:swing' : 'bow:idle')!; t = (u < 1.3 ? 1.3 - u : u > 2.5 ? Math.min(1.99, 1.3 + (3.4 - u)) : e.time) * clip.fps; }
      const a = clip.loop ? Math.floor(t) % clip.n : Math.min(clip.n - 1, Math.floor(t)), b = clip.loop ? (a + 1) % clip.n : Math.min(clip.n - 1, a + 1); r.put(CREW_OF(e, k), p.x, Math.max(0, Math.round(p.y * 100)), p.z, e.heading, clip.row + a, clip.row + b, t % 1, 0, h.r, h.g, h.b, 1);
    });
    for (const [a, b] of this.ranks.values()) { a.end(); b.end(); } this.horses?.end(); if (this.sun) this.casts.end();
  }
  /** A real man is laid among the fallen: keep the very pose he lies in. */
  freeze(s: Soldier, fig: Figure) {
    const m = man!, row = m.rows + (next++ % CORPSES), B = m.bones, p = new V(), q = new Q(), z = new V(), mm = new M4(), c = fig.f.pos; const skel = fig.head.body.skel, bones = fig.head.body.bones; fig.sync(1, 0); const o = row * B * 8;
    for (let i = 0; i < B - 2; i++) { mm.multiplyMatrices(bones[i].matrixWorld, skel.boneInverses[i]).decompose(p, q, z); m.data.set([q.x, q.y, q.z, q.w, p.x - c.x, p.y, p.z - c.z, fig.without(i) ? 0 : 1], o + i * 8); } for (let i = B - 2; i < B; i++) m.data.set([0, 0, 0, 1, 0, -3, 0, 0], o + i * 8);
    m.t.needsUpdate = true; s.still = row; this.dead.set(s, { x: c.x, z: c.z });
  }
  dispose() { for (const r of this.ranks.values()) for (const k of r) k.dispose(); this.horses?.dispose(); this.casts.dispose(); this.group.removeFromParent(); }
}
const COAT = COATS.map((c) => new THREE.Color(c.body).multiplyScalar(1.15));
