// Opponents that see what a person could see, late, and fight with the same Intent as the player.
import type { Fighter, Phase } from './fighter';
import { wrap } from './fighter';
import { idleIntent, type Intent } from './types';
import type { Weapon } from './rig';
import type { Rng } from './rng';
import { HZ } from './world';

export interface Skill {
  name: string;
  /** Seconds between something happening and this fighter acting on it. */
  reaction: number;
  /** Chance to read an attack correctly. */
  read: number;
  /** Error when placing the guard. */
  slop: number;
  /** Seconds between attacks when nothing provokes one. */
  tempo: number;
  feint: number;
  riposte: number;
  /** Chance to spot and punish an opening. */
  punish: number;
  kick: number;
  /** Turns the body into its cuts. */
  turnIn: number;
}

export const SKILLS: Record<'novice' | 'swordsman' | 'master', Skill> = {
  novice: { name: 'Novice', reaction: 0.34, read: 0.5, slop: 0.45, tempo: 3.6, feint: 0.02, riposte: 0.3, punish: 0.25, kick: 0.1, turnIn: 0 },
  swordsman: { name: 'Swordsman', reaction: 0.24, read: 0.87, slop: 0.2, tempo: 1.5, feint: 0.14, riposte: 0.65, punish: 0.6, kick: 0.25, turnIn: 0.4 },
  master: { name: 'Master', reaction: 0.19, read: 0.95, slop: 0.1, tempo: 1.15, feint: 0.28, riposte: 0.92, punish: 0.9, kick: 0.35, turnIn: 0.8 },
};

interface Seen { phase: Phase; t: number; dx: number; dy: number; thrust: boolean; guard: boolean; gx: number; gy: number; swing: number; stamina: number; armed: boolean }

export interface Mind { think(me: Fighter, foe: Fighter, loose: Weapon[]): Intent }

const bearing = (a: Fighter, b: Fighter) => Math.atan2(-(b.pos.x - a.pos.x), -(b.pos.z - a.pos.z));
const gap = (a: Fighter, b: Fighter) => Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
const ATTACKS: [number, number][] = [[-1, 0], [1, 0], [0, -1], [-0.75, -0.65], [0.75, -0.65], [-0.8, 0.5], [0.8, 0.5]];

function seek(me: Fighter, i: Intent, loose: Weapon[]): boolean {
  let best: Weapon | null = null, bd = 99;
  for (const w of loose) {
    if (w.holder >= 0) continue;
    const d = Math.hypot(w.com.x - me.pos.x, w.com.z - me.pos.z);
    if (d < bd) { bd = d; best = w; }
  }
  if (!best) return false;
  const a = Math.atan2(-(best.com.x - me.pos.x), -(best.com.z - me.pos.z));
  i.yaw = a; i.moveZ = Math.abs(wrap(a - me.heading)) < 0.8 ? 1 : 0; i.run = bd > 2;
  if (bd < 1.2) { i.moveZ = 0; i.pickup = true; }
  return true;
}

export class Swordsman implements Mind {
  private past: Seen[] = [];
  private head = 0;
  private readonly delay: number;
  private cool = 1; private plan: { dx: number; dy: number; thrust: boolean; hold: number; feint: boolean; commit: boolean } | null = null;
  private planT = 0;
  private threat = -1; private answer: { gx: number; gy: number; dodge: boolean; none: boolean; until: number } | null = null;
  private circle = 1; private circleT = 0; private want = 1.9; private t = 0; private kickCd = 0; private felt = false; private goes = false;
  constructor(readonly skill: Skill, private rng: Rng) {
    this.delay = Math.max(1, Math.round(skill.reaction * HZ));
  }
  private noise(a: number) { return (this.rng() + this.rng() - 1) * a; }

