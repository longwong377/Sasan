// The men of the ranks as seen from a few steps away. They wear the same painted skin, the same folds, iron and hair as the fighters,
// gathered into a few stacks of pictures so that a whole company can still be drawn in one go.
import * as THREE from 'three/webgpu';
import { abs, attribute, float, fract, max, mix, mx_noise_float, positionView, smoothstep, step, texture as tex, uniform, varying, vec2, vec3 } from 'three/tsl';
import { pack, picture, shape, texture, type MeshInfo } from './assets';
import { mould, reveal, type Folk } from './faces';
import type { Pack } from '../data/pack';

/** One thing a man wears: what it is made of and where its picture lies. Codes: 0 skin, 1 a painted piece, 2 cloth, 3 iron sheets, 4 hair, 5 eyes, 6 a shield. */
export interface Part { code: number; layer?: string; weave?: number; per?: number; tint?: number[]; tint2?: number[]; tint3?: number[]; trim?: number[]; pattern?: string; span?: number; rough?: number; metal?: number; dirt?: number }
export type Rich = MeshInfo & { parts: Part[]; hair: [string, string][] };
/** What holds for everybody of a kind. */
export interface Outfit { parts: Part[]; beard: boolean; hair: boolean; shield?: string }

const SKIN = 1024, WEAR = 512; let skin: [THREE.DataArrayTexture, THREE.DataArrayTexture] | null = null, wear: { names: string[]; a: THREE.DataArrayTexture; b: THREE.DataArrayTexture } | null = null;
const sheets = (data: Uint8Array, size: number, n: number) => { const t = new THREE.DataArrayTexture(data, size, size, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
const reader = (size: number) => { const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; return async (n: string) => { const im = await picture(n); x.clearRect(0, 0, size, size); x.drawImage(im, 0, 0, size, size); im.close?.(); return x.getImageData(0, 0, size, size).data; }; };
/** Pieces that have only folds and no colours of their own. */
const plain = (n: string, parts: Part[]) => parts.find((p) => p.layer === n)!.code > 1 && parts.find((p) => p.layer === n)!.code < 4;
/** Resolves to true if the stack was made anew. */ export async function wardrobe(parts: Part[]): Promise<boolean> {
  if (!skin) {
    const read = reader(SKIN), c = await read('man_c'), n = await read('man_n'), h = await read('man_h'), k = SKIN * SKIN, a = new Uint8Array(k * 4), b = new Uint8Array(k * 4);
    for (let i = 0; i < k * 4; i += 4) { a[i] = c[i]; a[i + 1] = c[i + 1]; a[i + 2] = c[i + 2]; a[i + 3] = h[i + 1]; b[i] = n[i]; b[i + 1] = n[i + 1]; b[i + 2] = h[i]; b[i + 3] = h[i + 2]; } skin = [sheets(a, SKIN, 1), sheets(b, SKIN, 1)];
  }
  const need = [...new Set(parts.map((p) => p.layer).filter((n): n is string => !!n))]; if (wear && need.every((n) => wear!.names.includes(n))) return false;
  const k = WEAR * WEAR * 4, a = new Uint8Array(k * need.length), b = new Uint8Array(k * need.length), read = reader(WEAR);
  for (let l = 0; l < need.length; l++) {
    const n = need[l], only = plain(n, parts), N = await read(n + '_n'), C = only ? null : await read(n + '_c'), M = only ? null : await read(n + '_m'), o = l * k;
    for (let i = 0; i < k; i += 4) { b[o + i] = N[i]; b[o + i + 1] = N[i + 1]; b[o + i + 2] = N[i + 2]; if (C) { a[o + i] = C[i]; a[o + i + 1] = C[i + 1]; a[o + i + 2] = C[i + 2]; a[o + i + 3] = M![i + 1]; b[o + i + 3] = M![i]; } }
  }
  wear?.a.dispose(); wear?.b.dispose(); wear = { names: need, a: sheets(a, WEAR, need.length), b: sheets(b, WEAR, need.length) }; return true;
}

const HEAD = 2, folkOf = (k: string): Folk => (k.startsWith('arab') ? 'arab' : k.startsWith('turk') ? 'steppe' : k.startsWith('dayl') ? 'hills' : /^(roman|buc)/.test(k) ? 'roman' : 'iran');
/** Puts body, clothes and hair of one kind together into one mesh. `share` is how much of the hair is kept. */
export async function tailor(id: string, p: Pack, m: Rich, bones: string[], close: boolean): Promise<THREE.BufferGeometry> {
  const s = shape(p, { ...m, tan: m.nrm, joints: undefined, weights: undefined } as MeshInfo), of = p.get(m.nrm) as Int8Array, js = p.get(m.joints!) as Uint8Array, ws = p.get(m.weights!) as Uint8Array, jaw = bones.indexOf('jaw'), fist: Record<string, number> = { R: bones.indexOf('handR'), L: bones.indexOf('handL') };
  const home = bones.map((b, i) => (i >= jaw ? HEAD : /^(index|middle|ring|little|thumb)/.test(b) ? fist[b.at(-1)!] : i));
  // Hair: as many locks as there is room for, each a little broader to make up for those left out.
  const locks = await Promise.all(m.hair.map(async ([name, what]) => { const q = await pack(name), h = shape(q, q.meta.mesh as MeshInfo), most = ({ mane: 4600, beard: 2400, nape: 1300 } as Record<string, number>)[what] * (close ? 1 : 0.26), n = Math.min(h.idx.length, Math.floor(most) * 3), wide = close ? 1.4 : 2.4, map = new Map<number, number>(), order: number[] = []; for (let i = 0; i < n; i++) { const v = h.idx[i] & ~1; if (!map.has(v)) { map.set(v, order.length); order.push(v, v + 1); } } return { h, order, wide, idx: Array.from({ length: n }, (_, i) => map.get(h.idx[i] & ~1)! + (h.idx[i] & 1)) }; }));
  const n0 = m.count, n = n0 + locks.reduce((a, l) => a + l.order.length, 0), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), U = new Float32Array(n * 2), T = new Float32Array(n * 2), J = new Float32Array(n * 4), tone = new Uint8Array(n * 3), sort = new Uint8Array(n * 4), fit = new Uint8Array(n * 4), idx: number[] = Array.from(s.idx);
  pos.set(s.pos); nrm.set(s.nrm); U.set(s.uv); T.set(s.tile!);
  for (let i = 0; i < n0; i++) {
    const q = m.parts[of[i * 4 + 3]], t = q.tint ?? [1, 1, 1]; J.set([js[i * 2], js[i * 2 + 1], ws[i] / 255, 0], i * 4); for (let k = 0; k < 3; k++) tone[i * 3 + k] = Math.round(Math.sqrt(Math.min(1, t[k])) * 255);
    sort.set([q.code, q.layer ? wear!.names.indexOf(q.layer) : 0, q.weave ?? 0, (q.trim ? 1 : 0) + (q.pattern ? 2 : 0)], i * 4); fit.set([(q.rough ?? 0.6) * 255, (q.metal ?? 0) * 255, (q.dirt ?? 0) * 255, (q.per ?? 0) * 2], i * 4);
  }
  let at = n0; for (const { h, order, wide, idx: ix } of locks) {
    for (const i of ix) idx.push(i + at); order.forEach((v, i) => {
      const o = at + i, w = v ^ 1; for (let k = 0; k < 3; k++) { const mid = (h.pos[v * 3 + k] + h.pos[w * 3 + k]) / 2; pos[o * 3 + k] = mid + (h.pos[v * 3 + k] - mid) * wide; nrm[o * 3 + k] = h.nrm[v * 3 + k]; tone[o * 3 + k] = Math.round((h.col?.[v * 3 + k] ?? 1) * 255); }
      U[o * 2] = h.uv[v * 2]; U[o * 2 + 1] = h.uv[v * 2 + 1]; let a = 0; for (let k = 1; k < 4; k++) if (h.weights![v * 4 + k] > h.weights![v * 4 + a]) a = k; let b = a ? 0 : 1; for (let k = 0; k < 4; k++) if (k !== a && h.weights![v * 4 + k] > h.weights![v * 4 + b]) b = k; const wa = h.weights![v * 4 + a], wb = h.weights![v * 4 + b]; J.set([home[h.joints![v * 4 + a]], home[h.joints![v * 4 + b]], wa / (wa + wb || 1), 0], o * 4); sort[o * 4] = 4;
    }); at += order.length;
  }
  const g = new THREE.BufferGeometry(), set = (k: string, a: THREE.TypedArray, c: number, norm = false) => g.setAttribute(k, new THREE.BufferAttribute(a, c, norm));
  // Two heads each man may lean toward: every mixture of them is somebody else.
  const folk = folkOf(id), seed = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7); [0, 1].forEach((k) => { const w = reveal({ folk, seed: seed + k * 541 + 3 }); w.build = 0; const o = mould(pos, nrm, w, []).pos; for (let i = 0; i < o.length; i++) o[i] = pos[Math.floor(i / 3) * 3 + 1] > 1.44 ? o[i] - pos[i] : 0; set('kin' + k, o, 3); });
  set('position', pos, 3); set('normal', nrm, 3); set('uv', U, 2); set('tile', T, 2); set('jw', J, 4); set('tone', tone, 3, true); set('sort', sort, 4); set('fit', fit, 4, true); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1)); return g;
}

