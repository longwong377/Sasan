// Surfaces. Every layer on a fighter reads the same small 3D map of blood and damage, laid out
// in the pose the body was modelled in, so blood soaks through skin, cloth and iron in one place.
import * as THREE from 'three/webgpu';
import {
  Fn, If, Discard, attribute, color, float, mix, normalView, positionGeometry, positionViewDirection, smoothstep, texture as tex, texture3D, uniform, varying, vec2, vec3, TBNViewMatrix, faceDirection, dot, max, pow, abs,
} from 'three/tsl';
import { texture } from './assets';

export const BOX = { lo: [-0.74, -0.04, -0.34], size: [1.48, 1.92, 0.68], n: [74, 96, 34] } as const; // 2 cm cells
/** Blood (red) and damage (green) for one fighter, plus grime (blue). */
export class Stain {
  readonly data = new Uint8Array(BOX.n[0] * BOX.n[1] * BOX.n[2] * 4);
  readonly map: THREE.Data3DTexture;
  dirty = false;
  constructor() {
    const t = new THREE.Data3DTexture(this.data, BOX.n[0], BOX.n[1], BOX.n[2]);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; this.map = t;
  }
  /** Add to a channel around a point in the modelling pose. */
  dab(x: number, y: number, z: number, r: number, amount: number, channel = 0) {
    const n = BOX.n, g = [(x - BOX.lo[0]) / BOX.size[0] * n[0] - 0.5, (y - BOX.lo[1]) / BOX.size[1] * n[1] - 0.5, (z - BOX.lo[2]) / BOX.size[2] * n[2] - 0.5], s = n[0] / BOX.size[0], R = Math.max(r * s, 0.75), c = Math.ceil(R);
    const x0 = Math.floor(g[0]) - c, y0 = Math.floor(g[1]) - c, z0 = Math.floor(g[2]) - c;
    for (let k = z0; k <= z0 + 2 * c + 1; k++) { if (k < 0 || k >= n[2]) continue; for (let j = y0; j <= y0 + 2 * c + 1; j++) { if (j < 0 || j >= n[1]) continue; for (let i = x0; i <= x0 + 2 * c + 1; i++) {
      if (i < 0 || i >= n[0]) continue;
      const d = Math.hypot(i - g[0], j - g[1], k - g[2]) / R; if (d >= 1.35) continue;
      const q = (i + n[0] * (j + n[1] * k)) * 4 + channel, w = d < 0.6 ? 1 : 1 - (d - 0.6) / 0.75; this.data[q] = Math.min(255, this.data[q] + amount * 255 * w);
    } } }
    this.dirty = true;
  }
  flush() { if (this.dirty) { this.dirty = false; this.map.needsUpdate = true; } }
}

const bindPos = varying(positionGeometry, 'v_bind');
const cell = bindPos.sub(vec3(...BOX.lo)).div(vec3(...BOX.size));
export const wet = uniform(1); // 0 hides gore
export const DARK_BLOOD = [0.105, 0.0035, 0.003], FRESH_BLOOD = [0.27, 0.006, 0.004];

const grain = () => texture('t_leather_n', false, true);
/** Cheap grain in the modelling pose, used to break up every soft edge. */
const speck = () => { const p: any = bindPos; return tex(grain(), p.xy.mul(3.1).add(p.zy.mul(2.3))).b.mul(0.6).add(tex(grain(), p.zy.mul(9.7).add(p.xy.mul(7.1))).b.mul(0.4)); };

function gore(stain: Stain, base: any, rough: any, metal: any, opts: { soak: number; bias?: number }) {
  const s: any = texture3D(stain.map, cell), n = speck();
  const run = smoothstep(0.30, 0.62, s.r.mul(1.25).add(n.sub(0.62).mul(0.55)).add(opts.bias ?? 0)).mul(wet).toVar();
  const thick = smoothstep(0.55, 1.0, s.r.add(n.sub(0.6).mul(0.4)));
  const red = mix(vec3(...(FRESH_BLOOD as [number, number, number])), vec3(...(DARK_BLOOD as [number, number, number])), thick);
  const grime = s.b.mul(0.8).mul(n);
  const c = mix(mix(base, vec3(0.055, 0.045, 0.034), grime), opts.soak > 0.5 ? mix(base.mul(vec3(0.42, 0.05, 0.04)), red, 0.62) : red, run);
  return { c, r: mix(mix(rough, float(0.9), grime.mul(0.6)), opts.soak > 0.5 ? float(0.42) : float(0.16), run), m: metal.mul(run.mul(0.85).oneMinus()).mul(grime.mul(0.6).oneMinus()), run, s, n };
}
/** Tangent-space normal from a map that keeps x and y in red and green. */
const bent = (t: any, k: any = 1) => { const v = t.xy.mul(2).sub(1).mul(k); return v; };
const lift = (v: any) => vec3(v, max(float(1).sub(dot(v, v)), 0.05).sqrt());
const facing = (n: any) => (TBNViewMatrix as any).mul(n).normalize().mul(faceDirection);