  think(me: Fighter, foe: Fighter, loose: Weapon[]): Intent {
    const dt = 1 / HZ, s = this.skill;
    this.t += dt; this.cool -= dt; this.kickCd -= dt;
    this.past[this.head % this.delay] = {
      phase: foe.phase, t: foe.phaseT, dx: foe.dir.x, dy: foe.dir.y, thrust: foe.thrust, guard: foe.guarding, gx: foe.gx, gy: foe.gy,
      swing: foe.swingId, stamina: foe.stamina, armed: !!foe.weapon,
    };
    this.head++;
    const see = this.past[this.head % this.delay] ?? this.past[0];
    const face = bearing(me, foe), d = gap(me, foe);
    const i = idleIntent(face);
    if (!me.able) return i;
    if (!foe.able) { i.moveZ = d < 2.4 ? -0.6 : 0; return i; }

    if (me.blood < 0.3 || (me.lameLegs && me.armDamage() >= 1)) { i.yield = true; return i; }
    if (!me.weapon) {
      if (d < 1.0 && this.kickCd <= 0) { i.shove = true; this.kickCd = 1; return i; }
      if (seek(me, i, loose)) return i;
      i.moveZ = -1; return i;
    }

    const reach = 0.52 + me.weapon.def.length;
    const foeReach = foe.weapon ? 0.55 + foe.weapon.def.length : 0;

    // --- defend against what we have had time to see
    const coming = !this.plan?.commit && (see.phase === 'windup' || see.phase === 'release') && see.armed && d < foeReach + 0.55;
    if (coming && see.swing !== this.threat && me.phase !== 'release') {
      this.threat = see.swing;
      const reads = this.rng() < s.read * (0.85 + 0.15 * me.stamina);
      const wild = this.rng();
      this.answer = {
        gx: 0, gy: 0, dodge: (see.thrust && this.rng() < 0.6) || (reads && this.rng() < 0.12), none: !reads && wild < 0.45, until: this.t + 1.4,
      };
      if (!reads) { this.answer.gx = this.noise(1.6); this.answer.gy = this.noise(1.6); }
      else this.answer.gx = NaN;
    }
    // A parry is felt in the hand at once; there is no waiting to see it.
    if (me.riposteT > 0 && !this.felt) { this.felt = true; this.goes = this.rng() < s.riposte; }
    if (me.riposteT <= 0) this.felt = false;
    if (this.felt && this.goes && me.phase === 'ready' && d < reach + 0.35 && !this.plan) { this.answer = null; this.choose(see, false); this.plan!.commit = true; }
    if (this.plan?.commit) this.answer = null;
    if (this.answer) {
      const over = this.t > this.answer.until || ((see.phase !== 'windup' && see.phase !== 'release') || see.swing !== this.threat);
      if (over) { this.answer = null; if (me.riposteT <= 0) this.cool = Math.max(this.cool, 0.15); }
      else if (!this.answer.none) {
        if (me.phase === 'windup') i.guard = true; // give up our own attack to live
        if (this.answer.dodge && see.t > 0.12) { i.dodge = true; i.moveX = see.thrust ? this.circle : 0; i.moveZ = see.thrust ? 0 : -1; if (d > foeReach + 0.15) return i; }
        i.guard = true;
        if (Number.isNaN(this.answer.gx)) {
          i.guardX = see.thrust ? 0.1 : see.dx + this.wob(1) * s.slop; i.guardY = see.thrust ? -0.1 : -see.dy + this.wob(2) * s.slop;
        } else { i.guardX = this.answer.gx; i.guardY = this.answer.gy; }
        i.moveZ = d < 1.3 ? -0.5 : 0;
        return i;
      }
    }

    // --- riposte and punishment
    if (!this.plan && me.phase === 'ready') {
      const open = (see.phase === 'recover' && see.t < 0.14) || see.phase === 'stunned';
      // Do not start a slow attack into a quick one: wait until they have settled. Beginners do not know this.
      const settled = see.phase === 'ready' && see.t > 0.12 + s.punish * 0.25;
      if (open && d < reach + 0.5 && this.rng() < s.punish * 0.05) { this.choose(see, false); this.plan!.commit = see.phase === 'stunned' && see.t < 0.3; }
      else if (this.cool <= 0 && (settled || this.cool < -2.5) && me.stamina > 0.3 && d < reach + 0.35) this.choose(see, this.rng() < s.feint);
    }

    // --- distance: hang just outside reach, step in to strike
    this.circleT -= dt;
    if (this.circleT <= 0) {
      this.circleT = 0.9 + this.rng() * 2.2;
      if (this.rng() < 0.55) this.circle = -this.circle;
      this.want = reach + 0.25 + this.rng() * 0.45 + (me.stamina < 0.35 ? 0.7 : 0);
    }
    const target = this.plan ? reach - 0.1 : this.cool < 0.35 && me.stamina > 0.35 ? reach + 0.05 : this.want;
    const err = d - target;
    i.moveZ = Math.max(-1, Math.min(1, err * 3.2));
    i.moveX = this.plan ? this.circle * 0.25 : this.circle * 0.75;
    if (!this.plan && d < reach - 0.05) { i.moveZ = -1; i.moveX *= 0.5; } // too close to see a blow coming: give ground
    i.run = d > 4;

    if (!this.plan && this.kickCd <= 0 && d < 1.12 && me.stamina > 0.2) {
      this.kickCd = 1.6;
      if (this.rng() < s.kick * (see.guard ? 1.6 : 0.8)) { if (d < 1) i.shove = true; else i.kick = true; return i; }
    }

    // --- carry out the attack
    if (this.plan) {
      const p = this.plan; this.planT += dt;
      i.dirX = p.dx; i.dirY = p.dy;
      if (me.phase === 'windup') {
        if (p.feint && me.phaseT > me.windupTime * 0.62) {
          i.feint = true; this.plan = null;
          this.choose({ ...see, guard: true, gx: p.dx, gy: -p.dy }, false);
          return i;
        }
        const ready = me.phaseT > me.windupTime + p.hold;
        // Wait for range rather than swinging at air, but not forever.
        const hold = !ready || (d > reach + 0.02 && me.phaseT < 1.1);
        if (p.thrust) i.thrust = hold; else i.attack = hold;
      } else if (me.phase === 'release') {
        if (s.turnIn && !p.thrust) i.yaw = face - p.dx * 0.35 * s.turnIn;
        i.moveZ = d > reach - 0.1 ? Math.max(0.4, i.moveZ) : 0;
      } else if (me.phase === 'ready') {
        if (p.thrust) i.thrust = true; else i.attack = true;
      } else if (me.phase !== 'recover') this.plan = null;
      if (this.plan && (me.phase === 'recover' || this.planT > 3)) { this.plan = null; this.cool = s.tempo * (0.5 + this.rng()); }
    } else if (this.cool > 0 && d < foeReach + 0.25) {
      // Carry the blade ready between exchanges instead of standing open.
      if (Math.sin(this.t * 1.3 + this.circle) > 0.1) { i.guard = true; i.guardX = Math.sin(this.t * 0.9) * 0.6; i.guardY = 0.1 + Math.sin(this.t * 0.6) * 0.4; }
    }
    i.pitch = Math.max(-0.35, Math.min(0.2, foe.pos.y - me.pos.y)) * 0.6;
    return i;
  }
  private wob(k: number) { return Math.sin(this.t * (3.1 + k) + this.threat * 2.7 * k); }

