// What a blow does on its way in. An edge, a point or a blunt head spends its energy on armour, skin,
// muscle and bone, in the order it meets them, and stops where the energy runs out.
// Toughness figures are tuned for play from the right order of magnitude; docs/SOURCES.md says so.
import { Matrix4, Vector3 } from 'three';
import { ANATOMY, ORGANS, regionOf, type Organ } from './anatomy';
import { STUFF, type Armour, type ArmourDef } from './armor';
import type { Keep, PartName } from './rig';

/** Joules per square metre for an edge; joules per metre of travel for a point. */
export const GRIT = { flesh: 4500, bone: 100000, stabFlesh: 190, stabBone: 2300 };
const DS = 0.004, DU = 0.006, NU = 72, NS = 120, NO = ORGANS.length;

export interface Met { id: string; word: string; through: boolean }
export interface Slice {
  /** How far the edge or point got past the skin, and whether it came out the far side. */
  depth: number; through: boolean;
  /** The whole of what the plane crosses was cut: whatever lies beyond comes off. */
  severs: boolean;
  /** Where along the travel the skin began and the blow stopped, measured from the blade as it was. */
  sIn: number; sStop: number; thick: number;
  spent: number;
  /** Areas opened, and the areas the whole plane would cross, in square metres. */
  flesh: number; bone: number; fleshAll: number; boneAll: number;
  organs: Partial<Record<Organ, number>>;
  met: Met[];
  /** Joules that arrived underneath as a plain blow. */
  under: number;
  /** Share lost to skidding off a slant. */
  skid: number;
  /** In the part's own frame: middle of the mouth, the blade's line, its travel, and half the mouth's length. */
  at: Vector3; u: Vector3; d: Vector3; half: number;
  /** Places where a layer gave way, in the part's own frame. */
  holes: { id: string; at: Vector3 }[];
}

const cost = new Float64Array(NS), iron = new Float64Array(NS), fl = new Float64Array(NS), bo = new Float64Array(NS), org = new Float64Array(NS * NO), first = new Int16Array(NU);
const C = new Vector3(), U = new Vector3(), V = new Vector3(), n0 = new Vector3();
const turn = (m: Matrix4, v: Vector3, out: Vector3) => { const e = m.elements; return out.set(e[0] * v.x + e[4] * v.y + e[8] * v.z, e[1] * v.x + e[5] * v.y + e[9] * v.z, e[2] * v.x + e[6] * v.y + e[10] * v.z); };

export interface Blow {
  part: PartName; keep: Keep[]; armour: Armour | null;
  /** Contact on the blade's line, the blade's line, and the travel, in the part's own frame. */
  c: Vector3; u: Vector3; d: Vector3;
  /** Extent of sharp edge either side of the contact. */
  lo: number; hi: number;
  joules: number;
  /** 1 for a true edge, more for a turned one. */
  drag?: number;
  point?: boolean;
  /** Toughness of the flesh and bone; 1 is ordinary. */
  tough?: number;
}

/** Layers lying over a spot, outermost first. */
export function layersAt(part: PartName, armour: Armour | null, c: Vector3, d: Vector3): ArmourDef[] {
  if (!armour) return [];
  const reg = regionOf(part), M = ANATOMY.toRegion[part], out: ArmourDef[] = [], left = part.endsWith('L');
  C.copy(c).applyMatrix4(M); turn(M, d, V);
  for (const p of armour.pieces) {
    if (armour.gone.has(p.id)) continue;
    for (let s = -0.07; s < 0.05; s += 0.005) {
      const x = C.x + V.x * s, y = C.y + V.y * s, z = C.z + V.z * s;
      if (ANATOMY.covered(p.id, reg, x, y, z) >= 0) { if (armour.whole(p.id, reg, left, x, y, z) > 0.05) out.push(p); break; }
    }
  }
  return out;
}

