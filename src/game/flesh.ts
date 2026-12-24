// What a blade uncovers. The body's inside (depth, bone, organs) goes to the graphics card as a small
// 3D map laid out in the modelling pose, so any cut surface can look up what it is made of.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, abs, clamp, dot, exp, float, floor, int, max, min, mix, mod, normalize, smoothstep, sqrt, step, texture as tex, texture3D, uniform, uniformArray, varyingProperty, vec2, vec3, vec4, sin, mx_noise_float } from 'three/tsl';
import { ANATOMY, ORGANS, type RegionName, type Tissue } from '../sim/anatomy';
import type { PartName } from '../sim/rig';
import { BOX } from './box';

const CELL = 0.008, N = BOX.size.map((s) => Math.round(s / CELL)) as [number, number, number], UNIT = 0.0005; // half a millimetre per step
let solid: THREE.Data3DTexture | null = null, kinds: THREE.Data3DTexture | null = null, hues: THREE.DataTexture | null = null;

/** Colour of each organ, in linear light. Index 0 is muscle. */
const HUE: Record<string, [number, number, number]> = {
  '': [0.23, 0.022, 0.018], brain: [0.52, 0.30, 0.25], cord: [0.62, 0.50, 0.36], gullet: [0.34, 0.11, 0.09], windpipe: [0.55, 0.36, 0.30], lung: [0.45, 0.13, 0.12], heart: [0.20, 0.018, 0.018],
  liver: [0.10, 0.014, 0.010], stomach: [0.42, 0.20, 0.15], spleen: [0.11, 0.015, 0.025], kidney: [0.17, 0.025, 0.018], colon: [0.36, 0.21, 0.13], bowel: [0.50, 0.23, 0.18], bladder: [0.48, 0.33, 0.20], eye: [0.75, 0.72, 0.66], tongue: [0.40, 0.09, 0.08], artery: [0.30, 0.004, 0.003],
};

/** Resample the four region maps into one block. Takes a fraction of a second, once. */
export function loadFlesh() {
  if (solid) return;
  const [nx, ny, nz] = N, rg = new Uint8Array(nx * ny * nz * 2), id = new Uint8Array(nx * ny * nz); for (let i = 0; i < rg.length; i += 2) rg[i + 1] = 255;
  const v = new THREE.Vector3(), t: Tissue = { depth: 0, bone: 0, organ: 0, which: '' };
  const rep: [PartName, RegionName][] = [['chest', 'trunk'], ['head', 'head'], ['upperArmR', 'arm'], ['upperArmL', 'arm'], ['thighR', 'leg'], ['thighL', 'leg']];
  for (const [part, name] of rep) {
    const R = ANATOMY.regions[name], toBind = ANATOMY.toBind[part].clone().multiply(ANATOMY.toRegion[part].clone().invert()), from = toBind.clone().invert(), box = new THREE.Box3();
    const hi = R.lo.map((l, i) => l + R.n[i] * R.cell); for (let k = 0; k < 8; k++) box.expandByPoint(v.set(k & 1 ? hi[0] : R.lo[0], k & 2 ? hi[1] : R.lo[1], k & 4 ? hi[2] : R.lo[2]).applyMatrix4(toBind));
    const a = [0, 1, 2].map((i) => Math.max(0, Math.floor((box.min.getComponent(i) - BOX.lo[i]) / CELL))), b = [0, 1, 2].map((i) => Math.min(N[i] - 1, Math.ceil((box.max.getComponent(i) - BOX.lo[i]) / CELL)));
    for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) {
      v.set(BOX.lo[0] + (i + 0.5) * CELL, BOX.lo[1] + (j + 0.5) * CELL, BOX.lo[2] + (k + 0.5) * CELL).applyMatrix4(from); ANATOMY.at(R, v.x, v.y, v.z, t);
      const q = i + nx * (j + ny * k), d = Math.min(255, t.depth / UNIT); if (d <= rg[q * 2] && !(rg[q * 2] === 0 && t.bone < 0.03)) continue;
      rg[q * 2] = d; rg[q * 2 + 1] = Math.max(0, Math.min(255, 128 + t.bone / UNIT)); id[q] = t.organ < 0.003 ? ORGANS.indexOf(t.which) : 0;
    }
  }
  const make = (data: Uint8Array, f: THREE.PixelFormat, filter: THREE.MagnificationTextureFilter) => { const x = new THREE.Data3DTexture(data as Uint8Array<ArrayBuffer>, nx, ny, nz); x.format = f; x.type = THREE.UnsignedByteType; x.minFilter = filter as THREE.MinificationTextureFilter; x.magFilter = filter; x.unpackAlignment = 1; x.needsUpdate = true; return x; };
  solid = make(rg, THREE.RGFormat, THREE.LinearFilter); kinds = make(id, THREE.RedFormat, THREE.NearestFilter);
  const h = new Float32Array(ORGANS.length * 4); ORGANS.forEach((o, i) => h.set([...HUE[o], 1], i * 4)); hues = new THREE.DataTexture(h, ORGANS.length, 1, THREE.RGBAFormat, THREE.FloatType); hues.needsUpdate = true;
}
/** Depth under the skin and distance to bone at a point of the modelling pose, on the processor. */
export function tissueAt(p: THREE.Vector3): { depth: number; bone: number; organ: number } {
  const d = solid!.image.data as Uint8Array, o = kinds!.image.data as Uint8Array, g = [0, 1, 2].map((i) => Math.max(0, Math.min(N[i] - 1, Math.floor((p.getComponent(i) - BOX.lo[i]) / CELL)))), q = g[0] + N[0] * (g[1] + N[1] * g[2]);
  return { depth: d[q * 2] * UNIT, bone: (d[q * 2 + 1] - 128) * UNIT, organ: o[q] };
}