  private choose(see: Seen, feint: boolean) {
    // Prefer the line the guard is not covering.
    let best = ATTACKS[0], score = -9;
    for (const a of ATTACKS) {
      const cover = see.guard ? a[0] * see.gx + -a[1] * see.gy : 0;
      const v = -cover * (0.4 + this.skill.punish) + this.rng() * 1.3;
      if (v > score) { score = v; best = a; }
    }
    const thrust = this.rng() < 0.16;
    this.plan = { dx: best[0], dy: best[1], thrust, hold: this.rng() < 0.25 ? this.rng() * 0.35 : 0, feint: feint && !thrust, commit: false };
    this.planT = 0;
  }
}

/** A person hammering the attack button: walks in and swings at random, never guards. */
export class Masher implements Mind {
  private dir: [number, number] = [-1, 0]; private last = -1;
  constructor(private rng: Rng) {}
  think(me: Fighter, foe: Fighter, loose: Weapon[]): Intent {
    const i = idleIntent(bearing(me, foe)), d = gap(me, foe);
    if (!me.able || !foe.able) return i;
    if (!me.weapon) { if (!seek(me, i, loose)) i.moveZ = -1; return i; }
    if (me.swingId !== this.last) { this.last = me.swingId; this.dir = ATTACKS[Math.floor(this.rng() * ATTACKS.length)]; }
    i.moveZ = d > 1.15 ? 1 : 0; i.moveX = 0;
    i.dirX = this.dir[0]; i.dirY = this.dir[1];
    i.attack = me.phase !== 'windup' || me.phaseT < me.windupTime * 0.9;
    if (d > 3) i.attack = false;
    return i;
  }
}
