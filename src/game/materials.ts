// Surfaces. Every layer on a fighter reads the same small 3D maps of blood and wear, laid out in the
// pose the body was modelled in, so blood soaks through skin, cloth and iron in one place, and every
// layer is opened along the same line by the same blade.
import * as THREE from 'three/webgpu';
import {
  Fn, If, Discard, attribute, float, mix, normalView, normalGeometry, tangentGeometry, tangentLocal, normalLocal, modelViewMatrix, positionGeometry, positionViewDirection, smoothstep, step, texture as tex, texture3D, uniform, varying, vec2, vec3, vec4, TBNViewMatrix, dot, max, pow, abs, mx_noise_float, positionView, screenCoordinate, fract, bool, min,
  uv,
} from 'three/tsl';
import { texture } from './assets';
import { tick } from './finish';
import type { Looks, Mien } from './faces';
import { HairMaterial, SkinMaterial, Matte } from './skinlight';
/** The hero as the eye sees him (x, y, z in front of the lens), and how much room to leave before him. Nothing melts while w is 0. */
export const hero: any = uniform(new THREE.Vector4());
/** 1 where a surface may stay, near 0 where it stands between the eye and the hero. */
export const stands = (): any => { const l: any = (hero.xyz as any).length().max(0.01), dir = hero.xyz.div(l), p: any = positionView, t = p.dot(dir), off = p.sub(dir.mul(t)).length(); return max(max(smoothstep(0.26, 0.55, off), smoothstep(l.sub(hero.w), l.sub(hero.w).add(0.25), t)), step(hero.w, 0.001)).mul(0.84).add(0.16); };
/** Melts whatever is so near the eye that it would only block the view, or hides the man you are playing. `from`..`to` metres. */
export function clearView<T extends THREE.NodeMaterial>(m: T, from: number, to: number, veil: any = null): T {
  const d: any = (positionView as any).length(), h: any = screenCoordinate.xy.floor(), dots: any = (fract((h as any).dot(vec2(0.75487766, 0.56984029)).add((tick as any).mul(0.61803399))) as any); m.maskNode = min(smoothstep(from, to, d), veil ? min(stands(), float(1).sub(veil)) : stands()).greaterThan(dots.mul(0.98).add(0.01)) as any; m.maskShadowNode = bool(true) as any; return m;
}
import { BOX } from './box';
import { Gashes, groove, inside, slit } from './flesh';

const grid = (n: readonly number[], channels: number) => {
  const data = new Uint8Array(n[0] * n[1] * n[2] * channels), t = new THREE.Data3DTexture(data, n[0], n[1], n[2]);
  t.format = channels === 1 ? THREE.RedFormat : THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return { data, t, n, channels, dirty: false };
};
/** Blood (fine), wear and dirt (coarse) and open wounds for one fighter. */
export class Stain {
  /** What this man's cloth was dyed with, over the common issue of his kind. */ readonly dyed: any = uniform(new THREE.Vector3(1, 1, 1));
  readonly blood = grid(BOX.n.map((k) => k * 2), 1); readonly hurt = grid(BOX.n, 2); readonly gashes = new Gashes();
  private wait = 0;
  /** Add to a channel around a point in the modelling pose: 0 blood, 1 bruises and dents, 2 dirt. */
  dab(x: number, y: number, z: number, r: number, amount: number, channel = 0) {
    const m = channel ? this.hurt : this.blood, n = m.n, off = channel ? channel - 1 : 0, s = n[0] / BOX.size[0], g = [(x - BOX.lo[0]) * s - 0.5, (y - BOX.lo[1]) * s - 0.5, (z - BOX.lo[2]) * s - 0.5], R = Math.max(r * s, 0.8), c = Math.ceil(R * 1.35);
    const lo = g.map((v) => Math.floor(v) - c), hi = g.map((v) => Math.floor(v) + c + 1);
    for (let k = Math.max(0, lo[2]); k <= Math.min(n[2] - 1, hi[2]); k++) for (let j = Math.max(0, lo[1]); j <= Math.min(n[1] - 1, hi[1]); j++) for (let i = Math.max(0, lo[0]); i <= Math.min(n[0] - 1, hi[0]); i++) {
      const d = Math.hypot(i - g[0], j - g[1], k - g[2]) / R; if (d >= 1.35) continue;
      const q = (i + n[0] * (j + n[1] * k)) * m.channels + off, w = d < 0.6 ? 1 : 1 - (d - 0.6) / 0.75; m.data[q] = Math.min(255, m.data[q] + amount * 255 * w);
    }
    m.dirty = true;
  }
  /** Raise blood to a soft-edged patch of radius r that reaches further along `down`. */
  flood(c: THREE.Vector3, r: number, amount: number, down: THREE.Vector3, reach: number) {
    const m = this.blood, n = m.n, s = n[0] / BOX.size[0], R = r * reach, at = [c.x, c.y, c.z], w = [down.x, down.y, down.z], lo = at.map((v, i) => Math.max(0, Math.floor((v + Math.min(0, w[i]) * R - r - BOX.lo[i]) * s))), hi = at.map((v, i) => Math.min(n[i] - 1, Math.ceil((v + Math.max(0, w[i]) * R + r - BOX.lo[i]) * s)));
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) {
      let x = (i + 0.5) / s + BOX.lo[0] - c.x, y = (j + 0.5) / s + BOX.lo[1] - c.y, z = (k + 0.5) / s + BOX.lo[2] - c.z; const t = x * w[0] + y * w[1] + z * w[2];
      // It runs in fingers: some threads of cloth carry it twice as far as their neighbours, and none of them quite straight.
      if (t > 0) { const px = x - w[0] * t, py = y - w[1] * t, pz = z - w[2] * t, wob = 0.012 * Math.sin(t * 34 + c.x * 50), finger = 0.62 + 0.24 * Math.sin((px + wob) * 118 + c.z * 90) * Math.sin((pz + py - wob) * 97 + c.y * 70) + 0.2 * Math.sin((px - pz + wob) * 47 + c.y * 40), kk = t * (1 / (reach * Math.max(0.25, finger)) - 1); x += w[0] * kk; y += w[1] * kk; z += w[2] * kk; }
      const rag = 1 + 0.22 * Math.sin(x * 71 + y * 53 + c.y * 60) * Math.sin(z * 67 - y * 61 + c.x * 60), d = (x * x + y * y + z * z) / (r * r) * rag * rag; if (d >= 1) continue; const q = i + n[0] * (j + n[1] * k), e = Math.sqrt(d), v = amount * 255 * (1 - e * e * (0.55 + 0.45 * e)); if (v > m.data[q]) m.data[q] = v;
    }
    m.dirty = true;
  }
  /** Send changes to the graphics card, at most every few frames. */
  flush(dt: number) { this.wait -= dt; if (this.wait > 0) return; for (const m of [this.blood, this.hurt]) if (m.dirty) { m.dirty = false; m.t.needsUpdate = true; this.wait = 0.05; } }
  clear() { for (const m of [this.blood, this.hurt]) { m.data.fill(0); m.dirty = true; } this.gashes.clear(); }
  dispose() { this.blood.t.dispose(); this.hurt.t.dispose(); }
}