const cellOf = (p: any) => p.sub(vec3(...BOX.lo)).div(vec3(...BOX.size));
/** Colour, roughness and relief of the inside at a point: skin, fat, muscle, bone, marrow, organs. */
export const inside = (p: any) => {
  const c = cellOf(p), s: any = texture3D(solid!, c), depth = s.r.mul(255 * UNIT), bone = s.g.mul(255).sub(128).mul(UNIT), kind = texture3D(kinds!, c).r.mul(255).add(0.5).floor();
  const grain: any = mx_noise_float(p.mul(vec3(260, 90, 260))), fine: any = mx_noise_float(p.mul(620)), clump: any = mx_noise_float(p.mul(70));
  const meat = tex(hues!, vec2(kind.add(0.5).div(ORGANS.length), 0.5)).rgb.mul(grain.mul(0.45).add(clump.mul(0.35)).add(1));
  const folds = smoothstep(-0.1, 0.35, mx_noise_float(p.mul(150))), organ = step(0.5, kind), body = mix(meat, meat.mul(folds.mul(0.55).add(0.6)), organ);
  const fat = vec3(0.62, 0.40, 0.17).mul(fine.mul(0.3).add(1)), skin = vec3(0.55, 0.30, 0.22), fatDeep = float(0.0065).add(clump.mul(0.002));
  let col: any = mix(fat, body, smoothstep(fatDeep, fatDeep.add(0.0015), depth)); col = mix(skin, col, smoothstep(0.0008, 0.0022, depth));
  // Bone: a hard ivory shell around spongy, bloody marrow, with a red halo where it tore free.
  const shell = vec3(0.72, 0.62, 0.45).mul(fine.mul(0.15).add(1)), pith = mix(vec3(0.42, 0.13, 0.08), vec3(0.62, 0.40, 0.22), smoothstep(-0.2, 0.4, mx_noise_float(p.mul(420))));
  const hard = smoothstep(0.0009, -0.0006, bone); col = mix(col, vec3(0.14, 0.010, 0.008), smoothstep(0.004, 0.0005, bone).mul(hard.oneMinus())); col = mix(col, mix(shell, pith, smoothstep(0.0034, 0.0048, bone.negate())), hard);
  return { col, bone: hard, depth, rough: mix(float(0.24).add(fine.mul(0.08)), float(0.42), hard), relief: hard.mul(0.6).add(grain.mul(0.35)).add(folds.mul(organ)) };
};

export const MAX_GASH = 12;
/** Open wounds of one fighter, as the shaders see them. */
export class Gashes {
  /** xyz = middle of the mouth, w = half length. */
  private a = Array.from({ length: MAX_GASH }, () => new THREE.Vector4());
  /** xyz = along the blade, w = depth. */
  private u = Array.from({ length: MAX_GASH }, () => new THREE.Vector4(1, 0, 0, 0));
  /** xyz = into the body, w = half width of the mouth (skin). */
  private d = Array.from({ length: MAX_GASH }, () => new THREE.Vector4(0, 0, 1, 0));
  /** Which layers were opened or scored, two bits per layer. */
  private m = Array.from({ length: MAX_GASH }, () => new THREE.Vector4());
  readonly A: any = uniformArray(this.a); readonly U: any = uniformArray(this.u); readonly D: any = uniformArray(this.d); readonly M: any = uniformArray(this.m);
  readonly count: any = uniform(0, 'int'); private k = 0; private size = new Float32Array(MAX_GASH);
  add(at: THREE.Vector3, u: THREE.Vector3, d: THREE.Vector3, half: number, depth: number, width: number, marks: number[]) {
    // Full: the smallest wound makes room.
    let i = this.k; if (this.k < MAX_GASH) this.k++; else { i = 0; for (let q = 1; q < MAX_GASH; q++) if (this.size[q] < this.size[i]) i = q; }
    this.size[i] = half * (depth + 0.01); this.a[i].set(at.x, at.y, at.z, Math.max(0.006, half)); this.u[i].set(u.x, u.y, u.z, depth); this.d[i].set(d.x, d.y, d.z, width);
    let lo = 0, hi = 0; marks.forEach((s, l) => { if (l < 10) lo += s * 4 ** l; else hi += s * 4 ** (l - 10); }); this.m[i].set(lo, hi, Math.random(), 0); (this.count as { value: number }).value = this.k;
  }
  clear() { this.k = 0; (this.count as { value: number }).value = 0; }
}

