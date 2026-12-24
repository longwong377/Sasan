// The inside of a man, and what covers him, as 3D maps made by tools/forge.
// A point in a body part's own space can be asked: how deep is this, is it bone, what organ is it?
import { Matrix4, Vector3 } from 'three';
import { openPack } from '../data/pack';
import type { PartName } from './rig';

export const ORGANS = ['', 'brain', 'cord', 'gullet', 'windpipe', 'lung', 'heart', 'liver', 'stomach', 'spleen', 'kidney', 'colon', 'bowel', 'bladder', 'eye', 'tongue', 'artery'] as const;
export type Organ = (typeof ORGANS)[number];
export type RegionName = 'trunk' | 'head' | 'arm' | 'leg';
interface Region { name: RegionName; lo: number[]; cell: number; n: number[]; depth: Uint8Array; bone: Uint8Array; organ: Uint8Array; which: Uint8Array; origin: Vector3; rot: Matrix4 }
export interface CoverMap { lo: number[]; cell: number; n: number[]; bits: Uint8Array }
/** depth and distances in metres; bone and organ are negative inside. */
export interface Tissue { depth: number; bone: number; organ: number; which: Organ }

const REGION: Record<PartName, RegionName> = {
  pelvis: 'trunk', chest: 'trunk', head: 'head', upperArmR: 'arm', foreArmR: 'arm', upperArmL: 'arm', foreArmL: 'arm',
  thighR: 'leg', shinR: 'leg', footR: 'leg', thighL: 'leg', shinL: 'leg', footL: 'leg',
};
export const regionOf = (p: PartName) => REGION[p];

export class Anatomy {
  readonly regions = {} as Record<RegionName, Region>;
  readonly cover: Record<string, Partial<Record<RegionName, CoverMap>>> = {};
  readonly hulls: Record<string, [number, number, number][]>;
  readonly shells: Record<string, Record<string, [number, number, number][]>>;
  /** Part space to modelling pose, and part space to region space (limbs of the left side are mirrored in). */
  readonly toBind = {} as Record<PartName, Matrix4>;
  readonly toRegion = {} as Record<PartName, Matrix4>;
  private unit: number;
  constructor(p: { meta: any; get(r: any): any }) {
    const mat = (at: number[], R: number[][]) => new Matrix4().set(R[0][0], R[0][1], R[0][2], at[0], R[1][0], R[1][1], R[1][2], at[1], R[2][0], R[2][1], R[2][2], at[2], 0, 0, 0, 1);
    this.unit = p.meta.unit; this.hulls = p.meta.hulls; this.shells = p.meta.shells ?? {};
    for (const [n, r] of Object.entries<any>(p.meta.regions)) {
      const [depth, bone, organ, which] = r.data.map((d: any) => p.get(d));
      this.regions[n as RegionName] = { name: n as RegionName, lo: r.lo, cell: r.cell, n: r.n, depth, bone, organ, which, origin: new Vector3(...r.origin), rot: mat(r.origin, r.rot) };
    }
    const flip = new Matrix4().makeScale(-1, 1, 1);
    for (const [n, f] of Object.entries<any>(p.meta.parts)) {
      const part = n as PartName, m = mat(f.at, f.rot), reg = this.regions[REGION[part]];
      this.toBind[part] = m;
      this.toRegion[part] = reg.rot.clone().invert().multiply(part.endsWith('L') ? flip.clone().multiply(m) : m);
    }
    for (const [n, o] of Object.entries<any>(p.meta.cover)) { this.cover[n] = {}; for (const [k, c] of Object.entries<any>(o)) this.cover[n][k as RegionName] = { ...c, bits: p.get(c.bits) }; }
  }
  /** Tissue at a point in region space. Distances are smoothed between cells. */
  at(r: Region, x: number, y: number, z: number, out: Tissue): Tissue {
    const n = r.n, gx = (x - r.lo[0]) / r.cell - 0.5, gy = (y - r.lo[1]) / r.cell - 0.5, gz = (z - r.lo[2]) / r.cell - 0.5, i = Math.floor(gx), j = Math.floor(gy), k = Math.floor(gz);
    if (i < 0 || j < 0 || k < 0 || i >= n[0] - 1 || j >= n[1] - 1 || k >= n[2] - 1) { out.depth = 0; out.bone = 1; out.organ = 1; out.which = ''; return out; }
    const u = gx - i, v = gy - j, w = gz - k, sy = n[0], sz = n[0] * n[1], q = i + sy * j + sz * k;
    let d = 0, b = 0, o = 0;
    for (let c = 0; c < 8; c++) { const e = q + (c & 1) + (c & 2 ? sy : 0) + (c & 4 ? sz : 0), f = (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? w : 1 - w); d += f * r.depth[e]; b += f * r.bone[e]; o += f * r.organ[e]; }
    out.depth = d * this.unit; out.bone = (b - 128) * this.unit; out.organ = (o - 128) * this.unit;
    out.which = ORGANS[r.which[Math.round(gx) + sy * Math.round(gy) + sz * Math.round(gz)]] ?? ''; return out;
  }
  probe(part: PartName, local: Vector3, out: Tissue = { depth: 0, bone: 1, organ: 1, which: '' }) { const p = tv.copy(local).applyMatrix4(this.toRegion[part]); return this.at(this.regions[REGION[part]], p.x, p.y, p.z, out); }
  /** Outward surface direction near a point, in part space. */
  normal(part: PartName, local: Vector3, out: Vector3): Vector3 {
    const h = 0.012, t: Tissue = { depth: 0, bone: 0, organ: 0, which: '' }; const g = [0, 0, 0];
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) { tw.copy(local); tw.setComponent(a, tw.getComponent(a) + s * h); g[a] -= s * this.probe(part, tw, t).depth; }
    out.set(g[0], g[1], g[2]); return out.lengthSq() < 1e-10 ? out.set(0, 0, 0) : out.normalize();
  }
  covered(piece: string, reg: RegionName, x: number, y: number, z: number): number {
    const c = this.cover[piece]?.[reg]; if (!c) return -1;
    const i = Math.floor((x - c.lo[0]) / c.cell), j = Math.floor((y - c.lo[1]) / c.cell), k = Math.floor((z - c.lo[2]) / c.cell);
    if (i < 0 || j < 0 || k < 0 || i >= c.n[0] || j >= c.n[1] || k >= c.n[2]) return -1;
    const q = i + c.n[0] * (j + c.n[1] * k); return c.bits[q >> 3] & (1 << (q & 7)) ? q : -1;
  }
}
const tv = new Vector3(), tw = new Vector3();

export let ANATOMY: Anatomy;
let loading: Promise<Anatomy> | null = null;
/** Loads once. In the browser the files sit beside the page; tests read them from disk. */
export function loadAnatomy(): Promise<Anatomy> {
  return (loading ??= (async () => {
    let json: any;
    if (typeof window === 'undefined') { const fs = 'node:fs/promises'; json = JSON.parse(await (await import(/* @vite-ignore */ fs)).readFile(new URL('../../public/assets/anatomy.json', import.meta.url), 'utf8')); }
    else { const r = await fetch('assets/anatomy.json'); if (!r.ok) throw new Error('Could not load the body maps'); json = await r.json(); }
    return (ANATOMY = new Anatomy(await openPack(json)));
  })());
}
