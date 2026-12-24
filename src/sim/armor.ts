// What each piece of armour is made of, and how much of it is left, cell by cell.
import type { RegionName } from './anatomy';

/** cut: joules per metre of edge to get through. stab: joules for a point. pass: share of a stopped blow felt underneath.
 *  hard: how readily a slanting blow skids off. weight in kg. */
export interface Stuff { cut: number; stab: number; pass: number; crush: number; hard: number; word: string }
export const STUFF: Record<string, Stuff> = {
  cloth: { cut: 60, stab: 0.8, pass: 1, crush: 0.97, hard: 0, word: 'cloth' },
  leather: { cut: 260, stab: 9, pass: 0.95, crush: 0.92, hard: 0.1, word: 'leather' },
  quilt: { cut: 620, stab: 15, pass: 0.6, crush: 0.62, hard: 0.05, word: 'padding' },
  mail: { cut: 1900, stab: 38, pass: 0.5, crush: 0.78, hard: 0.2, word: 'mail' },
  lamellar: { cut: 3000, stab: 85, pass: 0.32, crush: 0.6, hard: 0.6, word: 'lamellae' },
  bands: { cut: 3200, stab: 90, pass: 0.35, crush: 0.6, hard: 0.65, word: 'iron bands' },
  plate: { cut: 4200, stab: 120, pass: 0.34, crush: 0.62, hard: 0.85, word: 'helmet' },
};
export interface ArmourDef { id: string; stuff: keyof typeof STUFF; weight: number; /** Outermost first, for counting layers. */ over: number }
export const ARMOUR: Record<string, ArmourDef> = Object.fromEntries(([
  ['trousers', 'cloth', 0.5, 1], ['tunic', 'cloth', 0.9, 2], ['boots', 'leather', 1.6, 2], ['quilted', 'quilt', 3.2, 3], ['mail', 'mail', 8.5, 4], ['longcoat', 'lamellar', 13, 5], ['cuirass', 'lamellar', 6.5, 6], ['shoulders', 'lamellar', 2.2, 7],
  ['vambraces', 'bands', 1.8, 6], ['greaves', 'bands', 1.6, 6], ['neckmail', 'mail', 1.6, 7], ['aventail', 'mail', 2.0, 7], ['mask', 'plate', 0.8, 8], ['helm_persian', 'plate', 1.9, 9], ['helm_roman', 'plate', 1.8, 9], ['helm_steppe', 'plate', 1.9, 9], ['helm_guard', 'plate', 2.2, 9],
] as [string, string, number, number][]).map(([id, stuff, weight, over]) => [id, { id, stuff, weight, over }]));

export class Armour {
  readonly pieces: ArmourDef[];
  /** Pieces torn off or knocked away. */
  readonly gone = new Set<string>();
  /** What is left at each struck cell, 1 = whole. Keys are piece, region, side and coarse cell. */
  private left = new Map<string, number>();
  /** Blows a piece has taken in total; straps give way in the end. */
  readonly strain: Record<string, number> = {};
  /** 1 for ordinary make; more holds longer. */
  temper = 1;
  constructor(ids: string[]) { this.pieces = ids.filter((i) => ARMOUR[i]).map((i) => ARMOUR[i]).sort((a, b) => b.over - a.over); }
  get weight() { let w = 0; for (const p of this.pieces) if (!this.gone.has(p.id)) w += p.weight; return w; }
  has(id: string) { return !this.gone.has(id) && this.pieces.some((p) => p.id === id); }
  helmet() { return this.pieces.find((p) => p.id.startsWith('helm') && !this.gone.has(p.id)) ?? null; }
  private key(id: string, r: RegionName, left: boolean, x: number, y: number, z: number) { const f = 0.022; return `${id}${r[0]}${left ? 'L' : ''}${Math.round(x / f)},${Math.round(y / f)},${Math.round(z / f)}`; }
  whole(id: string, r: RegionName, left: boolean, x: number, y: number, z: number) { return this.left.get(this.key(id, r, left, x, y, z)) ?? 1; }
  wear(id: string, r: RegionName, left: boolean, x: number, y: number, z: number, by: number) { const k = this.key(id, r, left, x, y, z); this.left.set(k, Math.max(0, (this.left.get(k) ?? 1) - by / this.temper)); }
}