/** The groove a blade left in skin: returns vec4(colour, how far inside the mouth 0..1). view = direction from surface to eye, in the modelling pose. */
export const groove = (g: Gashes, p: any, view: any) => Fn(() => {
  const out: any = vec4(0, 0, 0, 0).toVar(), lip: any = float(0).toVar();
  Loop({ start: int(0), end: g.count, type: 'int', condition: '<' } as any, ({ i }: any) => {
    const A = g.A.element(i), U = g.U.element(i), D = g.D.element(i), rel = p.sub(A.xyz), a = dot(rel, U.xyz).div(A.w), e = dot(rel, D.xyz), n = U.xyz.cross(D.xyz), c = dot(rel, n);
    If(U.w.greaterThan(0.0005).and(abs(a).lessThan(1.12)).and(e.greaterThan(-0.05)).and(e.lessThan(U.w.add(0.02))), () => {
      const wob = mx_noise_float(p.mul(130)).mul(0.0011), taper = sqrt(max(float(1).sub(a.mul(a)), 0)), w = D.w.mul(taper).add(wob.mul(taper)), q = abs(c).sub(w);
      // Swollen, bloody lips just outside the mouth.
      lip.assign(max(lip, smoothstep(0.0075, 0.0, q).mul(smoothstep(1.12, 0.9, abs(a)))));
      If(q.lessThan(0), () => {
        // March the eye ray down between the walls, which close toward the bottom of the cut.
        const V = view.negate(), vc = dot(V, n), ve = max(dot(V, D.xyz), 0.12), deep = max(U.w.mul(taper.mul(0.75).add(0.25)), 0.004), slope = w.div(deep);
        const t1 = w.sub(c).div(vc.add(slope.mul(ve)).max(0.02)), t2 = w.add(c).div(vc.negate().add(slope.mul(ve)).max(0.02)), t = min(min(t1, t2), deep.div(ve)).max(0), hit = p.add(V.mul(t)).add(D.xyz.mul(0.002));
        const s = inside(hit), down = t.mul(ve).div(deep), shade = exp(down.mul(-1.5)).mul(0.9).add(0.1);
        const pool = smoothstep(0.55, 1, down); out.assign(vec4(mix(s.col.mul(shade), vec3(0.055, 0.002, 0.002), pool.mul(0.75)), 1));
      });
    });
  });
  return vec4(out.xyz, out.w.add(lip.mul(0.49).mul(out.w.oneMinus())));
})();

/** For cloth and armour: x = cut away here, y = bare scored metal or fraying. */
export const slit = (g: Gashes, p: any, layer: number, gape: number, ragged: number) => Fn(() => {
  const cut: any = float(0).toVar(), mark: any = float(0).toVar(), pw = 4 ** (layer % 10);
  Loop({ start: int(0), end: g.count, type: 'int', condition: '<' } as any, ({ i }: any) => {
    const A = g.A.element(i), U = g.U.element(i), D = g.D.element(i), M = g.M.element(i), state = mod(floor((layer < 10 ? M.x : M.y).div(pw)), 4);
    If(state.greaterThan(0.5), () => {
      const rel = p.sub(A.xyz), a = dot(rel, U.xyz).div(A.w.add(0.006)), e = dot(rel, D.xyz), c = dot(rel, U.xyz.cross(D.xyz)), taper = sqrt(max(float(1).sub(a.mul(a)), 0));
      const near = smoothstep(0.075, 0.05, abs(e)), rag = mx_noise_float(p.mul(95)).mul(ragged), w = max(D.w.mul(0.8), gape).add(rag).mul(taper), q = abs(c).sub(w);
      If(state.greaterThan(1.5), () => { cut.assign(max(cut, step(q, 0).mul(step(0.01, taper)).mul(near))); mark.assign(max(mark, smoothstep(0.006, 0, q).mul(taper).mul(near).mul(0.6))); })
        .Else(() => { mark.assign(max(mark, smoothstep(0.0032, 0.0006, abs(c).add(rag.mul(0.3))).mul(taper).mul(near))); });
    });
  });
  return vec2(cut, mark);
})();
export { varyingProperty, clamp, normalize, sin };
