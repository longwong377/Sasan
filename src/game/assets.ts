// Loads bodies, armour, surfaces and places, and counts progress for the loading screen.
import * as THREE from 'three/webgpu';
import { openPack, type Pack, type Ref } from '../data/pack';

const BASE = 'assets/';
export interface MeshInfo {
  lo: number[]; hi: number[]; count: number; tris: number; pos: Ref; nrm: Ref; tan: Ref; uv: Ref; uvlo: number[]; uvhi: number[]; idx: Ref;
  joints?: Ref; weights?: Ref; tile?: Ref; tlo?: number[]; thi?: number[]; col?: Ref;
}
export interface Shape { pos: Float32Array; nrm: Float32Array; tan: Float32Array; uv: Float32Array; tile: Float32Array | null; joints: Uint16Array | null; weights: Float32Array | null; col: Float32Array | null; idx: Uint32Array }

export const progress = { done: 0, total: 0, onchange: () => {} };
async function track<T>(p: Promise<T>): Promise<T> { progress.total++; progress.onchange(); const r = await p; progress.done++; progress.onchange(); return r; }

/** In the finished build the many small files travel in a few bundles, made by vite.config.ts: a count, an index, then the files end to end. */
const BUNDLED: Record<string, string> = import.meta.env.PROD ? { g: 'kit', w: 'kit', man: 'kit', c: 'ranks', h: 'horse', e: 'elephant', t: 'stone', o: 'stone', crowd: 'ranks' } : {};
type Bundle = { at: Record<string, [number, number]>; data: ArrayBuffer }; const bundles = new Map<string, Promise<Bundle>>();
const within = (name: string) => BUNDLED[name.split('_')[0]];
async function file(name: string, end: string): Promise<Blob> {
  const g = within(name); if (!g) { const r = await fetch(`${BASE}${name}${end}`); if (!r.ok) throw new Error(`Could not load ${name}`); return r.blob(); }
  let b = bundles.get(g); if (!b) { b = fetch(`${BASE}${g}.json`).then(async (r) => { if (!r.ok) throw new Error(`Could not load ${g}`); const t = atob((await r.text()).slice(1, -1)), raw = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) raw[i] = t.charCodeAt(i); const data = raw.buffer, n = new DataView(data).getUint32(0, true); return { at: JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n))), data }; }); bundles.set(g, b); }
  const { at, data } = await b, q = at[name + end]; if (!q) throw new Error(`Could not find ${name}`); return new Blob([new Uint8Array(data, q[0], q[1])], { type: end === '.webp' ? 'image/webp' : 'application/json' });
}
const packs = new Map<string, Promise<Pack>>(), textures = new Map<string, THREE.Texture>(), waits: Promise<unknown>[] = [];
export function pack(name: string): Promise<Pack> {
  let p = packs.get(name);
  if (!p) { p = track(file(name, '.json').then((b) => b.text()).then((t) => openPack(JSON.parse(t)))); packs.set(name, p); }
  return p;
}
const loader = new THREE.TextureLoader();
export function texture(name: string, srgb = false, repeat = false): THREE.Texture {
  const key = `${name}|${srgb}|${repeat}`;
  let t = textures.get(key);
  if (!t) {
    let ok: () => void = () => {}, no: (e: unknown) => void = () => {};
    waits.push(track(new Promise<void>((a, b) => { ok = a; no = b; })));
    if (within(name)) { const q = (t = new THREE.Texture()); q.flipY = false; void file(name, '.webp').then((b) => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then((i) => { q.image = i; q.needsUpdate = true; ok(); }).catch(no); } else t = loader.load(`${BASE}${name}.webp`, () => ok(), undefined, () => no(new Error(`Could not load ${name}`)));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    textures.set(key, t);
  }
  return t;
}
/** Resolves once every picture asked for so far has arrived. */
export const settled = async () => { for (let n = -1; n !== waits.length; ) { n = waits.length; await Promise.all(waits); } };

const spread = (a: Uint16Array, lo: number[], hi: number[], n: number) => {
  const o = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) { const k = i % n; o[i] = lo[k] + (a[i] / 65535) * (hi[k] - lo[k]); }
  return o;
};
export function shape(p: Pack, m: MeshInfo): Shape {
  const n = m.count, nr = p.get(m.nrm) as Int8Array, tn = p.get(m.tan) as Int8Array;
  const nrm = new Float32Array(n * 3), tan = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) nrm[i * 3 + k] = nr[i * 4 + k] / 127; for (let k = 0; k < 4; k++) tan[i * 4 + k] = tn[i * 4 + k] / 127; }
  const w = m.weights ? (p.get(m.weights) as Uint8Array) : null;
  return {
    pos: spread(p.get(m.pos), m.lo, m.hi, 3), nrm, tan, uv: spread(p.get(m.uv), m.uvlo, m.uvhi, 2),
    tile: m.tile ? spread(p.get(m.tile), m.tlo!, m.thi!, 2) : null, joints: m.joints ? Uint16Array.from(p.get(m.joints)) : null,
    weights: w ? Float32Array.from(w, (v) => v / 255) : null, col: m.col ? Float32Array.from(p.get(m.col) as Uint8Array, (v) => v / 255) : null, idx: Uint32Array.from(p.get(m.idx)),
  };
}
export function geometry(s: Shape): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), set = (n: string, a: any, k: number) => g.setAttribute(n, new THREE.BufferAttribute(a, k));
  set('position', s.pos, 3); set('normal', s.nrm, 3); set('tangent', s.tan, 4); set('uv', s.uv, 2);
  if (s.tile) set('tile', s.tile, 2);
  if (s.col) set('color', s.col, 3);
  if (s.joints) { set('skinIndex', s.joints, 4); set('skinWeight', s.weights!, 4); }
  g.setIndex(new THREE.BufferAttribute(s.idx, 1)); return g;
}