const lin3 = (c?: number[]) => uniform(new THREE.Vector3(...((c ?? [0.2, 0.2, 0.2]) as [number, number, number])));
/** What a point of a man looks like. `pb` where it lies on the standing man, `dyed` the colour his clothes were dyed, `lots` two numbers of his own, `n` the way the surface faces. */
export function livery(o: Outfit, weave: THREE.DataArrayTexture, pb: any, dyed: any, lots: any, n: any) {
  const U: any = varying(attribute('uv', 'vec2'), 'v_ruv'), T: any = varying(attribute('tile', 'vec2'), 'v_rtl'), tone: any = varying(attribute('tone', 'vec3'), 'v_rtn'), S: any = varying(attribute('sort', 'vec4'), 'v_rst'), F: any = varying(attribute('fit', 'vec4'), 'v_rft'), code: any = S.x.round().toVar(), is = (k: number): any => step(abs(code.sub(k)), 0.4), per: any = F.w.mul(127.5), tint: any = tone.mul(tone);
  const layer: any = S.y.add(0.5).toInt(), bent = (t: any): any => t.xy.mul(2).sub(1), sq = (c: any): any => c.pow(2.2);
  const sa: any = (tex(skin![0], U) as any).depth(0).toVar(), sb: any = (tex(skin![1], U) as any).depth(0).toVar(), wa: any = (tex(wear!.a, U) as any).depth(layer).toVar(), wb: any = (tex(wear!.b, U) as any).depth(layer).toVar(), wv: any = (tex(weave, vec2(T.x, T.y.negate()).mul(per)) as any).depth(S.z.sub(0.5).max(0).toInt()).toVar(), old: any = (tex(texture('t_crease', false, true), T.div(0.56)) as any).toVar(), st: any = (tex(texture('t_strands'), U) as any).toVar();
  const skinny = is(0), hard: any = is(1).add(is(6)).min(1), cloth = is(2), iron = is(3), hairy = is(4), eye = is(5), woven: any = cloth.add(iron), steel: any = (tex(texture('t_steel', false, true), mix(U.mul(2.3), T.div(0.21), iron)) as any).toVar();
  const spot: any = mx_noise_float(pb.mul(vec3(41, 33, 41)).add(lots.x.mul(50))).toVar(), lum = (c: any): any => c.dot(vec3(0.3, 0.59, 0.11));
  // Hair runs from black through brown to grey.
  const mane: any = vec3(0.027, 0.0144, 0.0086).mul(mix(vec3(0.62, 0.62, 0.62), mix(vec3(2.4, 1.9, 1.35), vec3(5.2, 8.2, 11.5), smoothstep(0.80, 0.98, lots.y)), smoothstep(0.35, 0.80, lots.y)));
  // Skin
  const flesh0: any = sq(sa.rgb).mul(tint).mul(vec3(1.22, 1.25, 1.26)).mul(mix(vec3(1.04, 1.0, 0.96), vec3(0.62, 0.52, 0.43), lots.x)).mul(spot.mul(0.10).add(1)).mul(mix(vec3(1), vec3(1.10, 0.90, 0.86), smoothstep(0.1, 0.7, spot))), brow: any = smoothstep(0.02, 0.8, sb.b).mul(0.80), chin: any = o.beard ? smoothstep(0.02, 0.45, sa.a).mul(0.95) : sa.a.mul(fract(lots.y.mul(7.3)).mul(0.55).add(0.08)), crown: any = smoothstep(0.04, 0.60, sb.a).mul(o.hair ? 0.96 : 0.62), cut: any = max(brow, max(chin, crown)).toVar(), flesh: any = mix(flesh0, mix(mane.mul(0.62), flesh0.mul(vec3(0.55, 0.57, 0.62)), cut.oneMinus().mul(0.8)), cut);
  // Painted pieces: helmets, belts, weapons
  const metalH: any = smoothstep(0.35, 0.75, wb.a), piece0: any = sq(wa.rgb).mul(tint), piece: any = piece0.mul(mix(float(1), mix(vec3(0.42, 0.25, 0.15), vec3(1.12), smoothstep(0.12, 0.62, steel.b)), metalH.mul(0.5).add(0.2)));
  // Cloth and leather
  const linen: any = step(3.5, S.z).mul(step(S.z, 5.5)), own: any = fract(lots.x.mul(13.7).add(S.y.mul(0.37))), folk: any = mix(vec3(1), dyed.mul(own.mul(0.34).add(0.80)), linen), f: any = old.b.sub(0.5).mul(2); let stuff: any = tint.mul(folk).mul(wv.r.mul(2)); const pat = o.parts.find((p) => p.pattern), trim = o.parts.find((p) => p.trim), trimmed: any = step(0.25, fract(S.w.round().div(2))), figured: any = step(1.5, S.w);
  if (pat) { const q: any = tex(texture(pat.pattern!, false, true), vec2(T.x, T.y.negate()).div(pat.span!)); stuff = mix(stuff, mix(mix(tint, lin3(pat.tint2), q.r), lin3(pat.tint3), q.g).mul(folk).mul(wv.r.mul(2)), figured); }
  const X: any = pb.x, Y: any = pb.y, Z: any = pb.z, ax: any = abs(X), ay: any = ax.sub(0.2).mul(0.6428).sub(Y.sub(1.43).mul(0.766)), arm: any = step(0.215, ax).mul(step(0.9, Y)), front: any = step(Z, -0.02).mul(arm.oneMinus()), open: any = X.sub(0.034).sub(smoothstep(1.30, 1.50, Y).mul(0.05)), hem: any = float(0.512).sub(Z.add(0.005).div(0.095).pow2().negate().exp().mul(0.05)), line = (d: any, w: number): any => smoothstep(w, w * 0.35, abs(d)); let edge: any = max(line(open, 0.0028).mul(front), line(ay.add(0.012), 0.0028).mul(step(0.175, ax)).mul(step(1.2, Y))).mul(linen);
  if (trim) { const w = 0.030, on: any = max(max(step(abs(open.sub(w / 2)), w / 2).mul(front), step(0.462, ay).mul(arm)), max(step(abs(ay.sub(0.175)), 0.017).mul(arm), step(Y, hem.add(0.045)).mul(arm.oneMinus()))).mul(trimmed), gx: any = abs(fract(T.x.div(0.016)).sub(0.5)), gy: any = abs(fract(T.y.div(0.016)).sub(0.5)), dia: any = gx.add(gy), pearl: any = max(smoothstep(0.07, 0.0, abs(dia.sub(0.5)).sub(0.03)), smoothstep(0.18, 0.11, dia)); stuff = mix(stuff, lin3(trim.trim).mul(folk).mul(wv.r.mul(2)).mul(pearl.mul(0.62).add(0.52)), on); edge = max(edge.mul(on.oneMinus()), max(line(open.sub(w), 0.003).mul(front), line(Y.sub(hem).sub(0.045), 0.003).mul(arm.oneMinus())).mul(trimmed)); }
  stuff = stuff.mul(edge.mul(0.45).oneMinus()); const fold: any = wb.b.mul(0.62).add(0.38); stuff = stuff.mul(fold); stuff = mix(stuff.mul(f.mul(0.30).add(1)), vec3(lum(stuff)).mul(vec3(1.35, 1.28, 1.16)).add(stuff.mul(0.35)), smoothstep(0.15, 0.75, f).mul(0.28));
  const gr: any = spot.add(mx_noise_float(pb.mul(17)).mul(0.6)); stuff = mix(stuff.mul(gr.mul(0.12).add(1)), vec3(0.105, 0.078, 0.052), smoothstep(0.66, 0.02, Y.add(gr.mul(0.22))).mul(F.z).mul(0.65));
  // Iron: rings, scales and bands
  const deep: any = smoothstep(0.30, 0.92, wv.a), kept: any = smoothstep(0.05, 0.55, spot), ringed: any = step(S.z, 1.5); let plate: any = tint.mul(wv.r.mul(2)).mul(fold).mul(mix(vec3(0.20, 0.165, 0.13), vec3(1.10, 1.09, 1.07), deep)).mul(mix(vec3(1), vec3(0.74, 0.62, 0.50), kept.mul(0.55))); plate = mix(plate, vec3(lum(plate)), ringed.mul(0.6)).mul(mix(vec3(0.5, 0.34, 0.24), vec3(1.05), smoothstep(0.12, 0.55, steel.b)));
  // Eyes: a dark pupil in a brown ring in a white that is never white, dark under the lid.
  const e: any = U.sub(0.5).mul(2), er: any = e.length(), ball: any = mix(mix(vec3(0.006), mix(vec3(0.055, 0.022, 0.009), vec3(0.10, 0.075, 0.045), step(0.86, lots.y)), smoothstep(0.17, 0.21, er)), vec3(0.42, 0.36, 0.31), smoothstep(0.43, 0.49, er)).mul(smoothstep(0.75, 0.1, e.y).mul(0.75).add(0.25));
  const lock: any = mane.mul(2.0).add(vec3(0.006, 0.0045, 0.003)).mul(st.g.mul(1.25).add(0.34)).mul(tone.x.pow(1.35).mul(0.86).add(0.14)).mul(smoothstep(1.0, 0.55, st.b).mul(0.45).add(0.55)).mul(mix(vec3(0.84, 0.86, 0.88), vec3(1.20, 1.13, 1.04), tone.y));
  let colour: any = flesh.mul(skinny).add(piece.mul(hard)).add(stuff.mul(cloth)).add(plate.mul(iron)).add(lock.mul(hairy)).add(ball.mul(eye)); if (o.shield) colour = mix(colour, (tex(texture(`w_${o.shield}_c`, true), U) as any).rgb.mul(steel.b.mul(0.5).add(0.72)), is(6));
  const metal: any = wb.a.mul(hard).add(F.y.mul(iron)), rough: any = float(0.50).add(cut.mul(0.2)).mul(skinny).add(wa.a.add(float(0.56).sub(steel.b).mul(metalH.mul(0.45).add(0.2))).mul(hard)).add(F.x.add(f.mul(0.08)).mul(cloth)).add(F.x.add(kept.mul(0.20)).add(deep.oneMinus().mul(0.25)).add(float(0.56).sub(steel.b).mul(0.5)).mul(iron)).add(hairy.mul(0.55)).add(eye.mul(0.10)).clamp(0.08, 1);
  const lean: any = bent(sb).mul(skinny).add(bent(wb).mul(hard.add(woven))).add(bent(wv.gb).mul(woven).mul(mix(float(0.9), float(0.7), linen))).add(bent(old).mul(0.45).mul(cloth)).add(bent(steel).mul(0.4).mul(iron.add(hard))).add(vec2(st.g.sub(0.5).mul(0.9), 0).mul(hairy));
  // The frame of the picture on the surface, from how both change across the screen.
  const p: any = positionView, a: any = p.dFdx(), b: any = p.dFdy(), c: any = U.dFdx(), d: any = U.dFdy(), b2: any = b.cross(n), a2: any = n.cross(a), tx: any = b2.mul(c.x).add(a2.mul(d.x)), ty: any = b2.mul(c.y).add(a2.mul(d.y)), big: any = max(tx.dot(tx), ty.dot(ty)).max(1e-20).inverseSqrt(), normal: any = tx.mul(big).mul(lean.x).add(ty.mul(big).mul(lean.y)).add(n.mul(float(1).sub(lean.dot(lean)).max(0.08).sqrt())).normalize();
  const shade: any = float(1).mul(skinny.add(eye)).add(wb.b.mul(hard.add(woven))).add(tone.x.mul(0.8).add(0.2).mul(hairy)); return { colour, metal, rough, normal, shade, solid: mix(float(1), st.r.mul(1.15), hairy) };
}
