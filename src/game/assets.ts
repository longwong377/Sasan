// Loads bodies, armour, surfaces and places, and counts progress for the loading screen.
import * as THREE from 'three/webgpu';
import { openPack, type Pack, type Ref } from '../data/pack';
import { canSqueeze, squeeze } from './squeeze';

const BASE = 'assets/';
export interface MeshInfo {
  lo: number[]; hi: number[]; count: number; tris: number; pos: Ref; nrm: Ref; tan: Ref; uv: Ref; uvlo: number[]; uvhi: number[]; idx: Ref;
  joints?: Ref; weights?: Ref; tile?: Ref; tlo?: number[]; thi?: number[]; col?: Ref;
}
export interface Shape { pos: Float32Array; nrm: Float32Array; tan: Float32Array; uv: Float32Array; tile: Float32Array | null; joints: Uint16Array | null; weights: Float32Array | null; col: Float32Array | null; idx: Uint32Array }

export const progress = { done: 0, total: 0, onchange: () => {} };
async function track<T>(p: Promise<T>): Promise<T> { progress.total++; progress.onchange(); const r = await p; progress.done++; progress.onchange(); return r; }

/** Asks again a few times before giving up: a dropped connection is not the end of the story. */
async function get(url: string): Promise<Response> {
  for (let k = 0; ; k++) { try { const r = await fetch(url); if (r.ok) return r; if (r.status === 404 || k > 2) throw new Error(`Could not load ${url} (${r.status})`); } catch (e) { if (k > 2 || /\(404\)/.test(String(e))) throw e; } await new Promise((n) => setTimeout(n, 400 * 3 ** k)); }
}
/** In the finished build the many small files travel in a few bundles, made by vite.config.ts: a count, an index, then the files end to end. */
const BUNDLED: Record<string, string> = import.meta.env.PROD ? { g: 'kit', w: 'kit', man: 'kit', c: 'ranks', h: 'horse', e: 'elephant', q: 'wild', t: 'stone', t_steppe: 'land', t_earth: 'land', t_rock: 'land', t_snow: 'land', t_brick: 'walls', t_plaster: 'walls', t_flags: 'walls', t_rubble: 'walls', o: 'props', crowd: 'ranks' } : {};
type Bundle = { at: Record<string, [number, number]>; data: ArrayBuffer }; const bundles = new Map<string, Promise<Bundle>>();
const within = (name: string) => { const w = name.split('_'); return BUNDLED[`${w[0]}_${w[1]}`] ?? BUNDLED[w[0]]; };
async function file(name: string, end: string): Promise<Blob> {
  const g = within(name); if (!g) { return (await get(`${BASE}${name}${end}`)).blob(); }
  let b = bundles.get(g); if (!b) { b = get(`${BASE}${g}.json`).then(async (r) => { const t = atob((await r.text()).slice(1, -1)), raw = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) raw[i] = t.charCodeAt(i); const data = raw.buffer, n = new DataView(data).getUint32(0, true); return { at: JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n))), data }; }); bundles.set(g, b); b.catch(() => bundles.delete(g)); }
  const { at, data } = await b, q = at[name + end]; if (!q) throw new Error(`Could not find ${name}`); return new Blob([new Uint8Array(data, q[0], q[1])], { type: end === '.webp' ? 'image/webp' : 'application/json' });
}
/** A file of text, with no place in the loading bar. */ export const textOf = (name: string) => file(name, '.json').then((b) => b.text());
const packs = new Map<string, Promise<Pack>>(), textures = new Map<string, THREE.Texture>(), waits = new Set<Promise<unknown>>();
/** Pictures are kept at this share of their size: less memory for smaller machines. */ let share = 1; export const setShare = (k: number) => { share = k; };
export function pack(name: string): Promise<Pack> {
  let p = packs.get(name);
  if (!p) { p = track(file(name, '.json').then((b) => b.text()).then((t) => openPack(JSON.parse(t)))); packs.set(name, p); p.catch(() => packs.delete(name)); }
  return p;
}
async function decode(b: Blob): Promise<ImageBitmap> {
  const o: ImageBitmapOptions = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, i = await createImageBitmap(b, o); if (share >= 1 || Math.min(i.width, i.height) < 512) return i;
  const w = Math.round(i.width * share), h = Math.round(i.height * share); i.close(); return createImageBitmap(b, { ...o, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
}
/** A picture to be read point by point, the same way up as the rest. */ export const picture = (name: string) => file(name, '.webp').then(decode);
/** Skies show every step, and a few surfaces carry a different thing in each colour: these stay as they are. */ const AS_IS = /^(sky_|d_|t_strands|t_mail_n|p_(?!yard|vault|temple)\w+_x)/;
/** Skies hold real brightness, kept in the file as c / (1 + c): see tools/forge/sky.py. */
let table: Uint32Array | null = null;
/** A small float with `m` bits after the point, as the graphics card packs three to a word. */
const tiny = (v: number, m: number, d: number) => { if (v < 2 ** -14) return Math.floor((v / 2 ** -14) * 2 ** m + d); const e = Math.floor(Math.log2(v)), f = Math.floor((v / 2 ** e - 1) * 2 ** m + d); return Math.min(((e + 15) << m) + f, (31 << m) - 1); };
async function light(i: ImageBitmap) {
  // Sixteen ways of rounding, spread like grain, so that the coarse steps of the small floats never show as bands.
  if (!table) { table = new Uint32Array(16 * 256 * 3); for (let g = 0; g < 16; g++) for (let k = 0; k < 256; k++) { const s = Math.min(k, 254) / 255, l = s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4, v = l / (1 - l), d = (g + 0.5) / 16, n = (g * 256 + k) * 3; table[n] = tiny(v, 6, d); table[n + 1] = tiny(v, 6, d) << 11; table[n + 2] = tiny(v, 5, d) << 22; } }
  const w = i.width, h = i.height, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0); const a = x.getImageData(0, 0, w, h).data, o = new Uint32Array(w * h); let r = 1;
  for (let k = 0, q = 0; k < o.length; k++, q += 4) { r = (Math.imul(r, 1664525) + 1013904223) | 0; const g = ((r >>> 24) & 15) * 768; o[k] = table[g + a[q] * 3] | table[g + a[q + 1] * 3 + 1] | table[g + a[q + 2] * 3 + 2]; }
  return { data: o, width: w, height: h };
}
let turn = 0; const LASTING = /^(t_|o_|man)/;
/** A new bout begins: whatever nobody has asked for since the bout before last may go. */
export function nextTurn() { turn++; }
export const sweep = (place: string) => forget((t) => !LASTING.test(t.userData.name) && t.userData.used < turn - 1 && !t.userData.name.startsWith(`p_${place}_`) && t.userData.name !== `sky_${place}`);
/** Give back the memory of pictures nobody is looking at. */
export function forget(which: (t: THREE.Texture) => boolean) { for (const [k, t] of textures) if (which(t)) { t.userData.gone = true; t.dispose(); (t.image as ImageBitmap | null)?.close?.(); textures.delete(k); } }
export function texture(name: string, srgb = false, repeat = false): THREE.Texture {
  const key = `${name}|${srgb}|${repeat}`;
  let t = textures.get(key);
  if (!t) {
    const small = !AS_IS.test(name) && canSqueeze(), q: THREE.Texture = (t = small ? new THREE.CompressedTexture([], 4, 4, THREE.RGBA_BPTC_Format as THREE.CompressedPixelFormat) : new THREE.Texture()); q.flipY = false; q.userData.name = name;
    const w: Promise<unknown> = track(file(name, '.webp').then((b) => decode(b)).then(async (i) => {
      if (name.startsWith('sky_')) { const h = await light(i); i.close(); if (q.userData.gone) return; q.image = h; q.needsUpdate = true; return; }
      const p = small ? await squeeze(i, srgb).catch(() => null) : null; if (q.userData.gone) { i.close(); return; }
      if (p) { i.close(); q.mipmaps = p as never; q.image = { width: p[0].width, height: p[0].height }; } else { if (small) { (q as { isCompressedTexture?: boolean }).isCompressedTexture = false; q.format = THREE.RGBAFormat; q.generateMipmaps = true; } q.image = i; } if (p) { q.minFilter = THREE.LinearMipmapLinearFilter; } q.needsUpdate = true;
    }));
    if (name.startsWith('sky_')) { (q as { isDataTexture?: boolean }).isDataTexture = true; q.type = (THREE as unknown as { UnsignedInt101111Type: THREE.TextureDataType }).UnsignedInt101111Type; q.format = THREE.RGBFormat; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.image = { data: new Uint32Array(1), width: 1, height: 1 }; srgb = false; }
    waits.add(w); w.then(() => waits.delete(w), () => { textures.delete(key); setTimeout(() => waits.delete(w), 0); });
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    textures.set(key, t);
  }
  t.userData.used = turn; return t;
}
/** Resolves once every picture asked for so far has arrived. */
export const settled = async () => { while (waits.size) await Promise.all(waits); };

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
  set('position', s.pos, 3); g.setAttribute('home', g.attributes.position); set('normal', s.nrm, 3); set('tangent', s.tan, 4); set('uv', s.uv, 2);
  if (s.tile) set('tile', s.tile, 2);
  if (s.col) set('color', s.col, 3);
  if (s.joints) { set('skinIndex', s.joints, 4); set('skinWeight', s.weights!, 4); }
  g.setIndex(new THREE.BufferAttribute(s.idx, 1)); return g;
}
