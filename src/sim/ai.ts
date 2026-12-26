// Opponents that see what a person could see, late, and fight with the same Intent as the player.
import type { Fighter, Phase, Style } from './fighter';
import { wrap } from './fighter';
import { idleIntent, type Art, type Intent } from './types';
import type { Weapon } from './rig';
import type { Rng } from './rng';
import { HZ } from './world';
import { STUFF } from './armor';
import { layersAt } from './strike';
import type { PartName } from './rig';
import { lessonOf, schoolOf, suits } from './schools';
import { Vector3 } from 'three';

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
  /** Slips blows with body movement instead of steel. */
  slip: number;
  /** Looks for the gaps in armour: 0 swings anywhere, 1 always picks the weakest spot. */
  eye: number;
  grab: number;
  /** Chance to finish a man who is down or reeling. */
  finish: number;
  /** Will he beg for his life when beaten? */
  yields: number;
  /** What years of drill do to the arm itself: how fast it gathers a blow and how much is behind it. */
  quick: number; hand: number;
  /** Chance to see a man coming with his hands or his shoulder, and do something about it. */
  wary: number;
  /** Chance to follow one blow with the next. */
  combo: number;
}

export const SKILLS: Record<'levy' | 'novice' | 'soldier' | 'swordsman' | 'master', Skill> = {
  levy: { name: 'Levy', reaction: 0.42, read: 0.3, slop: 0.7, tempo: 4.4, feint: 0, riposte: 0.1, punish: 0.12, kick: 0.05, turnIn: 0, slip: 0, eye: 0.05, grab: 0, finish: 0.2, yields: 1, quick: 0.8, hand: 0.86, wary: 0.3, combo: 0 },
  novice: { name: 'Novice', reaction: 0.34, read: 0.5, slop: 0.45, tempo: 3.6, feint: 0.02, riposte: 0.3, punish: 0.25, kick: 0.1, turnIn: 0, slip: 0.05, eye: 0.15, grab: 0, finish: 0.3, yields: 1, quick: 0.87, hand: 0.92, wary: 0.5, combo: 0.05 },
  soldier: { name: 'Soldier', reaction: 0.29, read: 0.72, slop: 0.32, tempo: 2.3, feint: 0.06, riposte: 0.48, punish: 0.42, kick: 0.2, turnIn: 0.2, slip: 0.1, eye: 0.35, grab: 0.05, finish: 0.5, yields: 0.85, quick: 0.98, hand: 1, wary: 0.75, combo: 0.2 },
  swordsman: { name: 'Swordsman', reaction: 0.24, read: 0.87, slop: 0.2, tempo: 1.5, feint: 0.14, riposte: 0.65, punish: 0.6, kick: 0.25, turnIn: 0.4, slip: 0.15, eye: 0.6, grab: 0.12, finish: 0.7, yields: 0.7, quick: 1.09, hand: 1.06, wary: 0.92, combo: 0.4 },
  master: { name: 'Master', reaction: 0.19, read: 0.95, slop: 0.1, tempo: 1.15, feint: 0.28, riposte: 0.92, punish: 0.9, kick: 0.35, turnIn: 0.8, slip: 0.3, eye: 0.9, grab: 0.25, finish: 1, yields: 0.15, quick: 1.19, hand: 1.1, wary: 1, combo: 0.6 },
};

interface Seen { phase: Phase; t: number; dx: number; dy: number; thrust: boolean; guard: boolean; gx: number; gy: number; swing: number; stamina: number; armed: boolean; /** Coming on at a run, and how near. */ rush: boolean; d: number; bow: number; /** Seconds a blow has been held back, ready to go. */ held: number }

export interface Mind { think(me: Fighter, foe: Fighter, loose: Weapon[], all?: Fighter[]): Intent }

/** Places worth aiming at: part, point on it, and how well a blow there pays when it lands bare. */
const MARKS: { part: PartName; at: Vector3; d: Vector3; worth: number; y: number }[] = [
  { part: 'head', at: new Vector3(0, -0.02, -0.09), d: new Vector3(0, 0, 1), worth: 1.15, y: 1.6 }, { part: 'head', at: new Vector3(0.06, -0.11, 0), d: new Vector3(-1, 0, 0), worth: 1.3, y: 1.5 },
  { part: 'chest', at: new Vector3(0, 0, -0.13), d: new Vector3(0, 0, 1), worth: 1.0, y: 1.27 }, { part: 'pelvis', at: new Vector3(0, 0.1, -0.12), d: new Vector3(0, 0, 1), worth: 0.95, y: 1.05 },
  { part: 'upperArmR', at: new Vector3(0.05, -0.05, 0), d: new Vector3(-1, 0, 0), worth: 0.85, y: 1.25 }, { part: 'foreArmR', at: new Vector3(0.04, 0, 0), d: new Vector3(-1, 0, 0), worth: 0.8, y: 1.1 },
  { part: 'thighR', at: new Vector3(0.06, -0.05, -0.04), d: new Vector3(-0.8, 0, 0.6), worth: 0.8, y: 0.66 }, { part: 'shinR', at: new Vector3(0.04, 0.12, -0.04), d: new Vector3(-0.8, 0, 0.6), worth: 0.6, y: 0.42 },
];
/** Score every mark on a foe for an edge, a point or a blunt weapon. */
function openings(foe: Fighter, sharp: boolean) {
  return MARKS.map((m) => {
    const L = layersAt(m.part, foe.armour, m.at, m.d), cut = L.reduce((a, p) => a + STUFF[p.stuff].cut, 0), stab = L.reduce((a, p) => a + STUFF[p.stuff].stab, 0), soft = L.reduce((a, p) => a * STUFF[p.stuff].crush, 1);
    return { y: m.y, cut: sharp ? m.worth / (1 + cut / 500) : m.worth * soft * (m.part === 'head' ? 1.5 : 1), stab: m.worth / (1 + stab / 30) };
  });
}

const bearing = (a: Fighter, b: Fighter) => Math.atan2(-(b.pos.x - a.pos.x), -(b.pos.z - a.pos.z));
const gap = (a: Fighter, b: Fighter) => Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
const ATTACKS: [number, number][] = [[-1, 0], [1, 0], [0, -1], [-0.75, -0.65], [0.75, -0.65], [-0.8, 0.5], [0.8, 0.5]];

