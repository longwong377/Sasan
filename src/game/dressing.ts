// What makes a place look used: stones and bones underfoot, and on a battlefield the gear of the men who were here first.
import * as THREE from 'three/webgpu';
import { Matte } from './skinlight';
import { abs, attribute, cameraPosition, dot, faceDirection, float, instancedBufferAttribute, max, mix, mx_noise_float, normalGeometry, normalWorld, positionGeometry, positionLocal, positionView, positionWorld, pow, reflectVector, smoothstep, step, texture as tex, time, transformNormalToView, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { above } from './air';
import { Arm, loadArms } from './arms';
import { geometry, pack, picture, shape, texture, type MeshInfo, type Shape } from './assets';
import type { Pack, Ref } from '../data/pack';
import type { GroundMap } from './gore';
import { bent, facing, hardMaterial, lift, wet } from './materials';
import { weathered, windward } from './weather';

/** Loose stones that lie where they lie in the world, but are only ever drawn near whoever is watched. */
export class Stones {
  readonly mesh: THREE.Mesh; readonly mid: any = uniform(new THREE.Vector2()); private readonly all: number;
  /** How many of them are drawn; the big ones are few and are missed when they go. */
  share(k: number): void { (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(this.all * (this.big ? Math.sqrt(k) : k)); }
  constructor(n: number, span: number, hue: [number, number, number], clear: number, private readonly big = false) {
    this.all = n;
    const b = new THREE.IcosahedronGeometry(1, big ? 2 : 0), g = new THREE.InstancedBufferGeometry(), P0 = b.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P0.count; i++) { v.fromBufferAttribute(P0, i); const k = big ? 0.82 + 0.20 * Math.sin(v.x * 2.3 + 1) * Math.sin(v.z * 2.7 + v.y * 1.9 + 2) + 0.07 * Math.sin(v.x * 6.1 + v.y * 4.3) * Math.cos(v.z * 5.3) - 0.16 * Math.max(0, v.x * 0.5 + v.y * 0.7 - 0.45) : 0.78 + 0.34 * Math.abs(Math.sin(v.x * 5.1 + v.y * 3.7) * Math.cos(v.z * 4.3 + v.y * 2.1)); P0.setXYZ(i, v.x * k, Math.max(-0.35, v.y * 0.62 * k), v.z * k * 0.86); } b.computeVertexNormals();
    g.setAttribute('position', P0); g.setAttribute('normal', b.attributes.normal); g.instanceCount = n; const r = new Float32Array(n * 4); let s = big ? 917 : 91; for (let i = 0; i < r.length; i++) r[i] = (s = (s * 16807) % 2147483647) / 2147483647;
    const R: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(r, 4), 'vec4'), low = this.mid.sub(span / 2), p: any = R.xy.mul(span).sub(low).mod(vec2(span, span)).add(low), d = p.sub(this.mid).length(), a: any = R.z.mul(39), ca = a.cos(), sa = a.sin(), P: any = positionGeometry, N: any = normalGeometry, spot = smoothstep(-0.12, 0.32, mx_noise_float(vec3(p.mul(0.21), 4)));
    const size = (big ? R.w.pow(4).mul(0.21).add(0.05) : R.w.pow(3).mul(0.030).add(0.009)).mul(spot.mul(0.8).add(0.2)).mul(smoothstep(span / 2, span / 2 - 4, d)).mul(clear ? step(clear, max(p.x.abs(), p.y.abs())).mul(0.8).add(0.2) : float(1)), spin = (q: any): any => vec3(q.x.mul(ca).add(q.z.mul(sa)), q.y, q.z.mul(ca).sub(q.x.mul(sa)));
    const m = new Matte(); m.positionNode = vec3(p.x, 0, p.y).add(spin(P.mul(vec3(R.z.mul(0.5).add(0.8), R.y.mul(0.5).add(0.6), 1))).mul(size)); m.normalNode = (varying(transformNormalToView(spin(N) as never) as any, 'v_stn') as any).normalize();
    const at: any = varying(P.mul(0.31).add(R.xyz), 'v_stp'), k: any = varying(R.w.mul(7).fract(), 'v_stk'), c: any = (tex(texture('t_rock_c', true, true), at.xy.add(at.z)) as any).g; m.colorNode = mix(vec3(...hue), vec3(0.42, 0.38, 0.32), k.mul(0.5)).mul(c.mul(2.4).add(0.25)).mul(varying(smoothstep(-0.3, 0.5, P.y), 'v_sth').mul(0.5).add(0.5)); m.roughnessNode = float(0.88); m.envMapIntensity = 0.7;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false;
  }
}