export function drive(b: Blow): Slice {
  const A = ANATOMY, reg = regionOf(b.part), R = A.regions[reg], M = A.toRegion[b.part], left = b.part.endsWith('L'), stab = !!b.point;
  const over = layersAt(b.part, b.armour, b.c, b.d);
  A.normal(b.part, b.c, n0); const square = n0.lengthSq() ? Math.max(0, -n0.dot(b.d)) : 1;
  const hard = over.reduce((m, p) => Math.max(m, STUFF[p.stuff].hard), 0), skid = Math.min(0.92, hard * (1 - square * square) * (stab ? 1.25 : 1));
  const joules = b.joules * (1 - skid), drag = (b.drag ?? 1) * (b.tough ?? 1), firm = b.tough ?? 1, /* A light blow skids and chips; it takes a real one to part bone. */ stiff = stab ? 1 : 1 + Math.max(0, 30 - b.joules) / 14, temper = b.armour?.temper ?? 1;
  C.copy(b.c).applyMatrix4(M); turn(M, b.u, U); turn(M, b.d, V);
  const wide = stab ? 0.015 : reg === 'trunk' ? 0.21 : 0.13, a0 = -wide, a1 = wide, nu = stab ? 3 : Math.max(1, Math.min(NU, Math.round((a1 - a0) / DU))), du = stab ? 0.012 : (a1 - a0) / nu;
  const s0 = -0.08, ns = Math.min(NS, Math.round((stab ? 0.40 : reg === 'trunk' ? 0.40 : 0.30) / DS) + 20);
  cost.fill(0); iron.fill(0); fl.fill(0); bo.fill(0); org.fill(0); first.fill(-1);
  const pieces = b.armour ? b.armour.pieces.filter((p) => !b.armour!.gone.has(p.id) && A.cover[p.id]?.[reg]) : [], np = pieces.length, last = new Int16Array(np * nu).fill(-99);
  const hits: { p: number; k: number; x: number; y: number; z: number; full: number }[] = [];
  const planes = b.keep.map((k) => ({ c: k.n.dot(b.c) - k.d, u: k.n.dot(b.u), d: k.n.dot(b.d) }));
  let kIn = -1, kOut = -1, fleshAll = 0, boneAll = 0;
  // All cover maps of a region share one grid, so a sample is placed once. Tissue is read cell by cell: the steps are as fine as the cells.
  const cv = np ? A.cover[pieces[0].id][reg]! : null, bits = pieces.map((p) => A.cover[p.id][reg]!.bits), rn = R.n, rl = R.lo, rc = 1 / R.cell, bIn = 128;
  for (let k = 0; k < ns; k++) {
    const s = s0 + k * DS;
    for (let i = 0; i < nu; i++) {
      const w = a0 + (i + 0.5) * du, on = stab || (w >= b.lo && w <= b.hi), x = C.x + U.x * w + V.x * s, y = C.y + U.y * w + V.y * s, z = C.z + U.z * w + V.z * s;
      if (planes.some((q) => q.c + q.u * w + q.d * s > 0)) continue;
      if (cv && on) { const cx = Math.floor((x - cv.lo[0]) * 100), cy = Math.floor((y - cv.lo[1]) * 100), cz = Math.floor((z - cv.lo[2]) * 100), g = cx + cv.n[0] * (cy + cv.n[1] * cz); if (cx >= 0 && cy >= 0 && cz >= 0 && cx < cv.n[0] && cy < cv.n[1] && cz < cv.n[2]) for (let p = 0; p < np; p++) {
        if (!(bits[p][g >> 3] & (1 << (g & 7)))) continue;
        const q = p * nu + i;
        if (k - last[q] > 5) {
          const m = STUFF[pieces[p].stuff], whole = b.armour!.whole(pieces[p].id, reg, left, x, y, z), full = stab ? m.stab / nu : m.cut * du, c = full * whole * temper;
          cost[k] += c; iron[k] += c; hits.push({ p, k, x, y, z, full });
        }
        last[q] = k;
      } }
      const tx = Math.floor((x - rl[0]) * rc), ty = Math.floor((y - rl[1]) * rc), tz = Math.floor((z - rl[2]) * rc);
      if (tx < 0 || ty < 0 || tz < 0 || tx >= rn[0] || ty >= rn[1] || tz >= rn[2]) continue;
      const g = tx + rn[0] * (ty + rn[1] * tz); if (R.depth[g] < 3) continue;
      const a = du * DS, hard = R.bone[g] < bIn; if (hard) boneAll += a; else fleshAll += a;
      if (!on) continue;
      if (kIn < 0) kIn = k; kOut = k; if (first[i] < 0) first[i] = k;
      if (hard) { bo[k] += a; cost[k] += stab ? (GRIT.stabBone * DS * firm) / nu : GRIT.bone * a * drag * stiff; } else { fl[k] += a; cost[k] += stab ? (GRIT.stabFlesh * DS * firm) / nu : GRIT.flesh * a * drag; }
      const o = R.which[g]; if (o && R.organ[g] < (o === NO - 1 ? 138 : 128)) org[k * NO + o] += a;
    }
  }
  // Spend the energy.
  let left_ = joules, k = 0, frac = 0, onIron = 0, flesh = 0, bone = 0, reachF = 0, reachB = 0;
  for (let j = 0; j < ns; j++) { reachF += fl[j]; reachB += bo[j]; }
  const end = kOut < 0 ? ns : kOut + 1;
  for (; k < end; k++) {
    if (cost[k] > left_) { frac = left_ / cost[k]; flesh += fl[k] * frac; bone += bo[k] * frac; onIron += iron[k] * frac; left_ = 0; break; }
    left_ -= cost[k]; flesh += fl[k]; bone += bo[k]; onIron += iron[k];
  }
  // The last shreds do not hold a limb on.
  let through = kOut >= 0 && k >= end;
  if (!through && !stab && kIn >= 0 && flesh > reachF * 0.9 && bone >= reachB * 0.97) { through = true; k = end; flesh = reachF; bone = reachB; }
  const severs = through && !stab && flesh > fleshAll * 0.88 && bone >= boneAll * 0.94;
  const sIn = kIn < 0 ? 0 : s0 + kIn * DS, sStop = Math.max(s0 + (k + frac) * DS, kIn < 0 ? -1 : sIn), depth = kIn < 0 || k < kIn ? 0 : sStop - sIn;
  const organs: Slice['organs'] = {}; for (let o = 1; o < NO; o++) { let v = 0; for (let j = 0; j <= k && j < ns; j++) v += org[j * NO + o] * (j === k ? frac : 1); if (v > 0) organs[ORGANS[o]] = v; }
  let i0 = nu, i1 = -1; for (let i = 0; i < nu; i++) if (first[i] >= 0 && first[i] <= k) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); }
  const mid = i1 < 0 ? 0 : a0 + ((i0 + i1 + 1) / 2) * du, im = i1 < 0 ? -1 : (i0 + i1) >> 1, sm = im >= 0 && first[im] >= 0 ? s0 + first[im] * DS : sIn;
  // Layers give way where the edge passed, and are weakened where it stopped.
  const met: Met[] = [], holes: Slice['holes'] = [], back = new Matrix4().copy(M).invert(), seen = new Map<string, Met>();
  for (const h of hits) {
    if (h.k > k) continue; const p = pieces[h.p], broke = h.k < k || through;
    if (b.armour) b.armour.wear(p.id, reg, left, h.x, h.y, h.z, broke ? 1 : Math.min(1, frac) * 0.8);
    let e = seen.get(p.id); if (!e) { e = { id: p.id, word: STUFF[p.stuff].word, through: false }; seen.set(p.id, e); met.push(e); }
    if (broke) { e.through = true; if (holes.length < 40) holes.push({ id: p.id, at: new Vector3(h.x, h.y, h.z).applyMatrix4(back) }); }
  }
  const pass = over.reduce((m, p) => m * STUFF[p.stuff].pass, 1);
  return {
    depth, through, severs, sIn, sStop, thick: kOut < 0 ? 0 : (kOut - kIn + 1) * DS, spent: b.joules * skid * 0.3 + joules - left_, flesh, bone, fleshAll, boneAll, organs, met, under: onIron * pass, skid,
    at: b.c.clone().addScaledVector(b.u, mid).addScaledVector(b.d, sm), u: b.u.clone(), d: b.d.clone(), half: i1 < 0 ? 0 : ((i1 - i0 + 1) * du) / 2, holes,
  };
}

