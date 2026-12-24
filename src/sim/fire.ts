// Naphtha: clay pots that burst and burn, the ground they set alight, and the men who catch.
import { Vector3 } from 'three';
import type { Fighter } from './fighter';
import type { SimEvent } from './types';
import type { Ground } from './grounds';

export interface Pot { id: number; p: Vector3; v: Vector3; by: number; team: number; big: number; age: number; spin: number }
export interface Patch { id: number; x: number; z: number; r: number; t: number; life: number; by: number }
const d1 = new Vector3();
export class Fires {
  pots: Pot[] = []; patches: Patch[] = []; private n = 0;
  constructor(private emit: (e: SimEvent) => void, private bound: Ground) {}
  toss(p: Vector3, v: Vector3, by: number, team: number, big = 1) { this.pots.push({ id: this.n++, p: p.clone(), v: v.clone(), by, team, big, age: 0, spin: this.n * 1.7 }); }
  /** From a war engine far off: comes down at a spot after `t` seconds. */
  drop(x: number, z: number, t: number, team: number, from: { x: number; z: number }, big = 1.5) { const g = 9.8; this.toss(d1.set(from.x, 3, from.z), new Vector3((x - from.x) / t, (g * t) / 2 - 3 / t, (z - from.z) / t), -1, team, big); }
  light(x: number, z: number, r: number, life: number, by = -1) { const near = this.patches.find((q) => Math.hypot(q.x - x, q.z - z) < q.r * 0.6); if (near) { near.t = Math.min(near.t, 1); near.r = Math.min(2.8, near.r + 0.25); near.life = Math.max(near.life, life); return; } this.patches.push({ id: this.n++, x, z, r, t: 0, life, by }); if (this.patches.length > 8) this.patches.shift(); }
  step(dt: number, men: Fighter[], hit: (p: Vector3) => boolean) {
    for (let i = this.pots.length - 1; i >= 0; i--) {
      const o = this.pots[i]; o.age += dt; o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); let burst = o.p.y < 0.06 || (o.age > 0.12 && hit(o.p));
      for (const [x0, x1, z0, z1, h] of this.bound.blocks ?? []) if (o.p.x > x0 && o.p.x < x1 && o.p.z > z0 && o.p.z < z1 && o.p.y < h) burst = true;
      if (o.age > 0.1) for (const f of men) { if (f.id === o.by && o.age < 0.5) continue; const c = f.rig.parts.chest.p; if (Math.hypot(o.p.x - c.x, o.p.z - c.z) < 0.36 && Math.abs(o.p.y - c.y) < 0.75) { burst = true; f.scorch(0.7, o.by); break; } }
      if (!burst) continue; this.pots.splice(i, 1); this.emit({ type: 'blaze', what: 'burst', pos: { x: o.p.x, y: Math.max(0.05, o.p.y), z: o.p.z }, who: o.by }); if (this.bound.drop && Math.abs(o.p.x) > this.bound.x) continue; this.light(o.p.x, o.p.z, 1.05 * Math.sqrt(o.big), 8 + 3 * o.big, o.by);
    }
    for (let i = this.patches.length - 1; i >= 0; i--) { const q = this.patches[i]; q.t += dt; if (q.t > q.life) { this.patches.splice(i, 1); continue; } const k = this.heat(q); for (const f of men) if (Math.hypot(f.pos.x - q.x, f.pos.z - q.z) < q.r && f.rig.parts.pelvis.p.y < 1.5 && f.air < 0.35) f.scorch(dt * 1.15 * k, q.by); }
  }
  heat(q: Patch) { return Math.min(1, q.t * 3) * Math.min(1, (q.life - q.t) / 2.5); }
  /** Is this spot burning, or about to? */
  at(x: number, z: number, pad = 0): Patch | null { for (const q of this.patches) if (Math.hypot(q.x - x, q.z - z) < q.r + pad) return q; return null; }
}
