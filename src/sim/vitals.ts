// What keeps a man fighting: blood, breath, heart and head. No health bar: each fails in its own time.
import { Vector3 } from 'three';
import type { PartName } from './rig';

export const FULL = 5.5;
/** A place where blood is getting out. Position and direction are in the part's own frame. */
export interface Leak { part: PartName; chunk: number; at: Vector3; dir: Vector3; rate: number; /** Seconds for the flow to halve by clotting. */ clot: number; artery: boolean; born: number }

const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Vitals {
  litres = FULL;
  readonly leaks: Leak[] = [];
  /** 1 = sound, 0 = gone. */
  heart = 1; brain = 1; lungs = [1, 1]; windpipe = 1; air = 1; eyes = [1, 1]; spine = 1;
  /** Builds with every wound and drains slowly; past 1 the body gives up. */
  shock = 0;
  /** Belly laid open. */
  spilled = false;
  private stopped = 0;
  /** How readily his blood stops: 1 for an ordinary man. */
  clotting = 1;
  time = 0;
  /** Blood as the fight feels it: 1 whole, 0 at the point of fainting (45% gone). */
  get blood() { return Math.max(0, Math.min(1, (this.litres / FULL - 0.55) / 0.45)); }
  get flow() { let r = 0; for (const l of this.leaks) r += l.rate; return r; }
  get pressure() { return smooth(0.35, 0.75, this.litres / FULL) * (this.heart > 0 ? 1 : Math.max(0, 1 - this.stopped / 2.5)); }
  /** How clear the head is, 0..1. */
  get wits() { return Math.min(smooth(0.0, 0.3, this.blood), smooth(0.05, 0.35, this.air), this.brain, this.heart > 0 ? 1 : Math.max(0, 1 - this.stopped / 4)); }
  leak(l: Omit<Leak, 'born'>) { if (l.rate > 0.0004) { this.leaks.push({ ...l, born: this.time }); if (this.leaks.length > 24) { let k = 0; this.leaks.forEach((q, i) => { if (q.rate < this.leaks[k].rate) k = i; }); this.leaks.splice(k, 1); } } }
  /** Returns the cause when life runs out. */
  step(dt: number, effort: number): string | null {
    this.time += dt; const p = this.pressure;
    let worst = 0, main: Leak | null = null;
    for (const l of this.leaks) { this.litres -= (l.rate * p * (0.85 + 0.4 * effort) * dt) / (0.5 + 0.5 * this.clotting); l.rate *= Math.exp((-0.693 * dt * this.clotting) / l.clot); if (l.rate > worst) { worst = l.rate; main = l; } }
    if (this.heart <= 0) this.stopped += dt;
    const breath = this.windpipe * (0.5 * this.lungs[0] + 0.5 * this.lungs[1]);
    this.air = Math.min(1, Math.max(0, this.air + dt * (breath > 0.35 ? 0.2 * breath : -0.075 * (1 - breath) * (0.8 + 0.5 * effort))));
    this.shock = Math.max(0, this.shock - dt * 0.018);
    if (this.brain <= 0) return 'killed outright';
    if (this.heart <= 0 && this.stopped > 5) return 'pierced through the heart';
    if (this.air <= 0) return this.windpipe < 0.5 ? 'choked on a cut throat' : 'drowned in blood';
    if (this.blood <= 0) return `bled out from the ${main ? where(main.part) : 'wounds'}`;
    return null;
  }
}
export const where = (p: PartName) => ({ pelvis: 'belly', chest: 'chest', head: 'neck', upperArmR: 'right arm', upperArmL: 'left arm', foreArmR: 'right forearm', foreArmL: 'left forearm', thighR: 'right thigh', thighL: 'left thigh', shinR: 'right shin', shinL: 'left shin', footR: 'right foot', footL: 'left foot' })[p];
