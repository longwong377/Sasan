// A practice partner that stands on one spot and does exactly one thing at a time, chosen by the player.
import type { Mind } from './ai';
import { wrap, type Fighter } from './fighter';
import { idleIntent, type Intent } from './types';

export type Drill = 'stand' | 'guard' | 'attack' | 'mixed';
type Dir = [number, number];

/** Named from the player's side of the exchange. Guard is where the dummy holds its blade (its own frame). */
export const GUARD_LINES: { name: string; guard: Dir }[] = [
  { name: 'stops cuts from your right', guard: [-1, 0] }, { name: 'stops cuts from your left', guard: [1, 0] },
  { name: 'stops cuts from above', guard: [0, 1] }, { name: 'stops thrusts', guard: [0, 0] },
];
export const ATTACK_LINES: { name: string; dir: Dir; thrust: boolean }[] = [
  { name: 'at your left side', dir: [-1, 0], thrust: false }, { name: 'at your right side', dir: [1, 0], thrust: false },
  { name: 'from above', dir: [0, -1], thrust: false }, { name: 'thrust', dir: [0, 1], thrust: true },
];
const DIAGONALS: { name: string; dir: Dir; thrust: boolean }[] = [
  { name: 'high left', dir: [-0.75, -0.65], thrust: false }, { name: 'high right', dir: [0.75, -0.65], thrust: false },
  { name: 'low left', dir: [-0.8, 0.5], thrust: false }, { name: 'low right', dir: [0.8, 0.5], thrust: false },
];

const inReachOf = (d: number, me: Fighter) => d < 0.52 + me.weapon!.def.length + 0.12;
export class Dummy implements Mind {
  drill: Drill = 'stand'; line = 0;
  /** Seconds of calm between attacks. */
  pause = 1.5;
  /** Comes after you when you step out of reach (in the lesson), instead of waiting on his spot. */
  follows = false;
  private home: { x: number; z: number } | null = null;
  private wait = 1.2; private now = ATTACK_LINES[0];
  constructor(private rng: () => number) {}

  /** Pick a drill; picking the same one again moves to its next line. */
  choose(d: Drill) {
    const n = d === 'guard' ? GUARD_LINES.length : d === 'attack' ? ATTACK_LINES.length : 1;
    this.line = d === this.drill ? (this.line + 1) % n : 0;
    this.drill = d; this.wait = 1.2;
  }
  get label() { return this.drill === 'guard' ? GUARD_LINES[this.line].name : this.drill === 'attack' ? ATTACK_LINES[this.line].name : ''; }

  think(me: Fighter, foe: Fighter): Intent {
    this.home ??= { x: me.pos.x, z: me.pos.z };
    const dx = foe.pos.x - me.pos.x, dz = foe.pos.z - me.pos.z, d = Math.hypot(dx, dz);
    const i = idleIntent(Math.atan2(-dx, -dz)), attacking = this.drill === 'attack' || this.drill === 'mixed';
    me.steady = me.atEase = this.drill === 'stand';
    if (!me.able || !me.weapon) return i;

    if (this.drill === 'guard') { i.guard = true; [i.guardX, i.guardY] = GUARD_LINES[this.line].guard; }
    if (attacking) {
      const inReach = d < 0.52 + me.weapon.def.length + 0.3 && Math.abs(wrap(i.yaw - me.heading)) < 0.3;
      // Only swings at someone in reach who has recovered. Step back and it waits.
      if (me.phase === 'ready') {
        if (inReach && foe.phase !== 'stunned') this.wait -= 1 / 240; else this.wait = Math.max(this.wait, 0.5);
        if (this.wait <= 0) {
          const all = [...ATTACK_LINES, ...DIAGONALS];
          this.now = this.drill === 'mixed' ? all[Math.floor(this.rng() * all.length)] : ATTACK_LINES[this.line];
          this.wait = this.pause; i.attack = !this.now.thrust; i.thrust = this.now.thrust;
        }
      } else if (me.phase === 'windup' && me.phaseT < me.windupTime * 0.9) { i.attack = !this.now.thrust; i.thrust = this.now.thrust; }
      [i.dirX, i.dirY] = this.now.dir;
      if (this.follows && me.phase === 'ready' && !inReachOf(d, me)) { this.home = { x: me.pos.x, z: me.pos.z }; i.moveZ = 0.7; return i; }
      if (me.phase === 'windup' || me.phase === 'release') { if (d > 1.32) i.moveZ = 0.5; return i; }
    }
    // Drift back to its spot, but never by walking into the player.
    const hx = this.home.x - me.pos.x, hz = this.home.z - me.pos.z;
    if (Math.hypot(hx, hz) > 0.12) {
      const s = Math.sin(me.heading), c = Math.cos(me.heading), k = 2.2;
      i.moveX = Math.max(-0.8, Math.min(0.8, (hx * c - hz * s) * k));
      i.moveZ = Math.max(-0.8, Math.min(d < 1.55 ? 0 : 0.8, (-hx * s - hz * c) * k));
    }
    return i;
  }
}