/** Where a point was before the body was given its owner's shape: wounds, blood and paint are laid out there. */
const bindPos: any = varying(attribute('home', 'vec3'), 'v_bind');
/** A colour that may differ from man to man without needing a program of its own. */
const dye = (c: number | THREE.Color): any => uniform(c instanceof THREE.Color ? c : new THREE.Color(c));
const cell = bindPos.sub(vec3(...BOX.lo)).div(vec3(...BOX.size));
export const wet: any = uniform(1); // 0 hides gore
const DARK: any = vec3(0.030, 0.0016, 0.0014), FRESH: any = vec3(0.105, 0.0036, 0.0030);

const grain = () => texture('t_grain', false, true);
/** A fine skin laid over a surface: slopes in red and green, light and dark in blue. Laid out in the modelling pose, `per` metres to a repeat. */
const over = (name: string, per: number): any => tex(texture(name, false, true), bindPos.xy.add(vec2(bindPos.z.mul(0.83), bindPos.z.mul(0.41))).div(per));
/** Iron that has lived: dark and brown where rust has eaten, bright along every scratch. */
const aged = (c: any, s: any, much: any): any => mix(c, mix(mix(c.mul(vec3(0.42, 0.25, 0.15)), c, smoothstep(0.12, 0.46, s.b)), c.mul(1.5).add(0.015), smoothstep(0.62, 0.95, s.b)), much);
/** Cheap grain in the modelling pose, used to break up every soft edge. */
const speck = (): any => { const a: any = tex(grain(), bindPos.xy.mul(3.1).add(bindPos.zy.mul(2.3))), b: any = tex(grain(), bindPos.zy.mul(9.7).add(bindPos.xy.mul(7.1))); return a.b.mul(0.6).add(b.b.mul(0.4)); };

function gore(stain: Stain, base: any, rough: any, metal: any, opts: { soak: number; bias?: number; links?: boolean }) {
  const b: any = (texture3D(stain.blood.t, cell) as any).level(0).r, h: any = (texture3D(stain.hurt.t, cell) as any).level(0), n: any = speck();
  const run: any = smoothstep(0.24, 0.5, b.mul(1.25).add(n.sub(0.62).mul(1.15)).add(opts.bias ?? 0)).mul(smoothstep(0.02, 0.10, b)).mul(wet).toVar(), thick: any = smoothstep(0.45, 1.0, b.add(n.sub(0.6).mul(0.4)));
  const red: any = (mix as any)(FRESH, DARK, thick), grime: any = h.g.mul(0.8).mul(n);
  const c: any = mix(mix(base, vec3(0.055, 0.045, 0.034), grime), opts.soak > 0.5 ? mix(base.mul(vec3(0.42, 0.05, 0.04)), red, 0.62) : opts.links ? red.mul((base as any).dot(vec3(0.3, 0.6, 0.1)).mul(5).min(1.5).add(0.12)) : red, run);
  return { c, r: mix(mix(rough, float(0.9), grime.mul(0.6)), opts.soak > 0.5 ? float(0.60) : float(opts.links ? 0.42 : 0.2).add(n.mul(0.1)), run), m: metal.mul(run.mul(0.9).oneMinus()).mul(grime.mul(0.6).oneMinus()), run, hurt: h.r, n };
}
/** Tangent-space normal from a map that keeps x and y in red and green. */
const bent = (t: any, k: any = 1) => t.xy.mul(2).sub(1).mul(k);
const lift = (v: any) => vec3(v, max(float(1).sub(dot(v, v)), 0.05).sqrt()), gentle = (v: any) => v.div(max(v.length().div(0.82), 1));
/** From the picture of a surface to the eye. (Three turns the frame round itself on the far side of a sheet; doing it here as well lit every lining from behind.) */
const facing = (n: any) => (TBNViewMatrix as any).mul(n).normalize();
/** Direction to the eye, carried back into the modelling pose through the surface frame. */
const eyeInBind = () => {
  const V: any = positionViewDirection, W: any = varying((tangentGeometry as any).w, 'v_bw'), N: any = varying(normalGeometry, 'v_bn'), T: any = varying((tangentGeometry as any).xyz, 'v_bt'), B = N.cross(T).mul(W);
  const n: any = (varying((modelViewMatrix as any).mul(vec4(normalLocal, 0)).xyz, 'v_sn') as any).normalize(), t: any = (varying((modelViewMatrix as any).mul(vec4(tangentLocal as any, 0)).xyz, 'v_st') as any).normalize(), b = n.cross(t).mul(W);
  return T.mul(dot(V, t)).add(B.mul(dot(V, b))).add(N.mul(dot(V, n))).normalize();
};