/** Arrows standing in the earth, spears broken off or driven in, shields let fall. */
export async function aftermath(seed: number, wide: number, deep: number, ours: string, theirs: string, edge: { x: number; z: number; drop?: boolean }): Promise<THREE.Group> {
  /* nothing stands up in paving */ const hard = !!edge.drop, G = new THREE.Group(), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1); let s = 7 + seed * 131; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const roman = theirs === 'scutum', kinds = ['spear', 'shield', ...(roman ? ['scutum'] : []), 'sasanian-sword']; await loadArms(kinds); const A = await pack('w_arrow'), ag = geometry(shape(A, A.meta.mesh));
  // They fell in knots, where the lines met, not evenly over the field.
  const knots = Array.from({ length: 9 }, () => [(r() - 0.5) * 2 * wide, (r() - 0.5) * 2 * deep]), put = (far = 5) => { const k = knots[Math.floor(r() * knots.length)], a = r() * 6.283, d = r() * r() * far; p.set(k[0] + Math.cos(a) * d, 0, k[1] + Math.sin(a) * d); };
  const lay = (g: THREE.BufferGeometry, m: THREE.Material, n: number, pose: (i: number) => void) => { const I = new THREE.InstancedMesh(g, m, n); for (let i = 0; i < n; i++) { put(); pose(i); /* nothing stands on the river, or in a wall */ p.x = Math.max(-edge.x, Math.min(edge.x, p.x)) * (Math.abs(p.x) > edge.x ? 0.55 + 0.45 * r() : 1); p.z = Math.max(-edge.z, Math.min(edge.z, p.z)); I.setMatrixAt(i, M.compose(p, q, one)); } I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.matrixAutoUpdate = false; G.add(I); };
  lay(ag, hardMaterial('w_arrow', null), 130, () => { p.x += (r() - 0.5) * 9; p.z += (r() - 0.5) * 9; if (hard) { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, Math.PI / 2)); p.y = 0.015; return; } q.setFromAxisAngle(Y, (r() - 0.5) * 0.9 + (r() < 0.5 ? 0 : Math.PI)).multiply(t.setFromAxisAngle(X, Math.PI - 0.5 - r() * 0.5)); p.add(D.set(0, -0.30, 0).applyQuaternion(q)); });
  const arm = (id: string, board = '') => { const a = new Arm(id, board); a.smear(0.35); return a.mesh; };
  { const a = arm('spear'); lay(a.geometry, a.material as THREE.Material, 24, (i) => { if (i % 3 && !hard) { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, Math.PI + (r() - 0.5) * 1.1)); p.y = 1.35 + r() * 0.2; } else { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, Math.PI / 2)); p.y = 0.03; } }); }
  { const boards = new Set([ours, theirs]); for (const [id, board] of [['shield', boards.has('scutum') ? '' : theirs], ['shield', ours], ...(roman ? [['scutum', '']] : [])]) { const a = arm(id, board === 'scutum' ? '' : board); lay(a.geometry, a.material as THREE.Material, 9, (i) => { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, (i % 4 ? -Math.PI / 2 : -0.5) + (r() - 0.5) * 0.24)); if (i % 4 && r() < 0.4) q.multiply(t.setFromAxisAngle(Y, Math.PI)); p.y = i % 4 ? 0.07 : 0.26; }); } }
  { const a = arm('sasanian-sword'); lay(a.geometry, a.material as THREE.Material, 9, (i) => { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(i % 3 ? X : Z, i % 3 ? Math.PI / 2 : Math.PI + (r() - 0.5) * 0.6)); p.y = i % 3 ? 0.03 : 0.72; if (hard && !(i % 3)) { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, Math.PI / 2)); p.y = 0.03; } }); }
  return G;
}
const D = new THREE.Vector3();
export function strike(g: THREE.Group) { g.traverse((o) => { if (o instanceof THREE.InstancedMesh) { (o.material as THREE.Material).dispose(); o.dispose(); } }); g.removeFromParent(); }