function seek(me: Fighter, i: Intent, loose: Weapon[]): boolean {
  let best: Weapon | null = null, bd = 99;
  for (const w of loose) {
    if (w.holder >= 0 || w.def.shield || w.snapped) continue;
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
  readonly skill: Skill; /** Sees everything coming, for as long as he is being used to teach something. */ keen = false;
  private past: Seen[] = [];
  private head = 0;
  private readonly delay: number;
  private cool = 1; private plan: { dx: number; dy: number; thrust: boolean; hold: number; feint: boolean; commit: boolean; y: number; /** Thrown as fast as he can, without setting himself. */ snap?: boolean; /** Ways to begin it that a school teaches: from a crouch, out of a step aside, going back, at a run. */ low?: boolean; slip?: boolean; back?: boolean; run?: boolean } | null = null;
  private planT = 0;
  private after = 0; private friends = 0; private fond = 0; private boards = 0; private threat = -1; private answer: { gx: number; gy: number; dodge: boolean; none: boolean; until: number } | null = null;
  private circle = 1; private circleT = 0; private want = 1.9; private t = 0; private kickCd = 0; private felt = false; private goes = false;
  private storm = 0; private stormAt = 0; private marks: ReturnType<typeof openings> | null = null; private marked = ''; private duck: { until: number; low: boolean; lean: number; jump: boolean } | null = null; private begs = -1;
  /** Moves he is known for: which one he is about, how far he has got, and when he may try again. */
  private art: { kind: Art; n: number; t: number; dx: number; held?: boolean } | null = null; private artT = 0; private ready = false; private manner: NonNullable<Style['manner']> = 'fencer';
  /** How often this man has come with his hands, so that nobody falls for it for ever. */
  private hands = 0; private hand = false; private rushed = false; private brace = 0; private chain = 0; private dash = 1; private dashT = 0; private cross = 0; private lines: number[] = [0, 0, 0];
  constructor(skill: Skill, private rng: Rng) {
    this.skill = { ...skill };
    this.delay = Math.max(1, Math.round(skill.reaction * HZ)); this.cool = 1.7 + rng() * 1.1; // nobody swings before he has had a look
  }
  /** Is he running at me? */
  private comes(me: Fighter, foe: Fighter) { const v = foe.rig.parts.pelvis.v, dx = me.pos.x - foe.pos.x, dz = me.pos.z - foe.pos.z, d = Math.hypot(dx, dz) || 1; return foe.tackle || (foe.intent.run && (v.x * dx + v.z * dz) / d > 2.3 && !foe.mount); }
  private plain: Skill | null = null;
  /** What he is like, from what he carries, and what drill has made of him. */
  private settle(me: Fighter) {
    this.ready = true; const again = !!this.plain; this.plain ??= { ...this.skill }; const s = this.skill, w = me.weapon?.def, m = this.manner = me.style.manner ?? (me.shield ? 'wall' : w && w.length > 1.2 ? 'reach' : w && !w.sharp ? 'crusher' : s.punish < 0.3 ? 'rash' : 'fencer');
    if (again) Object.assign(s, this.plain); if (me.auto && !again) { me.gifts.quick *= s.quick; me.might *= s.hand; }
    const by: Partial<Record<typeof m, Partial<Skill>>> = { rash: { tempo: s.tempo * 0.5, read: s.read * 0.75, combo: s.combo + 0.3, feint: 0 }, wall: { tempo: s.tempo * 1.7, riposte: Math.min(1, s.riposte + 0.15), kick: s.kick + 0.3, slip: s.slip * 0.3 }, reach: { tempo: s.tempo * 0.9, grab: 0, kick: s.kick * 0.5 }, crusher: { kick: s.kick + 0.35, tempo: s.tempo * 1.4, feint: s.feint * 0.6, combo: s.combo * 0.6 }, dancer: { slip: s.slip + 0.3, tempo: s.tempo * 0.8, combo: s.combo + 0.25, grab: 0 }, wrestler: { grab: 0.85, kick: s.kick + 0.2, tempo: s.tempo * 1.6, feint: 0, slip: s.slip + 0.12, finish: Math.min(1, s.finish + 0.2) } };
    Object.assign(s, by[m] ?? {}); this.artT = again ? 0.4 : 1.6 + this.rng() * 1.8;
  }
  private noise(a: number) { return (this.rng() + this.rng() - 1) * a; }

  think(me: Fighter, foe: Fighter, loose: Weapon[], all: Fighter[] = []): Intent {
    const dt = 1 / HZ, s = this.skill; this.self = me; this.other = foe;
    if (!this.ready) this.settle(me); this.t += dt; this.cool -= dt; this.kickCd -= dt; this.artT -= dt;
    this.past[this.head % this.delay] = {
      phase: foe.phase, t: foe.phaseT, dx: foe.dir.x, dy: foe.dir.y, thrust: foe.thrust, guard: foe.guarding, gx: foe.gx, gy: foe.gy,
      swing: foe.swingId, stamina: foe.stamina, armed: !!foe.weapon,
      rush: this.comes(me, foe), d: gap(me, foe), bow: foe.weapon?.def.bow && foe.phase === 'windup' ? foe.pull : 0, held: foe.phase === 'windup' && !foe.weapon?.def.bow ? Math.max(0, foe.phaseT - foe.windupTime) : 0,
    };
    this.head++;
    const see = this.past[this.head % this.delay] ?? this.past[0];
    const face = bearing(me, foe), d = gap(me, foe);
    if (see.guard) this.kept = this.t; const i = idleIntent(face);
    if (!me.able) return i;
    if (!foe.able) {
      // Beaten: end it, or stand off.
      if (me.prey?.foe === foe && me.phase === 'ready' && this.rng() < 0.02) { if (this.rng() < s.finish) i.finish = true; else this.begs = 99; }
      i.moveZ = foe.alive && this.begs !== 99 && s.finish > 0 ? (d > 1.3 ? 0.7 : 0) : d < 2.4 ? -0.6 : 0; return i;
    }
    const fear = foe.gifts.dread; if (me.blood < 0.3 * fear || me.vit.shock > 1 / fear || (me.lameLegs && me.armDamage() >= 1)) { if (this.begs < 0) this.begs = this.rng() < s.yields * fear ? 1 : 0; if (this.begs === 1) { i.yield = true; return i; } }
    if (me.prey?.foe === foe && foe.phase === 'stunned' && me.phase === 'ready' && s.finish >= 0.7 && (foe.blood < 0.55 || foe.vit.shock > 0.6 || foe.lameLegs > 0) && this.rng() < 0.012 * s.finish) { i.finish = true; return i; }
    if (me.heldBy && this.rng() < 0.012 + 0.02 * s.wary) { i.shove = true; return i; }
    if (me.holding && me.browT > 0) { i.shove = this.rng() < 0.05; return i; }
    if (me.holding && me.pair('hand_brow', 'hand_door')) { i.attack = this.rng() < 0.03; return i; }
    if (me.holding) { if (this.rng() < 0.012) { if (this.rng() < 0.55) i.kick = true; else i.attack = true; } return i; }
    if (me.hookT > 0.25 && me.phase === 'recover' && d < 1.6) { i.shove = this.rng() < 0.04; return i; }
    // On fire: throw yourself about until it is out. In someone else's fire: get out of it.
    if (me.aflame > 0.4) { if (this.rng() < 0.03) { i.dodge = true; i.moveX = this.rng() < 0.5 ? 1 : -1; } else { i.moveZ = -0.4; i.moveX = this.circle; } i.crouch = me.aflame > 2; return i; }
    if (me.heat > 0.08) { i.moveZ = -1; i.moveX = this.circle; i.run = true; return i; }
    if (!me.weapon) {
      if (d < 1.0 && this.kickCd <= 0) { i.shove = true; this.kickCd = 1; return i; }
      if (me.spare.length && me.canHold()) { i.pickup = true; i.moveZ = d < 2.4 ? -1 : 0; return i; }
      if (seek(me, i, loose)) return i;
      i.moveZ = -1; return i;
    }

    // Where is he weakest? Looked at again whenever his armour changes.
    const state = `${foe.id}:${foe.armour.gone.size}`; if (state !== this.marked) { this.marked = state; this.marks = openings(foe, me.weapon.def.sharp); } this.fond = me.weapon.def.thrusty ?? 0; this.boards = foe.shield ? foe.side : 0;
    // Several against one take turns: the rest spread out and wait.
    const mates = all.filter((o) => o !== me && o.team === me.team && o.able && o.foe === foe), going = mates.some((o) => o.phase === 'windup' || o.phase === 'release'); if (going) this.after = this.t + 1.3 * (1 - s.punish); /* A friend going down gives the rest something to think about. */ if (mates.length < this.friends) this.after = Math.max(this.after, this.t + 3.4 * (1 - s.punish)); /* Two who belong together do not take turns: when one lifts his arm the other is already coming, and the one who is left forgets everything he was taught. */ if (me.style.pair && this.friends > mates.length && me.style.turn && !me.turned && me.phase === 'ready') { me.change(); this.ready = false; this.plan = null; } if (me.style.pair && going) { this.after = 0; if (this.turn < this.t && me.phase === 'ready' && !this.plan && this.rng() < dt * 9 * s.punish) { this.turn = this.t + 0.9; this.cool = Math.min(this.cool, 0); } } this.friends = mates.length; const busy = (going && !me.style.pair) || this.t < this.after;
    // One comes forward while the others circle out of reach; every few seconds the front man changes.
    const line = [me, ...mates].sort((a, b) => a.id - b.id), mine = line[Math.floor(this.t / 4.2) % line.length] === me;
    // A man busy with somebody else, or with his back to you, is worth stepping out of turn for. One at a time, though.
    if (mates.length && !mine && !this.plan && this.turn < this.t && me.phase === 'ready' && d < 4) {
      const blind = Math.abs(wrap(bearing(foe, me) - foe.heading)) > 1.25, tied = foe.phase === 'release' || foe.phase === 'recover' || foe.phase === 'stunned' || (foe.phase === 'windup' && blind);
      if ((blind || tied) && this.rng() < dt * (0.35 + 1.1 * s.punish)) this.turn = this.t + 1.7;
    }
    const steps = this.turn > this.t, waits = mates.length > 0 && !mine && !steps;
    if (this.duck) { if (this.t > this.duck.until) this.duck = null; else { i.crouch = this.duck.low; i.leanZ = this.duck.lean; i.jump = this.duck.jump; i.moveZ = this.duck.lean ? -0.5 : 0; return i; } }

    const reach = 0.52 + me.weapon.def.length;
    const foeReach = foe.weapon ? 0.55 + foe.weapon.def.length : 0;

    // A javelin is for throwing, if there is something else to draw.
    if (me.pots > 0 && d > 4 && d < 9 && me.phase === 'ready' && Math.abs(wrap(face - me.heading)) < 0.1 && this.rng() < 0.006) { i.pot = true; i.pitch = 0.16 + (d - 6.5) * 0.09; return i; }
    if (me.spare.length && (me.weapon.def.throwSpeed ?? 0) > 14 && me.phase === 'ready' && d > 2.7 && d < 7 && Math.abs(wrap(face - me.heading)) < 0.12 && this.t > (mates.length ? 4.5 : 0.9) /* several do not open with a javelin before he has seen who is who */ && this.rng() < (me.grit < 1 ? 0.0015 : 0.008)) { i.hurl = true; i.pitch = Math.atan2(foe.pos.y + 0.25 - 1.35, d); return i; }

    // --- a man who comes with his shoulder or his hands
    const shoves = foe.phase === 'shove' || foe.phase === 'kick' || foe.phase === 'grab'; if (shoves && !this.hand) this.hands++; this.hand = shoves;
    const near = see.rush && d < 3.4 && !foe.mount; if (near && !this.rushed && me.phase !== 'release') {
      if (this.rng() < s.wary * 0.75 + 0.12 * this.hands) {
        const w = this.rng(), point = me.weapon.def.canThrust && me.phase === 'ready' && d > reach + 0.35;
        if (point && w < 0.25 + 0.4 * s.punish) { this.answer = null; this.plan = { y: 1.3, dx: this.circle, dy: -0.3, thrust: true, hold: 0, feint: false, commit: true, snap: true }; this.planT = 0; }
        else if (w < 0.72 && !me.lameLegs) this.dashT = this.t + 0.9; else this.brace = this.t + 0.9;
      }
    }
    this.rushed = near;
    if (this.dashT > this.t && !this.plan) { i.moveX = this.circle; i.moveZ = -0.3; if (d < 1.75) { i.dodge = true; i.moveZ = 0; this.dashT = 0; this.cool = Math.min(this.cool, 0.12); } return i; }
    if (this.brace > this.t && !this.plan) { i.guard = true; i.guardX = 0; i.guardY = 0; i.crouch = d < 1.9; i.moveZ = 0.2; return i; }
    // He keeps shoving: stay out of his reach, and cut at the arms he gives you.
    if (this.hands > 2 && see.phase === 'ready' && d < 1.45 && !this.plan && me.phase === 'ready') { if (this.rng() < 0.02 * s.wary) { this.choose(see, false); this.plan!.commit = true; this.plan!.snap = true; } else { i.moveZ = -1; i.moveX = this.circle; i.guard = true; i.guardX = i.guardY = 0; return i; } }

    // --- a drawn bow: never walk straight into it
    if (foe.weapon?.def.bow && d < 1.6 && me.phase === 'ready' && this.kickCd <= 0 && this.rng() < 0.05) { i.shove = i.run = true; i.moveZ = 1; this.kickCd = 1.4; return i; }
    if (foe.weapon?.def.bow && d < reach + 0.45 && !this.plan && me.phase === 'ready' && this.rng() < 0.03 + 0.1 * s.punish) { this.choose(see, false); this.plan!.commit = true; this.plan!.snap = true; }
    if (foe.weapon?.def.bow && !this.plan && d > reach + 0.1) {
      if (this.cross <= 0) { this.cross = 0.16 + this.rng() * 0.42; this.dash = this.rng() < 0.62 ? -this.dash : this.dash; } this.cross -= dt;
      if (me.shield) { i.guard = true; i.guardX = 0; i.guardY = 0.35; i.crouch = see.bow > 0.5; i.moveZ = 1; i.moveX = this.dash * 0.25; i.run = see.bow < 0.4; return i; }
      i.run = true; i.moveZ = 1; i.moveX = this.dash * (d > 4 ? 0.6 + 0.4 * s.wary : 0.35); if (see.bow > 0.75 && this.rng() < 0.028 * s.wary && d < 13) { i.dodge = true; i.moveZ = 0.35; i.moveX = this.dash; } return i;
    }
    if (this.perform(me, foe, i, see, d, reach, face, dt, mates.length)) return i;
    // A blow held back beats anything started under it, so nothing is started under it. Keep the guard on its line, and then
    // take the man himself: a boot, a spring back so that he cuts air, a step round the side, or a shoulder from further off.
    const loaded = see.phase === 'windup' && see.t > 0.1 && see.armed && !foe.weapon?.def.bow && !foe.mount && d < foeReach + 0.45;
    if (loaded && this.plan && !this.plan.commit && me.phase === 'ready') this.plan = null;
    if (loaded && see.held > 0.1 && see.swing !== this.spoiled && me.phase === 'ready' && !this.plan && this.rng() < 0.003 + 0.02 * s.punish) {
      this.spoiled = see.swing; const w = this.rng(), arts = me.style.arts ?? [];
      if (d < 1.55 && this.kickCd <= 0 && w < 0.35 + 0.45 * s.kick) this.boot = this.t + 0.6;
      else if (arts.includes('rush') && w < 0.6 && d > 1.9) { this.answer = null; this.art = { kind: 'rush', n: 0, t: 0.4, dx: this.circle }; me.tell('rush'); return i; }
      else if (w < 0.85 && !me.lameLegs) this.back = this.t + 0.9 + this.rng() * 0.5; else this.dashT = this.t + 0.7;
    }
    if (this.back > this.t && !this.plan && me.phase === 'ready') {
      if (!loaded && d > foeReach + 0.1) this.back = 0;
      else { if (foe.phase === 'windup' && d < foeReach && this.rng() < 0.05) i.dodge = true; i.moveZ = -1; i.moveX = this.circle * 0.3; i.guard = !i.dodge; i.guardX = see.thrust ? 0.1 : see.dx; i.guardY = see.thrust ? -0.1 : -see.dy; return i; }
    }
    // Somebody who hides behind his guard gets a boot in it.
    this.shut = see.guard && d < reach + 0.9 ? this.shut + dt : Math.max(0, this.shut - dt * 2);
    if (this.shut > 1.1 && this.kickCd <= 0 && !this.plan && me.phase === 'ready' && see.phase === 'ready' && !busy && this.rng() < 0.012 * (0.3 + s.kick)) { this.boot = this.t + 1.0; this.shut = 0; }
    if (this.boot > this.t && !this.plan && !me.lameLegs && (me.phase === 'ready' || me.phase === 'kick' || me.phase === 'shove')) {
      if (me.phase !== 'ready') { this.boot = 0; return i; } i.moveZ = 1; if (d < 1.28) { this.kickCd = 1.8; this.boot = 0; this.answer = null; if (foe.shield || this.rng() < 0.55) i.kick = true; else i.shove = true; } return i;
    }

    // --- defend against what we have had time to see
    const first = !this.keen && me.phase === 'windup' && see.phase === 'windup' && see.t < 0.22 && me.phaseT > me.windupTime * (1 - 0.5 * s.punish); // my blow gets there before his
    const coming = !this.plan?.commit && !first && (see.phase === 'windup' || see.phase === 'release') && see.armed && !foe.weapon?.def.bow && d < foeReach + 0.55;
    if (coming && see.swing !== this.threat && me.phase !== 'release') {
      this.threat = see.swing;
      // A line used again and again is a line expected.
      const L = see.thrust ? 2 : see.dx > 0 ? 1 : 0; for (let k = 0; k < 3; k++) this.lines[k] *= 0.75; this.lines[L]++; /* A man who swings without stopping to look is the easiest of all to read. */ this.storm = this.storm * Math.exp(-(this.t - this.stormAt) / 2.6) + 1; this.stormAt = this.t; const blind = this.blind = this.t - this.kept < 3 ? 0 : Math.min(1, Math.max(0, this.storm - 1.9));
      /* Nobody watches as hard as in the first moments. */ const reads = this.keen || this.rng() < Math.min(0.98, (s.read + (this.t < 5 && s.read > 0.4 ? 0.22 : 0) + 0.14 * s.wary * Math.max(0, this.lines[L] - 1.6) + 0.6 * blind) * (0.85 + 0.15 * me.stamina));
      const wild = this.rng();
      if (reads && !see.thrust && this.rng() < s.slip && me.phase !== 'windup' && foe.air <= 0) {
        // Flat and high: go under it. Low: jump it. Steep: lean away.
        const flat = Math.abs(see.dy) < 0.4, low = foe.pitch < -0.42;
        this.duck = { until: this.t + 0.5, low: flat && !low, lean: flat ? 0 : 0.9, jump: low && !me.lameLegs };
      }
      this.answer = {
        gx: 0, gy: 0, dodge: !this.keen && ((see.thrust && this.rng() < 0.6) || (reads && this.rng() < (me.pair('hand_step', 'hand_back') ? 0.4 : 0.12))), none: !reads && wild < 0.45, until: this.t + 6,
      };
      if (!reads) { this.answer.gx = this.noise(1.6); this.answer.gy = this.noise(1.6); }
      else this.answer.gx = NaN;
    }
    // A parry is felt in the hand at once; there is no waiting to see it.
    if (me.riposteT > 0 && !this.felt) { this.felt = true; this.goes = this.rng() < s.riposte + 0.65 * this.blind; }
    if (me.riposteT <= 0) this.felt = false;
    if (this.felt && this.goes && me.phase === 'ready' && d < reach + 0.35 && !this.plan) { this.answer = null; this.choose(see, false); this.plan!.commit = true; if (this.blind > 0.4) this.plan!.snap = true; /* straight back into the middle of the flailing */ }
    if (this.plan?.commit) this.answer = null;
    const by = me.pair('hand_step', 'hand_back'); if (by && me.slipT > 0 && me.slipT < 0.58 && d < 1.45 && me.phase === 'ready' && (see.phase === 'windup' || see.phase === 'release' || see.phase === 'recover')) { this.answer = null; i.shove = this.rng() < 0.06; return i; }
    if (this.answer) {
      const over = this.t > this.answer.until || ((see.phase !== 'windup' && see.phase !== 'release') || see.swing !== this.threat);
      if (over) { this.answer = null; if (me.riposteT <= 0) this.cool = Math.max(this.cool, 0.15); }
      else if (!this.answer.none) {
        if (me.phase === 'windup') i.guard = true; // give up our own attack to live
        if (this.answer.dodge && see.t > 0.12) { i.dodge = true; i.moveX = see.thrust || by ? this.circle : 0; i.moveZ = see.thrust || by ? 0 : -1; if (d > foeReach + 0.15) return i; }
        i.guard = true;
        if (Number.isNaN(this.answer.gx)) {
          const slop = s.slop * (1 - 0.7 * this.blind); i.guardX = see.thrust ? 0.1 : see.dx + this.wob(1) * slop; i.guardY = see.thrust ? -0.1 : -see.dy + this.wob(2) * slop;
        } else { i.guardX = this.answer.gx; i.guardY = this.answer.gy; }
        i.moveZ = d < 1.3 ? -0.5 : 0;
        return i;
      }
    }

    // --- what he was taught to do with his hands and feet, at the only moments when it serves
    if (me.gifts.way && !this.plan && me.phase === 'ready' && this.kickCd <= 0 && d < 1.3 && !me.lameLegs && !foe.mount) {
      const his = see.phase === 'windup' && see.t > 0.08, w = this.rng(), keen = 0.02 + 0.05 * s.punish;
      if ((his && this.knows('hand_heel') && w < keen) || (see.guard && this.knows('hand_boot') && w < keen * 0.35)) { this.kickCd = 2; this.answer = null; i.kick = true; return i; }
      if ((me.riposteT > 0 && this.knows('hand_door') && w < keen) || (see.phase === 'recover' && this.knows('hand_back') && w < keen) || (see.guard && this.knows('axe_haft') && w < keen * 0.35)) { this.kickCd = 2; this.answer = null; i.shove = true; return i; }
    }
    // --- riposte and punishment
    if (!this.plan && me.phase === 'ready') {
      const open = (see.phase === 'recover' && see.t < 0.14) || see.phase === 'stunned';
      // Do not start a slow attack into a quick one: wait until they have settled. Beginners do not know this.
      const settled = see.phase === 'ready' && see.t > 0.12 + s.punish * 0.25;
      if (!busy && see.phase === 'ready' && d > reach + 1.3 && d < reach + 4 && me.stamina > 0.6 && !me.lameLegs && !foe.mount && me.pair('axe_run', 'axe_sky') && this.rng() < 0.02) { this.choose(see, false); Object.assign(this.plan!, { dx: this.circle, dy: -0.5, run: true, low: false, slip: false, hold: 0, commit: true }); }
      else if (open && !(busy && s.punish < 0.5) && d < reach + 0.5 && this.rng() < s.punish * (waits ? 0.006 : 0.05)) { this.choose(see, false); this.plan!.commit = see.phase === 'stunned' && see.t < 0.3; }
      else if (!loaded && (this.cool <= 0 || steps) && (!busy || steps) && !(me.style.arts?.length && this.artT <= 0 && this.artT > -1.2) && (!waits || d < reach - 0.35) && (settled || this.cool < -2.5) && me.stamina > 0.3 && d < reach + 0.35) this.choose(see, this.rng() < s.feint);
    }

    // --- distance: hang just outside reach, step in to strike
    this.circleT -= dt;
    if (this.circleT <= 0) {
      this.circleT = 0.9 + this.rng() * 2.2;
      if (this.rng() < 0.55) this.circle = -this.circle;
      this.want = reach + 0.25 + this.rng() * 0.45 + (me.stamina < 0.35 ? 0.7 : 0) + (mates.length ? 0.35 : 0) + (me.pair('axe_run', 'axe_sky') && this.rng() < 0.35 ? 1.6 : 0); // room for a run
    }
    const hug = this.manner === 'wrestler' && !this.plan && !waits && !foe.mount && me.stamina > 0.3 && this.kickCd <= 0.5; const target = hug ? 1.05 : this.plan ? reach - 0.06 : waits ? reach + 1.3 + (me.id % 3) * 0.2 : this.cool < 0.35 && me.stamina > 0.35 ? reach + 0.05 : this.want;
    const err = d - target;
    i.moveZ = Math.max(-1, Math.min(1, err * 3.2));
    i.moveX = this.plan ? this.circle * 0.25 : this.circle * 0.75;
    if (hug && see.phase !== 'recover' && d < foeReach + 0.6 && d > 1.2) { i.guard = true; i.guardX = 0; i.guardY = 0; }
    if (!this.plan && !hug && d < reach - 0.05) { i.moveZ = -1; i.moveX *= 0.5; } // too close to see a blow coming: give ground
    if (mates.length && !this.plan) {
      // Work round to the side away from friends.
      let push = 0; for (const o of mates) { const a = wrap(Math.atan2(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z) - Math.atan2(o.pos.x - foe.pos.x, o.pos.z - foe.pos.z)); push += Math.sign(a || 1) * Math.max(0, 1.8 - Math.abs(a)); }
      if (push) i.moveX = Math.max(-1, Math.min(1, push * 0.8));
    }
    i.run = d > 4;

    if (!this.plan && this.kickCd <= 0 && d < 1.34 && me.stamina > 0.2) {
      this.kickCd = this.manner === 'wrestler' ? 0.8 : 1.6;
      if (this.rng() < s.grab * (see.guard ? 1.5 : 0.6)) { i.grab = true; return i; }
      if (this.rng() < s.kick * (see.guard ? 1.6 : 0.8) * (foe.shield ? 1.4 : 1)) { if (d < 1.2) i.shove = true; else i.kick = true; return i; }
    }

    // --- carry out the attack
    if (this.plan) {
      const p = this.plan; this.planT += dt; if (p.low) i.crouch = true;
      if (me.phase === 'ready' && p.slip) { p.slip = false; i.dodge = true; i.moveX = this.circle; i.moveZ = 0; return i; }
      if (me.phase === 'ready' && p.run) { if (d > reach + (me.ran > 0.285 && me.pair('axe_run', 'axe_sky') ? 1.1 : 0.15) && this.planT < 1.6) { i.moveZ = 1; i.moveX = 0; i.run = true; i.dirX = p.dx; i.dirY = p.dy; return i; } p.run = false; i.moveZ = 1; i.run = true; }
      if (p.back && me.phase === 'ready') i.moveZ = -0.7;
      i.dirX = p.dx; i.dirY = p.dy;
      if (me.phase === 'windup') {
        if (p.feint && me.phaseT > me.windupTime * 0.62) {
          i.feint = true; this.plan = null;
          this.choose({ ...see, guard: true, gx: p.dx, gy: -p.dy }, false);
          return i;
        }
        i.quick = p.snap ? 0.8 : undefined; const ready = me.phaseT > me.windupTime + p.hold;
        // Wait for range rather than swinging at air, but not forever.
        if (me.made.has('run') && d > reach - 0.15 && d < reach + 1.1 && me.phaseT > me.windupTime * 0.3 && me.pair('axe_run', 'axe_sky')) { i.jump = true; i.moveZ = 1; } const hold = !ready || (d > reach + 0.02 && me.phaseT < 1.1);
        if (p.thrust) i.thrust = hold; else i.attack = hold;
      } else if (me.phase === 'release') {
        if (s.turnIn && !p.thrust) i.yaw = face - p.dx * 0.35 * s.turnIn;
        i.moveZ = d > reach - 0.1 ? Math.max(0.4, i.moveZ) : 0;
      } else if (me.phase === 'ready') {
        i.quick = p.snap ? 0.8 : undefined; if (p.thrust) i.thrust = true; else i.attack = true;
      } else if (me.phase !== 'recover') this.plan = null;
      if (this.plan && (me.phase === 'recover' || this.planT > 3)) {
        // Where one cut ends the next one begins.
        const more = !p.thrust && me.riposteT <= 0 && this.chain < 2 && me.stamina > 0.35 && see.phase !== 'windup' && this.rng() < Math.max(s.combo, me.millT > 0 || (me.stopT > 0 && me.pair('mace_bell', 'mace_boards')) ? 0.3 + 0.5 * s.punish : 0);
        if (more) { this.chain++; this.planT = 0; this.plan = { ...p, dx: -p.dx || (this.rng() < 0.5 ? 1 : -1), dy: this.rng() < 0.5 ? p.dy : -0.3, hold: 0, feint: false, commit: true, y: 1.1 + this.rng() * 0.45 }; }
        else { this.chain = 0; this.plan = null; this.cool = s.tempo * (0.5 + this.rng()) * (me.worn > 0.4 && this.manner === 'rash' ? 0.6 : 1); }
      }
    } else if (this.cool > 0 && d < foeReach + 0.25) {
      // Carry the blade ready between exchanges instead of standing open.
      if (Math.sin(this.t * 1.3 + this.circle) > 0.1) { i.guard = true; i.guardX = Math.sin(this.t * 0.9) * 0.6; i.guardY = 0.1 + Math.sin(this.t * 0.6) * 0.4; }
    }
    // Raise or drop the line of the blow to the chosen mark.
    i.pitch = this.plan ? Math.max(-0.7, Math.min(0.35, Math.atan2(this.plan.y - 0.95 + foe.pos.y + 0.07 - (me.pos.y + 0.07 - 0.95) - 1.33, Math.max(0.7, d - 0.1)))) * (this.plan.thrust ? 1 : 0.85) : Math.max(-0.35, Math.min(0.2, foe.pos.y - me.pos.y)) * 0.6;
    return i;
  }
  /** The moves a man is known for. Each can be seen coming, and each has an answer. True while it lasts. */
  private perform(me: Fighter, foe: Fighter, i: Intent, see: Seen, d: number, reach: number, face: number, dt: number, mates: number): boolean {
    const all = me.style.arts; if (!all?.length) return false; const hurt = me.turned || me.worn > 0.3 || me.gifts.ward < (this.wards ??= me.gifts.ward); if (hurt && me.style.turn && !me.turned && me.phase === 'ready' && !this.art) { me.change(); this.ready = false; this.plan = null; this.answer = null; return false; }
    if (!this.art) {
      if (this.artT > 0 || this.plan?.commit || me.phase !== 'ready' || me.stamina < 0.3 || (mates && this.rng() < 0.7) || see.phase === 'release') return false;
      // While he is swinging only two of them will serve: standing like a post, and going in under it.
      const live = see.phase === 'windup' && see.held < 0.15, lot = all.slice(0, hurt ? all.length : Math.max(1, Math.ceil(all.length / 2))).filter((q) => !live || q === 'stone' || (q === 'rush' && see.t < 0.2)); if (!lot.length) return false; if (live && this.rng() > 0.02) return false; if (!live && see.phase === 'windup' && d < (foe.weapon?.def.length ?? 0) + 1) return false;
      const k = lot[Math.floor(this.rng() * lot.length)], far = k === 'rush' || k === 'cast' ? d > 2.1 : k === 'stone' ? d < 3 : d < reach + 1.1; if (!far || (k === 'cast' && ((mates && this.t < 4.5) || !me.spare.length || me.weapon!.def.length > 0.9))) { this.artT = 0.3; return false; }
      this.answer = null; this.plan = null; this.art = { kind: k, n: 0, t: 0, dx: this.rng() < 0.5 ? 1 : -1 }; me.tell(k);
    }
    const a = this.art; a.t += dt; const end = (rest: number) => { this.art = null; this.plan = null; this.artT = (hurt ? 1.8 : 3) + this.rng() * 2.2; this.cool = Math.max(this.cool, rest); };
    if (me.phase === 'stunned' || !me.weapon || a.t > 4.5) { end(0.5); return false; } i.yaw = face; i.guard = false;
    // His blow will be here before mine: call it off, if there is still time, and if he has the sense.
    if ((a.kind === 'flurry' || a.kind === 'lie') && !a.held && me.phase === 'windup' && me.phaseT < me.windupTime * 0.6 && see.phase === 'windup' && see.t > me.phaseT && d < (foe.weapon?.def.length ?? 0) + 0.7 && this.rng() < 0.08 * this.skill.punish) { i.feint = true; this.art = null; this.artT = 1.2; return true; }
    const step = Math.max(-0.6, Math.min(1, (d - reach + 0.1) * 3));
    switch (a.kind) {
      case 'smash': // gathers for the better part of a second, then comes down with everything
        i.dirX = 0; i.dirY = -1; i.heavy = true; i.quick = 1.2; if (me.phase === 'ready' && a.n) { end(0.7); return true; }
        if (me.phase === 'ready') i.attack = true; else if (me.phase === 'windup') { a.n = 1; i.attack = me.phaseT < me.windupTime + 0.38; i.moveZ = Math.min(0.75, step); if (!i.attack && !me.lameLegs && d < reach + 1.2) i.jump = d > reach - 0.2; } else i.moveZ = 0.5; return true;
      case 'flurry': // three cuts on one breath
        i.quick = a.n ? 0.62 : 0.95; if (me.phase === 'windup') { i.dirX = a.dx; i.dirY = a.n === 2 ? -0.9 : -0.15; i.attack = me.phaseT < me.windupTime; i.moveZ = step; } else if (me.phase === 'release') { i.dirX = a.dx; i.moveZ = step; i.attack = true; if (!a.held) { a.held = true; a.n++; } } else if (me.phase === 'ready') { if (a.n >= 3) { end(1.1); return true; } i.attack = true; a.dx = a.held ? -a.dx : a.dx; a.held = false; i.dirX = a.dx; i.dirY = a.n === 2 ? -0.9 : -0.15; i.moveZ = step; } else i.moveZ = step * 0.6; return true;
      case 'lie': // shows two cuts he does not mean, and then the point
        if (a.n < 2) { i.dirX = a.dx; i.dirY = -0.3; if (me.phase === 'windup') { i.attack = true; if (me.phaseT > me.windupTime * 0.55) { i.attack = false; i.feint = true; a.n++; a.dx = -a.dx; } } else if (me.phase === 'ready') i.attack = true; i.moveZ = Math.max(-0.4, Math.min(0.6, d - reach - 0.1)); return true; }
        i.quick = 0.66; if (me.phase === 'ready' && a.held) { end(0.5); return true; } if (me.phase === 'ready' || me.phase === 'windup') { const pt = me.weapon.def.canThrust; i.dirX = a.dx; i.dirY = -0.7; const on = me.phase === 'ready' || me.phaseT < me.windupTime; if (pt) i.thrust = on; else i.attack = on; if (!on) a.held = true; i.moveZ = 1; } else i.moveZ = 0.6; return true;
      case 'rush': // behind the shoulder, at a run
        i.moveZ = 1; i.run = true; if (me.phase === 'shove') { a.held = true; return true; } if (a.held || a.t > 2.6) { end(0.35); return true; } if (d < 1.5 && a.t > 0.4) i.shove = true; return true;
      case 'stone': // stands like a post, and answers whatever touches him
        if (me.phase === 'recover' || me.phase === 'release') return true; if (me.riposteT > 0 && me.phase === 'ready') { this.art = null; this.artT = 5; this.answer = null; this.choose(see, false); this.plan!.commit = true; return false; }
        { const on = foe.phase === 'windup' || foe.phase === 'release', late = foe.phase === 'windup' && foe.phaseT < foe.windupTime * 0.78; i.moveZ = d > reach + 0.5 ? 0.35 : d < 1.3 ? -0.4 : 0; if (on && !late) { i.guard = true; i.guardX = foe.thrust ? 0.1 : foe.dir.x; i.guardY = foe.thrust ? -0.1 : -foe.dir.y; } } if (a.t > 3.4) end(0.2); return true;
      default: // lets fly what is in his hand, and draws the next as he comes
        if (!a.n) { if (me.phase === 'ready') { i.hurl = true; i.pitch = Math.atan2(foe.pos.y + 0.25 - 1.35, d); a.n = 1; } return true; } end(0.1); return false;
    }
  }
  /** How plainly the other man is flailing, 0 to 1, as of his last blow. */ private blind = 0; /** When he last put up a guard: a man who does is fencing, however fast he strikes. */ private kept = -9;
  private wards: number | null = null; /** How long he has been hiding behind his guard; until when I mean to walk in and use my boots; which held blow I have already dealt with. */ private shut = 0; private boot = 0; private spoiled = -1; private back = 0; private turn = 0;
  private wob(k: number) { return Math.sin(this.t * (3.1 + k) + this.threat * 2.7 * k); }

  private choose(see: Seen, feint: boolean) {
    // Prefer the line the guard is not covering.
    let best = ATTACKS[0], score = -9;
    for (const a of ATTACKS) {
      const cover = see.guard ? a[0] * see.gx + -a[1] * see.gy : 0;
      const v = -cover * (0.4 + this.skill.punish) + this.rng() * 1.3 - (this.boards && a[0] * this.boards < -0.4 ? 0.9 * this.skill.punish : 0);
      if (v > score) { score = v; best = a; }
    }
    // Pick a mark: mostly the weakest for good fighters, anything for bad ones. A point is chosen when it pays better.
    const m = this.marks ?? []; let mark = { y: 1.35, cut: 0.5, stab: 0.5 }, top = -1;
    const poke = this.rng() < (this.fond ?? 0) || this.rng() < 0.16 + 0.55 * this.skill.eye * Math.max(0, Math.max(0, ...m.map((q) => q.stab)) - Math.max(0, ...m.map((q) => q.cut)));
    for (const q of m) { const v = (poke ? q.stab : q.cut) * (0.25 + this.skill.eye) + this.rng() * (1.1 - 0.7 * this.skill.eye); if (v > top) { top = v; mark = q; } }
    if (!poke && mark.y < 0.8 && Math.abs(best[0]) < 0.5) best = this.rng() < 0.5 ? [-1, 0] : [1, 0];
    const thrust = poke;
    this.plan = { y: mark.y, dx: best[0], dy: best[1], thrust, hold: this.rng() < 0.25 ? this.rng() * 0.35 : 0, feint: feint && !thrust, commit: false };
    this.planT = 0; this.school(see);
  }
  private self: Fighter | null = null; private other: Fighter | null = null;
  /** He has had this lesson, and has the right thing in his hand for it. */
  private knows(id: string) { const me = this.self, l = lessonOf(id); return !!me && !!l && me.way(id) > 0 && suits(l, schoolOf(me.weapon?.def)); }
  /** A man who was taught something brings the moment about in which it counts. The better he is, the more often. */
  private school(see: Seen) {
    const me = this.self, foe = this.other, p = this.plan; if (!me?.gifts.way || !foe || !p || me.mount || !me.weapon) return; if (this.rng() > 0.25 + 0.45 * this.skill.eye) return;
    const d = gap(me, foe), reach = 0.52 + me.weapon.def.length, shut = see.guard || !!foe.shield, side = this.rng() < 0.5 ? -1 : 1, cut = (dx: number, dy: number, y = p.y) => { p.thrust = false; p.dx = dx; p.dy = dy; p.y = y; }, point = () => { if (me.weapon!.def.canThrust) p.thrust = true; p.feint = false; };
    if (me.eyesT > 0) { cut(side, 0.1, 0.4); return; } if (me.tideT > 0) { cut(side, -0.2); return; } if (me.riposteT > 0 && me.pair('sword_slide', 'sword_slip') && !me.lameLegs && this.rng() < 0.8) { point(); p.slip = true; return; }
    if (me.riposteT > 0) { if (this.knows('sword_slide')) point(); else if (this.knows('spear_butt')) cut(side, 0); return; }
    const lot: (() => void)[] = [], may = (id: string, on: boolean, f: () => void) => { if (on && this.knows(id)) lot.push(f); }, calm = see.phase === 'ready', far = d > reach + 0.6;
    may('mace_boards', shut && calm, () => { cut(side, -0.3, 1.3); p.hold = 0.45; }); may('mace_roof', shut, () => cut(0, -1, 1.6)); may('axe_beard', shut, () => cut(side * 0.8, 0.5, 1.2)); may('spear_keep', shut, () => { point(); p.back = me.pair('spear_keep', 'spear_road'); }); may('sword_leave', d < reach && me.pair('sword_leave', 'sword_third'), () => { cut(side, -0.3); p.back = true; });
    may('axe_run', (shut || me.pair('axe_run', 'axe_sky')) && far && !me.lameLegs, () => { cut(side, -0.3); p.run = true; }); may('spear_gate', shut && far && !me.lameLegs, () => { point(); p.run = true; }); may('spear_eyes', shut && calm, () => { cut(side, -0.3); p.feint = true; });
    may('sword_lie', calm, () => { cut(side, -0.3); p.feint = true; p.hold = 0; }); may('sword_half', !shut && calm, () => { point(); p.hold = 0.45; }); may('sword_slip', d < reach + 0.4 && !me.lameLegs && me.stamina > 0.5, () => { p.slip = true; });
    may('mace_helm', !shut, () => cut(side * 0.75, -0.65, 1.62)); may('mace_knee', !shut, () => { cut(side, 0.1, 0.5); p.low = true; }); may('axe_rim', true, () => { p.low = true; }); may('axe_wood', !shut, () => cut(side, 0, 0.55)); may('spear_reap', !shut, () => cut(side, 0.1, 0.4)); may('spear_road', d < reach, () => { point(); p.back = true; });
    if (lot.length) lot[Math.floor(this.rng() * lot.length)]();
  }
}

/** A person hammering the attack button: walks in and swings at random, never guards. */
export class Masher implements Mind {
  private dir: [number, number] = [-1, 0]; private last = -1;
  constructor(private rng: Rng) {}
  think(me: Fighter, foe: Fighter, loose: Weapon[], _all?: Fighter[]): Intent {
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

/** A bowman: keeps his distance, shoots ahead of a moving man, and draws a blade when the distance is gone. */
export class Archer implements Mind {
  private sword: Swordsman; private t = 0; private wait = 1.2; private hold = 0; private strafe = 1; private err = new Vector3(); private blade = false;
  constructor(readonly skill: Skill, private rng: Rng) { this.sword = new Swordsman({ ...skill }, rng); }
  think(me: Fighter, foe: Fighter, loose: Weapon[], all: Fighter[] = []): Intent {
    const dt = 1 / HZ, d = gap(me, foe); this.t += dt; const bow = !!me.weapon?.def.bow, close = d < (this.blade ? 6 : 3.4);
    if (!me.able || !foe.able || !me.weapon) return this.sword.think(me, foe, loose, all);
    if (bow ? close || me.quiver <= 0 : close || me.quiver <= 0 || !me.spare.includes('bow')) {
      this.blade = true; if (!bow) return this.sword.think(me, foe, loose, all);
      const i = idleIntent(bearing(me, foe)); if (me.phase === 'windup') i.feint = true; i.swap = me.phase === 'ready'; i.moveZ = -1; return i;
    }
    this.blade = false; const i = idleIntent(bearing(me, foe)); if (!bow) { i.swap = me.phase === 'ready' && me.spare[0] === 'bow'; if (me.phase === 'ready' && me.spare[0] !== 'bow') i.swap = true; return i; }
    // Lead him, and miss a little: more when hurried, less for a master.
    const mine = me.rig.parts.pelvis.v, share = me.mount ? 0.2 : 1, v = { x: foe.rig.parts.pelvis.v.x - mine.x * share, z: foe.rig.parts.pelvis.v.z - mine.z * share }, time = d / me.weapon.def.bow!.speed; this.wait -= dt;
    /* A friend is at him, or stands in the way: nobody looses into that. He walks round until there is a gap. */
    const ux = (foe.pos.x - me.pos.x) / (d || 1), uz = (foe.pos.z - me.pos.z) / (d || 1), mixed = all.some((o) => { if (o === me || o.team !== me.team || !o.able) return false; const x = o.pos.x - me.pos.x, z = o.pos.z - me.pos.z, on = x * ux + z * uz; return on > 0.5 && on < d + 0.4 && Math.abs(x * uz - z * ux) < 0.25 + 0.05 * on; });
    if (me.phase === 'ready') {
      if (mixed) { this.wait = Math.max(this.wait, 0.3); i.moveX = this.strafe; }
      if (this.wait <= 0 && me.stamina > 0.25) { i.attack = true; this.hold = 0.05 + this.rng() * (0.5 + this.skill.reaction); const k = (0.05 + this.skill.slop * 0.55) * (0.35 + d / 14); this.err.set((this.rng() + this.rng() - 1) * k, (this.rng() + this.rng() - 1) * k, (this.rng() + this.rng() - 1) * k); }
      if (this.rng() < dt * 0.5) this.strafe = -this.strafe; i.moveX = this.strafe * (mixed ? 1 : 0.5); i.moveZ = d < 7 ? -0.8 : d > 20 ? 0.8 : 0;
    } else if (me.phase === 'windup') { i.attack = me.phaseT < me.windupTime + this.hold + (mixed ? 0.9 : 0); if (!i.attack) this.wait = 0.5 + this.skill.tempo * (0.35 + 0.5 * this.rng()); }
    const c = foe.rig.parts.chest.p, tx = c.x + v.x * time + this.err.x, tz = c.z + v.z * time + this.err.z; i.aim = { x: tx, y: c.y - 0.02 + this.err.y, z: tz }; i.yaw = Math.atan2(-(tx - me.pos.x), -(tz - me.pos.z)); i.pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(i.aim.y - 1.45, d) + 4.9 * time * time / Math.max(d, 1)));
    return i;
  }
}

/** A horseman: rides through his man, strikes in passing, wheels and comes again. With a bow he circles instead. */
/** Where he will be, seen from the lance arm, at the moment the point gets to him. */
export function meeting(me: Fighter, foe: Fighter) {
  const c = foe.rig.parts.chest, s = me.rig.parts.chest, x = c.p.x - s.p.x, z = c.p.z - s.p.z, u = c.v.x - s.v.x, w = c.v.z - s.v.z, R = 2.45, a = u * u + w * w, b = x * u + z * w, k = x * x + z * z - R * R, q = b * b - a * k;
  const t = k <= 0 || a < 1 ? 0.03 : q > 0 ? Math.min(3, Math.max(0, (-b - Math.sqrt(q)) / a)) : Math.min(3, Math.max(0, -b / a)), g = Math.sqrt(a) || 1; let X = x + u * t, Z = z + w * t; /* the near shoulder: straight at the chest there is a horse's head in the way */ if (foe.mount && a > 9) { const nx = -w / g, nz = u / g, o = X * nx + Z * nz, k2 = Math.sign(o) * Math.min(0.27, Math.abs(o)); X -= nx * k2; Z -= nz * k2; } return { x: X, z: Z, d: Math.hypot(X, Z), t };
}
export class Rider implements Mind {
  private foot: Mind; private state: 'charge' | 'past' | 'wheel' = 'charge'; private t = 0; private side = 1; private slack = 0; /** How long he has been ridden close; how long his man has been on foot; whether he will get down to him. */ private hard = 0; private below = 0; private down: boolean | null = null; private weave = 0; private bout = 0; /** How far out his point is, this time. */ private shy = [0, 0]; private miss() { const k = 0.09 + 0.3 * this.skill.slop; this.shy = [(this.rng() + this.rng() - 1) * k * 1.5, (this.rng() + this.rng() - 1) * k]; }
  constructor(readonly skill: Skill, private rng: Rng, archer = false) { this.foot = archer ? new Archer(skill, rng) : new Swordsman(skill, rng); this.slack = (rng() - 0.5) * 0.5; this.miss(); }
  think(me: Fighter, foe: Fighter, loose: Weapon[], all: Fighter[] = []): Intent {
    const h = me.mount; if (!h || !me.weapon) { const i = this.foot.think(me, foe, loose, all); if (h) i.reins = this.steer(me, bearing(me, foe) + Math.PI, 0.5); return i; }
    this.t += 1 / HZ; const face = bearing(me, foe), d = gap(me, foe), bow = !!me.weapon.def.bow;
    // One man against one: some will not cut down from the saddle a man who has lost his horse. They get down.
    this.below = !foe.mount && foe.able && !foe.weapon?.def.bow ? this.below + 1 / HZ : 0;
    if (all.length === 2 && this.below > 1.2) { this.down ??= this.rng() < 0.4 + 0.5 * this.skill.punish; if (this.down) { const i = idleIntent(h.heading); if (h.speed > 2) i.reins = this.steer(me, h.heading, 0); else if (d > 5 || this.below > 7) i.ride = true; else i.reins = this.steer(me, face + Math.PI, 0.3); return i; } }
    // An archer who is ridden down with steel cannot shoot his way out of it for ever.
    this.hard = bow && d < 4.6 ? this.hard + 1 / HZ : Math.max(0, this.hard - 0.5 / HZ);
    if (bow && this.hard > 1.6 && me.spare.length && me.phase === 'ready') { this.hard = 0; const i = idleIntent(face); i.swap = true; i.reins = this.steer(me, h.heading, 0.8); return i; }
    // Man against man he does not shoot from too far away all afternoon: half a minute of it, and he draws steel and comes.
    if (bow && all.length === 2) { this.bout += 1 / HZ; if (this.bout > 20 + 7 * this.slack && me.spare.length && me.phase === 'ready') { this.bout = -1e9; const i = idleIntent(face); i.swap = true; i.reins = this.steer(me, h.heading, 0.6); return i; } }
    if (bow) {
      const i = this.foot.think(me, foe, loose, all), out = 13; i.moveX = i.moveZ = 0; const turn = Math.max(-1.1, Math.min(1.1, (out - d) * 0.12)); i.swap = me.quiver <= 0 && me.phase === 'ready';
      if (me.quiver > 0) i.feint = false; i.reins = this.steer(me, face + this.side * (Math.PI / 2 + turn), d < 6 ? 0.78 : 0.5); return i;
    }
    if (this.bout >= 0 && me.quiver > 0 && me.spare.includes('bow') && d > 24 && me.phase === 'ready' && this.rng() < 0.002) { const i = idleIntent(face); i.swap = true; return i; }
    const i = idleIntent(face), lance = !!me.weapon.def.couch, side = foe.mount ? 0.95 : lance ? 0.62 : 0.98, v = foe.rig.parts.pelvis.v, ahead = Math.min(1.2, d / Math.max(3, h.speed));
    if (!foe.able) { i.reins = this.steer(me, d < 6 ? face + 1.9 : face + 1.2, 0.3); return i; }
    const rel = Math.abs(wrap(face - h.heading));
    if (this.state === 'charge') {
      // Aim to put him just off the weapon side.
      // A man going round in a ring is met on the ring, not followed about it: carry his turn forward to where the two of us come together.
      let px = foe.pos.x + v.x * ahead * 0.8, pz = foe.pos.z + v.z * ahead * 0.8; const q = foe.mount;
      const headOn = !!q && Math.abs(wrap(q.heading - face)) > 2; if (headOn) { px = foe.pos.x; pz = foe.pos.z; } else if (q && Math.abs(q.speed) > 2) { px = foe.pos.x; pz = foe.pos.z; let a = q.heading; for (let t = 0; t < 2.6; t += 0.1) { if (Math.hypot(px - me.pos.x, pz - me.pos.z) < Math.max(5, h.speed + 1) * t) break; a += Math.max(-1, Math.min(1, q.yawRate)) * 0.1; px -= Math.sin(a) * q.speed * 0.1; pz -= Math.cos(a) * q.speed * 0.1; } }
      const dx = px - me.pos.x, dz = pz - me.pos.z, l = Math.hypot(dx, dz) || 1, off = me.side * (side + this.slack * 0.3), tx = px + (dz / l) * off, tz = pz - (dx / l) * off;
      // Toward a bow he rides flat out and never straight, and does not go round again to give the man another shot.
      const shot = !!foe.weapon?.def.bow; this.weave += 1 / HZ; if (shot && d > 6 && rel < 1.2) { i.reins = this.steer(me, Math.atan2(-(tx - me.pos.x), -(tz - me.pos.z)) + 0.3 * Math.sin(this.weave * 2.3) * Math.min(1, Math.max(0, d - 9) / 8), h.wind < 0.22 && d > 9 ? 0.5 : 1); i.crouch = foe.phase === 'windup'; }
      else i.reins = this.steer(me, Math.atan2(-(tx - me.pos.x), -(tz - me.pos.z)), rel > 1 ? 0.3 : d < 5 && h.speed < 2.5 ? 0.45 : lance || foe.mount ? 0.9 : 0.72); if ((d < 2.2 && rel > 1.35) || (d < 1.6 && h.speed > 3)) { this.state = 'past'; this.t = 0; }
    } else if (this.state === 'past') { i.reins = this.steer(me, h.heading, 0.75); if (d > (foe.weapon?.def.bow ? 5 : 11) + 5 * this.slack || this.t > (foe.weapon?.def.bow ? 1 : 2.6)) { this.state = 'wheel'; this.t = 0; this.side = this.rng() < 0.5 ? 1 : -1; } }
    else { i.reins = this.steer(me, face, 0.36); if (rel < 0.35 || this.t > 4) { this.state = 'charge'; this.slack = (this.rng() - 0.5) * 0.6; this.miss(); } }
    const c = foe.rig.parts[this.slack > 0.2 && !lance ? 'head' : 'chest'].p, sh = me.rig.parts.chest.p; i.pitch = Math.atan2(c.y - sh.y - 0.05, Math.max(0.6, d - 0.25)); if (!lance) i.pitch *= 0.95;
    const reach = 0.5 + me.weapon.def.length, mv = me.rig.parts.pelvis.v, close = Math.max(0.5, foe.mount ? ((mv.x - v.x) * (foe.pos.x - me.pos.x) + (mv.z - v.z) * (foe.pos.z - me.pos.z)) / Math.max(0.1, d) : h.speed * Math.cos(rel)), when = (d - reach * 0.8) / close;
    if (lance) { i.attack = this.state === 'charge' && d < (foe.mount ? 46 : 26) && rel < (me.phase === 'windup' ? 1.15 : 0.6) && !(me.phase === 'recover'); const m = meeting(me, foe); i.yaw = Math.atan2(-m.x, -m.z) + me.side * 0.05 + this.shy[0]; i.pitch = Math.atan2(c.y - sh.y - 0.05, Math.max(0.6, m.d - 0.25)) + this.shy[1]; if (d < 3 && h.speed < 2.5 && me.spare.length && me.phase === 'ready') i.swap = true; return i; }
    // A cut across his path: from the right for a man on the right.
    i.dirX = -me.side * 0.75 * (rel > 1.9 ? -1 : 1); i.dirY = -0.62; if (me.phase === 'ready' && me.stamina > 0.12 && this.state !== 'wheel' && when < me.windupTime + 0.12 && when > -0.3) i.attack = true;
    else if (me.phase === 'windup') { i.dirX = me.dir.x; i.dirY = me.dir.y; i.attack = !(when < 0.05 && me.phaseT > me.windupTime * 0.8) && me.phaseT < 1.9; }
    else if (me.phase === 'ready' && (foe.phase === 'windup' || foe.phase === 'release') && d < 3) { i.guard = true; i.guardX = -foe.dir.x * 0.7; i.guardY = foe.dir.y * -0.6; }
    return i;
  }
  /** Turn toward a heading, but never ride into a wall. */
  private steer(me: Fighter, to: number, go: number) {
    const h = me.mount!, room = 3 + Math.min(10, h.speed * 1.3), lx = me.field.x - room, lz = me.field.z - room, fx = -Math.sin(h.heading), fz = -Math.cos(h.heading), x = me.pos.x, z = me.pos.z; if ((Math.abs(x) > lx && x * fx > 0) || (Math.abs(z) > lz && z * fz > 0)) { to = Math.atan2(x, z); go = Math.min(go, 0.5); }
    return { go, turn: Math.max(-1, Math.min(1, -wrap(to - h.heading) * 2.2)) };
  }
}