/** Skin with a man's own colouring. Four pictures: colour, relief of a young man, relief of an old one, and where hair grows (brows and lashes, beard, scalp). */
export function skinMaterial(name: string, stain: Stain, L: Looks) {
  const m = new SkinMaterial(), c: any = tex(texture(name + '_c', true)), nm: any = tex(texture(name + '_n')), om: any = tex(texture(name + '_o')), hm: any = tex(texture(name + '_h')), beard = uniform(L.whiskers === 'tache' || L.whiskers === 'long' ? Math.min(L.beard, L.whiskers === 'tache' ? 0.17 : 0.3) : L.beard), scalp = uniform(L.scalp), hair = mix(dye(L.hair), vec3(0.135, 0.125, 0.112), uniform(Math.min(1, L.grey) * 0.85)), P: any = bindPos, ax = abs(P.x), face: any = step(1.50, P.y);
  const live = (f: (m: Mien) => number): any => (uniform(0) as any).onObjectUpdate(() => (L.mien ? f(L.mien) : 0)), at = (x: number, y: number, z: number, r: number): any => { const d = vec3(ax, P.y, P.z).sub(vec3(x, y, z)); return dot(d, d).div(-r * r).exp(); };
  // The lines of age, and the same lines called up for a moment where the face is being pulled about.
  const years = uniform(Math.min(1, Math.max(0, (L.age - 0.12) / 0.72)) ** 1.15), fold: any = years.add(live((k) => Math.max(0, k.frown) * 0.75).mul(at(0, 1.680, -0.094, 0.017))).add(live((k) => (Math.max(0, k.brow) + Math.max(0, k.pain)) * 0.55).mul(smoothstep(1.684, 1.694, P.y)).mul(face)).add(live((k) => (Math.max(0, k.squint) + Math.max(0, k.cheek)) * 0.42).mul(at(0.056, 1.654, -0.060, 0.016))).add(live((k) => (Math.max(0, k.cheek) + Math.max(0, k.sneer) + Math.max(0, k.wide)) * 0.24).mul(at(0.030, 1.598, -0.085, 0.022))).mul(/* no line runs even and whole from one temple to the other */ mix(float(1), smoothstep(-0.42, 0.30, mx_noise_float(P.mul(vec3(70, 26, 40)).add(uniform(L.age * 37)))), face.mul(0.80))).min(1.1).toVar();
  const slope: any = mix(bent(nm), bent(om), fold), crease: any = bent(om).sub(bent(nm)).length().mul(fold).min(1), close: any = tex(texture('t_pores', false, true), (varying(attribute('uv', 'vec2'), 'v_skin') as any).mul(8.3)), patch: any = mx_noise_float(P.mul(41)).mul(0.6).add(mx_noise_float(P.mul(118)).mul(0.4)).mul(0.5).add(0.5).toVar(), smear: any = mx_noise_float(P.mul(vec3(36, 17, 36)).add(5)).mul(0.62).add(mx_noise_float(P.mul(vec3(130, 70, 130))).mul(0.38)).mul(0.5).add(0.5);
  // Colour: the same blood and bile in every man, in different shares; blotches that are not alike on both cheeks; grey roots; dirt where nobody wipes.
  const raw: any = c.rgb.mul(dye(L.skin)).mul(vec3(1.22, 1.25, 1.26)), mid: any = raw.dot(vec3(0.34, 0.5, 0.16)), full: any = mix(vec3(mid).mul(vec3(1.42, 0.93, 0.62)), raw, uniform(L.ruddy)), flush: any = full.mul(mix(vec3(0.84, 0.80, 0.80), vec3(1.15, 1.17, 1.16), close.b)).mul(mix(vec3(0.93, 1.06, 1.08), vec3(1.06, 0.93, 0.92), smoothstep(0.35, 0.75, patch))), pale: any = flush.dot(vec3(0.3, 0.59, 0.11)).mul(nm.b.mul(0.35).add(0.65));
  /* Years outdoors: burnt on the bridge of the nose, the cheekbones and the brow, sallow about the eyes and under the jaw; the hollows hold a dark, warm shade. */
  const sunny: any = at(0, 1.652, -0.112, 0.020).add(at(0.041, 1.640, -0.078, 0.020)).add(at(0, 1.708, -0.096, 0.036).mul(0.8)).add(at(0, 1.606, -0.110, 0.013).mul(0.5)).min(1), dull: any = at(0.032, 1.655, -0.078, 0.015).mul(0.8).add(smoothstep(1.555, 1.525, P.y).mul(face)).min(1), hollow: any = smoothstep(0.92, 0.42, nm.b).mul(face), mouth: any = at(0.010, 1.5785, -0.100, 0.0155);
  const lived: any = flush.mul(mix(vec3(1), vec3(1.02, 0.80, 0.70), sunny.mul(0.75))).mul(mix(vec3(1), vec3(0.80, 0.80, 0.80), dull.mul(0.7))).mul(mix(vec3(1), vec3(0.50, 0.33, 0.27), hollow.mul(0.85))).mul(mix(vec3(1), vec3(0.72, 0.74, 0.78), mouth));
  const worn: any = mix(lived, vec3(pale).mul(vec3(1.10, 0.97, 0.84)), years.mul(0.24)).mul(crease.mul(0.55).oneMinus()), filth: any = smoothstep(0.50, 1.0, smear.add(nm.b.oneMinus().mul(0.22)).add(crease.mul(0.2)).add(uniform(L.dirt).mul(0.34)).sub(0.12)).mul(uniform(L.dirt)), soiled: any = mix(worn, worn.mul(vec3(0.42, 0.36, 0.30)).add(vec3(0.010, 0.0075, 0.005)), filth.mul(0.75));
  // Short hair shows the skin between; under a full beard or a head of hair the skin is as dark as the hair.
  const thin: any = float(1).sub(uniform(L.bald).mul(smoothstep(1.690, 1.735, P.y.add(patch.sub(0.5).mul(0.012)))).mul(smoothstep(0.085, 0.045, P.z)).mul(0.92));
  const cut: any = max(max(smoothstep(0.02, 0.90, hm.r).mul(0.74), beard.greaterThan(0.7).select(smoothstep(0.02, 0.42, hm.g).mul(0.97), hm.g.mul(beard.min(0.42).mul(1.45)))), scalp.greaterThan(0.9).select(smoothstep(0.04, 0.60, hm.b).mul(0.97), hm.b.mul(scalp).mul(thin))).clamp(0, 0.97), tinge: any = mix(hair.mul(1.35).mul(smoothstep(0.6, 0.97, cut).mul(0.55).oneMinus()).mul(max(hm.g, hm.b).mul(0.9).add(0.45)), soiled.mul(vec3(0.60, 0.62, 0.68)), cut.mul(0.95).oneMinus().mul(0.75)), fleshy = mix(soiled, tinge, cut);
  // Old wounds, healed pale and shining, a little sunk.
  let scar: any = float(0); for (let i = 0; i < 2; i++) { const s = L.scars[i] ?? [0, -9, 0, 0, -9.1, 0, 0.001], A = uniform(new THREE.Vector3(s[0], s[1], s[2])), way = new THREE.Vector3(s[3] - s[0], s[4] - s[1], s[5] - s[2]), out = new THREE.Vector3(s[0] + s[3], 0, s[2] + s[5]).normalize(), D = uniform(way.clone().multiplyScalar(1 / way.lengthSq())), S = uniform(way.clone().cross(out).normalize().divideScalar(s[6])), O = uniform(out), q = P.sub(A), t: any = dot(q, D).toVar(), off = abs(dot(q, S).add(patch.sub(0.5).mul(1.6)).add(t.mul(9).sin().mul(0.5))), on = step(abs(dot(q, O)), 0.024).mul(smoothstep(0, 0.14, t)).mul(smoothstep(1, 0.80, t)); scar = max(scar, smoothstep(1.25, 0.35, off).mul(on)); } scar = scar.toVar();
  const healed: any = mix(fleshy, vec3(pale).mul(vec3(1.62, 1.08, 0.92)).add(vec3(0.02, 0.006, 0.004)), scar.mul(0.72));
  const g = gore(stain, healed, om.b.add(cut.mul(0.20)).add(filth.mul(0.22)).add(close.b.sub(0.5).mul(-0.16)).sub(scar.mul(0.16)).sub(uniform(L.sweat).mul(0.16).mul(face)).add(close.b.oneMinus().mul(0.22).mul(face)).sub(at(0, 1.640, -0.115, 0.022).add(at(0, 1.705, -0.095, 0.030)).min(1).mul(patch).mul(0.20)).add(at(0.050, 1.610, -0.060, 0.030).mul(0.10)).clamp(0.24, 0.95), float(0), { soak: 0, bias: -0.02 }), w: any = groove(stain.gashes, bindPos, eyeInBind()).toVar(), open = step(0.5, w.w).mul(wet), lip = w.w.div(0.49).min(1).mul(open.oneMinus());
  // Bruises spread purple under the skin.
  const bruise = smoothstep(0.12, 0.7, g.hurt.mul(g.n.mul(0.6).add(0.6))), skin = mix(g.c, g.c.mul(vec3(0.42, 0.24, 0.34)), bruise.mul(g.run.oneMinus()).mul(0.8)), last: any = mix(mix(skin, vec3(0.20, 0.012, 0.010), lip.mul(0.85).mul(wet)), w.xyz, open);
  m.colorNode = last; m.roughnessNode = mix(mix(g.r, float(0.22), lip.mul(wet)), float(0.2), open); m.metalnessNode = float(0); m.aoNode = nm.b.mul(crease.mul(0.45).oneMinus()); const sunk = scar.mul(-0.0006);
  m.normalNode = lean(facing(lift(gentle(slope).add(bent(close, 0.42).mul(face.mul(0.75).add(1)).mul(cut.oneMinus())))), sunk); m.specularIntensityNode = float(0.72).mul(cut.mul(0.55).oneMinus()) as any;
  m.deepNode = last.mul(cut.mul(0.85).oneMinus()).mul(g.run.oneMinus()); m.thinNode = at(0.086, 1.652, 0.020, 0.024).add(at(0.0145, 1.611, -0.097, 0.007).mul(0.5)).mul(cut.oneMinus()).mul(0.8);
  return m;
}
/** Tilts a normal by the slope of a height in metres, found from how the height changes across the screen. */
const lean = (n: any, h: any): any => { const p: any = positionView, dx = p.dFdx(), dy = p.dFdy(), a = dy.cross(n), b = n.cross(dx), det = dx.dot(a), grad: any = a.mul(h.dFdx()).add(b.mul(h.dFdy())).mul(det.sign()); return abs(det).mul(n).sub(grad).normalize(); };
/** Eyeballs, teeth and tongue, painted from their own flat coordinates: 0..1 an eye seen from in front, 2..3 teeth and gums, 4..5 the tongue, 6..7 the wet edge of a lid. */
export function insideMaterial(L: Looks) {
  const m = new THREE.MeshPhysicalNodeMaterial(), u: any = varying(attribute('uv', 'vec2'), 'v_eye'), q = u.sub(0.5).mul(2), r: any = q.length().toVar(), a = q.y.atan(q.x), isEye = step(u.x, 1.5), isTooth = step(1.5, u.x).mul(step(u.x, 3.5)), isRim = step(5.5, u.x), live = (f: (m: Mien) => number): any => (uniform(0) as any).onObjectUpdate(() => (L.mien ? f(L.mien) : 0));
  // Iris: fibres running to the pupil, a ruffled collar half way, a dark ring where it meets the white.
  const fibre: any = mx_noise_float(vec3(a.cos().mul(13), a.sin().mul(13), r.mul(4))).mul(0.55).add(mx_noise_float(vec3(a.cos().mul(34), a.sin().mul(34), r.mul(2.5))).mul(0.45)), collar = smoothstep(0.05, 0.0, abs(r.sub(0.285).add(fibre.mul(0.03)))), iris = dye(L.eyes).mul(fibre.mul(0.85).add(1.15)).mul(mix(float(1.55), float(1.0), smoothstep(0.24, 0.42, r))).mul(collar.mul(0.5).add(1)).mul(smoothstep(0.475, 0.39, r).mul(0.88).add(0.12)).mul(1.05);
  const wander = q.add(vec2(mx_noise_float(vec3(q.mul(6), 4)), mx_noise_float(vec3(q.mul(6), 8))).mul(0.12)), vein: any = smoothstep(0.90, 0.985, abs(mx_noise_float(vec3(wander.mul(4.2), 2))).oneMinus()).mul(smoothstep(0.52, 0.95, abs(q.x))), white = mix(vec3(0.43, 0.375, 0.32), vec3(0.46, 0.17, 0.125), smoothstep(0.55, 1.0, abs(q.x)).mul(0.55).add(vein.mul(0.55)).add(uniform(L.age).mul(0.10)).min(1)).mul(mix(vec3(1), vec3(0.96, 0.90, 0.74), uniform(L.age).mul(0.6)));
  // Under the upper lid it is always dark; the shadow comes down with the lid.
  const lid: any = live((k) => 0.86 - Math.max(-0.2, k.shut) * 1.25 - 0.18 * k.squint * (1 - k.shut) + 0.7 * k.gy), shade: any = smoothstep(lid.add(0.02), lid.sub(0.42), q.y).mul(0.78).add(0.22).mul(smoothstep(-0.78, -0.42, q.y).mul(0.35).add(0.65)).mul(smoothstep(1.0, 0.55, abs(q.x)).mul(0.45).add(0.55));
  const ball: any = mix(mix(iris, vec3(0.0022), smoothstep(0.195, 0.165, r)), white, smoothstep(0.455, 0.500, r)).mul(shade), tooth: any = mix(vec3(0.30, 0.075, 0.06), vec3(0.50, 0.42, 0.29).mul(uniform(1 - L.age * 0.35)), smoothstep(0.36, 0.42, u.y.add(abs(fract(u.x.mul(12)).sub(0.5)).mul(-0.10)))).mul(smoothstep(0.02, 0.10, abs(fract(u.x.mul(12)).sub(0.5)).oneMinus().sub(0.5)).mul(0.6).add(0.4));
  m.colorNode = mix(mix(mix(vec3(0.27, 0.085, 0.07), tooth, isTooth), ball, isEye), vec3(0.42, 0.17, 0.13), isRim) as any; m.roughnessNode = mix(float(0.28), float(0.30), isEye) as any; m.metalnessNode = float(0); m.aoNode = mix(mix(float(0.22), shade, isEye), float(0.7), isRim) as any; m.specularIntensityNode = mix(mix(float(0.12), float(0.18), isEye), float(0.6), isRim) as any; m.clearcoatNode = isEye.mul(shade).mul(0.42).add(isRim) as any; /* brow and lashes keep most of the sky out of an eye */ m.clearcoatRoughnessNode = float(0.035) as any; m.side = THREE.DoubleSide; return m;
}
/** Ribbons of painted strands. Light slides along the hair, not across it; the undergrowth stays dark; no two locks are quite one colour. */
export function hairMaterial(stain: Stain, L: Looks) {
  const m = new HairMaterial(), at: any = varying(attribute('uv', 'vec2'), 'v_huv'), t: any = tex(texture('t_strands'), at), kind: any = varying(attribute('color', 'vec3'), 'v_kind'), root: any = t.b, blur: any = max((at as any).dFdx().mul(vec2(1024, 512)).length(), (at as any).dFdy().mul(vec2(1024, 512)).length()).max(1).log2();
  const N: any = (varying((modelViewMatrix as any).mul(vec4(normalLocal, 0)).xyz, 'v_hn') as any).normalize(), T: any = (varying((modelViewMatrix as any).mul(vec4(tangentLocal as any, 0)).xyz, 'v_ht') as any).normalize();
  // Salt among the pepper: whole locks first, then single hairs.
  const dyed: any = dye(L.hair).mul(2.0).add(vec3(0.011, 0.0078, 0.0058)), white: any = smoothstep(-0.16, 0.16, uniform(L.grey).mul(1.32).sub(0.16).sub(t.g.mul(0.62).add(kind.y.mul(0.38)))), own: any = mix(dyed.mul(mix(vec3(0.84, 0.86, 0.88), vec3(1.20, 1.13, 1.04), kind.y)), vec3(0.33, 0.315, 0.29), white.mul(uniform(L.grey).greaterThan(0.01).select(1, 0)));
  const base: any = own.mul(t.g.mul(1.25).add(0.34)).mul(kind.x.pow(1.35).mul(0.86).add(0.14)).mul(smoothstep(1.0, 0.55, root).mul(0.45).add(0.55)), g = gore(stain, base, float(0.62).sub(t.g.mul(0.12)), float(0), { soak: 0 }), slant: any = t.g.sub(0.5).mul(0.5);
  m.colorNode = g.c; m.roughnessNode = g.r; m.metalnessNode = float(0); m.normalNode = N.add(T.mul(slant)).normalize(); m.specularIntensityNode = kind.x.mul(0.35) as any; m.aoNode = kind.x.mul(0.8).add(0.2); m.strandNode = N.mul(slant.mul(0.42)).add(T).normalize(); m.softNode = N; m.bodyNode = g.c; m.glossNode = kind.x.mul(kind.x).mul(t.g.mul(0.9).add(0.1)).mul(mix(float(1), float(1.6), g.run));
  /* Every pixel of hair is there or not, by a cast of dots that changes from picture to picture: steadied over a few of them it is as thin as the hairs are, with no edge to a lock. */ const cast: any = fract((screenCoordinate.xy.floor() as any).dot(vec2(0.75487766, 0.56984029)).add((tick as any).mul(0.61803399))); m.opacityNode = t.r.mul(blur.mul(0.14).add(1.05)); m.alphaTestNode = cast.mul(0.74).add(0.10) as any; m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide; return m;
}
export interface ShellLook { tile: string; tint?: number; metal?: number; rough?: number; scale?: number; bump?: number; soak?: number; pattern?: string; tint2?: number; tint3?: number; patternScale?: number; /** Colour of the bands sewn along the opening, cuffs, hem and upper arms of a coat. */ trim?: number; /** The second colour of a great pearl-ringed medallion on the back of a cloak, and of the figured band above its hem. */ badge?: number; /** How much road he carries on him, 0 to 1. */ dirt?: number }
const SPAN: Record<string, number> = { mail: 96, lamellar: 208, scale: 80, bands: 150, linen: 96, leather: 90, quilt: 160, hair: 60 };
export function shellMaterial(piece: string, stain: Stain, o: ShellLook, layer: number) {
  const m = new Matte(), T: any = varying(attribute('tile', 'vec2'), 'v_tile'), k = 1000 / SPAN[o.tile] / (o.scale ?? 1), q = vec2(T.x, T.y.negate()).mul(k);
  const tc: any = tex(texture(`t_${o.tile}_c`, true, true), q), tn: any = tex(texture(`t_${o.tile}_n`, false, true), q), pn: any = tex(texture(piece + '_n'));
  const iron = ['mail', 'lamellar', 'scale', 'bands'].includes(o.tile), tm: any = iron ? tex(texture(`t_${o.tile}_m`, false, true), q) : null;
  const cr: any = iron ? tex(texture('t_steel', false, true), vec2(T.x, T.y.negate()).div(0.21)) : tex(texture('t_crease', false, true), vec2(T.x, T.y.negate()).div(o.tile === 'leather' ? 0.38 : 0.56));
  /* These have folds of their own, from cloth that was let hang; the general creases are only a trace of wear on them. */ const sewn = ['g_gown', 'g_veil', 'g_smock', 'g_tunic', 'g_hem', 'g_quilted', 'g_trousers', 'g_boots'].includes(piece);
  let base: any = tc.rgb.mul(dye(o.tint ?? 0xffffff)), shine: any = null;
  if (o.pattern) { const pt: any = tex(texture(o.pattern, false, true), vec2(T.x, T.y.negate()).mul(1 / (o.patternScale ?? 0.24))); base = tc.rgb.mul(mix(mix(dye(o.tint ?? 0xffffff), dye(o.tint2 ?? 0xffffff), pt.r), dye(o.tint3 ?? 0xffffff), pt.g)); shine = pt.r.add(pt.g).min(1); }
  const occ = pn.b.mul(tn.b.mul(0.7).add(0.3)); let rough: any = tm ? tm.g.mul(o.rough ?? 1) : float(o.rough ?? 0.85); let metal: any = tm ? tm.r.mul(o.metal ?? 1) : float(o.metal ?? 0);
  /* gold thread */ let spun: any = null;
  if (shine) rough = rough.sub(shine.mul(0.18));
  base = base.mul(pn.b.mul(0.45).add(0.55));
  if (tm) { // iron that has been to war: old oil and dust in every gap, bright where plate rubs on plate, no two hand-widths kept equally well
    const deep: any = smoothstep(0.30, 0.92, tn.b), kept: any = mx_noise_float(bindPos.mul(9)).mul(0.6).add(mx_noise_float(bindPos.mul(31)).mul(0.4)), stained = smoothstep(0.05, 0.55, kept); base = base.mul(mix(vec3(0.20, 0.165, 0.13), vec3(1.10, 1.09, 1.07), deep)).mul(mix(vec3(1, 1, 1), vec3(0.74, 0.62, 0.50), stained.mul(0.55))); rough = rough.add(stained.mul(0.20)).add(deep.oneMinus().mul(0.25)).sub(smoothstep(0.80, 1, tn.b).mul(0.06)).clamp(0.12, 1);
  }
  /* how far sewn-on things stand out, in metres */ let proud: any = null, buckle: any = null;
  /* Mail is seen as rings from a step or two away. Farther off a pixel holds several, and what is left of them is a cold, broken glitter. */ const ringed = o.tile === 'mail', span: any = ringed ? max((positionView as any).dFdx().length(), (positionView as any).dFdy().length()) : null, blur: any = ringed ? smoothstep(0.0011, 0.0034, span) : null;
  if (ringed) { const l: any = (base as any).dot(vec3(0.3, 0.59, 0.11)); base = mix(base, vec3(l).mul(vec3(0.98, 1.0, 1.03)), 0.62); }
  if (ringed && (piece === 'g_aventail' || piece === 'g_neckmail')) { // the curtain of a helmet: bound in red leather where it meets the rim and frames the face, three rows of brass rings along the bottom
    const P: any = bindPos, a: any = (P.x.abs() as any).atan(P.z.negate()).toVar(), teeth: any = (a.mul(7).sin() as any).abs().mul(0.018), full = piece === 'g_aventail', low: any = P.y.sub(full ? teeth.oneMinus().sub(1).add(1.425) : teeth.negate().add(1.430)), top: any = full ? smoothstep(1.05, 0.72, a).mul(-0.046).add(1.690).sub(P.y) : P.y.negate().add(1.690).min(a.sub(smoothstep(1.56, 1.48, P.y).mul(-0.55).add(1.02)).mul(0.105));
    const sewnOn: any = step(top, 0.0105), brass: any = step(low, 0.022), stitch: any = smoothstep(0.0011, 0.0004, abs(top.sub(0.0082))).mul(step(0.45, fract(T.x.add(T.y).mul(190)))), hide = vec3(0.17, 0.040, 0.022).mul(mx_noise_float(P.mul(140)).mul(0.22).add(1));
    base = mix(base.mul(mix(vec3(1), vec3(1.55, 1.08, 0.50), brass)), mix(hide, vec3(0.55, 0.42, 0.22), stitch), sewnOn); rough = mix(rough, float(0.62), sewnOn); metal = mix(metal, float(0), sewnOn); proud = sewnOn.mul(0.0016);
  }
  if (iron) { base = aged(base, cr, ringed ? 0.45 : 0.85); rough = rough.add(float(0.56).sub(cr.b).mul(0.75)).clamp(0.10, 1); }
  else { /* bleached and rubbed on every ridge, dark and greasy in the folds */ const f: any = cr.b.sub(0.5).mul(2), lum: any = (base as any).dot(vec3(0.3, 0.59, 0.11)); base = mix(base.mul(f.mul(piece === 'g_cloak' ? 0.34 : piece === 'g_ribbon' ? 0.12 : sewn ? 0.24 : 0.52).add(1)), vec3(lum).mul(vec3(1.35, 1.28, 1.16)).add(base.mul(0.35)), smoothstep(0.15, 0.75, f).mul(0.30)); rough = rough.add(f.mul(0.10)).clamp(0.2, 1); }
  if (piece === 'g_gown' && o.trim !== undefined) { // a woven border at the hem, the cuffs and the neck
    const Y: any = bindPos.y, ax = abs(bindPos.x), ay = ax.sub(0.2).mul(0.6428).sub(Y.sub(1.43).mul(0.766)), arm = step(0.215, ax).mul(step(0.9, Y)), hem = step(Y, 0.150).mul(arm.oneMinus()), cuff = step(0.486, ay).mul(arm), cord = step(abs(Y.sub(1.150)), 0.011).mul(arm.oneMinus()), on: any = max(max(hem, cuff), cord), u: any = T.x.mul(1 / 0.030), v: any = T.y.mul(1 / 0.030), dia = abs(fract(u).sub(0.5)).add(abs(fract(v).sub(0.5))), figure = max(smoothstep(0.07, 0.0, abs(dia.sub(0.42))), smoothstep(0.16, 0.11, dia));
    base = mix(base, tc.rgb.mul(dye(o.trim)).mul(figure.mul(0.55).add(0.5)).mul(pn.b.mul(0.45).add(0.55)), on); proud = on.mul(0.0010);
  }
  if (['g_smock', 'g_tunic', 'g_hem', 'g_quilted', 'g_longcoat'].includes(piece)) {
    const dash = smoothstep(0.30, 0.42, abs(fract(T.x.add(T.y).mul(1 / 0.0075)).sub(0.5))).oneMinus();
    // The coat closes to one side of the middle. Bands along the opening, neck, cuffs and hem, and the seams that hold it all together.
    const X: any = bindPos.x, Y: any = bindPos.y, Z: any = bindPos.z, ax = abs(X), ay = ax.sub(0.2).mul(0.6428).sub(Y.sub(1.43).mul(0.766)), arm = step(0.215, ax).mul(step(0.9, Y)), front = step(Z, -0.02).mul(arm.oneMinus()), at = X.sub(0.034).sub(smoothstep(1.30, 1.50, Y).mul(0.05)), low = float(piece === 'g_quilted' ? 0.612 : 0.512).sub((piece === 'g_quilted' || piece === 'g_longcoat') ? 0 : pow(float(2.718), pow(Z.sub(-0.005).div(0.095), 2).negate()).mul(0.05));
    const line = (d: any, w: number) => smoothstep(w, w * 0.35, abs(d)); let seams: any = max(max(line(at.add(0.0), 0.0022).mul(front), line(Z.sub(0.012), 0.0020).mul(step(0.1, ax)).mul(arm.oneMinus())), max(line(ay.add(0.012), 0.0022).mul(step(0.175, ax)).mul(step(1.2, Y)), line(Y.sub(low).sub(0.010), 0.0016).mul(arm.oneMinus())));
    if (o.trim !== undefined) {
      const w = 0.030, open = step(abs(at.sub(w / 2)), w / 2).mul(front), cuff = step(piece === 'g_smock' || piece === 'g_tunic' ? 0.462 : 9, ay).mul(arm), ring = step(abs(ay.sub(0.175)), 0.017).mul(arm), hem = step(Y, low.add(0.040)).mul(arm.oneMinus()), neck = step(-0.030, Y.sub(1.5).sub(Z.sub(0.02).mul(0.35)).sub(max(vec2(ax, Z.sub(0.02)).length().sub(0.098), 0).mul(3))).mul(arm.oneMinus()), on: any = max(max(max(open, cuff), max(ring, hem)), neck);
      const u: any = T.x.mul(1 / 0.016), v: any = T.y.mul(1 / 0.016), gx = abs(fract(u).sub(0.5)), gy = abs(fract(v).sub(0.5)), dia = gx.add(gy), pearl = max(smoothstep(0.06, 0.0, abs(dia.sub(0.5)).sub(0.03)), smoothstep(0.17, 0.12, dia)), edge = max(max(line(at, 0.0026).mul(front), line(at.sub(w), 0.0026).mul(front)), max(line(Y.sub(low).sub(0.040), 0.0026).mul(arm.oneMinus()), max(line(ay.sub(0.462), 0.0026).mul(arm).mul(piece === 'g_smock' || piece === 'g_tunic' ? 1 : 0), line(abs(ay.sub(0.175)).sub(0.017), 0.0024).mul(arm))));
      base = mix(base, tc.rgb.mul(dye(o.trim)).mul(pearl.mul(0.62).add(0.52)).mul(pn.b.mul(0.45).add(0.55)), on); base = mix(base, base.mul(0.42), edge.mul(dash.mul(0.75).oneMinus())); base = mix(base, base.mul(1.5).add(0.015), edge.mul(dash).mul(0.6)); seams = seams.mul(on.oneMinus()); proud = on.mul(pearl.mul(0.0004).add(0.0011)).add(edge.mul(dash).mul(0.0008));
    }
    base = base.mul(seams.mul(dash.mul(0.7).oneMinus()).mul(0.60).oneMinus()); proud = (proud ?? float(0)).sub(seams.mul(0.0012)).add(seams.mul(dash).mul(0.0010));
  }
  if (piece === 'g_boots') { // made by a shoemaker: a dark sole, a stitched welt, a seam up the side, and two straps with bronze buckles (heights: tools/forge/build_gear.py)
    const X: any = bindPos.x, Y: any = bindPos.y, Z: any = bindPos.z, band = (d: any, w: number): any => smoothstep(w + 0.0008, w - 0.0008, abs(d)), an: any = Y.sub(float(0.104).sub(Z.mul(0.27))), kn: any = Y.sub(0.372), strap: any = max(band(an, 0.0085), band(kn, 0.0080)), dash = smoothstep(0.22, 0.32, abs(fract(Z.add(X).add(Y).mul(1 / 0.0055)).sub(0.5))).oneMinus();
    const edge: any = max(band(abs(an).sub(0.0062), 0.0007), band(abs(kn).sub(0.0058), 0.0007)), seam: any = band(Z.sub(0.014), 0.0010).mul(step(0.115, Y)).mul(strap.oneMinus()), row: any = band(abs(Z.sub(0.014)).sub(0.0045), 0.0006).mul(step(0.115, Y)).mul(strap.oneMinus()), welt: any = band(Y.sub(0.0195), 0.0040);
    base = base.mul(smoothstep(0.0150, 0.0165, Y).mul(0.72).add(0.28)).mul(welt.mul(0.35).oneMinus()); base = mix(base, base.mul(vec3(0.46, 0.40, 0.36)), strap); base = base.mul(seam.mul(0.7).oneMinus()); base = mix(base, vec3(0.30, 0.235, 0.15), max(max(edge, row), band(Y.sub(0.0205), 0.0006)).mul(dash).mul(0.7)); rough = mix(rough, float(0.45), strap.mul(0.7));
    const out: any = abs(X).sub(0.222), ring = (d: any, z0: number): any => { const q: any = max(abs(d).div(0.0125), abs(Z.sub(z0)).div(0.0105)); return smoothstep(1.0, 0.93, q).mul(smoothstep(0.58, 0.66, q)).mul(step(0, out)); }; buckle = max(ring(an, 0.004), ring(kn, 0.012)); base = mix(base, vec3(0.62, 0.40, 0.17), buckle); rough = mix(rough, float(0.34), buckle);
  }
  /* Wool that hangs from two shoulders falls in long folds, few at the top and opening toward the hem, never two alike. */ let hang: any = null;
  if (piece === 'g_cloak') {
    const U: any = uv(), wander: any = mx_noise_float(vec2(U.x.mul(5), U.y.mul(1.1))).mul(1.5), turn: any = U.x.mul(6.2832 * 8.5).add(wander), many: any = U.x.mul(6.2832 * 19).sub(wander.mul(1.7)), deep: any = smoothstep(0.10, 0.62, U.y).mul(mx_noise_float(vec2(U.x.mul(9).add(4), U.y.mul(0.8))).mul(0.45).add(0.75)), fine: any = smoothstep(0.55, 0.05, U.y).mul(0.35).add(0.12);
    const h: any = (turn.sin() as any).mul(deep).add((many.sin() as any).mul(fine)); hang = vec2((turn.cos() as any).mul(deep).mul(-0.66).add((many.cos() as any).mul(fine).mul(-0.46)), 0); base = base.mul(smoothstep(-1.15, 0.45, h).mul(0.62).add(0.46));
  }
  if (piece === 'g_cloak' && o.trim !== undefined) { // a tablet-woven border down both fronts and round the hem
    const U: any = uv(), e: any = min(min(U.x, U.x.oneMinus()).mul(mix(float(0.55), float(1.75), U.y)), U.y.oneMinus().mul(0.86)), on = step(e, 0.040), u: any = T.x.mul(1 / 0.020), v: any = T.y.mul(1 / 0.020), dia = abs(fract(u).sub(0.5)).add(abs(fract(v).sub(0.5))), knot = max(smoothstep(0.07, 0.0, abs(dia.sub(0.5)).sub(0.03)), smoothstep(0.19, 0.13, dia)), line = smoothstep(0.0045, 0.0015, min(abs(e.sub(0.040)), abs(e.sub(0.006)))); proud = on.mul(knot.mul(0.0006).add(0.0010));
    if (o.badge !== undefined) { // woven by people who had a year for it: small lozenges in the field, a row of roundels over the hem, the senmurv in his ring of pearls between the shoulders
      const lo: any = T.div(0.052), ld = abs(fract(lo.x).sub(0.5)).add(abs(fract(lo.y).sub(0.5))), net = max(smoothstep(0.045, 0.015, abs(ld.sub(0.5))), smoothstep(0.13, 0.08, ld)), weave = tc.rgb.mul(pn.b.mul(0.45).add(0.55)), gold: any = weave.mul(dye(o.trim)).mul(1.12), deep: any = weave.mul(dye(o.badge)), figured = (ground: any, p: any): any => mix(mix(ground, gold, p.r.mul(1.08).min(1)), deep, p.g.mul(1.08).min(1));
      base = base.mul(net.mul(0.75).add(0.88)); const low: any = U.y.oneMinus().mul(0.86), W = 0.092, inBand = step(0.044, low).mul(step(low, 0.044 + W)).mul(step(0.040, e)), row: any = tex(texture('t_roundel', false, true), vec2(T.x.div(W), low.sub(0.044).div(W)));
      base = mix(base, figured(weave.mul(dye(o.tint ?? 0xffffff)).mul(0.62), row), inBand); const rule = smoothstep(0.0042, 0.0022, abs(low.sub(0.044 + W + 0.004))).mul(step(0.040, e)); base = mix(base, gold, rule);
      const R = 0.182, c: any = vec2(bindPos.x, bindPos.y.sub(1.030)).div(R), disc: any = step(c.length(), 0.978).mul(step(0, bindPos.z)), pic: any = tex(texture('t_roundel', false, true), c.div(2.08).add(0.5)); base = mix(base, figured(weave.mul(dye(o.tint ?? 0xffffff)).mul(0.62), pic), disc);
      const thread: any = max(max(pic.r.mul(disc), row.r.mul(inBand).mul(disc.oneMinus())), max(rule, on.mul(knot))); proud = (proud as any).add(thread.mul(0.0006)); rough = mix(rough, float(0.46), thread); spun = thread;
    }
    base = mix(base, tc.rgb.mul(dye(o.trim)).mul(knot.mul(0.60).add(0.50)).mul(pn.b.mul(0.45).add(0.55)), on); base = base.mul(line.mul(0.55).oneMinus());
  }
  if (piece === 'g_ribbon') { // pressed into small pleats from side to side, as on every coin and rock relief of the kings
    const w: any = T.y.mul(6.2832 / 0.017).add(mx_noise_float(T.mul(26)).mul(0.9)).toVar(); hang = vec2(0, (w.cos() as any).mul(0.62)); base = base.mul((w.sin() as any).mul(0.20).add(0.86));
  }
  if (piece === 'g_ribbon' && o.trim !== undefined) { const U: any = uv(), e = min(U.x, U.x.oneMinus()); base = mix(base, tc.rgb.mul(dye(o.trim)), max(step(e, 0.10), step(0.955, U.y))); }
  if ((o.tile === 'linen' || o.tile === 'quilt') && !o.pattern && piece !== 'g_cloak' && piece !== 'g_ribbon') base = base.mul(piece === 'g_trousers' ? mix(vec3(1), stain.dyed, 0.4) : stain.dyed);
  // Dust of the road from the hem down, sweat and smoke above.
  if (!iron) { const Y: any = bindPos.y, gr: any = mx_noise_float(bindPos.mul(17)).add(mx_noise_float(bindPos.mul(55)).mul(0.4)); base = base.mul(gr.mul(0.14).add(1)); base = mix(base, vec3(0.105, 0.078, 0.052), smoothstep(0.66, 0.02, Y.add(gr.mul(0.26))).mul(uniform(o.dirt ?? 0.5)).mul(piece === 'g_boots' ? 0.40 : 0.72)); }
  const g = gore(stain, base, rough, spun ? (metal as any).max(spun.mul(0.35)) : metal, { soak: o.soak ?? (tm ? 0 : 1), links: !!tm }), s: any = slit(stain.gashes, bindPos, layer, iron ? 0.0045 : 0.0055, iron ? 0.004 : 0.0022).toVar(), dent = smoothstep(0.15, 0.8, g.hurt.mul(g.n.add(0.35)));
  m.colorNode = Fn(() => {
    If(s.x.greaterThan(0.5), () => { Discard(); });
    const worn = iron ? mix(g.c, g.c.mul(0.45), dent) : mix(g.c, g.c.mul(0.6), dent.mul(0.6));
    return iron ? mix(worn, vec3(0.78, 0.77, 0.75), s.y.mul(g.run.mul(0.7).oneMinus())) : mix(worn, worn.mul(0.35), s.y);
  })() as any;
  m.roughnessNode = iron ? mix(g.r.add(dent.mul(0.25)), float(0.28), s.y) : g.r; m.metalnessNode = iron ? max(g.m.mul(dent.mul(0.5).oneMinus()), s.y) : buckle ? max(g.m, buckle.mul(g.run.oneMinus())) : g.m; m.aoNode = occ;
  const bump = bent(pn).add((ringed ? bent(tn, 1.25).mul(blur.oneMinus()).add(vec2(mx_noise_float(bindPos.mul(118)), mx_noise_float(bindPos.mul(118).add(17))).mul(blur.mul(0.62))) : bent(tn, (o.bump ?? 1) * (tm ? 1.55 : o.tile === 'linen' ? 0.8 : 1)))).add(bent(cr, iron ? 0.65 : piece === 'g_cloak' ? 0.42 : piece === 'g_ribbon' ? 0.15 : sewn ? 0.16 : 1.15)), fall: any = hang ?? vec2(0), knock = vec2(mx_noise_float(bindPos.mul(75)), mx_noise_float(bindPos.mul(75).add(9))).mul(dent.mul(iron ? 0.9 : 0.25));
  const flat_: any = facing(lift(bump.add(knock).add(fall))); m.normalNode = flat_; m.side = THREE.DoubleSide; /* Every fold of a trouser leg throwing a hard shadow on the next one looks like painted patches. They shade themselves by their slopes alone. */ m.shadowSide = piece === 'g_trousers' || piece === 'g_boots' ? THREE.BackSide : THREE.DoubleSide;
  if (proud) { // the edge of a sewn band catches the light; from farther off than a few steps it is too small to see
    const h: any = proud.toVar(), P: any = positionView, dx: any = P.dFdx().toVar(), dy: any = P.dFdy().toVar(), px: any = dx.length().max(dy.length()).max(1e-5), near = smoothstep(0.0040, 0.0012, px), pull: any = dx.normalize().mul(h.dFdx().div(dx.length().max(1e-5)).clamp(-0.8, 0.8)).add(dy.normalize().mul(h.dFdy().div(dy.length().max(1e-5)).clamp(-0.8, 0.8))); m.normalNode = (flat_ as any).sub(pull.mul(near)).normalize();
  }
  return m;
}
export function hardMaterial(piece: string, stain: Stain | null, tint = 0xffffff, layer = -1, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshStandardNodeMaterial(), c: any = tex(texture(piece + '_c', true)), nm: any = tex(texture(piece + '_n')), mm: any = tex(texture(piece + '_m')), lived: any = over('t_steel', 0.19), metal: any = smoothstep(0.35, 0.75, mm.r), base = aged(c.rgb.mul(dye(tint)), lived, metal.mul(0.55).add(0.25)), dull: any = mm.g.add(float(0.56).sub(lived.b).mul(metal.mul(0.45).add(0.2))).clamp(0.08, 1), fine: any = bent(nm).add(bent(lived, 0.55));
  m.aoNode = nm.b; m.side = side;
  if (!stain) { m.colorNode = base; m.roughnessNode = dull; m.metalnessNode = mm.r; m.normalNode = facing(lift(fine)); return m; }
  const g = gore(stain, base, dull, mm.r, { soak: 0 }), dent = smoothstep(0.15, 0.8, g.hurt.mul(g.n.add(0.35))), s: any = layer >= 0 ? slit(stain.gashes, bindPos, layer, 0.003, 0.0015).toVar() : null, mark = s ? s.y : float(0), worn = mix(g.c, g.c.mul(0.5), dent);
  m.colorNode = s ? (Fn(() => { If(s.x.greaterThan(0.5), () => { Discard(); }); return mix(worn, vec3(0.8, 0.79, 0.77), mark); })() as any) : worn;
  m.roughnessNode = mix(g.r.add(dent.mul(0.2)), float(0.26), mark); m.metalnessNode = max(g.m, mark);
  m.normalNode = facing(lift(fine.add(vec2(mx_noise_float(bindPos.mul(60)), mx_noise_float(bindPos.mul(60).add(7))).mul(dent.mul(1.1)))));
  return m;
}
/** The raw face where a limb came away. */
export function capMaterial() {
  const m = new THREE.MeshPhysicalNodeMaterial(), s = inside(bindPos.toVar()), ooze = smoothstep(-0.3, 0.35, mx_noise_float(bindPos.mul(38))).mul(0.8);
  m.colorNode = mix(mix(s.col, DARK, ooze.mul(s.bone.mul(0.55).oneMinus())), vec3(0.012, 0.010, 0.010), (wet as any).oneMinus()) as any; m.roughnessNode = mix(s.rough, float(0.12), ooze); m.metalnessNode = float(0);
  // Relief from how fast the tissue pattern changes across the screen.
  const r = s.relief, n: any = normalView; m.normalNode = n.sub(vec3(r.dFdx().mul(1.6), r.dFdy().mul(-1.6), 0).clamp(-0.6, 0.6)).normalize(); m.clearcoatNode = float(0.35) as any; m.clearcoatRoughnessNode = float(0.22) as any; m.side = THREE.DoubleSide;
  return m;
}
/** Entrails and other loose wet things. */
export function gutMaterial() {
  const m = new THREE.MeshPhysicalNodeMaterial(), q: any = varying(attribute('along', 'vec2'), 'v_along'), n = mx_noise_float(vec3(q.x.mul(60), q.y.mul(3), 1)), vein = smoothstep(0.32, 0.38, abs(mx_noise_float(vec3(q.x.mul(24), q.y.mul(2.2), 5))).oneMinus().sub(0.6));
  m.colorNode = mix(mix(vec3(0.42, 0.17, 0.13), vec3(0.27, 0.05, 0.045), n.mul(0.5).add(0.5)), vec3(0.14, 0.008, 0.01), vein.mul(0.6)).mul(wet) as any; m.roughnessNode = float(0.2) as any; m.metalnessNode = float(0); m.clearcoatNode = float(0.8) as any; m.clearcoatRoughnessNode = float(0.12) as any; return m;
}
/** Weapons: painted surface plus blood that creeps up from the end that did the work. */
export function weaponMaterial(piece: string, length: number, blood: { value: number }, tint = 0xffffff, bend: any = null, face?: string) {
  const m = new THREE.MeshStandardNodeMaterial(), c: any = tex(texture(face ?? piece + '_c', true)), nm: any = tex(texture(piece + '_n')), mm: any = tex(texture(piece + '_m')), up = bindPos.y.div(length), n = mx_noise_float(bindPos.mul(vec3(90, 14, 90))).mul(0.5).add(mx_noise_float(bindPos.mul(240)).mul(0.25));
  if (bend) { const P: any = positionGeometry, k = abs(P.y).div(length), kk = k.mul(k); m.positionNode = vec3(P.x.sub(bend.mul(kk).mul(0.15)), P.y.mul(float(1).sub(bend.mul(kk).mul(0.15))), P.z); }
  // Wet steel: a thin film that still shines red, with darker runs where it has gathered.
  const b: any = blood, long = mx_noise_float(bindPos.mul(vec3(62, 7, 62))), reach = up.sub(0.62).mul(0.9).add(b.mul(0.62)).sub(0.42).add(long.mul(0.72)).add(n.mul(0.2)), on = step(0.02, b).mul(smoothstep(0.12, 0.26, up)).mul(wet);
  const film = smoothstep(0.0, 0.16, reach).mul(on), run = smoothstep(0.2, 0.42, reach.add(mx_noise_float(bindPos.mul(vec3(130, 22, 130)).add(9)).mul(0.24))).mul(on), lived: any = over('t_steel', 0.16), metal: any = smoothstep(0.35, 0.75, mm.r), steel = aged(c.rgb.mul(dye(tint)), lived, metal.mul(0.45).add(0.25)), dull: any = mm.g.add(float(0.56).sub(lived.b).mul(metal.mul(0.40).add(0.2))).clamp(0.07, 1);
  m.colorNode = mix(mix(steel, steel.mul(vec3(0.34, 0.022, 0.016)), film.mul(0.9)), mix(FRESH, DARK, 0.65), run.mul(0.92)); m.roughnessNode = mix(mix(dull, float(0.2), film.mul(0.7)), float(0.12), run); m.metalnessNode = mm.r.mul(run.mul(0.9).oneMinus()); m.aoNode = nm.b; m.normalNode = facing(lift(bent(nm).add(bent(lived, 0.45)))); return m;
}
export { bindPos, speck, lift, bent, facing, DARK, FRESH };