/** What a burning street drops into the road: heaps of brick under the broken walls, roof beams burnt through and still glowing, and embers between them. */
export function wreckage(fires: [number, number, number, number][]): THREE.Group {
  const G = new THREE.Group(), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), k = new THREE.Vector3(); let s = 4711; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const brick: THREE.Matrix4[] = [], beam: THREE.Matrix4[] = [], coal: number[] = [];
  for (const [x, , z, big] of fires) {
    if (big !== 1.5) continue; const e2 = Math.sign(x), wall = x - e2 * 1.9;
    for (let h = 0; h < 2; h++) { const cz = z + (h ? 2.1 : -2.4) + (r() - 0.5), cx = wall - e2 * (0.35 + 0.3 * r()), R = 0.9 + 0.7 * r(); for (let i = 0; i < 64; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.75) * R * (i > 52 ? 2.3 : 1), t = Math.max(0, 1 - d / R); p.set(cx + Math.cos(a) * d * 0.8, 0.02 + t * R * 0.52 * r(), cz + Math.sin(a) * d * 1.25); if (Math.abs(p.x) > Math.abs(wall) - 0.08) p.x = e2 * (Math.abs(wall) - 0.08); const u = 0.5 + 0.6 * r(); k.set(0.30 * (r() < 0.45 ? 0.5 : 1), 0.085, 0.30 * u); brick.push(M.compose(p, q.setFromEuler(e.set((r() - 0.5) * 1.5 * (0.3 + t), r() * 6.283, (r() - 0.5) * 1.5 * (0.3 + t))), k).clone()); } }
    for (let i = 0; i < 4; i++) { const L = 1.5 + 1.7 * r(), lean = i < 2 ? 0.45 + 0.5 * r() : 0.04 + 0.07 * r(); p.set(wall - e2 * (Math.cos(lean) * L * 0.5 + 0.05 + (i > 1 ? r() * 0.9 : 0)), Math.sin(lean) * L * 0.5 + 0.09, z + (r() - 0.5) * 5.2); q.setFromEuler(e.set((r() - 0.5) * 0.4, (r() - 0.5) * 1.1, e2 * lean)); beam.push(M.compose(p, q, k.set(L, 0.15 + 0.05 * r(), 0.15 + 0.05 * r())).clone()); for (let c = 0; c < 9; c++) coal.push(p.x + (r() - 0.5) * L, p.z + (r() - 0.5) * 0.9, 0.012 + 0.030 * r() * r(), r()); }
  }
  const box = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1), lay = (m: THREE.Material, l: THREE.Matrix4[]) => { const I = new THREE.InstancedMesh(box, m, l.length); l.forEach((t, i) => I.setMatrixAt(i, t)); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.matrixAutoUpdate = false; G.add(I); };
  const W: any = positionWorld, grit: any = mx_noise_float(W.mul(17)).mul(0.5).add(0.5), a = new Matte(); a.colorNode = mix(vec3(0.235, 0.150, 0.095), vec3(0.055, 0.043, 0.036), smoothstep(0.35, 0.75, mx_noise_float(W.mul(2.1)).mul(0.5).add(0.5).add(grit.mul(0.25)))).mul(grit.mul(0.5).add(0.7)) as any; a.roughnessNode = float(0.95); lay(a, brick);
  // Burnt wood splits into small squares, and the splits are where it is still alight.
  const coalish: any = mx_noise_float(W.mul(vec3(26, 34, 34))).mul(0.6).add(mx_noise_float(W.mul(61)).mul(0.5)), hot: any = smoothstep(0.02, 0.55, coalish).mul(smoothstep(0.08, 0.55, mx_noise_float(vec3(W.x.mul(2.1), W.y.mul(1.5), W.z.mul(2.1)).add(vec3(0, (time as any).mul(0.16), 0))))), b = new Matte(); b.colorNode = vec3(0.022, 0.019, 0.018).add(vec3(0.05).mul(grit.mul(grit)).mul(smoothstep(0.3, 0.9, normalWorld.y))) as any; b.roughnessNode = float(0.8); b.emissiveNode = vec3(1, 0.17, 0.022).mul(hot).mul(2.4) as any; lay(b, beam);
  const g = new THREE.InstancedBufferGeometry(), o = new THREE.OctahedronGeometry(1, 0); g.setAttribute('position', o.attributes.position); g.setAttribute('normal', o.attributes.normal); g.instanceCount = coal.length / 4; const C: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(coal), 4), 'vec4'), c = new THREE.MeshBasicNodeMaterial(); c.positionNode = vec3(C.x, C.z.mul(0.5), C.y).add((positionGeometry as any).mul(C.z)); c.colorNode = mix(vec3(0.03, 0.02, 0.018), vec3(1, 0.20, 0.03).mul(2.6), varying(smoothstep(0.25, 0.9, ((time as any).mul(C.w.mul(1.3).add(0.5)).add(C.w.mul(40)) as any).sin().mul(0.35).add(C.w)), 'v_coal')) as any; const I = new THREE.Mesh(g, c); I.frustumCulled = false; G.add(I);
  return G;
}