export type BoneName = 'skull' | 'jaw' | 'neck' | 'collarbone' | 'ribs' | 'spine' | 'belly' | 'hip' | 'upper arm' | 'forearm' | 'hand' | 'thigh' | 'knee' | 'shin' | 'foot';
/** Joules that break what lies under a spot. */
export function under(part: PartName, c: Vector3): { bone: BoneName; joules: number } {
  const y = c.y, z = c.z;
  if (part === 'head') return y > -0.045 ? { bone: 'skull', joules: 44 } : y > -0.1 ? { bone: 'jaw', joules: 32 } : { bone: 'neck', joules: 60 };
  if (part === 'chest') return y > 0.14 && z < 0.02 ? { bone: 'collarbone', joules: 38 } : z > 0.07 && Math.abs(c.x) < 0.04 ? { bone: 'spine', joules: 95 } : y < -0.12 && z < 0 ? { bone: 'belly', joules: 85 } : { bone: 'ribs', joules: 58 };
  if (part === 'pelvis') return y > 0.02 && z < 0.03 ? { bone: 'belly', joules: 85 } : { bone: 'hip', joules: 105 };
  if (part.startsWith('upper')) return { bone: 'upper arm', joules: 48 };
  if (part.startsWith('fore')) return y < -0.11 ? { bone: 'hand', joules: 18 } : { bone: 'forearm', joules: 36 };
  if (part.startsWith('thigh')) return y < -0.17 ? { bone: 'knee', joules: 60 } : { bone: 'thigh', joules: 120 };
  if (part.startsWith('shin')) return y > 0.16 ? { bone: 'knee', joules: 60 } : { bone: 'shin', joules: 62 };
  return { bone: 'foot', joules: 30 };
}
export interface Crush { joules: number; bone: BoneName; frac: number; broke: boolean; met: Met[]; skid: number }
/** A blunt blow: armour spreads it, what is left tries the bone. */
export function crush(part: PartName, armour: Armour | null, c: Vector3, d: Vector3, joules: number): Crush {
  const over = layersAt(part, armour, c, d); ANATOMY.normal(part, c, n0);
  const square = n0.lengthSq() ? Math.max(0.1, -n0.dot(d)) : 1, hard = over.reduce((m, p) => Math.max(m, STUFF[p.stuff].hard), 0.15), skid = Math.min(0.75, hard * (1 - square * square) * 0.8);
  const reg = regionOf(part), left = part.endsWith('L'); C.copy(c).applyMatrix4(ANATOMY.toRegion[part]);
  let e = joules * (1 - skid);
  for (const p of over) { const m = STUFF[p.stuff], w = armour!.whole(p.id, reg, left, C.x, C.y, C.z); armour!.wear(p.id, reg, left, C.x, C.y, C.z, Math.min(0.5, (e / 160) * (1 - m.crush + 0.2))); e *= Math.max(0.25, 1 - (1 - m.crush) * w * armour!.temper); }
  const b = under(part, c), frac = e / b.joules;
  return { joules: e, bone: b.bone, frac, broke: frac >= 1, met: over.map((p) => ({ id: p.id, word: STUFF[p.stuff].word, through: false })), skid };
}