export function skinMaterial(name: string, stain: Stain, tint = 0xffffff) {
  const m = new THREE.MeshPhysicalNodeMaterial(), c: any = tex(texture(name + '_c', true)), nm: any = tex(texture(name + '_n')), g = gore(stain, c.rgb.mul(color(tint)), mix(float(0.60), float(0.44), nm.b), float(0), { soak: 0, bias: -0.04 });
  m.colorNode = g.c; m.roughnessNode = g.r; m.metalnessNode = float(0); m.aoNode = nm.b; m.normalNode = facing(lift(bent(nm)));
  // Light that has been through skin comes out red, mostly where the surface turns away.
  const rim = pow(float(1).sub(abs(dot(normalView, positionViewDirection as any))), 3); m.sheenNode = vec3(0.30, 0.09, 0.05).mul(rim.mul(0.5).add(0.25)) as any; m.sheenRoughnessNode = float(0.55) as any; m.specularIntensityNode = float(0.55) as any;
  return m;
}
export interface ShellLook { tile: string; tint?: number; metal?: number; rough?: number; scale?: number; bump?: number; soak?: number; holes?: boolean; pattern?: string; tint2?: number; tint3?: number; patternScale?: number; trim?: number }
export function shellMaterial(piece: string, stain: Stain, o: ShellLook) {
  const m = new THREE.MeshStandardNodeMaterial(), T: any = varying(attribute('tile', 'vec2'), 'v_tile'), k = 1000 / ({ mail: 96, lamellar: 208, scale: 80, bands: 150, linen: 24, leather: 60, quilt: 160, hair: 60 } as Record<string, number>)[o.tile] / (o.scale ?? 1), q = vec2(T.x, T.y.negate()).mul(k);
  const tc: any = tex(texture(`t_${o.tile}_c`, true, true), q), tn: any = tex(texture(`t_${o.tile}_n`, false, true), q), pn: any = tex(texture(piece + '_n'));
  const hasMask = ['mail', 'lamellar', 'scale', 'bands'].includes(o.tile), tm: any = hasMask ? tex(texture(`t_${o.tile}_m`, false, true), q) : null;
  let base: any = tc.rgb.mul(color(o.tint ?? 0xffffff));
  if (o.pattern) { const pt: any = tex(texture(o.pattern, false, true), vec2(T.x, T.y.negate()).mul(1 / (o.patternScale ?? 0.24))); base = tc.rgb.mul(mix(mix(color(o.tint ?? 0xffffff), color(o.tint2 ?? 0xffffff), pt.r), color(o.tint3 ?? 0xffffff), pt.g)); }
  const occ = pn.b.mul(tn.b.mul(0.7).add(0.3)), rough = tm ? tm.g.mul(o.rough ?? 1) : float(o.rough ?? 0.85), metal = tm ? tm.r.mul(o.metal ?? 1) : float(o.metal ?? 0);
  base = base.mul(pn.b.mul(0.45).add(0.55));
  const g = gore(stain, base, rough, metal, { soak: o.soak ?? (tm ? 0 : 1) });
  m.colorNode = Fn(() => {
    if (o.holes !== false) {
      const hurt = g.s.g.add(g.n.sub(0.6).mul(0.55)).toVar();
      If(hurt.greaterThan(0.62), () => { Discard(); });
      return mix(g.c, g.c.mul(0.25), smoothstep(0.42, 0.62, hurt));
    }
    return g.c;
  })() as any;
  m.roughnessNode = g.r; m.metalnessNode = g.m; m.aoNode = occ; m.normalNode = facing(lift(bent(pn).add(bent(tn, o.bump ?? 1)))); m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide;
  return m;
}
export function hardMaterial(piece: string, stain: Stain | null, tint = 0xffffff, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshStandardNodeMaterial(), c: any = tex(texture(piece + '_c', true)), nm: any = tex(texture(piece + '_n')), mm: any = tex(texture(piece + '_m')), base = c.rgb.mul(color(tint));
  if (stain) { const g = gore(stain, base, mm.g, mm.r, { soak: 0 }); m.colorNode = g.c; m.roughnessNode = g.r; m.metalnessNode = g.m; } else { m.colorNode = base; m.roughnessNode = mm.g; m.metalnessNode = mm.r; }
  m.aoNode = nm.b; m.normalNode = facing(lift(bent(nm))); m.side = side; return m;
}
export { bindPos, cell, speck, lift, bent, facing };