/** What small things are made of, in the order of tools/forge/kit.py: how rough, how much metal, how much cloth. */
const STUFF: [number, number, number][] = [[0.82, 0, 0], [0.80, 0, 0], [0.95, 0, 0], [0.80, 0, 0], [0.82, 0, 0], [0.88, 0, 0.5], [0.92, 0, 1], [0.92, 0, 0], [0.86, 0, 0], [0.94, 0, 0], [0.90, 0, 0], [0.62, 0.8, 0], [0.72, 0, 0], [0.92, 0, 1], [0.86, 0, 0], [0.96, 0, 0], [0.10, 0, 0], [0.40, 1, 0], [0.85, 0, 0.7]];
/** The same for what lies on the ground. */ const LAID = [0.94, 0.90, 0.93, 0.42, 0.86, 0.90, 0.92, 0.95, 0.84, 0.86, 0.94, 0.88, 0.95];
interface KitMesh extends MeshInfo { cut: number; vcut: number } interface Marks { pos: Ref; nrm: Ref; tan: Ref; uv: Ref; lay: Ref; lit: Ref; idx: Ref; count: number }
/** What a place says about its things: which, where, and the light that falls on each point of them. */
export interface KitMeta { names?: string[]; at?: Ref; lit?: Ref; own?: KitMesh; marks?: Marks }
const stacks = new Map<string, Promise<THREE.DataArrayTexture>>();
/** Square pictures one above the other in a file, made into one stack for the graphics card. */
function stack(name: string, srgb: boolean) {
  let p = stacks.get(name); if (p) return p; p = (async () => {
    const im = await picture(name), w = im.width, n = Math.round(im.height / w), c = Object.assign(document.createElement('canvas'), { width: w, height: im.height }), x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0); im.close(); const data = new Uint8Array(w * w * 4 * n);
    /* The picture arrives upside down, as pictures do for the graphics card, so the first is the last. */ for (let l = 0; l < n; l++) data.set(x.getImageData(0, (n - 1 - l) * w, w, w).data, l * w * w * 4);
    const t = new THREE.DataArrayTexture(data, w, w, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
  })(); stacks.set(name, p); p.catch(() => stacks.delete(name)); return p;
}
export interface Air { top: number; fire: number; soft: number; burn: number; dim: any; flick: any; /** Where the live shadows stop, from the middle. */ mid: any; near: number; far: number; dust: [number, number, number]; snow: boolean; town: boolean; turn: any }

/** A thing stood on the ground for one scene: what, where, turned how far, how big, coloured how. */
export type Prop = [name: string, x: number, z: number, yaw?: number, size?: number, tint?: [number, number, number], y?: number];
/** The same things, put down by hand. Nobody has worked out the light for them beforehand, so they take what falls on open ground there. */
export async function lay(list: Prop[], air: Air, open: number, ground: GroundMap): Promise<THREE.Mesh[]> {
  const K = await pack('p_kit'), names = [...new Set(list.map((p) => p[0]))], at = new Float32Array(list.length * 16); let n = 0;
  list.forEach(([name, x, z, yaw = 0, k = 1, tint = [1, 1, 1], h], i) => { /* what is spread on the ground lies on top of its small stones */ const y = h ?? (/^(mat|rug)\d/.test(name) ? 0.05 + (i % 5) * 0.004 : 0); const c = Math.cos(yaw) * k, s = Math.sin(yaw) * k; at.set([names.indexOf(name), x, y, z, c, 0, -s, 0, k, 0, s, 0, c, ...tint], i * 16); n += (K.meta.models[name] as KitMesh).count; });
  const lit = new Uint8Array(n * 5); for (let i = 0; i < lit.length; i += 5) { lit[i] = lit[i + 1] = lit[i + 2] = open; lit[i + 3] = 0; lit[i + 4] = 200; } const refs = { at, lit } as Record<string, unknown>;
  return furnish({ meta: {}, get: (r: unknown) => refs[r as string] } as unknown as Pack, { names, at: 'at' as unknown as Ref, lit: 'lit' as unknown as Ref } as KitMeta, air, ground);
}

/** Everything people have left about a place, joined into a few meshes, and the paths and litter on its ground. */
export async function furnish(k: Pack, meta: KitMeta, air: Air, ground: GroundMap): Promise<THREE.Mesh[]> {
  const out: THREE.Mesh[] = [], [kc, kn, lc, ln, K] = await Promise.all([stack('o_kit_c', true), stack('o_kit_n', false), meta.marks ? stack('o_lay_c', true) : null, meta.marks ? stack('o_lay_n', false) : null, meta.names?.length ? pack('p_kit') : null]);
  const light = (m: THREE.MeshStandardNodeMaterial, L: any, burn: any, hollow: any) => { const soft = L.xyz.mul(L.xyz).mul(air.top * Math.PI * air.soft).mul(air.dim), fire = burn.mul(burn).mul(air.fire * Math.PI * air.burn).mul(air.flick).mul(vec3(1, 0.60, 0.19)), rel: any = positionWorld.xz.sub(air.mid), near = smoothstep(air.near, air.far, max(abs(rel.x), abs(rel.y))); m.lightMapNode = soft.add(fire).mul(hollow); (m as any).receivedShadowNode = (s: any) => s.mul(mix(L.w, float(1), near)); (m as any).setupEnvironment = () => null; };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string, cast: boolean) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = cast; q.receiveShadow = true; q.matrixAutoUpdate = false; out.push(q); return q; };
  if (meta.lit) {
    // Each thing once, then every place it stands in. Quarters of the ground make one mesh each, so that what is behind the eye is not drawn.
    interface Part { s: Shape; info: KitMesh; at: Float32Array | null; first: number } const parts: Part[] = [], lit = k.get(meta.lit) as Uint8Array, kinds = new Map<string, { s: Shape; info: KitMesh; col: Uint8Array }>(); let first = 0;
    const one = (P: Pack, i: KitMesh) => ({ s: shape(P, i), info: i, col: P.get(i.col!) as Uint8Array }), own = meta.own ? one(k, meta.own) : null, cols = new Map<Shape, Uint8Array>(); if (own) { parts.push({ s: own.s, info: own.info, at: null, first: 0 }); cols.set(own.s, own.col); first = own.info.count; }
    if (K && meta.at) { const at = k.get(meta.at) as Float32Array; for (let i = 0; i < at.length; i += 16) { const n = meta.names![at[i]]; let q = kinds.get(n); if (!q) { kinds.set(n, (q = one(K, K.meta.models[n]))); cols.set(q.s, q.col); } parts.push({ s: q.s, info: q.info, at: at.subarray(i + 1, i + 16), first }); first += q.info.count; } }
    const build = (list: Part[], thin: boolean) => {
      let nv = 0, ni = 0; for (const p of list) { const a = thin ? p.info.vcut : 0, b = thin ? p.info.count : p.info.vcut; nv += b - a; ni += (thin ? p.info.tris - p.info.cut : p.info.cut) * 3; } if (!ni) return null;
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Int8Array(nv * 4), U = new Float32Array(nv * 2), C = new Uint8Array(nv * 4), L = new Uint8Array(nv * 4), M = new Uint8Array(nv * 4), I = new Uint32Array(ni); let v = 0, w = 0;
      for (const p of list) {
        const a = thin ? p.info.vcut : 0, b = thin ? p.info.count : p.info.vcut, s = p.s, col = cols.get(s)!, m = p.at, k1 = m ? 1 / Math.hypot(m[3], m[4], m[5]) : 1, base = v - a;
        for (let i = a; i < b; i++, v++) {
          const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2], nx = s.nrm[i * 3], ny = s.nrm[i * 3 + 1], nz = s.nrm[i * 3 + 2], tx = s.tan[i * 4], ty = s.tan[i * 4 + 1], tz = s.tan[i * 4 + 2];
          if (m) for (let q = 0; q < 3; q++) { P[v * 3 + q] = m[q] + m[3 + q] * x + m[6 + q] * y + m[9 + q] * z; N[v * 3 + q] = (m[3 + q] * nx + m[6 + q] * ny + m[9 + q] * nz) * k1; T[v * 4 + q] = Math.round((m[3 + q] * tx + m[6 + q] * ty + m[9 + q] * tz) * k1 * 127); } else { P.set([x, y, z], v * 3); N.set([nx, ny, nz], v * 3); T.set([tx * 127, ty * 127, tz * 127], v * 4); }
          T[v * 4 + 3] = s.tan[i * 4 + 3] * 127; U[v * 2] = s.uv[i * 2]; U[v * 2 + 1] = s.uv[i * 2 + 1]; const l = col[i * 4 + 3], S = STUFF[l], o = (p.first + i) * 5; for (let q = 0; q < 3; q++) C[v * 4 + q] = Math.min(255, col[i * 4 + q] * (m ? m[12 + q] : 1)); C[v * 4 + 3] = l; L.set([lit[o], lit[o + 1], lit[o + 2], lit[o + 3]], v * 4); M.set([lit[o + 4], S[0] * 255, S[1] * 255, S[2] * 255], v * 4);
        }
        const lo = thin ? p.info.cut * 3 : 0, hi = thin ? p.info.tris * 3 : p.info.cut * 3; for (let i = lo; i < hi; i++) I[w++] = s.idx[i] + base;
      }
      const g = new THREE.BufferGeometry(), set = (n: string, a: any, k: number, u = false) => g.setAttribute(n, new THREE.BufferAttribute(a, k, u)); set('position', P, 3); set('normal', N, 3); set('tangent', T, 4, true); set('uv', U, 2); set('hue', C, 4, true); set('lit', L, 4, true); set('more', M, 4, true); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
    };
    const cloth = (thin: boolean) => {
      const m = new Matte(), H: any = varying(attribute('hue', 'vec4'), 'v_kh'), M: any = varying(attribute('more', 'vec4'), 'v_km'), L: any = varying(attribute('lit', 'vec4'), 'v_kl'), l: any = H.w.mul(255).add(0.5).toInt(), S: any = uv(), t: any = (tex(kc, S) as any).depth(l), n: any = (tex(kn, S) as any).depth(l), W: any = positionWorld, up: any = normalWorld.y, hollow: any = n.b.mul(0.6).add(0.4);
      // Weather and hands: paler where it is rubbed, dust on whatever faces up, earth splashed on the lowest hand's breadth.
      const age: any = mx_noise_float(W.mul(2.7)).mul(0.6).add(mx_noise_float(W.mul(9.1)).mul(0.4)), dusty: any = smoothstep(0.25, 0.95, up.add(age.mul(0.35))).mul(M.z.mul(-0.5).add(1)); let col: any = t.rgb.mul(H.rgb.mul(255 / 127)).mul(age.mul(0.16).add(1)).mul(n.b.mul(0.35).add(0.65));
      col = mix(col, vec3(...air.dust).mul(t.g.mul(0.5).add(0.6)), dusty.mul(air.snow ? 0 : 0.26)); col = mix(col, col.mul(vec3(0.60, 0.50, 0.40)), smoothstep(0.34, 0, W.y.add(age.mul(0.08))).mul(0.6)); let rough: any = M.y, metal: any = M.z.mul(dusty.mul(-0.6).add(1));
      if (air.snow) { const s = smoothstep(0.42, 0.68, up.add(age.mul(0.25))).mul(smoothstep(0.18, 0.40, L.y)); col = mix(col, vec3(0.74, 0.79, 0.86), s); rough = mix(rough, float(0.8), s); metal = metal.mul(s.oneMinus()); } if (air.town) col = col.mul(mix(1, 0.45, smoothstep(-0.2, 0.7, age.add(0.1)).mul(0.7)));
      m.colorNode = col; m.roughnessNode = rough; m.metalnessNode = metal; m.normalNode = thin ? (mix(facing(lift(bent(n))), air.turn.mul(vec3(0, 1, 0)), step(17.5, H.w.mul(255)).mul(0.75)) as any).normalize() : facing(lift(bent(n)));
      light(m, L, M.x, hollow); const open: any = L.xyz.dot(vec3(0.33)).pow(2).mul(air.top * Math.PI * 1.4).min(1), F: any = pow(float(1).sub(max(dot(normalWorld, cameraPosition.sub(W).normalize()), 0)), 5), sky: any = above(reflectVector); m.emissiveNode = sky.rgb.min(vec3(4)).mul(open).mul(mix(vec3(F.mul(rough.oneMinus()).mul(0.5)), col, metal.mul(0.85))) as any;
      if (thin) { // light comes through cloth and leaves; both stir
        m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide; const c: any = attribute('more', 'vec4').w, P: any = positionLocal, T2: any = time, sway = c.mul(smoothstep(0.02, 1.3, P.y)), wave = T2.mul(1.7).add(P.x.mul(1.9)).add(P.z.mul(1.3)).sin().mul(0.6).add(T2.mul(2.9).add(P.x.mul(4.1)).sub(P.z.mul(3.1)).sin().mul(0.4)); m.positionNode = P.add(vec3(windward.x, 0, windward.y).mul(sway.mul(wave.mul(0.016).add(0.010)))); (m as any).lightMapNode = (m.lightMapNode as any).mul(M.w.mul(0.35).add(1)).add(vec3(...[0.25, 0.22, 0.16] as [number, number, number]).mul(L.w).mul(M.w).mul(faceDirection.mul(-0.5).add(0.6)).mul(air.dim).mul(air.near > 13 ? 1.6 : 1));
      }
      return m;
    };
    const cx = (p: Part) => (p.at ? (p.at[0] > 0 ? 1 : 0) + (p.at[2] > 0 ? 2 : 0) : 4), solid = cloth(false), thin = cloth(true); for (let q = 0; q < 5; q++) { const g = build(parts.filter((p) => cx(p) === q), false); if (g) add(g, solid, `kit${q}`, true); } const g = build(parts, true); if (g) add(g, thin, 'kit_thin', true);
  }
  if (meta.marks && lc && ln) {
    const o = meta.marks, n = o.count, g = new THREE.BufferGeometry(), lay = k.get(o.lay) as Uint8Array, lit = k.get(o.lit) as Uint8Array, H = new Uint8Array(n * 4), L = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { H.set([lay[i * 3], lay[i * 3 + 1], lay[i * 3 + 2], lit[i * 5 + 4]], i * 4); L.set(lit.subarray(i * 5, i * 5 + 4), i * 4); } const N4 = k.get(o.nrm) as Int8Array, N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) N[i * 3 + q] = N4[i * 4 + q] / 127;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k.get(o.pos)), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('tangent', new THREE.BufferAttribute(new Int8Array(k.get(o.tan)), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(k.get(o.uv)), 2)); g.setAttribute('hue', new THREE.BufferAttribute(H, 4, true)); g.setAttribute('lit', new THREE.BufferAttribute(L, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(k.get(o.idx)), 1)); g.computeBoundingSphere();
    const m = new Matte(), Q: any = varying(attribute('hue', 'vec4'), 'v_mh'), B: any = varying(attribute('lit', 'vec4'), 'v_ml'), l: any = Q.x.mul(255).add(0.5).toInt(), S: any = uv(), t: any = (tex(lc, S) as any).depth(l), nn: any = (tex(ln, S) as any).depth(l), w: any = positionWorld.xz, a: any = varying(attribute('tangent', 'vec4'), 'v_mt'), b = bent(nn), side: any = a.xyz.normalize(), along: any = (normalWorld as any).cross(side), up: any = (normalWorld as any).add(side.mul(b.x)).add(along.mul(b.y).mul(-1)).normalize();
    const A: any = ground.at_, off: any = abs(w.sub(A.xy)), red: any = (tex(ground.tex, w.div(A.z)) as any).r.mul(step(max(off.x, off.y), A.z.mul(0.495))).mul(wet), rag: any = mx_noise_float(vec3(w.mul(0.9), 3)).mul(0.5).add(mx_noise_float(vec3(w.mul(4.3), 7)).mul(0.3)); m.colorNode = t.rgb.mul(Q.z.mul(255 / 127)).mul(rag.mul(0.12).add(1)); m.metalnessNode = float(0); m.roughnessNode = l.equal(3).select(mix(float(0.92), float(0.12), smoothstep(0.022, 0.010, t.g)), float(LAID[0])) as any; m.normalNode = air.turn.mul(up).normalize();
    m.opacityNode = nn.b.mul(Q.y).mul(rag.mul(0.5).add(1.05)).min(1).mul(smoothstep(0.42, 0.12, red)); weathered(m, air.turn, up, { snow: air.snow }); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; light(m, B, Q.w, float(1)); const q = add(g, m, 'kit_marks', false); q.renderOrder = 1; void positionView;
  }
  return out;
}
