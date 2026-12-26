// A fighter turns an Intent into limited muscle force. Poses say what the body is
// TRYING to do; mass, contact, wounds and tiredness decide what actually happens.
import { Quaternion, Vector3 } from 'three';
import { Rig, Rigid, Weapon, twoBone, basis, yawQuat, DIM, type PartName, type PhysCtx, PART_NAMES } from './rig';
import { idleIntent, type Art, type FinishKind, type Intent, type SimEvent } from './types';
import { Armour } from './armor';
import { FULL, Vitals } from './vitals';
import type { Horse } from './horse';
import { type At, type Lesson, lessonOf, LESSONS, type Moment, schoolOf, type State, suits } from './schools';

export interface Style { /** How he likes to fight. */ manner?: 'rash' | 'wall' | 'reach' | 'crusher' | 'dancer' | 'fencer' | /** Wants to get his hands on you. */ 'wrestler'; /** Has fought beside one other man all his life: they strike together, and one of them alone is not himself. */ pair?: boolean; /** Moves he is known for, the later ones kept for when he is hurt. */ arts?: Art[]; /** What becomes of him once he has been hurt in earnest. */ turn?: { manner: NonNullable<Style['manner']>; arts: Art[]; say: string; /** Throws the shield away. */ shed?: boolean; /** Takes the other weapon. */ draw?: boolean } }
/** How a man stands when nothing is happening: hips lowered by `sink`, the front foot `step` ahead and the back foot `back` behind, turned side-on by `side`, and where he keeps his weapon. */
interface Stance { sink: number; step: number; back: number; side: number; lean: number; bob: number; hand: [number, number, number]; blade: [number, number, number] }
const STANCES: Record<string, Stance> = {
  plain: { sink: 0.085, step: 0.27, back: 0.28, side: 0.30, lean: 0.11, bob: 0.4, hand: [0.24, 1.06, -0.34], blade: [-0.16, 0.62, -0.75] },
  /** Hot blood: upright, the blade up over the shoulder. */ rash: { sink: 0.04, step: 0.25, back: 0.25, side: 0.1, lean: 0.12, bob: 0.9, hand: [0.27, 1.42, -0.14], blade: [0.16, 0.86, 0.42] },
  /** Behind the boards, low, the point looking over the rim. */ wall: { sink: 0.12, step: 0.24, back: 0.27, side: 0.34, lean: 0.16, bob: 0.15, hand: [0.32, 1.08, -0.06], blade: [-0.06, 0.3, -0.95] },
  /** Long and thin: everything he has is out in front. */ reach: { sink: 0.09, step: 0.32, back: 0.3, side: 0.42, lean: 0.08, bob: 0.3, hand: [0.17, 1.2, -0.42], blade: [-0.05, 0.1, -1] },
  /** Weight on both feet, the iron resting on his shoulder. */ crusher: { sink: 0.09, step: 0.22, back: 0.27, side: 0.12, lean: 0.14, bob: 0.2, hand: [0.29, 1.27, -0.2], blade: [0.2, 0.78, 0.5] },
  /** On his toes, the blade trailing low as if forgotten. */ dancer: { sink: 0.06, step: 0.18, back: 0.22, side: 0.36, lean: 0.02, bob: 1.3, hand: [0.32, 0.94, -0.22], blade: [0.14, -0.42, -0.85] },
  /** By the book. */ fencer: { sink: 0.10, step: 0.27, back: 0.25, side: 0.32, lean: 0.05, bob: 0.35, hand: [0.2, 1.12, -0.38], blade: [-0.12, 0.42, -0.9] },
  /** An axe or a mace in ordinary hands: carried up, where the weight is easy. */ heft: { sink: 0.08, step: 0.25, back: 0.27, side: 0.2, lean: 0.08, bob: 0.35, hand: [0.27, 1.17, -0.27], blade: [0.08, 0.96, 0.12] },
};
/** What a blow does to the body that takes it, for the moment that it does it. */
interface Flinch { part: PartName; x: number; z: number; k: number; t: number; dur: number }
/** What somebody does who is not fighting. */
export type Mien = 'stand' | 'talk' | 'offer' | 'fold' | 'belt' | 'squat' | 'sit' | 'bow' | 'kneel' | 'clap' | 'cheer';
export type Phase =
  | 'ready' | 'windup' | 'release' | 'recover' | 'stunned' | 'kick' | 'shove' | 'pickup' | 'throw' | 'grab' | 'punch' | 'finish' | 'down' | 'yield' | 'dead' | 'swap';

/** A finishing move under way: who, how, and which of its blows have landed. */
export interface Finish { kind: FinishKind; foe: Fighter; step: number; /** Slow enough for the victim to fight it off. */ slow: boolean }
export const FINISH_TIME: Record<FinishKind, number> = { behead: 1.2, crush: 1.1, impale: 1.35, open: 1.2, throat: 1.0, cleave: 1.2, quarter: 2.05, hew: 2.1, split: 1.3, face: 1.25, back: 1.3, spit: 1.75, pulp: 2.35, stave: 2.0 };
/** The later finishing moves, blow by blow: when each lands, how the weapon travels, and what it is meant for. */
export interface Beat { at: number; go: 'flat' | 'down' | 'stab'; on: 'arm' | 'leg' | 'neck' | 'skull' | 'face' | 'back' | 'belly' }
export const BEATS: Partial<Record<FinishKind, Beat[]>> = {
  quarter: [{ at: 0.73, go: 'flat', on: 'arm' }, { at: 1.55, go: 'flat', on: 'neck' }],
  hew: [{ at: 0.73, go: 'flat', on: 'leg' }, { at: 1.6, go: 'down', on: 'neck' }],
  split: [{ at: 0.73, go: 'down', on: 'skull' }],
  face: [{ at: 0.6, go: 'stab', on: 'face' }],
  back: [{ at: 0.6, go: 'stab', on: 'back' }],
  spit: [{ at: 0.6, go: 'stab', on: 'belly' }],
  pulp: [{ at: 0.73, go: 'down', on: 'skull' }, { at: 1.3, go: 'down', on: 'skull' }, { at: 1.87, go: 'down', on: 'skull' }],
  stave: [{ at: 0.73, go: 'flat', on: 'leg' }, { at: 1.5, go: 'down', on: 'skull' }],
};
const STANDS: FinishKind[] = ['throat', 'open', 'quarter', 'hew', 'back', 'spit', 'stave'];
/** Which arm or leg of his is meant: the one he fights with, and the one he still stands on. */
export const limbOf = (o: Fighter, on: 'arm' | 'leg') => { const p = o.rig.parts, s = o.side > 0; if (on === 'arm') { const a = p.upperArmR, b = p.upperArmL; return (s ? a : b).chunk === 0 && o.canHold(o.side) ? (s ? a : b) : s ? b : a; } return p.shinR.chunk === 0 && o.wounds.shinR <= o.wounds.shinL ? p.shinR : p.shinL; };

/** What a man has beyond the ordinary: 1 throughout for anyone else, higher is better. */
export interface Gifts {
  /** Effort costs less breath, breath comes back sooner. */ wind: number; breath: number;
  /** Bleeding stops sooner; flesh and bone resist; armour holds. */ clot: number; skin: number; coat: number;
  /** Edges and points bite deeper; blunt blows land harder. */ edge: number; crush: number;
  /** Hard to stagger; strong in holds, shoves and throws; throws weapons faster; quicker to strike. */ poise: number; grip: number; cast: number; quick: number;
  /** Others lose heart sooner. */ dread: number;
  /** Mortal wounds he will walk away from. */ ward: number;
  /** Blows that would have ended it and, by luck and a good helmet, only floor him. */ luck: number;
  /** Arrows in his quiver. */ arrows: number;
  /** Turns of fighting lent by a dream, by its name, and how strongly. They change what a move does, not only how hard it lands. */ way?: Partial<Record<string, number>>;
}
export const PLAIN: Gifts = { wind: 1, breath: 1, clot: 1, skin: 1, coat: 1, edge: 1, crush: 1, poise: 1, grip: 1, cast: 1, quick: 1, dread: 1, ward: 0, luck: 0, arrows: 24 };

export const TUNE = {
  strike: { torque: 6.8, force: 230, spin: 10.5, lead: 0.7, thrustSpeed: 7 },
  hold: { torque: 26, force: 260 },
  guard: { torque: 46, force: 420 },
  windup: 0.46, recover: 0.4, recoverHit: 0.32, recoverBlocked: 0.52,
  startAngle: 2.0, endAngle: 1.45,
  // Resting guard stance. Against a blow it is on the right side for, the arm then tracks the real blade (see meet()).
  pose: { hx: 0.41, hy: 1.12, hz: -0.43, tx: 0.3, tz: -0.18, ux: 0.28, uy: 1.7, uz: -0.42, ut: 0.6, twist: 0.5 },
};

const NONE: never[] = [];
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Foot { /** Where the ankle belongs this instant, how the sole lies, which way the knee points, and whether to insist on it. */ sole: { p: Vector3; q: Quaternion; knee: Vector3; on: boolean }; pos: Vector3; from: Vector3; to: Vector3; t: number; dur: number; yaw: number; fromYaw: number; toYaw: number }

export class Fighter {
  readonly rig: Rig;
  weapon: Weapon | null = null;
  shield: Weapon | null = null;
  /** +1 fights with the right hand, -1 with the left. */
  side = 1;
  /** The hand he was born to use. */
  hand = 1;
  /** Arrows left, and how far the string is back, 0..1. */
  quiver = 24; pull = 0;
  /** The shield on his back while both hands are busy. */
  slung: string | null = null;
  stow: (w: Weapon) => void = () => {};
  /** The horse under him, how settled he is in the saddle (0..1), and the pace he has asked for. */
  mount: Horse | null = null; private seated = 1; private seatFrom = new Vector3(); pace = 0;
  /** How far the ground reaches from the middle of the place. */
  field: { x: number; z: number; drop?: boolean; hard?: boolean } = { x: 9, z: 9 }; /** Over the edge: 1 falling, 2 in the water. */ private plunging = 0;
  /** Nothing underfoot but the river, seven metres down. */
  private plunge() {
    const p = this.rig.parts.pelvis; if (Math.abs(p.p.x) < this.field.x + 0.35) return; if (!this.plunging) { this.plunging = 1; if (this.able) this.fall(); } this.downT = 0; this.dropped = 0;
    if (this.field.hard) { if (p.p.y < -8.2 && this.plunging === 1) { this.plunging = 2; this.emit({ type: 'splash', who: this.id, pos: { x: p.p.x, y: -8.6, z: p.p.z }, hard: true }); if (this.alive) this.die('broken at the foot of the wall'); } if (p.p.y < -8.5) for (const r of this.rig.main) { r.v.set(0, 0, 0); r.w.set(0, 0, 0); r.writeVel(); } return; }
    if (p.p.y < -7 && this.plunging === 1) { this.plunging = 2; this.emit({ type: 'splash', who: this.id, pos: { x: p.p.x, y: -7, z: p.p.z } }); if (this.alive) this.die('drowned in his armour'); }
    if (p.p.y < -9) for (const r of this.rig.main) { r.v.set(0, 0, 0); r.w.set(0, 0, 0); r.writeVel(); }
  }
  dropped = 0;
  /** Taken out of the world. */ gone = false; /** Whoever last hurt him. */ lastBy = -1; /** His fall has been credited. */ counted = false;
  /** Steps out of the saddle, or is thrown from it. */
  unhorse: (thrown: boolean) => void = () => {};
  /** A levelled lance with a running horse behind it. */
  get lancing() { return !!this.weapon?.def.couch && !!this.mount && this.mount.speed > 3.2 && this.phase === 'windup' && this.phaseT > 0.4 && !this.struck.size; }
  intent: Intent;

  phase: Phase = 'ready';
  phaseT = 0;
  heading: number;
  yawRate = 0;
  pitch = 0;
  dir = { x: -0.8, y: -0.6 };
  thrust = false;
  swingId = 0;
  swingAngle = 0;
  /** Parts already struck by this swing, so one swing wounds a part once. */
  readonly struck = new Set<string>();
  landed = false;
  landedAt = 0;
  charge = 0;
  private recoverDur = 0.4;
  private windupScale = 1;

  guarding = false;
  guardT = 0;
  gx = 0.3; gy = 0.2;
  /** This blow answers a parry. */ answering = false; /** Zahhak's snakes have been fed: seconds of fury left. */ fedT = 0;
  private gave(id: string) { this.emit({ type: 'boon', who: this.id, id }); }
  way(k: string) { return this.gifts.way?.[k] ?? 0; }
  /** Two dreams that have met in one man: see DUOS in legends.ts. */ private duo(a: string, b: string) { return this.way(a) > 0 && this.way(b) > 0; } /** Seconds since dawn: he has just stopped a blow at the last instant. */ private dawnT = 0;
  /** Goes through a guard: thrown with the whole body, or a mace drawn right back by Kaveh's man. */ get breaks() { return this.heavy || (this.way('kaveh') > 0 && this.charge > 0.85 && !!this.weapon && (!this.weapon.def.sharp || this.way('rostam') > 0)); }
  /** What his arm is worth just now. */ get rage() { return (this.answering ? (1 + 0.25 * this.way('fereydun')) * (this.dawnT > 0 && this.duo('mihr', 'fereydun') ? 1.4 : 1) : 1) * (this.fedT > 0 ? 1.3 : 1); }
  /** A blow that should have beaten his guard down, and does not: it costs breath instead. */ holds() { const n = this.way('babr'); if (!n || this.stamina < 0.3 - 0.06 * n) return false; const bath = this.duo('babr', 'esfandiyar'); this.stamina -= (0.16 - 0.03 * n) * (bath ? 0.35 : 1); this.gave(bath ? 'babr+esfandiyar' : 'babr'); return true; }
  /** A guard put up in the last instant. */ fresh() { const n = this.way('mihr'); if (this.duo('mihr', 'fereydun')) { this.dawnT = 1.6; this.gave('mihr+fereydun'); } if (n) { this.stamina = Math.min(1, this.stamina + 0.12 + 0.08 * n); this.gave('mihr'); } }
  /** A man has fallen to him. */
  reap() { if (this.duo('rakhsh', 'simurgh')) { this.vit.litres += (1 - this.blood) * 0.1; this.gave('rakhsh+simurgh'); } for (const k of ['rakhsh', 'simurgh', 'zahhak']) if (this.way(k)) this.gave(k); if (this.way('rakhsh')) this.stamina = Math.min(1, this.stamina + 0.35 + 0.15 * this.way('rakhsh')); if (this.way('simurgh')) for (const l of this.vit.leaks) l.rate *= this.way('simurgh') > 1 ? 0.1 : 0.4; if (this.way('zahhak')) { const kin = this.duo('zahhak', 'siyavash'); this.fedT = kin ? 18 : 9; if (kin) { this.stamina = 1; this.gave('zahhak+siyavash'); } } }
  /** What has just happened, in seconds left of its mattering: a feint, a step aside, a blow that landed, a blow that was stopped. */ private feintT = 0; slipT = 0; private hitT = 0; stopT = 0; /** Cuts from alternate sides, one upon the other. */ private flows = 0;
  /** How the blow under way was begun. */ readonly made = new Set<Moment>(); /** Nothing that his armour stops spoils this one. */ rooted = false; private brisk = 1;
  private taught: Lesson[] | null = null;
  /** The lessons he has had that count at this moment, with what is in his hand. */
  lessons(at: At, foe: State[] = []): Lesson[] {
    const all = (this.taught ??= LESSONS.filter((l) => this.way(l.id))); if (!all.length) return NONE; const s = schoolOf(this.weapon?.def);
    return all.filter((l) => l.at === at && suits(l, s) && (l.cut === undefined || l.cut === !(this.thrust || (this.weapon?.def.couch && this.mount))) && (l.when ?? NONE).every((w) => this.made.has(w as Moment)) && (l.foe ?? NONE).every((w) => foe.includes(w as State)));
  }
  /** Two lessons that know each other, and the right thing in his hand for both: see PAIRS in schools.ts. */
  pair(a: string, b: string) { if (!this.way(a) || !this.way(b)) return false; const s = schoolOf(this.weapon?.def); return suits(lessonOf(a)!, s) && suits(lessonOf(b)!, s); }
  /** What a pair has left open, in seconds: the third wave to come, a mace still going round, a hook in his guard, a push off from him and the long thrust after it, a man looking up, a man who has just had a helmet in the face, a leap out of a run. */
  tideT = 0; millT = 0; hookT = 0; private offT = 0; private poleT = 0; eyesT = 0; browT = 0; private vaultT = 0; /** This blow: a mace that never stopped, a thrust with the long step behind it. */ private flung = false; private lunge = false; private sly = false;
  private couple(at: At, o: Fighter | null, foe: State[]) {
    const m = this.made, i = this.intent;
    switch (at) {
      case 'land': if (!this.thrust && m.has('back') && this.pair('sword_leave', 'sword_third')) this.tideT = 1.6; if (this.vaultT > 0 && m.has('air') && o) { this.vaultT = 0; o.shake(0.4); } if (this.thrust && m.has('drawn')) this.through(); break;
      case 'miss': if (this.pair('mace_on', 'mace_again')) this.millT = 1; break;
      case 'stopped':
        if (m.has('rise') && this.pair('axe_beard', 'axe_haft')) this.hookT = 0.75;
        if (o && m.has('stopped') && this.pair('mace_bell', 'mace_boards')) { this.gave('mace_bell+mace_boards'); if (!o.shield) { o.guarding = false; o.wide = Math.max(o.wide, 0.6); } }
        if (this.thrust && !this.mount && (m.has('back') || i.moveZ < -0.3) && this.pair('spear_keep', 'spear_road')) { this.offT = 0.26; this.poleT = 1.5; this.gave('spear_keep+spear_road'); } break;
      case 'feint': if (foe.includes('guarding') && this.pair('spear_eyes', 'spear_reap')) this.eyesT = 0.9; break;
      case 'punch': if (foe.includes('held') && this.pair('hand_brow', 'hand_door')) this.browT = 1.6; break;
      case 'shove': if (this.hookT > 0 && o) { this.hookT = 0; o.shake(0.85); this.gave('axe_beard+axe_haft'); } break;
      case 'parry': { const h = this.mount; if (!h || !o || !(i.moveZ > 0.3 || (i.reins?.go ?? 0) > 0.3) || !this.pair('saddle_rest', 'saddle_answer')) break; const d = tmp1.copy(o.pos).sub(this.pos).setY(0); if (d.length() > 2.7) break; h.speed += 2; this.gave('saddle_rest+saddle_answer'); if (o.mount) { o.mount.speed *= 0.5; o.shake(0.4); } else { o.rig.parts.chest.impulse(d.normalize().multiplyScalar(95)); o.shake(0.6); } }
    }
  }
  /** The step goes round him, to the side it was meant for, and ends within reach of his ribs. */
  private flank(o: Fighter) {
    const x = this.pos.x - o.pos.x, z = this.pos.z - o.pos.z, d = Math.hypot(x, z); if (d < 0.3 || d > 2.4) return; const v = this.dodgeDir, s = Math.sign(z * v.x - x * v.z) || 1, a = 1.05 * s, c = 1.2 / d;
    v.set((x * Math.cos(a) + z * Math.sin(a)) * c - x, 0, (z * Math.cos(a) - x * Math.sin(a)) * c - z).normalize();
  }
  /** The point has gone home, and the horse goes on as if nothing had. */
  through() { const h = this.mount; if (!h || this.charge <= 0.8 || !this.pair('saddle_lance', 'saddle_round')) return false; h.speed += 1.5; if (this.phase === 'recover') this.recoverDur *= 0.3; else this.brisk = 0.3; this.gave('saddle_lance+saddle_round'); return true; }
  /** And what comes of them. */
  profit(at: At, o: Fighter | null, foe: State[] = []) {
    this.couple(at, o, foe);
    for (const l of this.lessons(at, foe)) {
      this.gave(l.id); if (l.breath) this.stamina = Math.min(1, this.stamina + l.breath); if (l.short) { if (this.phase === 'recover') this.recoverDur *= l.short; else this.brisk = l.short; } if (!o || !o.able) continue;
      if (l.sap) o.stamina = Math.max(0, o.stamina - l.sap); if (l.open) { o.guarding = false; o.wide = Math.max(o.wide, l.open); } if (l.pull) { const d = tmp1.copy(this.pos).sub(o.pos).setY(0).normalize().multiplyScalar(l.pull); o.rig.parts.chest.impulse(d); }
      if (l.drop && o.weapon && !o.safe) o.drop(); if (l.stun) o.stun(l.stun); if (l.shake) o.shake(l.shake);
    }
  }
  /** He has begun a blow: how, and what he knows about that. */
  private begin(flows: boolean) {
    const m = this.made, i = this.intent, on = (k: Moment, v: boolean) => { if (v) m.add(k); }; m.clear(); this.flows = flows ? this.flows + 1 : 0; this.rooted = false; this.brisk = 1; const v = Math.hypot(this.rig.parts.pelvis.v.x, this.rig.parts.pelvis.v.z);
    on('answer', this.riposteT > 0); on('feint', this.feintT > 0); on('slip', this.slipT > 0); on('back', i.moveZ < -0.35 && !this.mount); on('run', this.ran > 0.28); on('low', this.crouch > 0.5); on('air', this.air > 0); on('turn', flows); const tide = this.tideT > 0 && !this.thrust, mill = this.flung = this.millT > 0 && !this.thrust; on('third', this.flows >= 2 || tide); on('hit', this.hitT > 0 || mill); on('stopped', this.stopT > 0); on('riding', !!this.mount); on('gallop', !!this.mount && v > 4.5); if (this.flows >= 2) this.flows = 0;
    if (tide) this.gave('sword_leave+sword_third'); if (mill) this.gave('mace_on+mace_again'); const low = this.sly = this.eyesT > 0 && !this.thrust; if (low) { this.gave('spear_eyes+spear_reap'); this.windupScale = Math.min(this.windupScale, 0.5); } this.lunge = this.poleT > 0 && this.thrust; if (tide) this.tideT = 0; this.millT = this.eyesT = this.poleT = 0;
    for (const l of this.lessons('start')) { if (!l.rooted) this.gave(l.id); if (l.quick) this.windupScale = Math.min(this.windupScale, l.quick * (this.riposteT > 0 ? 0.62 : 1)); if (l.heavy) this.heavy = true; if (l.rooted) this.rooted = true; }
    this.feintT = this.slipT = this.hitT = this.stopT = 0;
  }
  /** It landed, or somebody stopped it. */ met(how: 'hit' | 'stopped') { if (how === 'hit') this.hitT = 0.95; else this.stopT = 0.95; }
  riposteT = 0; /** How much quicker the answer to a parry comes; a perfect one pays best. */ sharpen = 0.62;
  comboFrom = 0;

  stamina = 1;
  balance = 1;
  readonly vit = new Vitals();
  readonly armour: Armour;
  /** Fighters of the same team do not seek each other out. */
  team: number;
  /** Picks his own target; the player keeps whoever he has chosen. */
  auto = true;
  /** Extra force behind every blow; 1 for an ordinary man. */
  /** Pots of naphtha at the belt. */ pots = 0; tossing = -1;
  /** How far he has caught, whether he burns, how badly he is burnt and who lit him. */ heat = 0; aflame = 0; burns = 0; private litBy = -1;
  scorch(k: number, by: number) { if (!this.alive) return; this.heat += k; if (by >= 0) this.litBy = by; if (this.heat > 0.55) { if (this.aflame <= 0) this.emit({ type: 'blaze', what: 'alight', pos: { ...this.pos }, who: this.id }); this.aflame = Math.max(this.aflame, 4.2); } }
  private burn(dt: number) {
    this.heat = Math.max(0, this.heat - dt * 0.5); if (this.aflame <= 0) return; const was = this.aflame; this.aflame -= dt * (1 + (this.dodgeT > 0 ? 14 : 0) + (this.crouch > 0.6 ? 1.6 : 0) + (this.phase === 'down' ? 1.2 : 0));
    if (!this.safe && this.alive) { this.burns += dt * 0.115 * (this.grit < 1 ? 2 : 1); this.vit.shock = Math.min(1.2, this.vit.shock + dt * 0.09); this.stamina = Math.max(0, this.stamina - dt * 0.05); this.wounds.chest = Math.min(0.9, (this.wounds.chest ?? 0) + dt * 0.03); if (this.burns > 1 && !this.dying) { this.lastBy = this.litBy; this.collapse('burned to death'); } }
    if (was > 0 && this.aflame <= 0) { this.heat = 0; this.emit({ type: 'blaze', what: 'out', pos: { ...this.pos }, who: this.id }); }
  }
  might = 1;
  /** How much a man will stand before he has had enough: 1 for those who live by the sword, less for men of the line. */ grit = 1; pain = 0;
  readonly gifts: Gifts = { ...PLAIN };
  /** Weapons at the belt, drawn when the hand is empty. */
  readonly spare: string[] = [];
  forge: (id: string) => Weapon | null = () => null;
  /** Called when a mortal wound is shrugged off. */
  blaze: () => void = () => {};
  /** Loss of use, part by part: 1 is ruined. */
  readonly wounds = Object.fromEntries(PART_NAMES.map((p) => [p, 0])) as Record<PartName, number>;
  cause = '';
  support = 1;
  private downT = 0;
  private armTone = 1;
  private dodgeT = 0; private dodgeDir = new Vector3(); private dodgeCd = 0;
  foe: Fighter | null = null;
  /** Whoever is about to hit us; the guard answers him. */
  threat: Fighter | null = null;
  holding: Fighter | null = null; heldBy: Fighter | null = null; holdT = 0;
  fin: Finish | null = null;
  /** A beaten man within reach, and how he could be ended. Kept up to date by the world. */
  prey: { foe: Fighter; kind: FinishKind; /** There is more than one way. */ ways?: FinishKind[] } | null = null;
  /** Seconds this man must hold still for someone else's finishing move. */
  pinned = 0;
  /** Past saving: on the ground and will not rise. */
  dying = false;
  /** Seconds a body keeps its feet after the head has gone. */
  private fade = 0;
  crouch = 0; leanX = 0; leanZ = 0;
  air = 0; private leap = false; private landT = 0; private jumpCd = 0; private fallV = 0;
  tackle = false;
  /** Seconds in which he is ready for another hand on him: nobody is pushed over twice the same way. */ firm = 0;
  /** Seconds in which his guard is flung wide and cannot be brought back. */ wide = 0;
  /** This blow has everything behind it: a guard slows it, no more. */ heavy = false;
  /** How long he has been running, and since when his last guard dropped. */ ran = 0; private eased = 9;
  /** The blade ends one cut where the opposite one begins; for a moment the next comes quicker. */ private flowT = 0; private flowX = 0;
  /** A press that came a moment too soon is remembered for as long as this. */ private early: { do: 'attack' | 'thrust' | 'kick' | 'shove' | 'grab' | 'dodge' | 'finish' | 'swap' | 'hurl'; t: number } | null = null; private was = { attack: false, thrust: false };
  /** The man himself, not his armour: what he is known for. */ style: Style = {};
  /** How well the current guard covers the incoming blow, 0..1. */
  cover = 0;
  kickDone = false;
  yielded = false;
  /** Practice switches. Blows still land and push, but `safe` takes no wounds and never falls, */
  safe = false;
  /** `steady` is not even staggered, `tireless` never loses breath, `atEase` lowers the weapon out of the way. */
  steady = false; tireless = false; atEase = false;
  /** Not here to fight: what he is doing instead, and how far he has got into doing it. */
  mien: { act: Mien; k: number; at: [Vector3, Vector3] } | null = null;
  as(act: Mien) { if (this.mien) { if (this.mien.act !== act) { this.mien.act = act; this.mien.k = 0; } } else this.mien = { act, k: 0, at: [new Vector3(0.26, 0.84, -0.03), new Vector3(-0.26, 0.84, -0.03)] }; }
  /** Where a hand is while he stands about, talks, gives, warms himself or bows. `s` 1 is the right one. */
  private lounge(s: number, out: Vector3, dt: number) {
    const m = this.mien!, lead = s === this.hand, t = this.time, to = tmpB, v = this.rig.parts.pelvis.v, sp = Math.min(1, Math.hypot(v.x, v.z) / 1.3), st = this.feet[0].pos, sr = this.feet[1].pos, sw = clamp(((st.x - sr.x) * -Math.sin(this.heading) + (st.z - sr.z) * -Math.cos(this.heading)) * 1.1, -0.6, 0.6);
    to.set(s * 0.255, 0.85 + 0.02 * sp, -0.05 - 0.34 * sw * sp * (s > 0 ? 1 : -1));
    if (sp < 0.4) {
      if (m.act === 'talk') { if (lead) to.set(s * (0.21 + 0.05 * Math.sin(t * 1.3)), 1.14 + 0.07 * Math.sin(t * 2.3) * Math.sin(t * 0.7), -0.36 - 0.05 * Math.sin(t * 1.9)); else to.set(s * 0.1, 1.03, -0.2); }
      else if (m.act === 'offer') to.set(s * 0.085, 1.17, -0.44);
      else if (m.act === 'fold') to.set(s * 0.045, 0.99 + (lead ? 0.035 : 0), -0.215);
      else if (m.act === 'belt') to.set(s * 0.15, 1.03, -0.17);
      else if (m.act === 'squat') to.set(s * 0.17, lead ? 1.06 + 0.02 * Math.sin(t * 1.7) : 0.92, lead ? -0.42 : -0.3);
      else if (m.act === 'sit') to.set(s * (lead && m.k > 0.5 ? 0.2 : 0.18), 0.99 + (lead ? 0.05 * Math.max(0, Math.sin(t * 0.5)) : 0), -0.36);
      else if (m.act === 'bow') to.set(lead ? s * -0.04 : s * 0.25, lead ? 1.24 : 0.86, lead ? -0.19 : -0.06);
      else if (m.act === 'kneel') to.set(s * 0.13, 0.86, -0.27);
      else if (m.act === 'clap') to.set(s * (0.05 + 0.13 * Math.abs(Math.sin(t * 7.5))), 1.24, -0.34);
      else if (m.act === 'cheer') to.set(s * (0.3 + 0.04 * Math.sin(t * 3)), (lead ? 1.86 : 1.72) + 0.13 * Math.sin(t * 7 + (lead ? 0 : 1.3)), -0.16);
    }
    const a = m.at[s > 0 ? 0 : 1]; a.lerp(to, 1 - Math.exp((m.act === 'clap' || m.act === 'cheer' ? -22 : -5) * dt)); out.copy(a);
  }
  readonly tipVel = new Vector3();
  peakTip = 0;
  readonly feet: [Foot, Foot];
  private flinch: Flinch | null = null; /** Weight carried off the middle, over one foot or the other. */ private shift = new Vector3(); private shiftV = new Vector3();
  /** Seconds of going down on the knees before the rest follows, and out of how many. */ private sinkT = 0; private sinkOf = 1; /** Getting up: how far along, 0 to 1, and whether from his back. */ private rise = -1; private supine = false;
  /** The way the last blow was going, for falling the same way. */ private shoved = new Vector3(); private shovedT = 9; private shovedK = 0;
  get stance() { const w = this.weapon?.def; return STANCES[this.style.manner && this.auto ? this.style.manner : w && !w.canThrust ? 'heft' : 'plain'] ?? STANCES.plain; }
  /** A blow arrives: `dir` is the way it was going, `k` how much of it the body feels, 0 to 1.2. */
  feel(part: PartName, dir: { x: number; y: number; z: number }, k: number) {
    if (k < 0.05) return; const l = Math.hypot(dir.x, dir.z) || 1, x = dir.x / l, z = dir.z / l; if (k > this.shovedK || this.shovedT > 0.35) { this.shoved.set(x, 0, z); this.shovedT = 0; this.shovedK = k; }
    this.lastPart = part; if (this.steady || (this.flinch && this.flinch.t < 0.2 && this.flinch.k > k)) return; const c = Math.cos(this.heading), sn = Math.sin(this.heading); this.flinch = { part, x: x * c - z * sn, z: x * sn + z * c, k: Math.min(1.2, k), t: 0, dur: 0.3 + 0.55 * Math.min(1, k) + 0.75 * smooth(0.65, 1.1, k) };
    if (k > 0.3 && !this.mount && this.support > 0.3) this.rock(part, x, z, Math.min(1.1, k) - 0.15);
  }
  /** The blow itself moves him, before any muscle answers: the body folds round it, the head whips after, a struck leg is swept back. (x, z) is the way it was going. */
  private rock(part: PartName, x: number, z: number, k: number) {
    const p = this.rig.parts, along = (n: PartName, v: number, w: number) => { if (!this.rig.has(n)) return; const r = p[n]; r.readVel(); r.v.x += x * v * k; r.v.z += z * v * k; r.w.x += z * w * k; r.w.z -= x * w * k; r.writeVel(); };
    if (part === 'head') { along('head', 0.9, 9); along('chest', 0.9, 3.2); along('pelvis', 0.3, 0); }
    else if (part === 'chest') { along('chest', 1.0, -3.4); along('pelvis', 1.5, 1.5); along('head', 0.5, -6.5); }
    else if (part === 'pelvis') { along('pelvis', 1.9, 2); along('chest', 0.5, -5); along('head', 0.3, -6.5); }
    else if (/thigh|shin|foot/.test(part)) { const s = part.endsWith('R') ? 'R' : 'L'; along(('thigh' + s) as PartName, 1.6, -3); along(('shin' + s) as PartName, 2.2, 2); along('chest', 0.2, -3); }
    else { along(part, 1.8, 3); along('chest', 0.7, 1.4); }
  }
  /** His own lance meeting something: it drives him back against the cantle and checks the horse. */
  jar() { const h = this.mount; if (!h || this.through()) return; this.feel('chest', { x: Math.sin(h.heading), y: 0, z: Math.cos(h.heading) }, 0.8); h.speed *= 0.8; h.toss = Math.max(h.toss, 0.5); }
  private urge = [0, 0];
  /** 1 with an enemy in reach of a step or two, sinking to 0 when there is none: a man out of danger stands up straight. */ private taut = 0;
  /** Running, the feet keep time instead of stepping when they must: how far along the pair of strides, or -1. */ private pacing = -1;
  /** Which foot is in front, the right (1) or the left (-1). */ private fore = 1;
  /** How this one stands, apart from what he was taught: deep or tall, long or short, broad or narrow, and which foot he favours at rest. Fixed for the man, -1 to 1. */ private readonly own: { deep: number; long: number; broad: number; fav: 1 | -1; slow: number };
  /** Which leg carries him while he waits, 1 the right, -1 the left, sliding between; the other knee goes slack. */ private rests = 0;
  /** Both fists on the haft, 0 to 1. */ private both = 0; /** Seconds since he finished a man: he looks at what he has done, shakes the blade clean, breathes, and looks up. */ private after = 9;
  /** Seconds since the legs went, and the way he folds as he goes: knees, hips, back, sideways. */ private limpT = 9; private bend = { kr: 0, kl: 0, hr: 0, hl: 0, back: 0, side: 0 };
  /** Beaten to his knees by the man about to end him. */ private humbled = 0;
  /** Pain that stays: how far he stoops over his belly or ribs, and how badly each leg carries him. */ private stoop = 0;
  private breath = 0;
  time = 0; /** How long he has stood there doing nothing whatever. */ idle = 0;
  readonly load: number;

  constructor(ctx: PhysCtx, readonly id: number, readonly name: string, x: number, z: number, yaw: number, private emit: (e: SimEvent) => void, pieces: string[] = [], team = id) {
    this.armour = new Armour(pieces); this.team = team; this.load = Math.min(1, this.armour.weight / 30);
    this.rig = new Rig(ctx, id + 1, x, z, yaw, pieces);
    this.heading = yaw; { const q = (k: number) => { const v = Math.sin((id + 1) * k) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }; this.own = { deep: q(12.9898), long: q(78.233), broad: q(39.425), fav: q(93.989) > 0 ? 1 : -1, slow: q(26.651) }; }
    this.intent = idleIntent(yaw);
    const mk = (n: PartName): Foot => {
      const p = this.rig.parts[n].p.clone(); p.y = 0;
      return { sole: { p: new Vector3(), q: new Quaternion(), knee: new Vector3(0, 0, -1), on: false }, pos: p, from: p.clone(), to: p.clone(), t: 1, dur: 0.2, yaw, fromYaw: yaw, toYaw: yaw };
    };
    this.feet = [mk('footR'), mk('footL')];
  }

  get alive() { return this.phase !== 'dead'; }
  /** How much of that shows: nothing while another enemy is near or his hands are busy. */ private get gloat() { return this.after < 3.4 && (this.phase === 'ready' || this.phase === 'recover') && !this.guarding && !this.mount ? 1 - smooth(0.2, 0.7, this.foe?.able ? this.taut : 0) : 0; }
  /** A mace or an axe with no shield beside it, on foot, and two sound arms: struck with both hands. */
  get twoHanded() { const d = this.weapon?.def; return !!d && !d.canThrust && !d.bow && !d.shield && d.length > 0.6 && !this.shield && !this.mount && !this.holding && this.canHold(-this.side) && this.armDamage(-this.side) < 0.6 && this.rise < 0 && this.sinkT <= 0 && this.air <= 0; }
  get able() { return this.phase !== 'dead' && this.phase !== 'yield' && this.phase !== 'down'; }
  get pos() { return this.rig.parts.pelvis.p; }
  /** He is not the man who began this fight. */ turned = false;
  change() { const t = this.style.turn; if (!t || this.turned) return; this.turned = true; this.style = { manner: t.manner, arts: t.arts }; if (t.shed) this.shed(); if (t.draw && this.spare.length && this.phase === 'ready') { this.setPhase('swap'); this.kickDone = false; } this.stamina = Math.max(this.stamina, 0.75); this.emit({ type: 'turn', who: this.id, say: t.say }); }
  tell(art: Art) { this.emit({ type: 'art', who: this.id, art }); }
  get blood() { return this.vit.blood; }
  /** How near a man is to the end of his strength: blood, shock, breath and the worst of his wounds. */
  get worn() { let worst = 0; for (const p of PART_NAMES) worst = Math.max(worst, this.wounds[p]); return Math.max(0, 1 - this.blood) * 1.1 + this.vit.shock * 0.6 + Math.max(0, 0.3 - this.stamina) * 0.8 + Math.min(1, worst) * 0.5 + (this.lameLegs ? 0.4 : 0) + (1 - Math.min(1, this.grit)) * 0.55; }
  /** What still stands between him and the end, 1 to 0. At nothing, the next time he reels he can be finished. */
  get stands() { return this.alive ? Math.max(0, 1 - Math.max((1 - this.blood) / 0.45, this.vit.shock / 0.6, this.worn / 0.8)) : 0; }
  /** On the ground, on his knees, or reeling: open to being ended. */
  get helpless() { return this.alive && (this.phase === 'down' || this.phase === 'yield' || this.dying); }
  get weaponFore(): PartName { return this.side > 0 ? 'foreArmR' : 'foreArmL'; }
  get weaponUpper(): PartName { return this.side > 0 ? 'upperArmR' : 'upperArmL'; }
  armDamage(side = this.side) {
    return side > 0 ? Math.max(this.wounds.upperArmR, this.wounds.foreArmR) : Math.max(this.wounds.upperArmL, this.wounds.foreArmL);
  }
  legDamage(right: boolean) {
    const w = this.wounds;
    return right ? Math.max(w.thighR, w.shinR, w.footR) : Math.max(w.thighL, w.shinL, w.footL);
  }
  get lameLegs() { return (this.legDamage(true) >= 1 ? 1 : 0) + (this.legDamage(false) >= 1 ? 1 : 0); }
  canHold(side = this.side) { return this.rig.hasHand(side > 0) && this.armDamage(side) < 1; }
  /** Overall muscle available to the weapon arm. */
  get strength() {
    return (0.55 + 0.45 * smooth(0, 0.45, this.stamina)) * (1 - 0.55 * Math.min(1, this.armDamage())) * (0.6 + 0.4 * smooth(0.25, 0.7, this.blood)) * (1 - 0.25 * Math.min(1, this.vit.shock));
  }

  arm(w: Weapon) {
    if (w.hand) w.release(); // shake off a severed hand
    w.free(); const bow = !!w.def.bow; this.side = bow ? -this.hand : this.canHold(this.hand) ? this.hand : -this.hand;
    if (bow && this.shield) { this.slung = this.shield.def.id; const s = this.shield; this.shield = null; this.stow(s); }
    const fore = this.rig.parts[this.weaponFore];
    const grip = handOf(fore);
    // Lay the weapon in the hand pointing forward and up.
    const q = new Quaternion();
    const y = new Vector3(0, 0.75, -0.66).normalize().applyQuaternion(yawQuat(this.heading));
    const x = new Vector3(0, 0.66, 0.75).normalize().applyQuaternion(yawQuat(this.heading)).negate();
    basis(x, y, q);
    w.place(grip, q, fore.v);
    w.attach(this.id, this.rig.group, fore);
    this.weapon = w;
    if (!bow && this.slung && this.canHold(-this.side)) { const s = this.forge(this.slung); this.slung = null; if (s) this.bear(s); }
  }
  /** Strap a shield to the off hand. */
  /** How many he has finished: with nothing held he does not do the same thing twice. */ done = 0;
  bear(w: Weapon) {
    w.free(); const fore = this.rig.parts[this.side > 0 ? 'foreArmL' : 'foreArmR']; w.place(handOf(fore), yawQuat(this.heading), fore.v); w.attach(this.id, this.rig.group, fore); this.shield = w;
  }
  /** He never had one. */ scrap() { const w = this.weapon; if (!w) return; w.release(); this.weapon = null; this.stow(w); }
  shed() { if (this.shield) { this.shield.release(); this.shield = null; } }
  drop() {
    if (!this.weapon) return;
    const w = this.weapon; w.release(); this.weapon = null; w.readVel(); w.w.add(tmp1.set(((this.id * 7) % 5) - 2, 0.6, ((this.id * 3) % 5) - 1.6)); w.w.x += this.id % 2 ? 2.6 : -2.2; w.v.x += ((this.id * 11) % 3 - 1) * 0.6; w.writeVel();
    this.emit({ type: 'drop', who: this.id });
    if (this.phase === 'windup' || this.phase === 'release') this.setPhase('stunned');
  }

  setPhase(p: Phase) {
    if (this.phase === 'finish' && p !== 'finish') { if (this.fin) { this.fin.foe.pinned = 0; if (!this.fin.foe.alive || this.fin.foe.dying) this.after = 0; } this.fin = null; }
    this.phase = p; this.phaseT = 0; if (p !== 'ready' && p !== 'recover') this.guarding = false; if (p !== 'windup') this.pull = 0;
  }

  stun(t: number) {
    if (!this.able || this.steady || this.pinned > 0) return; t /= Math.sqrt(this.gifts.poise); this.heavy = false;
    if (this.phase === 'stunned') { this.recoverDur = Math.max(this.recoverDur - this.phaseT, t); this.phaseT = 0; return; }
    this.setPhase('stunned'); this.recoverDur = t;
  }
  /** Knock the fighter's poise. Below zero, they go down. */
  shake(amount: number) {
    if (this.steady || this.pinned > 0) return; if (this.mount) amount *= 0.6;
    this.balance -= (amount / this.gifts.poise) * (this.air > 0 ? 1.6 : 1) * (1 - 0.25 * this.crouch) * (1 - 0.15 * this.load);
    if (this.safe) { this.balance = Math.max(0.15, this.balance); return; }
    if (this.balance < 0.1 && this.mount && !this.auto && this.reeled > 7.6) this.balance = 0.1; /* and the second lance, a moment after the first, finds him already lying on the mane */ if (this.balance < 0 && this.able) { if (this.mount && this.reeled <= 0 && (this.balance > -1 || !this.auto) && this.blood > 0.35) { this.reeled = 9; this.balance = 0.32; this.stun(0.55); this.emit({ type: 'reel', who: this.id }); } else this.fall(); }
  }
  /** A rider who has been all but knocked out of the saddle holds on by the mane, once. */ reeled = 0;
  fall() {
    if (!this.able) return; if (this.mount) this.unhorse(true);
    this.letGo(); this.air = 0;
    this.setPhase('down'); this.downT = 0; this.balance = 0.35; this.sinkT = 0; this.rise = -1;
    this.rig.setLimp(true); this.topple();
    this.emit({ type: 'fall', who: this.id, dead: false });
  }
  /** The legs stop holding: knees give first, so nobody dies standing up. */
  private buckle(k = 0) {
    const n = ((this.id * 5 + Math.floor(this.time * 13)) % 7) / 6, m = ((this.id * 3 + Math.floor(this.time * 29)) % 5) / 4, one = n > 0.5 ? 1 : -1; this.limpT = 0;
    // One knee always goes before the other, and the back follows the lower one.
    this.bend = { kr: 1.9 + 0.5 * n - (one > 0 ? 0 : 0.7), kl: 1.9 + 0.5 * m - (one > 0 ? 0.7 : 0), hr: 0.9 + 0.5 * m, hl: 1.0 + 0.5 * n, back: (0.75 + 0.35 * m) * (1 - 0.6 * k), side: one * (0.25 + 0.35 * n) };
  }
  /** Nobody falls the same way twice. A great blow throws him the way it was going; loss of blood, or a slow wound, lets him down by way of his knees. */
  private kneels(cause: string) {
    if (this.shovedT < 0.3 && this.shovedK > 0.75) return false; if (/skull|spine|neck|trampled|two|head|fell/.test(cause) || this.lameLegs || this.phase === 'finish') return false; this.sinkOf = this.sinkT = 0.75 + 0.55 * ((this.id * 7 + Math.floor(this.time * 10)) % 5) / 4; return true;
  }
  /** Go down with the blow, not just under it: the upper body is thrown, and the legs fold instead of toppling like a post. */
  private topple() {
    const k = this.shovedT < 0.5 ? Math.min(1, this.shovedK) : 0, d = this.shoved; this.buckle(k); if (k < 0.1) return;
    const back = -(d.x * -Math.sin(this.heading) + d.z * -Math.cos(this.heading)) > 0.4, ax = tmp6.set(d.z, 0, -d.x), p = this.rig.parts;
    for (const r of this.rig.main) { r.readVel(); const h = clamp((r.p.y - 0.75) / 0.7, 0, 1.15); r.v.addScaledVector(d, k * 1.9 * h); if (h > 0.2) r.w.addScaledVector(ax, k * 2.4 * h); r.writeVel(); }
    if (back) { const b = this.bend; b.kr *= 0.5; b.kl *= 0.62; b.back = -0.15; b.hr += 0.2; const right = tmp5.set(1, 0, 0).applyQuaternion(yawQuat(this.heading, qa)); for (const [n, a] of [['thighR', 3], ['thighL', 1.8]] as [PartName, number][]) { const r = p[n]; r.readVel(); r.w.addScaledVector(right, a * k); r.writeVel(); } }
  }
  /** The first second of a fall. Muscles let go one after another, so the body folds at every joint on its way down and does not come to rest propped up. */
  private crumple(dt: number) {
    this.limpT += dt; const t = this.limpT, p = this.rig.parts, pel = p.pelvis, b = this.bend; if (t > 3) return; const g = 1 - smooth(0.3, 0.85, t);
    if (g > 0) {
      const leg = (th: PartName, sh: PartName, h: number, k: number) => { if (!this.rig.has(th)) return; const q = qc.copy(pel.q).multiply(qa.setFromAxisAngle(X, h)); drive(p[th], q, 9, 0.2, 110 * g * dt, 0); if (this.rig.has(sh)) drive(p[sh], qb.copy(p[th].q).multiply(qa.setFromAxisAngle(X, -k)), 11, 0.25, 160 * g * dt, 0); };
      leg('thighR', 'shinR', b.hr, b.kr); leg('thighL', 'shinL', b.hl, b.kl);
      drive(p.chest, qc.copy(pel.q).multiply(qa.setFromAxisAngle(X, -b.back)).multiply(qb.setFromAxisAngle(Z, b.side)), 5, 0.15, 60 * g * dt, 0);
      if (this.rig.has('head')) drive(p.head, qc.copy(p.chest.q).multiply(qa.setFromAxisAngle(X, -0.7)).multiply(qb.setFromAxisAngle(Z, b.side * 0.8)), 6, 0.12, 60 * g * dt, 0);
    }
    // Nobody lies with his backside in the air: he rolls off his knees.
    if (t > 0.45 && this.rig.has('pelvis') && pel.p.y > 0.25 && p.chest.p.y < 0.42) {
      // Over the side his weight already hangs to.
      tmp1.set(1, 0, 0).applyQuaternion(this.frameQ); const off = pel.p.x - (p.shinR.p.x + p.shinL.p.x) / 2, of2 = pel.p.z - (p.shinR.p.z + p.shinL.p.z) / 2, w = off * tmp1.x + of2 * tmp1.z; tmp1.multiplyScalar(Math.abs(w) > 0.015 ? Math.sign(w) : Math.sign(b.side) || 1);
      for (const n of ['pelvis', 'thighR', 'thighL', 'chest'] as const) if (this.rig.has(n)) { p[n].v.addScaledVector(tmp1, (n === 'chest' ? 4 : 13) * dt); p[n].w.addScaledVector(tmp2.set(tmp1.z, 0, -tmp1.x), 12 * dt); }
    }
  }
  /** `standing` keeps the body on its feet for a moment, as when the head is suddenly gone. */
  die(cause: string, standing = false) {
    if (!this.alive || this.warded(cause)) return;
    const up = this.phase !== 'down' && this.support > 0.5; if (this.mount) this.unhorse(true);
    this.cause = cause; this.letGo();
    this.setPhase('dead'); this.air = 0;
    if (standing && up) this.fade = 0.55; else if (up && this.kneels(cause)) { this.drop(); this.shed(); }
    else { this.drop(); this.shed(); this.rig.setLimp(true); if (up) this.topple(); this.emit({ type: 'fall', who: this.id, dead: true }); }
    this.emit({ type: 'death', who: this.id, cause });
  }
  private feinted() { this.emit({ type: 'feint', who: this.id }); this.feintT = 0.7; if (this.sly) this.eyesT = 0.9; const o = this.foe; if (o && Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 2.6) this.profit('feint', o, this.sees(o)); }
  /** What another man is doing just now, and what part of him this is about. */
  sees(o: Fighter, part = ''): State[] {
    const s: State[] = []; if (/^(thigh|shin|foot)/.test(part)) s.push('leg'); if (/Arm/.test(part)) s.push('arm'); if (part === 'head') s.push('head'); if (o.phase === 'windup' || o.phase === 'release') s.push('striking'); if (o.phase === 'recover') s.push('spent'); if (o.ran > 0.2) s.push('running'); if (o.guarding) s.push('guarding'); if (o.mount) s.push('rider'); if (this.holding === o) s.push('held'); return s;
  }
  /** Mortally hurt: down, and out of the fight, but not yet dead. */
  /** Some men will not die when they should. Nothing helps against losing the head. */
  /** Time left in which a second blow cannot undo the luck of the first. */
  private graceT = 0;
  private warded(cause: string) {
    if (this.graceT > 0 && this.rig.has('head')) { this.vit.heart = this.vit.brain = this.vit.windpipe = this.vit.spine = 1; return true; }
    const lucky = this.gifts.ward <= 0 && this.gifts.luck > 0 && !cause.startsWith('drowned in his');
    if ((this.gifts.ward <= 0 && !lucky) || this.dying || cause === 'beheaded' || cause === 'cut in two' || !this.rig.has('head') || !this.rig.has('pelvis')) return false;
    if (lucky) this.gifts.luck--; else this.gifts.ward--; const v = this.vit, w = this.wounds; v.heart = v.brain = v.windpipe = v.air = v.spine = 1; v.lungs = v.lungs.map((l) => Math.max(l, 0.6)); v.shock = 0.2; v.litres = Math.max(v.litres, FULL * 0.8); for (const l of v.leaks) l.rate *= 0.1;
    for (const p of ['head', 'chest', 'pelvis'] as const) w[p] = Math.min(w[p], 0.6); this.stamina = 1; this.balance = 1; this.emit({ type: 'ward', who: this.id, cause, lucky });
    if (lucky) { this.stun(0.55); this.graceT = 1.3; } else this.blaze(); return true;
  }
  collapse(cause: string) {
    if (!this.alive || this.dying || this.warded(cause)) return;
    const up = this.phase !== 'down'; if (this.mount) this.unhorse(true); this.dying = true; this.cause = cause; this.letGo(); this.drop(); this.shed(); this.air = 0;
    this.setPhase('down'); this.downT = 0; const kneel = up && this.kneels(cause); if (!kneel) { this.rig.setLimp(true); if (up) this.topple(); this.emit({ type: 'fall', who: this.id, dead: false }); } this.emit({ type: 'collapse', who: this.id, cause });
  }
  letGo() {
    if (this.holding) { this.holding.heldBy = null; this.emit({ type: 'grab', who: this.id, foe: this.holding.id, on: false }); this.holding = null; }
    if (this.heldBy) this.heldBy.letGo();
  }
  giveUp() {
    if (!this.able) return; if (this.mount) this.unhorse(false);
    this.letGo(); this.drop(); this.shed(); this.yielded = true; this.setPhase('yield');
    this.emit({ type: 'yield', who: this.id });
  }

  // ---------------------------------------------------------------- decisions
  private startWindup(thrust: boolean) {
    const i = this.intent;
    this.thrust = thrust && !!this.weapon?.def.canThrust;
    this.setDir(i.dirX, i.dirY);
    const flows = this.flowT > 0 && !this.thrust && i.dirX * this.flowX < -0.1;
    this.windupScale = (this.riposteT > 0 ? this.sharpen : flows ? 0.76 - 0.07 * this.way('sohrab') : 1) * (i.quick ?? 1); this.heavy = !!i.heavy; this.flowT = 0; if (flows && this.duo('sohrab', 'rakhsh')) { this.stamina = Math.min(1, this.stamina + 0.07); this.gave('sohrab+rakhsh'); }
    this.begin(flows); this.answering = this.riposteT > 0; this.riposteT = 0; this.charge = 0;
    this.setPhase('windup'); this.swingId++; if (this.weapon?.def.couch) this.struck.clear();
  }
  private setDir(x: number, y: number) {
    const l = Math.hypot(x, y); if (l < 0.01) return;
    this.dir.x = x / l; this.dir.y = y / l;
  }
  get windupTime() {
    if (this.weapon?.def.bow) return this.weapon.def.bow.draw / Math.sqrt(this.strength) / this.gifts.quick;
    const inertia = this.weapon ? this.weapon.stats.swingInertia : 0.3;
    /* However quick a foe is, his blow can be seen coming. */ return Math.max(this.auto ? 0.31 : 0, TUNE.windup * this.windupScale * (this.shield ? 1 + 0.045 * Math.max(0, this.shield.def.shield!.r - 0.29) / 0.05 : 1) /* big boards get in the way of your own arm */ * (0.78 + 0.62 * inertia) / Math.sqrt(this.strength) / this.gifts.quick);
  }

  /** Strips of clean linen, and how far along he is with binding a wound. */ linen = 0; binding = 0;
  get bleeding() { return this.vit.flow > 0.0035; }
  private bind(dt: number): boolean {
    const ok = this.intent.tend && this.linen > 0 && this.able && this.air === 0 && !this.mount && !this.heldBy && !this.holding && this.phase === 'ready' && (this.bleeding || this.vit.shock > 0.45); if (!ok) { this.binding = Math.max(0, this.binding - dt * 2); return false; }
    this.binding += dt / 2.4; if (this.binding >= 1) { this.binding = 0; this.linen--; const l = [...this.vit.leaks].sort((a, b) => b.rate - a.rate); l.forEach((q, i) => (q.rate *= i < 2 ? 0.08 : 0.4)); this.vit.shock = Math.max(0, this.vit.shock - 0.3); this.emit({ type: 'bound', who: this.id }); } return true;
  }

  think(dt: number, loose: Weapon[]) {
    if (this.field.drop) this.plunge();
    if (this.pinned > 0) { this.pinned -= dt; this.struggle(dt); } else { this.slayer = null; if (!this.heldBy) this.tug = 0; }
    this.remember(dt); const i = this.pinned > 0 ? Object.assign(HELD, { yaw: this.heading, pitch: 0 }) : this.mount ? Object.assign(SEAT, this.intent, { kick: false, shove: false, grab: false, dodge: false, jump: false, crouch: false, finish: false, run: false, pickup: !this.weapon && this.spare.length > 0 }) : this.intent;
    if (this.bind(dt)) Object.assign(i, { moveX: i.moveX * 0.15, moveZ: i.moveZ * 0.15, attack: false, thrust: false, guard: false, crouch: true, run: false, kick: false, shove: false, grab: false, hurl: false });
    { const o = this.intent; this.idle = o.guard || o.attack || o.thrust || o.dodge || o.kick || o.shove || o.grab || o.finish || o.tend || o.pickup || o.hurl || Math.hypot(o.moveX, o.moveZ) > 0.25 || this.mount || this.fin || this.pinned > 0 || this.phase === 'down' || this.phase === 'stunned' || this.heldBy ? 0 : this.idle + dt; }
    this.time += dt; this.after += dt; this.phaseT += dt * (this.fin?.slow && this.fin.step === 0 ? 0.42 : 1);
    this.fedT = Math.max(0, this.fedT - dt); this.dawnT = Math.max(0, this.dawnT - dt); this.riposteT = Math.max(0, this.riposteT - dt); this.feintT = Math.max(0, this.feintT - dt); this.slipT = Math.max(0, this.slipT - dt); this.hitT = Math.max(0, this.hitT - dt); this.stopT = Math.max(0, this.stopT - dt); this.tideT = Math.max(0, this.tideT - dt); this.millT = Math.max(0, this.millT - dt); this.hookT = Math.max(0, this.hookT - dt); this.offT = Math.max(0, this.offT - dt); this.poleT = Math.max(0, this.poleT - dt); this.eyesT = Math.max(0, this.eyesT - dt); this.browT = Math.max(0, this.browT - dt); this.vaultT = Math.max(0, this.vaultT - dt); this.graceT = Math.max(0, this.graceT - dt); this.firm = Math.max(0, this.firm - dt); this.wide = Math.max(0, this.wide - dt); this.flowT = Math.max(0, this.flowT - dt); this.eased += dt; this.ran = i.run && i.moveZ > 0.5 && Math.hypot(this.rig.parts.pelvis.v.x, this.rig.parts.pelvis.v.z) > 2.4 ? this.ran + dt : 0;
    this.burn(dt); if (this.tossing >= 0) { this.tossing += dt; if (this.tossing > 0.5) this.tossing = -1; } else if (i.pot && this.pots > 0 && this.able && !this.mount?.dead && ['ready', 'recover'].includes(this.phase) && this.canHold(-this.side)) { this.pots--; this.tossing = 0; }
    this.dodgeCd = Math.max(0, this.dodgeCd - dt); this.jumpCd = Math.max(0, this.jumpCd - dt); this.landT = Math.max(0, this.landT - dt);
    this.breath += dt * (1.6 + 5 * (1 - this.stamina));

    if (this.tireless) this.stamina = 1;
    if (this.alive && !this.safe) {
      const c = this.vit.step(dt, this.phase === 'release' || i.run ? 1 : 0.3);
      if (c) this.die(c); else if (this.able && this.vit.wits < 0.12) this.collapse(this.vit.air < 0.2 ? 'could not breathe' : 'fainted from loss of blood');
    }
    const resting = this.phase === 'ready' && !this.guarding && !this.holding && !this.heldBy, lungs = (this.vit.lungs[0] + this.vit.lungs[1]) / 2;
    const cap = 0.35 + 0.65 * smooth(0, 0.8, this.blood) - 0.15 * Math.min(1, this.wounds.chest) - 0.3 * (1 - lungs);
    if (this.stamina < cap) this.stamina = Math.min(cap, this.stamina + dt * (resting ? 0.13 : this.guarding ? 0.03 : 0.02) * (1.1 - 0.35 * this.load) * this.gifts.breath);
    const rested = this.stamina;
    this.balance = Math.min(1, this.balance + dt * (this.phase === 'stunned' ? 0.12 : 0.3));
    const low = i.crouch && this.able && this.phase !== 'kick' ? 1 : 0;
    this.crouch += clamp(low - this.crouch, -5 * dt, 5 * dt);
    this.leanX += clamp(clamp(i.leanX, -1, 1) - this.leanX, -7 * dt, 7 * dt); this.leanZ += clamp(clamp(i.leanZ, -1, 1) - this.leanZ, -7 * dt, 7 * dt);

    if (!this.able) { this.guarding = false; this.stand(dt); return; }
    if (i.yield) { this.giveUp(); return; }

    // Turning. A committed swing turns slower, but the turn you do make goes into the blow.
    const maxRate = this.air > 0 ? 2 : this.phase === 'release' ? 3.6 : this.phase === 'stunned' ? 1.5 : this.phase === 'windup' ? 4.5 : 7;
    const lame = this.lameLegs ? 0.5 : 1;
    const yaw = this.fin ? Math.atan2(-(this.fin.foe.rig.parts.chest.p.x - this.pos.x), -(this.fin.foe.rig.parts.chest.p.z - this.pos.z)) : this.pinned > 0 && this.slayer?.fin?.kind === 'back' ? this.heading : i.yaw;
    const want = clamp(wrap(yaw - this.heading) * 14, -maxRate * lame, maxRate * lame);
    this.yawRate += clamp(want - this.yawRate, -60 * dt, 60 * dt);
    this.heading += this.yawRate * dt; if (this.mount) this.hold(dt);
    this.pitch += clamp(clamp(i.pitch, this.mount ? -1.15 : -0.8, 0.5) - this.pitch, -3 * dt, 3 * dt);

    const canGuard = this.phase === 'ready' || (this.phase === 'recover' && this.phaseT > this.recoverDur * 0.45);
    if (i.guard && canGuard && this.wide <= 0 && this.weapon && !this.weapon.def.bow) {
      // Flapping the guard up and down does not make every parry a perfect one.
      if (!this.guarding) { this.guarding = true; this.guardT = this.eased < 0.4 ? 0.23 : 0; if (this.phase === 'recover') this.setPhase('ready'); this.guarding = true; }
      this.guardT += dt;
    } else if (this.guarding) { this.guarding = false; this.eased = 0; }
    const g = Math.min(1, dt * 16);
    this.gx += (clamp(i.guardX, -1, 1) - this.gx) * g; this.gy += (clamp(i.guardY, -1, 1) - this.gy) * g;

    const free = this.air <= 0 && !this.heldBy;
    if (i.dodge && free && this.dodgeCd <= 0 && !this.lameLegs && (this.phase === 'ready' || this.phase === 'recover') && this.stamina > 0.05) {
      this.dodgeT = 0.2; this.dodgeCd = 0.75; this.stamina -= 0.1 + 0.04 * this.load; this.letGo(); this.slipT = this.pair('hand_step', 'hand_back') ? 0.8 : 0.55; this.profit('dodge', null); let round = this.slipT > 0.7 && !!this.foe && /windup|release|recover/.test(this.foe.phase);
      if (this.riposteT > 0 && this.pair('sword_slide', 'sword_slip')) { this.riposteT = 1.2; this.slipT = 1; round = true; this.gave('sword_slide+sword_slip'); }
      const mx = i.moveX, mz = i.moveZ || (i.moveX ? 0 : -1);
      this.dodgeDir.set(mx, 0, -mz).normalize().applyQuaternion(yawQuat(this.heading)); if (round && mx && this.foe) this.flank(this.foe);
    }
    if (i.jump && free && this.jumpCd <= 0 && !this.lameLegs && this.support > 0.9 && this.stamina > 0.08 && (this.phase === 'ready' || this.phase === 'windup' || this.phase === 'recover')) {
      this.leap = true; this.jumpCd = 0.9; this.stamina -= 0.1 + 0.06 * this.load; this.letGo();
    }

    switch (this.phase) {
      case 'ready':
        if (i.finish && this.prey && free) { this.end(this.prey.foe, this.prey.kind); this.done++; }
        else if (this.holding && (i.attack || i.thrust)) { this.setPhase('punch'); this.kickDone = false; this.stamina -= 0.05; }
        else if (this.bereft && !this.mount && this.spare.length && (this.weapon || this.canHold())) { this.bereft = false; this.setPhase(this.weapon ? 'swap' : 'pickup'); this.kickDone = false; }
        else if (this.weapon && i.swap && this.spare.length) { this.setPhase('swap'); this.kickDone = false; }
        else if (this.weapon?.def.bow && (i.attack || i.thrust)) { if (this.quiver > 0 && this.canHold(this.hand) && this.canHold(-this.hand)) { this.startWindup(false); this.emit({ type: 'draw', who: this.id }); } }
        else if (this.weapon && i.hurl) { this.setPhase('throw'); this.stamina -= 0.08; }
        else if (this.weapon && (i.attack || i.thrust)) this.startWindup(i.thrust);
        else if (!this.weapon && (i.attack || i.thrust) && this.canHold()) { this.setPhase('punch'); this.kickDone = false; this.stamina -= 0.05; }
        else if (i.kick && !this.lameLegs && this.air <= 0) { this.setPhase('kick'); this.kickDone = false; this.stamina -= 0.07; }
        else if (i.shove) { this.tackle = this.ran > 0.32; this.setPhase('shove'); this.kickDone = false; this.stamina -= this.tackle ? 0.17 : 0.08; }
        else if (i.grab && free && !this.holding) { this.setPhase('grab'); this.kickDone = false; this.stamina -= 0.05; }
        else if (i.pickup && !this.weapon && ((this.spare.length && this.canHold()) || this.nearest(loose))) this.setPhase('pickup');
        break;
      case 'windup': {
        const held = i.thrust || i.attack;
        if (held) {
          // You can change your mind between cut and thrust while the blow is still gathering.
          if (i.thrust !== this.thrust && this.weapon?.def.canThrust) { this.thrust = i.thrust; this.phaseT = Math.min(this.phaseT, this.windupTime * 0.45); }
          this.setDir(i.dirX, i.dirY);
        }
        if (this.weapon?.def.bow) { this.pull = smooth(0.12, 1, this.phaseT / this.windupTime); if (this.phaseT > this.windupTime + 1.4) this.stamina -= 0.1 * dt; }
        if ((i.feint || i.guard) && !this.heavy) {
          this.pull = 0;
          this.stamina -= 0.045; this.setPhase('ready'); this.feinted();
          break;
        }
        // Holding a ready blow gathers a little more force, then only tires the arm.
        const over = this.phaseT - this.windupTime;
        if (this.weapon?.def.couch && this.mount) { this.charge = clamp(over / 0.45, 0, 1); if (this.charge > 0.8) this.made.add('drawn'); this.stamina -= 0.035 * dt; } else if (over > 0) { /* Drawn back it gathers for half a second; after that the arm only tires, and what was gathered leaks away. */ this.charge = over < 0.95 ? Math.min(1, over / 0.45) : Math.max(0, 1 - (over - 0.95) / 0.5); if (over > 0.6 && !this.weapon?.def.bow) this.stamina -= (0.1 + 0.16 * smooth(0.6, 1.4, over)) * dt; }
        if (this.weapon?.def.couch && this.mount) { if (!held) this.recover(0.15); break; } // the horse does the thrusting
        if ((!held && over >= 0) || over > (this.weapon?.def.bow ? 5 : 2)) {
          this.kickDone = false;
          if (this.flung) this.charge = Math.max(this.charge, 0.9); if (this.charge > 0.8) this.made.add('drawn'); if (this.dir.y < -0.62) this.made.add('over'); if (this.dir.y > 0.25) this.made.add('rise'); if (this.air > 0) this.made.add('air');
          this.setPhase('release'); this.struck.clear(); this.landed = false; this.peakTip = 0;
          this.swingAngle = -TUNE.startAngle; this.stamina -= 0.06;
          this.emit({ type: 'swing', who: this.id, thrust: this.thrust });
        }
        break;
      }
      case 'release': {
        if (this.weapon?.def.bow) { this.pull = 0; if (this.phaseT > 0.16) this.recover(0.42); break; }
        if (i.feint && this.phaseT < 0.07) { this.stamina -= 0.07; this.setPhase('ready'); this.feinted(); break; }
        const done = this.thrust ? this.phaseT > 0.34 : this.swingAngle > TUNE.endAngle - 0.12;
        const bitten = this.landed && this.phaseT > this.landedAt + 0.13;
        if (done || bitten || this.phaseT > 0.75) {
          if (!this.landed && !this.struck.size) { this.emit({ type: 'whiff', who: this.id }); this.stamina -= 0.04; }
          this.recover((this.landed || this.struck.size ? TUNE.recoverHit : TUNE.recover * (this.heavy ? 1.7 : 1)) * (i.quick && i.attack ? 0.4 : 1)); if (!this.landed && !this.struck.size) this.profit('miss', null); if (!this.thrust) { this.flowT = this.recoverDur + 0.3; this.flowX = this.dir.x; } this.heavy = false;
        }
        break;
      }
      case 'recover':
        if (this.hookT > 0.2 && (i.shove || this.early?.do === 'shove')) { this.early = null; this.tackle = false; this.setPhase('shove'); this.kickDone = false; this.stamina -= 0.08; } // the hook has him: no need to get it back first
        else if (this.phaseT > this.recoverDur) this.setPhase('ready');
        break;
      case 'stunned':
        if (this.phaseT > this.recoverDur && this.pinned <= 0) this.setPhase('ready');
        break;
      case 'kick': if (this.phaseT > 0.62) this.setPhase('ready'); break;
      case 'shove': if (this.phaseT > (this.tackle ? 0.85 : 0.52)) { this.tackle = false; this.setPhase('ready'); } break;
      case 'grab': if (this.holding && this.phaseT > 0.22 && (i.attack || this.early?.do === 'attack') && this.pair('hand_brow', 'hand_door')) { this.early = null; this.setPhase('punch'); this.kickDone = false; this.stamina -= 0.05; } /* the head goes in after the hand */ else if (this.phaseT > 0.42) this.setPhase('ready'); break;
      case 'punch': if (this.phaseT > 0.46) this.setPhase('ready'); break;
      case 'finish': if (!this.fin || this.phaseT > FINISH_TIME[this.fin.kind]) this.recover(0.2); break;
      case 'swap':
        if (this.phaseT > 0.24 && !this.kickDone && this.weapon) { this.kickDone = true; const was = this.weapon, next = this.forge(this.spare.shift()!); this.spare.push(was.def.id); this.weapon = null; this.stow(was); if (next) { this.arm(next); this.emit({ type: 'pickup', who: this.id }); } }
        if (this.phaseT > 0.5) this.setPhase('ready'); break;
      case 'throw': if (this.phaseT > 0.62) this.setPhase('ready'); break;
      case 'pickup':
        if (this.phaseT > 0.38 && !this.weapon) {
          const near = this.nearest(loose), w = this.spare.length && this.canHold() ? this.forge(this.spare.shift()!) : near;
          if (w) {
            if (!this.canHold(this.hand)) this.shed();
            this.arm(w); this.emit({ type: 'pickup', who: this.id });
          } else this.setPhase('ready');
        }
        if (this.phaseT > 0.7) this.setPhase('ready');
        break;
    }
    if (this.heldBy && i.shove && !this.pushed && this.heldBy.browT <= 0) { this.tug += this.lessons('struggle').reduce((a, l) => { this.gave(l.id); return a * (l.bite ?? 1); }, 0.2 + 0.2 * this.stamina) * this.gifts.grip / this.heldBy.gifts.grip; if (this.tug >= 1) { const k = this.heldBy; this.tug = 0; k.letGo(); k.shake(0.12); k.stun(0.25); } } else if (!this.heldBy && this.pinned <= 0) this.tug = 0; this.pushed = i.shove;
    if (this.holding) {
      this.holdT += dt; const h = this.holding; this.stamina -= 0.05 * dt; h.stamina -= 0.05 * dt;
      // A hold lasts as long as the holder's strength beats the other's.
      if (this.holdT > (1.3 + 1.6 * this.stamina * (1.2 - 0.6 * h.stamina)) * this.gifts.grip / h.gifts.grip || !h.alive || !this.able) this.letGo();
    }
    if (this.lent) { this.intent[this.lent] = false; this.lent = null; }
    if (this.stamina < rested) this.stamina = rested - (rested - this.stamina) / this.gifts.wind;
    this.stamina = Math.max(0, this.stamina);
    this.stand(dt);
  }
  /** The man about to finish this one, and how nearly he has been thrown off. */
  slayer: Fighter | null = null; tug = 0; private pushed = false;
  /** A man who still has breath can fight off the last blow, until it falls. */
  private struggle(dt: number) {
    const k = this.slayer; if (!k?.fin?.slow || k.fin.foe !== this || k.fin.step > 0) return; this.tug = Math.max(0, this.tug - 0.55 * dt); if (!this.intent.shove && !this.intent.kick) return;
    this.tug += (0.24 + 0.16 * this.stamina) * this.gifts.poise; if (this.tug < 1) return;
    this.pinned = 0; this.tug = 0; this.slayer = null; this.stamina = Math.max(0, this.stamina - 0.12); this.balance = Math.max(this.balance, 0.6); k.setPhase('stunned'); k.recoverDur = 0.7; if (this.phase === 'stunned') this.recoverDur = Math.min(this.recoverDur, this.phaseT + 0.1); this.emit({ type: 'escape', who: this.id, foe: k.id });
  }
  /** Hands are quicker than bodies: what a player asks for a moment too soon is done as soon as it can be. */
  private lent: 'attack' | 'thrust' | 'kick' | 'shove' | 'grab' | 'dodge' | 'finish' | 'swap' | 'hurl' | null = null;
  private remember(dt: number) {
    if (this.auto) return; const i = this.intent, busy = this.phase !== 'ready' || this.air > 0, w = this.was; if (this.early && (this.early.t -= dt) <= 0) this.early = null;
    if (busy && this.able) {
      if (this.phase === 'windup' || this.phase === 'release') { if (i.dodge) this.early = { do: 'dodge', t: 0.3 }; } else if (i.attack && !w.attack) this.early = { do: 'attack', t: 0.3 }; else if (i.thrust && !w.thrust) this.early = { do: 'thrust', t: 0.3 };
      for (const k of ['kick', 'shove', 'grab', 'finish', 'swap', 'hurl'] as const) if (i[k] && !(k === 'shove' && this.heldBy)) this.early = { do: k, t: 0.26 }; if (i.dodge && this.phase !== 'windup') this.early = { do: 'dodge', t: 0.26 };
    } else if (this.early && this.able) { const k = this.early.do; this.early = null; if (k === 'finish' && !this.prey) { i.shove = true; this.lent = 'shove'; } else if (!i[k]) { i[k] = true; this.lent = k; } }
    w.attack = i.attack; w.thrust = i.thrust;
  }
  /** Begin a finishing move on a beaten man. */
  end(foe: Fighter, kind: FinishKind, slow = !foe.auto) {
    this.letGo(); this.setPhase('finish'); this.fin = { kind, foe, step: 0, slow: slow && foe.phase !== 'yield' && !foe.dying }; foe.slayer = this; foe.tug = 0;
    foe.pinned = FINISH_TIME[kind] + (this.fin.slow ? 1.4 : 0); foe.setPhaseHeld(); this.struck.clear(); this.stamina = Math.max(0.25, this.stamina);
    this.emit({ type: 'finish', who: this.id, foe: foe.id, kind });
  }
  private setPhaseHeld() { if (this.phase !== 'down' && this.phase !== 'yield' && this.alive) { this.setPhase('stunned'); this.recoverDur = 0.2; } }
  recover(dur: number) { this.setPhase('recover'); this.recoverDur = dur * this.brisk; this.brisk = 1; }
  /** Reins and seat: the body can turn only so far from the way the horse is going. */
  private hold(dt: number) {
    const h = this.mount!, i = this.intent, most = this.weapon?.def.bow ? 2.2 : (this.screw += clamp((this.phase === 'ready' && !this.guarding ? 0.95 : 1.55) - this.screw, -1.6 * dt, 5 * dt)); this.heading = h.heading + clamp(wrap(this.heading + h.yawRate * dt - h.heading), -most, most); this.seated = Math.min(1, this.seated + dt * 1.7); this.reeled -= dt;
    if (i.reins) { h.reins.go = i.reins.go; h.reins.turn = i.reins.turn; this.pace = Math.max(0, i.reins.go); return; }
    this.pace = clamp(this.pace + (i.moveZ > 0 ? (this.intent.run ? 1.1 : 0.55) * i.moveZ : i.moveZ < 0 ? 1.5 * i.moveZ : 0) * dt, 0, this.intent.run ? 1 : Math.max(0.56, this.pace)); h.reins.go = i.moveZ < -0.1 && this.pace <= 0 && h.speed < 0.6 ? -1 : this.pace; h.reins.turn = i.moveX;
  }
  /** Take the saddle: `now` starts him there. */
  sit(h: Horse, now = false) {
    this.letGo(); this.mount = h; this.pace = 0; this.seated = now ? 1 : 0; this.seatFrom.copy(this.pos); this.air = 0; this.crouch = 0; this.rig.setLimp(false);
    if (now) { const to = h.seat(tmp1).sub(this.pos), all: Rigid[] = [...this.rig.list]; if (this.weapon) all.push(this.weapon); if (this.shield) all.push(this.shield); for (const r of all) r.shift(to); }
  }
  /** On foot without a fit weapon in his hand, and another at his belt: he draws it as soon as he can stand. */
  private bereft = false;
  /** Out of the saddle, to the near side. */
  /** How far a rider has let himself turn in the saddle, and how long since he was knocked out of it. */ private screw = 0.95; private spilt = 0;
  alight(thrown: boolean) {
    if (thrown) this.spilt = 2.5;
    const h = this.mount!; this.mount = null; const s = this.id % 2 ? 1 : -1, out = tmp1.set((thrown ? s : -1) * (thrown ? 1.9 : 2.5), thrown ? 1.2 : 1.0, 0).applyQuaternion(yawQuat(h.heading, this.frameQ));
    for (const r of this.rig.main) { r.readVel(); r.v.add(out); if (thrown) r.w.z += s * 1.5; r.writeVel(); } this.heading = thrown ? this.heading : h.heading; this.air = thrown ? 0 : 1e-4; this.fallV = 0;
    // A lance is no use on foot. Thrown, he loses it; getting down, he changes it for whatever hangs at his side.
    if (this.weapon?.def.couch && this.able) { this.bereft = this.spare.length > 0; if (thrown) this.drop(); }
  }
  private nearest(loose: Weapon[]): Weapon | null {
    if (!this.canHold(1) && !this.canHold(-1)) return null;
    let best: Weapon | null = null, bd = 1.5;
    for (const w of loose) {
      const d = Math.hypot(w.com.x - this.pos.x, w.com.z - this.pos.z);
      if (w.holder < 0 && w.flying <= 0 && !w.def.shield && !w.snapped && d < bd) { bd = d; best = w; }
    }
    return best;
  }

  private stand(dt: number) {
    if (this.sinkT > 0) {
      // Down on the knees first, and only then the rest.
      this.sinkT -= dt; const u = 1 - this.sinkT / this.sinkOf; this.support = Math.max(0.08, 0.9 - 0.75 * smooth(0.55, 1, u));
      if (this.sinkT <= 0) { this.sinkT = 0; this.support = 0; this.rig.setLimp(true); const f = new Vector3(0, 0, -1).applyQuaternion(yawQuat(this.heading)), a = new Vector3(1, 0, 0).applyQuaternion(yawQuat(this.heading)), k = this.id % 3; if (k === 1) f.applyAxisAngle(Y, 1.1); else if (k === 2) f.applyAxisAngle(Y, -1.1); for (const r of this.rig.main) { r.readVel(); r.v.addScaledVector(f, 1.1 * clamp(r.p.y, 0, 1)); r.w.addScaledVector(a, -1.6 * clamp(r.p.y, 0, 1)); r.writeVel(); } this.buckle(); { const b = this.bend; b.kr *= 0.45; b.kl *= 0.6; b.hr *= 0.25; b.hl *= 0.35; b.back = 0.1; } this.emit({ type: 'fall', who: this.id, dead: !this.alive }); }
      return;
    }
    if (this.phase === 'dead') {
      if (this.fade > 0) {
        // Nothing is left to hold the body up but habit.
        this.fade -= dt; this.support = Math.max(0.02, Math.min(1, this.fade / 0.4));
        if (this.fade <= 0) { this.support = 0; this.drop(); this.shed(); this.rig.setLimp(true); this.buckle(); this.emit({ type: 'fall', who: this.id, dead: true }); }
      } else this.support = 0;
      return;
    }
    if (this.phase === 'down') {
      this.downT += dt; if (this.spilt > 0) { this.spilt -= dt; /* he goes off over the crupper, not into the sky */ for (const r of this.rig.main) { r.readVel(); const top = Math.max(0.2, 2.4 * (2.05 - r.p.y)); if (r.v.y > top) { r.v.y = top; r.writeVel(); } } }
      this.support = 0;
      if (!this.dying && this.pinned <= 0 && this.downT > 1.15 + 0.35 * this.load && this.pos.y < 1.2) {
        // Up by way of the hands and one knee, from the side he landed on, facing the way he lies.
        const c = this.rig.parts.chest, u = tmp1.set(0, 1, 0).applyQuaternion(c.q), f = tmp2.set(0, 0, -1).applyQuaternion(c.q); this.supine = f.y > 0.1; this.heading = this.supine ? Math.atan2(u.x, u.z) : Math.atan2(-u.x, -u.z); this.yawRate = 0; this.rise = 0;
        this.setPhase('stunned'); this.recoverDur = 1.15 + 0.2 * this.load; this.support = 0.1; for (const f of this.feet) { f.t = 1; f.pos.set(this.pos.x, 0, this.pos.z); }
        // Get up facing the way we meant to.
      }
      return;
    }
    if (this.rise >= 0) { this.rise = this.phase === 'stunned' ? Math.min(1, this.phaseT / this.recoverDur) : 1; if (this.rise >= 1) this.rise = -1; }
    this.support = Math.min(1, this.support + dt * (this.rise >= 0 ? 2.6 : 1.25));
    if (this.support > 0.85) this.rig.setLimp(false);
  }

  // ---------------------------------------------------------------- muscles
  private frameQ = new Quaternion();
  private origin = new Vector3();
  private toWorld(v: Vector3) { return v.applyQuaternion(this.frameQ).add(this.origin); }

  drive(dt: number) {
    this.stamina = Math.max(0, this.stamina);
    if (this.cold) return;
    const parts = this.rig.parts, main = this.rig.main, sup = this.support;
    for (const r of main) r.readVel();
    // Drowning in the first minute because a shield bumped you is nobody's idea of a fight: a player clings to the parapet unless he is thrown over it.
    /* On his feet he does not walk off; flung across the top of a wall he goes over like anybody else. */ if (this.field.drop && !this.auto && !this.heldBy && !this.plunging && !(this.field.hard && this.phase === 'down' && Math.abs(this.rig.parts.pelvis.v.x) > 1.6)) for (const r of main) { const out = Math.sign(r.p.x); if (Math.abs(r.p.x) > this.field.x - 0.45 && r.v.x * out > 0) { r.v.x = -0.4 * out; if (r.v.y > 1) r.v.y = 1; } }
    const flying = this.air > 0;
    // Hold the body's weight in proportion to how well it is standing. In the air nothing holds it.
    if (sup > 0 && !flying) {
      const dv = 9.81 * dt * Math.min(1, sup * 1.6);
      for (const r of main) r.v.y += dv;
    }
    if (sup <= 0) { yawQuat(this.heading, this.frameQ); if (this.limpT < 3) this.crumple(dt); if (!this.alive || this.spent) { if (this.limpT < 3) for (const r of main) r.writeVel(); return; } if (this.limpT > 0.7) this.writhe(dt); for (const r of main) r.writeVel(); return; }

    const i = this.pinned > 0 ? HELD : this.intent, pel = parts.pelvis, chest = parts.chest;
    const yielding = this.phase === 'yield';
    const st = this.stance, fl = this.flinch; if (fl) { fl.t += dt; if (fl.t >= fl.dur) this.flinch = null; } this.shovedT += dt;
    const jolt = fl ? fl.k * smooth(0, 0.045, fl.t) * (1 - smooth(0.25, 1, fl.t / fl.dur)) : 0, on = fl?.part ?? 'head', legHit = /thigh|shin|foot/.test(on), rising = this.rise >= 0, up = this.rise, sinking = this.sinkT > 0, sunk = sinking ? smooth(0, 0.35, 1 - this.sinkT / this.sinkOf) : 0;
    { const to = this.pinned > 0 && this.phase === 'stunned' && this.slayer?.fin && !STANDS.includes(this.slayer.fin.kind) ? 1 : 0; this.humbled = clamp(this.humbled + (to ? 3.4 : -2.4) * dt, 0, 1); }
    const kneel = yielding ? 1 : sinking ? sunk : rising ? 1 - smooth(0.5, 0.92, up) : this.lameLegs ? 0.85 : this.mien?.act === 'kneel' ? smooth(0, 1, this.mien.k) : this.humbled;
    const crouch = this.phase === 'pickup' ? 0.3 * Math.sin(Math.min(1, this.phaseT / 0.7) * Math.PI) : 0;
    // Danger near draws him down into his guard; out of reach he stands tall and lets the iron hang.
    { const o = this.foe, d = o?.able ? Math.hypot(o.pos.x - pel.p.x, o.pos.z - pel.p.z) : 99, on = this.guarding || (this.phase !== 'ready' && this.phase !== 'recover') || d < 2.9; if (this.mien) { this.taut = 0; this.mien.k = Math.min(1, this.mien.k + 1.7 * dt); } else this.taut = clamp(this.taut + (on ? 4.5 : d < 3.6 ? 0 : -0.8) * dt, 0, 1); }
    const taut = this.taut, still = 1 - Math.min(1, Math.hypot(pel.v.x, pel.v.z) / 1.4), gut = Math.max(this.wounds.pelvis, 0.8 * this.wounds.chest), ease = this.phase === 'ready' && !this.guarding && !this.fin ? 1 - taut : 0; this.stoop += clamp(Math.min(1, gut) - this.stoop, -dt, 1.2 * dt);
    /* Waiting, he stands on one leg and changes over now and then; a bad leg is spared. */ const own = this.own, spent = 1 - smooth(0.15, 0.7, this.stamina), idling = ease * still * (kneel > 0.1 || this.air > 0 || this.mount ? 0 : 1);
    { const sore = this.legDamage(true) - this.legDamage(false), to = Math.abs(sore) > 0.15 ? -Math.sign(sore) : clamp(3 * (Math.sin(this.time * (0.36 + 0.1 * own.slow) + this.id * 1.9) + 0.35 * own.fav), -1, 1); this.rests += clamp(to * idling - this.rests, -1.6 * dt, 1.6 * dt); }
    const badR = Math.min(1, this.legDamage(true)), badL = Math.min(1, this.legDamage(false)), limp = badR > badL ? badR * (this.feet[1].t < 1 ? 1 : 0.35) : badL * (this.feet[0].t < 1 ? 1 : 0.35);
    const stride = tmp4.set(this.feet[0].pos.x - this.feet[1].pos.x, 0, this.feet[0].pos.z - this.feet[1].pos.z), sw = clamp(stride.x * -Math.sin(this.heading) + stride.z * -Math.cos(this.heading), -0.9, 0.9) * (1 - still);
    let height = DIM.pelvisY - 0.02 - 0.016 * taut - 0.05 * sw * sw + (this.pacing >= 0 ? 0.035 * Math.sin(this.pacing * 4 * Math.PI - 2.6) - 0.02 : 0) - 0.045 * this.stoop - 0.07 * limp * (1 - kneel) - 0.36 * kneel - crouch - (this.mien?.act === 'squat' ? 0.42 * smooth(0, 1, this.mien.k) : this.mien?.act === 'sit' ? 0.40 * smooth(0, 1, this.mien.k) : 0) - 0.33 * this.crouch * (1 - kneel) - 0.22 * smooth(0, 0.22, this.landT) - (this.tackle ? 0.12 : 0) - (this.phase === 'release' ? 0.1 : this.phase === 'windup' ? 0.035 + 0.75 * st.sink + 0.05 * Math.max(0, this.dir.y) : (st.sink * (1 + 0.42 * own.deep) + 0.02 * spent) * taut) + 0.016 * idling - 0.03 * (1 - this.stamina)
      - jolt * (legHit ? 0.27 : /chest|pelvis/.test(on) ? 0.1 : 0.04) - (rising ? (this.supine ? 0.32 * (1 - smooth(0.28, 0.6, up)) : 0.2 * (1 - smooth(0.05, 0.3, up))) : 0) + 0.014 * st.bob * Math.sin(this.time * (this.style.manner === 'dancer' ? 9 : 2.6)) * (this.phase === 'ready' && !this.guarding ? 1 : 0);
    if (kneel > 0.4) height = Math.max(height, 0.55); yawQuat(this.heading, this.frameQ);

    if (this.mount) { this.saddle(dt); } else {
    // --- pelvis: walking, balance, height
    const wish = tmp1.set(0, 0, 0);
    if (this.fin) this.approach(wish);
    else if (this.able && this.phase !== 'stunned' && this.phase !== 'pickup') {
      let sp = i.moveZ > 0 ? (i.run && this.phase === 'ready' && !this.guarding && !this.crouch ? 4.1 - 0.5 * this.load : 2.3) : 1.85;
      if (this.phase === 'windup') sp *= this.weapon?.def.bow ? 0.5 : 0.8 - 0.22 * smooth(0.2, 0.8, this.phaseT - this.windupTime); else if (this.phase === 'release') sp *= 1.05; else if (this.phase === 'recover') sp *= 0.55;
      else if (this.phase === 'kick' || this.phase === 'shove') sp *= 0.4;
      if (this.guarding) sp *= 0.75;
      sp *= (1 - 0.45 * this.crouch) * (this.holding || this.heldBy ? 0.4 : 1) * (1 - 0.06 * this.load);
      if (this.tackle) sp = 4.4 * (1 - smooth(0.2, 0.5, this.phaseT));
      sp *= [1, 0.3, 0.16][this.lameLegs] * (1 - 0.35 * Math.min(1, Math.max(this.legDamage(true), this.legDamage(false)))) * (0.75 + 0.25 * smooth(0, 0.3, this.stamina));
      const l = Math.hypot(i.moveX, i.moveZ);
      if (l > 0.05) wish.set(i.moveX * 0.88, 0, -i.moveZ).multiplyScalar(sp / Math.max(1, l));
      if (this.phase === 'release' && !this.weapon?.def.bow && this.phaseT < 0.24 && i.moveZ >= 0 && !this.lameLegs) wish.z -= (i.moveZ > 0.3 ? 1.5 : 0.6) + (this.lunge ? 3.2 : 0);
      if ((this.phase === 'grab' || this.phase === 'shove' || this.phase === 'kick') && this.phaseT < 0.2 && !this.lameLegs) wish.z -= this.phase === 'shove' && this.slipT > 0 && this.pair('hand_step', 'hand_back') ? 4.4 : 2.4; // step in to reach him
      wish.applyQuaternion(this.frameQ);
      // Nobody strolls chest to chest with an armed man: steps toward him fade out inside sword's length.
      // Running, or a shove, still closes the last of it.
      const o = this.foe;
      if (o && o.able && !(i.run && this.phase === 'ready') && this.phase !== 'shove' && this.phase !== 'grab' && this.phase !== 'kick' && !this.holding && !this.heldBy) {
        const dx = o.pos.x - pel.p.x, dz = o.pos.z - pel.p.z, d = Math.hypot(dx, dz) || 1, toward = (wish.x * dx + wish.z * dz) / d;
        if (toward > 0) { const cut = toward * (1 - smooth(1.14, 1.42, d)) / d; wish.x -= dx * cut; wish.z -= dz * cut; }
      }
      // Off the body he has just made, unless he means to stand there.
      if (l < 0.05 && this.mess.length && (this.phase === 'ready' || this.phase === 'recover')) { let near = 0.62, mx = 0, mz = 0; for (const m of this.mess) { const dx = pel.p.x - m.x, dz = pel.p.z - m.z, d = Math.hypot(dx, dz) || 0.01; if (d < near) { near = d; mx = dx / d; mz = dz / d; } } if (near < 0.62) { wish.x += mx * 1.1; wish.z += mz * 1.1; } }
      if (this.tackle) wish.set(0, 0, -4.4 * (1 - smooth(0.2, 0.5, this.phaseT))).applyQuaternion(this.frameQ);
      if (this.offT > 0) wish.set(0, 0, 3.6).applyQuaternion(this.frameQ);
      if (this.dodgeT > 0) { this.dodgeT -= dt; wish.copy(this.dodgeDir).multiplyScalar(4.6 - 0.5 * this.load); }
    }
    if (this.leap) {
      // Everything leaves the ground together; armour takes some of the height.
      this.leap = false; this.air = 1e-4; const far = (this.phase === 'windup' ? this.made.has('run') : this.ran > 0.28) && this.pair('axe_run', 'axe_sky'), up = 3.1 - 0.35 * this.load, fx = wish.x * 0.25 - (far ? 1.9 * Math.sin(this.heading) : 0), fz = wish.z * 0.25 - (far ? 1.9 * Math.cos(this.heading) : 0); if (far) { this.vaultT = 1.3; this.gave('axe_run+axe_sky'); }
      for (const r of main) { r.v.y += up; r.v.x += fx; r.v.z += fz; } this.emit({ type: 'jump', who: this.id });
    }
    // Driven back by what hit him, a step or two.
    if (jolt > 0 && fl && !this.holding) { tmp2.set(fl.x, 0, fl.z).applyQuaternion(this.frameQ); wish.addScaledVector(tmp2, 1.9 * jolt * (legHit ? 0.4 : 1)); }
    // The weight goes back over the rear foot to gather a blow, and forward into it.
    {
      const w = this.phase === 'windup' && !archer0(this), v = this.phase === 'release' && !archer0(this), k = w ? smooth(0, 1, this.phaseT / this.windupTime) : 0, g = tmp3.set(0, 0, 0); if (w) g.set(-this.dir.x * 0.05 * k * (this.thrust ? 0 : 1), 0, 0.085 * k); else if (v) g.set(this.dir.x * (this.thrust ? 0 : 0.07), 0, this.lameLegs ? -0.04 : -0.17); else if (this.phase === 'ready') g.set(0.022 * st.bob * taut * Math.sin(this.time * 1.3 + this.id) + 0.05 * this.rests, 0, 0);
      this.shiftV.copy(g).sub(this.shift).multiplyScalar(1 - Math.exp(-(v ? 16 : 9) * dt)); this.shift.add(this.shiftV); if (!this.fin && this.able) { g.copy(this.shiftV).divideScalar(dt).applyQuaternion(this.frameQ); wish.x += g.x; wish.z += g.z; }
    }
    const grip = flying ? 0 : (this.dodgeT > 0 ? 34 : this.tackle || this.offT > 0 || (this.lunge && this.phase === 'release') ? 26 : 13) * dt * (0.25 + 0.75 * this.balance) * sup;
    tmp2.set(wish.x - pel.v.x, 0, wish.z - pel.v.z);
    // Push the whole upper body, not just the hips, so walking does not whip the spine.
    const torsoV = tmp3.copy(pel.v).multiplyScalar(0.4).addScaledVector(chest.v, 0.6);
    tmp2.set(wish.x - torsoV.x, 0, wish.z - torsoV.z);
    if (tmp2.length() > grip) tmp2.setLength(grip);
    for (const n of BODY_PARTS) if (this.rig.has(n)) parts[n].v.add(tmp2);
    if (flying) {
      this.air += dt; this.fallV = Math.min(this.fallV, pel.v.y);
      if (this.air > 0.1 && pel.v.y < 0 && pel.p.y < height + 0.02) {
        this.air = 0; this.landT = 0.26; this.emit({ type: 'land', who: this.id, hard: -this.fallV }); this.fallV = 0;
        for (const ft of this.feet) { ft.t = 1; const s = ft === this.feet[0] ? 1 : -1; tmp1.set(s * 0.14, 0, s === this.side ? -0.12 : 0.14).applyQuaternion(this.frameQ); ft.pos.set(pel.p.x + tmp1.x, 0, pel.p.z + tmp1.z); ft.yaw = this.heading; }
      }
    } else {
      const lift = clamp((height - pel.p.y) * 11 - pel.v.y, -30 * dt, (24 + 30 * sup) * dt) * Math.min(1, sup * 2);
      for (const n of BODY_PARTS) if (this.rig.has(n)) parts[n].v.y += lift * (n === 'pelvis' ? 1 : 0.8);
    }

    }
    this.origin.set(pel.p.x, pel.p.y - DIM.pelvisY, pel.p.z);

    // --- torso pose
    let twist = this.phase === 'ready' && !this.guarding ? st.side * this.fore * (taut + (1 - taut) * own.fav) * (0.45 + 0.55 * taut) * (1 - Math.min(1, Math.hypot(pel.v.x, pel.v.z) / 3)) : 0, lean = this.phase === 'ready' ? st.lean * (0.25 + 0.75 * taut) : 0.06, roll = 0, hips = 0.6, nod = 0;
    const d = this.dir, archer = !!this.weapon?.def.bow;
    if (archer && (this.phase === 'windup' || this.phase === 'release')) { const k = this.phase === 'release' ? 1 - 0.3 * smooth(0, 0.16, this.phaseT) : smooth(0, 0.7, this.phaseT / this.windupTime); twist = 0.95 * this.side * k; lean = -0.04 - 0.5 * this.pitch; }
    else if (this.phase === 'windup') {
      const k = smooth(0, 1, this.phaseT / this.windupTime);
      twist = this.thrust ? -0.72 * k * this.side : d.x * 1.02 * k; hips = 0.6 - 0.34 * smooth(0.7, 1, this.phaseT / this.windupTime); /* the hips are already coming round while the shoulders are still wound up */ lean = 0.03 - 0.2 * k * Math.max(0, -d.y) + 0.3 * k * Math.max(0, d.y); roll = d.x * 0.14 * k * (this.thrust ? 0 : 1);
    } else if (this.phase === 'release') {
      const k = this.thrust ? smooth(0, 0.18, this.phaseT) : smooth(-1.6, 1.0, this.swingAngle);
      // The hips go first, the shoulders after, and the arm last.
      const h = 0.32 + 0.68 * (this.thrust ? smooth(-0.04, 0.12, this.phaseT) : smooth(-2.1, -0.45, this.swingAngle));
      twist = this.thrust ? (-0.72 + 1.35 * k) * this.side : d.x * (1.02 - 1.85 * k); hips = Math.abs(twist) < 0.05 ? 0.4 : clamp(((this.thrust ? (-0.72 + 1.35 * h) * this.side : d.x * (1.02 - 1.95 * h)) * 0.66) / twist, -1, 1); lean = 0.04 + (0.24 + 0.2 * Math.max(0, -d.y)) * k; roll = this.thrust ? 0 : -d.x * 0.16 * k;
    } else if (this.phase === 'recover') { const k = 1 - smooth(0.05, 0.42, this.phaseT); lean = 0.12 + 0.16 * k; if (!archer) { twist = this.thrust ? 0.5 * k * this.side : -d.x * 0.75 * k; roll = this.thrust ? 0 : -d.x * 0.1 * k; } }
    else if (this.phase === 'kick') lean = -0.2;
    else if (this.phase === 'shove') lean = 0.3 * smooth(0.08, 0.2, this.phaseT);
    else if (rising) { lean = this.supine ? -1.25 + 1.95 * smooth(0, 0.42, up) - 0.62 * smooth(0.5, 1, up) : 1.3 - 0.75 * smooth(0.08, 0.5, up) - 0.47 * smooth(0.55, 1, up); hips = 0.35; }
    else if (this.phase === 'stunned') { lean = 0.2; roll = 0.06; }
    else if (yielding) lean = 0.4;
    else if (this.fin) { const down = this.fin.kind === 'impale' || this.fin.kind === 'cleave' || (this.fin.kind !== 'behead' && this.fin.foe.rig.parts.head.p.y < 0.6); lean = down ? 0.35 + 0.35 * smooth(0.5, 0.7, this.phaseT) : 0.12 + 0.2 * smooth(0.5, 0.75, this.phaseT); }
    else if (this.phase === 'punch') { const k = smooth(0.08, 0.2, this.phaseT) * (1 - smooth(0.26, 0.42, this.phaseT)); twist = 0.5 * k * this.side; lean = 0.12 + 0.12 * k; }
    else if (this.phase === 'throw') { const k = smooth(0.2, 0.34, this.phaseT); twist = (-0.6 + 1.1 * k) * this.side; lean = -0.12 + 0.4 * k; }
    if (this.tackle) lean = 0.55;
    if (sinking) { const u = 1 - this.sinkT / this.sinkOf; lean = 0.12 + 0.75 * smooth(0.12, 0.9, u); nod = 0.5 * smooth(0, 0.3, u); roll += 0.16 * (this.id % 2 ? 1 : -1) * smooth(0.2, 1, u); }
    // What the blow did: the head snaps, the belly folds, a leg gives, a shoulder is thrown back.
    let snapX = 0, snapZ = 0, limpHead = 1; if (jolt > 0 && fl) {
      if (on === 'head') { snapX = fl.z * jolt * 0.95; snapZ = -fl.x * jolt * 0.8; limpHead = 1.6; lean -= fl.z * 0.3 * jolt; roll -= fl.x * 0.3 * jolt; }
      else if (on === 'chest' || on === 'pelvis') { const front = Math.max(0, fl.z); lean += front * (on === 'pelvis' ? 0.95 : 0.6) * jolt - Math.max(0, -fl.z) * 0.45 * jolt; roll -= fl.x * 0.35 * jolt; nod += 0.35 * jolt * front; twist -= fl.x * 0.3 * jolt; }
      else if (legHit) { roll += (on.endsWith('R') ? -1 : 1) * 0.42 * jolt; lean += 0.35 * jolt; }
      else { const q = on.endsWith('R') ? 1 : -1; twist -= q * 0.65 * jolt * (fl.z >= 0 ? 1 : -0.6); roll -= q * 0.22 * jolt; lean += 0.2 * jolt; }
    }
    if (this.pacing >= 0) lean += 0.2;
    const past = this.gloat; if (past > 0) { const a = this.after; nod += past * 0.55 * smooth(0, 0.35, a) * (1 - smooth(1.5, 2.1, a)); lean += past * (0.13 * (1 - smooth(1.2, 2, a)) - 0.07 * smooth(1.9, 2.4, a) * (1 - smooth(2.7, 3.3, a))); twist -= past * 0.3 * this.side * smooth(0.7, 0.95, a) * (1 - smooth(1.1, 1.7, a)); }
    if (this.phase === 'pickup') lean = 0.8 * Math.sin(Math.min(1, this.phaseT / 0.7) * Math.PI);
    if (this.mien) { const k = smooth(0, 1, this.mien.k), a = this.mien.act; lean = a === 'bow' ? 0.02 + 0.62 * k : a === 'squat' ? 0.24 * k : a === 'sit' ? -0.04 * k : 0.02; nod += a === 'bow' ? 0.3 * k : a === 'squat' ? 0.12 : a === 'talk' ? 0.05 * Math.sin(this.time * 2.9) * Math.sin(this.time * 1.1) : 0; twist *= 0.3; }
    lean += 0.1 * (1 - smooth(0, 0.5, this.stamina)) + (0.02 + 0.035 * spent) * Math.sin(this.breath * 2) + 0.3 * this.crouch * (1 - kneel) - 0.42 * this.leanZ + 0.25 * smooth(0, 0.22, this.landT);
    roll -= 0.5 * this.leanX; if (this.vit.spilled) lean += 0.18; lean += 0.3 * this.stoop * (this.phase === 'release' ? 0.4 : 1); nod += 0.15 * this.stoop + (this.phase === 'ready' ? 0.16 * spent : 0); roll -= 0.055 * this.rests; roll += (badR > badL ? 0.13 * badR : -0.13 * badL) * (1 - kneel) + 0.08 * this.stoop * (this.id % 2 ? 1 : -1);
    if (this.mount) { lean += Math.max(0, -this.pitch) * (this.phase === 'windup' || this.phase === 'release' ? 0.8 : 0.3) + 0.05 * Math.min(1, this.mount.speed / 8) + this.ride().lean + (this.weapon?.def.couch && this.phase === 'windup' ? 0.16 : 0); }
    if (this.mount) roll += this.ride().roll;
    const tone = sup * (rising ? 0.9 : this.phase === 'stunned' ? 0.6 : 1) * (this.alive ? 1 : sinking ? 0.55 : 0.35) * (1 + (sinking || !this.alive ? 0.9 : 0.25) * Math.min(1, jolt));
    qa.setFromAxisAngle(X, -lean * (rising ? 0.75 - 0.35 * smooth(0.5, 1, up) : 0.4));
    qb.setFromAxisAngle(Y, twist * hips);
    if (this.mount) { const h = this.mount; qc.copy(h.body.q).multiply(qb.setFromAxisAngle(Y, clamp(wrap(this.heading - h.heading) * 0.34, -0.6, 0.6) + twist * 0.15)); } else { const drop = 0.1 * this.rests + 0.06 * sw; qb.setFromAxisAngle(Y, twist * hips + 0.24 * sw); qc.copy(this.frameQ).multiply(qb).multiply(qa).multiply(qd.setFromAxisAngle(Z, drop)); }
    drive(pel, qc, 16, 0.35, 260 * tone * dt, this.yawRate);
    qa.setFromAxisAngle(X, -lean); qb.setFromAxisAngle(Y, twist - 0.38 * sw); qd.setFromAxisAngle(Z, roll);
    drive(chest, qc.copy(this.frameQ).multiply(qb).multiply(qa).multiply(qd), 18, 0.35, 260 * tone * dt, this.yawRate);
    qa.setFromAxisAngle(X, clamp(this.pitch * 0.5, -0.4, 0.3) - lean * 0.3 - (yielding ? 0.5 : 0) - nod + snapX); if (ease > 0.01 && this.auto && !this.mount) { const u = (this.time * 0.13 + this.id * 0.371) % 1; qa.premultiply(qb.setFromAxisAngle(Y, ease * 0.55 * Math.sin(this.id * 2.3 + Math.floor(this.time * 0.13 + this.id * 0.371) * 1.7) * smooth(0, 0.06, u) * (1 - smooth(0.3, 0.38, u)))); } if (snapZ) qa.multiply(qb.setFromAxisAngle(Z, snapZ));
    if (this.rig.has('head')) drive(parts.head, qc.copy(this.frameQ).multiply(qa), 14 * limpHead, 0.3, 200 * limpHead * tone * dt, this.yawRate);

    if (this.mount) this.straddle(dt, tone); else this.driveLegs(dt, tone, kneel);
    this.driveArms(dt, tone);
    for (const r of main) r.writeVel();
  }

  /** Hips to the saddle, moving as it moves. */
  /** A rider is never still: he rolls at the walk, rises at the trot, and folds over the neck at the gallop. */
  private ride() { const b = this.mount!.beat, busy = this.phase === 'ready' && !this.guarding ? 1 : 0.45; RIDE.lean = 0.17 * b.run * busy + 0.1 * b.run * Math.sin(b.c - 2.1) + 0.05 * b.trot * Math.sin(2 * b.c) + 0.03 * b.walk * Math.sin(2 * b.c); RIDE.roll = 0.06 * b.walk * Math.sin(b.c - 0.4) + 0.03 * b.trot * Math.sin(b.c); RIDE.up = 0.04 * b.trot * Math.max(0, Math.sin(2 * b.c + 0.6)) + 0.02 * b.run * (1 + Math.sin(b.c + 0.9)); return RIDE; }
  private saddle(dt: number) {
    const h = this.mount!, pel = this.rig.parts.pelvis, at = h.seat(tmp1, tmp2), k = smooth(0, 1, this.seated); at.y += this.ride().up; if (k < 1) { tmp3.copy(this.seatFrom).lerp(at, k); tmp3.y = Math.max(this.seatFrom.y + (at.y + 0.25 - this.seatFrom.y) * smooth(0, 0.6, this.seated), at.y * k); if (this.seated > 0.6) tmp3.y = at.y + 0.25 * (1 - smooth(0.6, 1, this.seated)); at.copy(tmp3); }
    tmp3.copy(at).sub(pel.p).multiplyScalar(k < 1 ? 14 : 26); if (tmp3.length() > 7) tmp3.setLength(7); tmp3.add(tmp2).sub(pel.v).multiplyScalar(0.55);
    for (const n of BODY_PARTS) if (this.rig.has(n)) this.rig.parts[n].v.addScaledVector(tmp3, n === 'pelvis' ? 1 : n === 'chest' ? 0.85 : 0.7);
    for (const n of [...LEG_R.slice(1), ...LEG_L.slice(1)]) if (this.rig.has(n)) this.rig.parts[n].v.addScaledVector(tmp3, 0.6);
    for (const f of this.feet) { f.t = 1; f.pos.set(pel.p.x, 0, pel.p.z); }
  }
  /** Legs down the horse's sides; there are no stirrups yet, so the thighs do the holding. */
  private straddle(dt: number, tone: number) {
    const h = this.mount!, parts = this.rig.parts, pel = parts.pelvis, post = 0.03 * Math.sin(h.time * 9) * Math.min(1, h.speed / 3);
    for (const s of [1, -1]) { const names = s > 0 ? LEG_R : LEG_L; if (!this.rig.has(names[0])) continue; const hip = tmp2.set(s * DIM.hipX, DIM.hipY - DIM.pelvisY, 0).applyQuaternion(pel.q).add(pel.p), ankle = tmp3.set(s * 0.335, 1.62 - 1.18 + 0.36 + post - 1.18, -0.16); ankle.y = 0.86 - 1.18 + post; ankle.applyQuaternion(h.body.q).add(h.body.p);
      twoBone(hip, ankle, DIM.thigh, DIM.shin, tmp5.set(s * 0.55, 0.1, -1).applyQuaternion(h.body.q), true, qa, qb); drive(parts[names[0]], qa, 40, 0.6, 1300 * tone * dt, 0); if (this.rig.has(names[1])) drive(parts[names[1]], qb, 40, 0.6, 1300 * tone * dt, 0); if (this.rig.has(names[2])) drive(parts[names[2]], qc.copy(h.body.q).multiply(qd.setFromAxisAngle(Y, -s * 0.2)), 30, 0.5, 900 * tone * dt, 0); }
  }

  /** Walk to where a finishing move can be made from. */
  private approach(wish: Vector3) {
    const f = this.fin!, t = f.foe.rig.parts[f.kind === 'behead' || f.kind === 'throat' ? 'head' : 'chest'].p, pel = this.rig.parts.pelvis, L = this.weapon?.def.length ?? 0.5;
    const bs = BEATS[f.kind]; if (bs) { const b = bs[Math.min(bs.length - 1, f.step)], q = b.on === 'arm' || b.on === 'leg' ? limbOf(f.foe, b.on).p : b.on === 'belly' || b.on === 'back' ? f.foe.rig.parts.chest.p : f.foe.rig.parts.head.p, low = q.y < 0.9 ? 0.15 : 0, done = f.step >= bs.length ? 0.35 * smooth(0.1, 0.5, this.phaseT - bs[bs.length - 1].at) : 0, off = done + (b.go === 'stab' ? L + 0.24 : b.go === 'down' && f.foe.rig.parts.head.p.y < 0.5 ? 0.45 + L * 0.58 : 0.5 + L * 0.6 - low); tmp4.set(q.x - pel.p.x, 0, q.z - pel.p.z); const d = tmp4.length() || 1; wish.copy(tmp4).multiplyScalar(clamp((d - off) * 6, -2.4, 3) / d); return; }
    const done = f.step > 0 && f.kind !== 'open' ? 0.4 * smooth(0, 0.35, this.phaseT - (f.kind === 'impale' ? 1.0 : f.kind === 'throat' ? 0.6 : 0.85)) : 0, off = done + (f.kind === 'impale' ? 0.62 : f.kind === 'throat' ? 0.6 : f.kind === 'open' ? L + 0.24 : f.kind === 'cleave' ? 0.45 + L * 0.58 : 0.5 + L * 0.64);
    tmp4.set(t.x - pel.p.x, 0, t.z - pel.p.z); const d = tmp4.length() || 1; wish.copy(tmp4).multiplyScalar(clamp((d - off) * 6, -2.4, 3) / d);
  }

  /** A man on the ground who is still alive: clutches, drags himself, jerks. */
  private writhe(dt: number) {
    const parts = this.rig.parts, w = this.vit.wits * (this.dying ? 1 - smooth(5, 11, this.phaseT) : 1), t = this.time;
    if (w < 0.08) return;
    const beat = Math.max(0, Math.sin(t * 2.1 + this.id)) ** 3 * w, chest = parts.chest;
    // The free hand goes to the worst wound.
    let worst = this.vit.leaks[0]; for (const l of this.vit.leaks) if (l.chunk === 0 && (!worst || l.rate > worst.rate)) worst = l;
    for (const s of [1, -1]) {
      const up = parts[s > 0 ? 'upperArmR' : 'upperArmL'], fo = parts[s > 0 ? 'foreArmR' : 'foreArmL'];
      if (up.chunk !== 0) continue;
      const sh = h6.set(s * DIM.shoulderX, DIM.shoulderY - DIM.chestY, 0).applyQuaternion(chest.q).add(chest.p);
      if (worst && s === -this.side) { const r = parts[worst.part]; h1.copy(worst.at).applyQuaternion(r.q).add(r.p); }
      else { h1.set(s * 0.34, 0.25 + 0.3 * beat, -0.32).applyQuaternion(chest.q).add(chest.p); if (h1.y < 0.06) h1.y = 0.06; }
      twoBone(sh, h1, DIM.upperArm, DIM.foreArm, tmp2.set(s, 0.2, 0.5).applyQuaternion(chest.q), false, qa, qb);
      drive(up, qa, 9, 0.2, 130 * w * dt, 0); if (fo.chunk === 0) drive(fo, qb, 9, 0.2, 150 * w * dt, 0);
    }
    for (const s of ['R', 'L'] as const) { const th = parts[('thigh' + s) as PartName]; if (th.chunk === 0) th.w.addScaledVector(tmp2.set(1, 0, 0).applyQuaternion(th.q), (s === 'R' ? beat : -beat) * 9 * dt); }
    chest.v.y += beat * 3.2 * dt;
  }

  /** The fallen close by: nobody plants a foot on one if he can help it. */ readonly mess: Vector3[] = [];
  private driveLegs(dt: number, tone: number, kneel: number) {
    for (const f of this.feet) f.sole.on = false;
    const parts = this.rig.parts, pel = parts.pelvis;
    const speed = Math.hypot(pel.v.x, pel.v.z), badR = Math.min(1, this.legDamage(true)), badL = Math.min(1, this.legDamage(false));
    // Behind a shield the shield foot leads and the sword foot comes through with the blow; without one he lunges on the sword foot.
    if (this.phase === 'release' && !this.weapon?.def.bow) this.fore = this.side; else if (this.phase === 'ready' && this.phaseT > 0.3) this.fore = this.shield || !this.weapon || (this.weapon.def.bow || !this.weapon.def.canThrust) ? -this.side : this.side;
    { const hard = Math.max(badR, badL) > 0.35 || this.air > 0 || kneel > 0.1 || this.crouch > 0.3 || this.phase !== 'ready' || this.rise >= 0 || this.dodgeT > 0;
      if (this.pacing < 0) { if (!hard && speed > 2.65) { const fw = tmp1.set(0, 0, -1).applyQuaternion(this.frameQ), a = this.feet[0].pos, b = this.feet[1].pos; this.pacing = (a.x - b.x) * fw.x + (a.z - b.z) * fw.z < 0 ? 0.34 : 0.84; } } else if (hard || speed < 2.3) { this.pacing = -1; for (const f of this.feet) if (f.t < 1) { f.dur = 0.16; f.from.copy(f.pos).setY(0); f.fromYaw = f.yaw; f.t = 0.3; } } }
    for (let k = 0; k < 2; k++) {
      const s = k === 0 ? 1 : -1, f = this.feet[k], other = this.feet[1 - k];
      const lame = this.legDamage(k === 0) >= 1 || (this.phase === 'yield' && k === 0) || this.sinkT > 0 || (this.rise >= 0 && !this.supine && this.rise < (k === 0 ? 0.6 : 0.3));
      // The sword-side foot leads; the other braces behind.
      const st = this.stance, going = this.phase === 'release' && !this.weapon?.def.bow && !this.lameLegs, own = this.own, at = 1 - this.taut, nar = (0.35 + 0.3 * own.long) * at + (1 + 0.16 * own.long) * this.taut, face = this.phase === 'ready' && at > 0.7 && !this.guarding ? this.fore * own.fav : this.fore, front = going ? 0.44 : this.phase === 'windup' ? st.step : this.phase === 'recover' ? 0.34 : st.step * nar, lead = (s === face ? -front : going ? 0.3 : st.back * nar) * (going ? 1 - 0.4 * Math.min(1, speed / 5) : 1 - Math.min(1, speed / 2.4) * (0.45 + 0.55 * smooth(1.4, 2.4, speed)));
      tmp1.set(s * (0.115 + 0.055 * this.taut + (going ? 0 : 0.028 * own.broad)), 0, kneel && lame ? 0.36 : kneel ? -0.2 : this.mien?.act === 'sit' ? -0.4 * this.mien.k : lead).applyQuaternion(this.frameQ);
      tmp4.copy(this.shift).applyQuaternion(this.frameQ); tmp1.x += pel.p.x + pel.v.x * 0.145 - tmp4.x; tmp1.z += pel.p.z + pel.v.z * 0.145 - tmp4.z; tmp1.y = 0;
      for (const m of this.mess) { const dx = tmp1.x - m.x, dz = tmp1.z - m.z, l = Math.hypot(dx, dz) || 0.01; if (l < 0.3) { tmp1.x += (dx / l) * (0.3 - l); tmp1.z += (dz / l) * (0.3 - l); } }
      const off = Math.hypot(tmp1.x - f.pos.x, tmp1.z - f.pos.z), turn = Math.max(0, Math.abs(wrap(this.heading - f.yaw)) - (s === face ? 0 : 0.2));
      if (this.pacing >= 0) {
        // At a run each foot is down for a third of its time, and both are off the ground in between.
        const rate = 1.05 + 0.085 * speed, D = 0.36, ph = (this.pacing + (k ? 0.5 : 0)) % 1, ahead = (D / rate) * 0.5, vx = pel.v.x, vz = pel.v.z; this.urge[k] = 0;
        if (k === 0) this.pacing = (this.pacing + rate * dt) % 1;
        if (ph < D) { if (f.t < 1) { f.t = 1; f.pos.y = 0; this.emit({ type: 'step', who: this.id, pos: { x: f.pos.x, y: 0, z: f.pos.z } }); } }
        else {
          if (f.t >= 1) { f.from.copy(f.pos); f.fromYaw = f.yaw; } const u = clamp((ph - D) / (1 - D), 0, 0.999), e = smooth(0, 1, u); f.t = u; tmp1.set(s * 0.075, 0, 0).applyQuaternion(this.frameQ); f.to.set(pel.p.x + tmp1.x + vx * (ahead * 0.92), 0, pel.p.z + tmp1.z + vz * (ahead * 0.92));
          f.pos.lerpVectors(f.from, f.to, e); f.yaw = this.heading; f.pos.y = 0.34 * Math.sin(Math.PI * Math.min(1, u * 1.12)) * (1 - 0.45 * u);
        }
      } else if (this.rise >= 0) {
        // Rising, the feet are gathered under him one after the other instead of stepping.
        const u = this.rise, z = this.supine ? (k === 0 ? -0.44 + 0.62 * smooth(0.25, 0.5, u) : -0.36 + 0.2 * smooth(0.3, 0.55, u)) : k === 0 ? 0.34 - 0.18 * smooth(0.58, 0.8, u) : 0.34 - 0.52 * smooth(0.28, 0.46, u), up = this.supine ? 0 : k === 1 ? 0.1 * Math.sin(Math.PI * smooth(0.28, 0.46, u)) : 0.06 * Math.sin(Math.PI * smooth(0.58, 0.8, u));
        tmp1.set(s * 0.14, 0, z).applyQuaternion(this.frameQ); const e = 1 - Math.exp(-22 * dt); f.pos.x += (pel.p.x + tmp1.x - f.pos.x) * e; f.pos.z += (pel.p.z + tmp1.z - f.pos.z) * e; f.pos.y = up; f.yaw = this.heading - s * 0.18; f.t = 1; if (u > 0.92) f.pos.y = 0;
      } else if (f.t >= 1) {
        const urge = off / (this.rests * s < -0.55 && speed < 0.25 ? 0.06 : 0.17 + 0.05 * speed) + turn / 0.7; /* the idle foot finds a place it likes */
        // One foot stays planted; only a run or a lunge lets them overlap.
        if (urge > 1 && other.t >= (speed > 3 ? 0.8 : 1) && urge >= this.urge[1 - k] * 0.9) {
          f.t = 0; f.dur = going ? 0.19 : clamp(0.3 - 0.045 * speed, 0.13, 0.3) * (1 + 0.35 * (k === 0 ? badR : badL)); f.from.copy(f.pos); f.fromYaw = f.yaw;
        }
      }
      this.urge[k] = f.t >= 1 ? off / (0.17 + 0.05 * speed) + turn / 0.7 : 0;
      if (f.t < 1 && this.pacing < 0) {
        f.to.copy(tmp1); f.toYaw = this.heading - s * (0.18 + (s === face ? 0 : (0.22 + 0.14 * own.broad) * (this.phase === 'ready' ? 1 - Math.min(1, speed / 1.2) : 0)));
        f.t = Math.min(1, f.t + dt / f.dur);
        const e = smooth(0, 1, f.t);
        f.pos.lerpVectors(f.from, f.to, e); f.yaw = f.fromYaw + wrap(f.toYaw - f.fromYaw) * e;
        f.pos.y = Math.sin(Math.PI * f.t) * (0.065 + 0.028 * speed) * (1 - 0.7 * (k === 0 ? badR : badL));
        if (f.t >= 1) { f.pos.y = 0; this.emit({ type: 'step', who: this.id, pos: { x: f.pos.x, y: 0, z: f.pos.z } }); }
      }
      const names = k === 0 ? LEG_R : LEG_L; if (!this.rig.has(names[0])) continue;
      const hip = tmp2.set(s * DIM.hipX, DIM.hipY - DIM.pelvisY, 0).applyQuaternion(pel.q).add(pel.p);
      const ankle = tmp3.copy(f.pos); ankle.y += DIM.ankleY;
      let footPitch = 0, strong = 1;
      if (this.pacing >= 0 && f.t < 1) footPitch = -1.25 * Math.sin(Math.PI * Math.min(1, f.t * 1.5)) + 0.3 * smooth(0.65, 1, f.t); else if (f.t < 1) footPitch = -0.6 * Math.sin(Math.PI * Math.min(1, f.t * 1.35)) + 0.28 * smooth(0.7, 1, f.t);
      else if (kneel < 0.3 && !lame) {
        // A trailing foot rolls onto its ball instead of leaving the ground.
        const roll = clamp((Math.hypot(ankle.x - hip.x, ankle.z - hip.z) - 0.24) * 3, 0, 0.8);
        footPitch = -roll; ankle.y += 0.125 * Math.sin(roll);
      }
      if (this.air > 0) {
        // Knees come up, the feet trail.
        const k = smooth(0, 0.12, this.air) * (1 - 0.55 * smooth(0.1, -1.6, pel.v.y));
        const lead = s === this.side, fall = smooth(-0.4, -2.2, pel.v.y); /* one knee drives up in front, the other leg is left behind; coming down, both reach for the ground */ ankle.set(s * (lead ? 0.10 : 0.15), lead ? 0.26 + 0.36 * k - 0.16 * fall : 0.12 + 0.14 * k - 0.04 * fall, lead ? -0.10 - 0.20 * k : 0.16 + 0.34 * k - 0.16 * fall).sub(tmp4.set(0, DIM.pelvisY, 0)).applyQuaternion(this.frameQ).add(pel.p); footPitch = lead ? 0.10 - 0.3 * fall : -1.05 + 0.6 * fall; strong = 1.1;
      }
      if (this.phase === 'kick' && s === -this.side) {
        const t = this.phaseT, c = smooth(0, 0.18, t) * (1 - smooth(0.42, 0.62, t)), x = smooth(0.17, 0.28, t);
        tmp4.set(s * 0.05, 0.62 + 0.33 * x, -0.28 - 0.5 * x).applyQuaternion(this.frameQ);
        tmp4.x += pel.p.x; tmp4.z += pel.p.z; tmp4.y += this.origin.y;
        ankle.lerp(tmp4, c); footPitch = 1.2 * c; strong = 1.8;
      }
      if (kneel && lame) { footPitch = -1.2; ankle.y += 0.075; }
      const bend = tmp5.set(s * 0.25, 0.15, -1).applyQuaternion(this.frameQ);
      twoBone(hip, ankle, DIM.thigh, DIM.shin, bend, true, qa, qb);
      const t = (lame ? 0.6 : 1) * tone * strong; f.sole.p.copy(ankle); f.sole.knee.copy(bend); f.sole.on = !lame && kneel < 0.3 && tone > (this.phase === 'stunned' ? 0.3 : 0.55) && this.phase !== 'down' && this.pinned <= 0 && this.rise < 0;
      drive(parts[names[0]], qa, 45, 0.7, 1500 * t * dt, 0);
      if (this.rig.has(names[1])) drive(parts[names[1]], qb, 48, 0.7, 1700 * t * dt, 0);
      yawQuat(f.yaw, qc); qd.setFromAxisAngle(X, footPitch); qc.multiply(qd); f.sole.q.copy(qc);
      if (this.rig.has(names[2])) drive(parts[names[2]], qc, 45, 0.7, 1800 * t * dt, 0);
    }
  }

  /** Where the hand and blade should be, in the fighter's own frame. Returns muscle limits. */
  private weaponPose(hand: Vector3, blade: Vector3, edge: Vector3, handV: Vector3, spin: Vector3): { torque: number; force: number; stiff: number } {
    const s = this.side, p = this.pitch;
    handV.set(0, 0, 0); spin.set(0, 0, 0);
    const tired = 1 - smooth(0.05, 0.45, this.stamina);
    const fwd = F.set(0, Math.sin(p), -Math.cos(p));
    if (this.weapon?.def.bow && !['stunned', 'kick', 'shove', 'punch', 'swap', 'throw', 'pickup'].includes(this.phase) && !this.fin) {
      const drawn = this.phase === 'windup' ? smooth(0, 0.55, this.phaseT / this.windupTime) : this.phase === 'release' ? 1 : 0, sway = (0.004 + 0.02 * tired) * Math.sin(this.time * 2.7) * drawn;
      hand.set(s * 0.2, 1.02 - 0.06 * tired, -0.36).lerp(tmpB.set(s * 0.02 + sway, 1.45 + sway * 0.6, 0).addScaledVector(fwd, 0.66), drawn);
      blade.set(-s * 0.55, 0.62, -0.5).lerp(tmpB.set(-s * 0.12, Math.cos(p), Math.sin(p)), drawn).normalize(); edge.set(0, 0, -1).lerp(fwd, drawn);
      return drawn > 0.4 ? { torque: 34, force: 420, stiff: 20 } : { ...TUNE.hold, stiff: 13 };
    }
    if (this.weapon?.def.couch && ['ready', 'recover', 'windup', 'stunned'].includes(this.phase) && !this.guarding && (this.mount || this.phase !== 'windup')) {
      // Carried upright; levelled under the arm for the charge.
      const k = this.phase === 'windup' ? smooth(0, 0.42, this.phaseT) : 0; hand.set(s * (this.mount ? 0.41 : 0.32), 1.04, -0.14).lerp(tmpB.set(s * 0.25, 1.14, -0.06), k); blade.set(s * (this.mount ? -0.13 : 0.10), 0.94, this.mount ? -0.20 : -0.33).lerp(tmpB.copy(fwd).setX(-s * 0.055), k).normalize(); edge.set(1, 0, 0);
      return k > 0.5 ? { torque: 150, force: 700, stiff: 15 } : { torque: 60, force: 420, stiff: 9 };
    }
    if (this.phase === 'windup' || this.phase === 'release') {
      const rel = this.phase === 'release';
      if (this.thrust) {
        const k = rel ? smooth(0, 0.16, this.phaseT) : 0, w = smooth(0, 1, this.phaseT / this.windupTime);
        hand.set(s * (0.26 - 0.16 * k), 1.24 + 0.08 * k, -0.12 + (rel ? 0 : 0.16 * w));
        if (rel) { hand.addScaledVector(fwd, 0.16 + 0.62 * k); if (this.phaseT < 0.2) handV.copy(fwd).multiplyScalar(TUNE.strike.thrustSpeed * (0.9 + 0.15 * this.charge)); }
        else hand.z += 0.1;
        blade.copy(fwd); blade.x -= s * 0.1; blade.normalize();
        edge.set(0, -1, 0);
        return rel ? { torque: TUNE.guard.torque, force: TUNE.strike.force * 1.5, stiff: 24 } : { torque: 30, force: 260, stiff: 16 };
      }
      const T = tmpT.set(this.dir.x, this.dir.y, 0);
      if (p) { T.y *= Math.cos(p); T.z = this.dir.y * Math.sin(p); }
      let phi: number, handPhi = 0;
      if (!rel) phi = -TUNE.startAngle * (0.62 + 0.38 * smooth(0, 1, this.phaseT / this.windupTime));
      else {
        // Chase a point just ahead of where the blade really is. A heavy or blocked blade falls behind.
        const by = tmpB.set(0, 1, 0).applyQuaternion(this.weapon!.q).applyQuaternion(qi.copy(this.frameQ).conjugate());
        let a = Math.atan2(by.dot(T), by.dot(fwd));
        if (a > 2.7) a -= Math.PI * 2;
        this.swingAngle = Math.max(this.swingAngle - 0.3, a);
        phi = Math.min(TUNE.endAngle, a + TUNE.strike.lead);
        handPhi = Math.min(phi, a + 0.5);
      }
      const hp = clamp((rel ? handPhi : phi) * 0.82, -1.75, 1.3), r = 0.36 + 0.2 * Math.max(0, Math.cos(hp));
      hand.set(s * 0.05, 1.33, -0.08).addScaledVector(fwd, Math.cos(hp) * r).addScaledVector(T, Math.sin(hp) * r);
      if (this.dir.y > 0.2) hand.y += 0.06;
      blade.copy(fwd).multiplyScalar(Math.cos(phi)).addScaledVector(T, Math.sin(phi));
      edge.copy(fwd).multiplyScalar(-Math.sin(phi)).addScaledVector(T, Math.cos(phi));
      if (rel) {
        // The body's own turn adds to or steals from the blow.
        const into = clamp(1 + this.bodyTurn * 0.14, 0.6, 1.4), power = (1 + 0.14 * this.charge) * into * (this.landed ? 0.35 : 1);
        const ease = 1 - smooth(TUNE.endAngle - 0.6, TUNE.endAngle, this.swingAngle);
        const w = TUNE.strike.spin * into * ease * (0.45 + 0.55 * this.strength);
        spin.crossVectors(fwd, T).multiplyScalar(w);
        handV.copy(fwd).multiplyScalar(-Math.sin(hp)).addScaledVector(T, Math.cos(hp)).multiplyScalar(w * 0.82 * r);
        return { torque: TUNE.strike.torque * power, force: TUNE.strike.force * power, stiff: 13 };
      }
      return { ...TUNE.hold, torque: TUNE.hold.torque * 1.3, stiff: 15 };
    }
    if (this.guarding) {
      const gx = this.gx, gy = this.gy, hi = smooth(0.2, 0.8, gy), lo = smooth(0.15, 0.55, -gy) * (1 - hi);
      const g = TUNE.pose;
      hand.set(s * 0.02 + gx * g.hx, g.hy + gy * 0.1 - 0.07 * tired, g.hz);
      blade.set(gx * g.tx, 1, g.tz);
      // High guard: hand up on the weapon side, blade across the head, tip dropping to cover the far shoulder.
      if (hi > 0) { hand.lerp(tmpB.set(s * g.ux + gx * 0.1, g.uy, g.uz), hi); blade.lerp(tmpB.set(-s, 0.18 + g.ut * gx * s, -0.1), hi); }
      if (lo > 0) { hand.lerp(tmpB.set(s * 0.12 + gx * 0.28, 1.18, -0.42), lo); blade.lerp(tmpB.set(gx * 0.5 - s * 0.1, -0.8, -0.35), lo); }
      blade.normalize();
      this.meet(hand, blade);
      edge.set(gx >= 0 ? 1 : -1, 0, -0.6); if (hi > 0.5) edge.set(0, 1, -0.4);
      return { ...TUNE.guard, stiff: 21 };
    }
    if (this.fin) return this.finishPose(hand, blade, edge);
    if (this.phase === 'throw') {
      const k = smooth(0.2, 0.32, this.phaseT);
      hand.set(s * (0.3 - 0.12 * k), 1.6 - 0.06 * k, 0.16 - 0.72 * k); blade.set(0, 0.5 - 0.35 * k + Math.sin(p) * k, 0.86 - 1.8 * k).normalize(); edge.set(0, -0.86, 0.5);
      return { torque: 40, force: 420, stiff: 20 };
    }
    if (this.phase === 'punch') {
      const k = smooth(0.1, 0.2, this.phaseT) * (1 - smooth(0.26, 0.42, this.phaseT));
      hand.set(s * (0.3 - 0.24 * k), 1.36 + 0.2 * k, -0.08 - 0.5 * k); blade.set(s * 0.25, 0.9, 0.35).normalize(); edge.set(0, -0.3, -0.95);
      return { torque: 40, force: 420, stiff: 24 };
    }
    if (this.atEase && this.phase === 'ready') {
      hand.set(s * 0.3, 0.86, 0.02); blade.set(s * 0.25, -0.95, 0.3).normalize(); edge.set(0, -0.3, -0.95);
      return { ...TUNE.hold, stiff: 9 };
    }
    // At rest: each man his own way, sinking as the arm tires; the point is never quite still.
    const q = this.stance, sway = this.phase === 'ready' ? 1 : 0; hand.set(s * q.hand[0] + 0.012 * sway * Math.sin(this.time * 1.7 + this.id), q.hand[1] - 0.12 * tired + 0.01 * sway * Math.sin(this.breath * 2), q.hand[2]);
    const rest = this.phase === 'ready' && this.rise < 0 ? 1 - this.taut : 0;
    blade.set(s * q.blade[0] + 0.07 * sway * Math.sin(this.time * 1.9 + this.id), q.blade[1] - 0.75 * tired + 0.05 * sway * Math.cos(this.time * 1.4), q.blade[2]).normalize();
    if (rest > 0) {
      // Nobody in reach: a sword hangs by the leg, a spear stands on its butt, a mace lies on the shoulder.
      const d = this.weapon?.def, heavy = !!d && !d.canThrust, long = !!d && (d.length > 1.5 || d.id === 'spear'), e = smooth(0, 1, rest);
      hand.lerp(heavy ? tmpB.set(s * 0.27, 1.16, -0.2) : long ? tmpB.set(s * 0.33, 1.04, -0.14) : tmpB.set(s * 0.33, 0.86, -0.08), e); blade.lerp(heavy ? tmpB.set(s * 0.1, 0.55, 0.82) : long ? tmpB.set(s * 0.06, 0.985, -0.1) : tmpB.set(s * 0.2, -0.62, -0.75), e).normalize();
      if (this.auto && !long && d) { // now and then he turns the weapon over in his hand
        const u = (this.time * 0.17 + this.id * 0.29) % 1, k = smooth(0, 0.16, u); if (k < 1) { const a = k * Math.PI * 2, y = blade.y, z = blade.z, c = Math.cos(a), sn = Math.sin(a); blade.set(blade.x, y * c - z * sn, y * sn + z * c); hand.z -= 0.14 * Math.sin(Math.PI * k); hand.y += 0.1 * Math.sin(Math.PI * k); }
      }
    }
    { const g = this.gloat; if (g > 0) { /* the blade goes out to the side and stops short: what was on it flies on */ const a = this.after, up = g * smooth(0.45, 0.72, a) * (1 - smooth(0.78, 0.9, a)), out = g * smooth(0.78, 0.9, a) * (1 - smooth(1.15, 1.7, a)); if (up > 0) { hand.lerp(tmpB.set(s * 0.16, 1.12, -0.36), up); blade.lerp(tmpB.set(-s * 0.5, 0.25, -0.8), up).normalize(); } if (out > 0) { hand.lerp(tmpB.set(s * 0.46, 0.95, -0.16), out); blade.lerp(tmpB.set(s * 0.72, -0.6, -0.35), out).normalize(); } } }
    if (this.rise >= 0) { // the fist on the ground, the weapon flat beside it, until he is up on his knee
      const k = 1 - smooth(0.42, 0.7, this.rise), z = this.supine ? 0.32 : -0.36; hand.lerp(tmpB.set(s * 0.34, 0.12 - this.origin.y, z), k); blade.lerp(tmpB.set(s * 0.25, 0.04, -1), k).normalize(); edge.set(1, 0, 0); return { torque: 26, force: 260, stiff: 13 };
    }
    edge.set(0, -0.75, -0.62);
    if (this.phase === 'recover') { hand.set((this.dir.x * 0.18 + s * 0.08) * (1 - 0.6 * this.both), 1.02, -0.36); return { torque: TUNE.hold.torque * 0.6, force: 200, stiff: 8 }; }
    if (this.phase === 'stunned') { hand.set(s * 0.33, 0.98, -0.18); blade.set(s * 0.2, 0.1, -0.95).normalize(); return { torque: 5, force: 90, stiff: 6 }; }
    if (this.phase === 'kick' || this.phase === 'shove') { hand.set(s * 0.34, 1.12, -0.12); blade.set(s * 0.3, 0.9, -0.2).normalize(); }
    return { ...TUNE.hold, stiff: 12 };
  }

  /** Finishing moves are aimed at the body where it really lies. */
  private finishPose(hand: Vector3, blade: Vector3, edge: Vector3) {
    const f = this.fin!, t = this.phaseT, b = f.foe.rig.parts, s = this.side, L = this.weapon?.def.length ?? 0.3, P = m1;
    const neck = b.head.chunk === 0 && !b.head.keep.length, bs = BEATS[f.kind];
    if (bs) {
      let n = bs.findIndex((q) => t < q.at + 0.22); if (n < 0) n = bs.length - 1; const q = bs[n];
      if (q.on === 'arm' || q.on === 'leg') P.copy(limbOf(f.foe, q.on).p); else if (q.on === 'belly') b.pelvis.toWorld(P.set(0, 0.16, 0), P); else if (q.on === 'back') b.chest.toWorld(P.set(0, 0, 0.02), P); else if (q.on === 'neck') b.head.toWorld(P.set(0, -0.112, 0.012), P); else b.head.toWorld(P.set(0, q.on === 'face' ? -0.01 : 0.05, 0), P);
      P.sub(this.origin).applyQuaternion(qe2.copy(this.frameQ).conjugate());
      if (q.go === 'stab') {
        const inn = smooth(q.at - 0.13, q.at, t), pull = f.kind === 'spit' ? 1.2 : q.at + 0.32, out = smooth(pull, pull + 0.2, t), back = smooth(0, 0.35, t), rise = q.on === 'face' ? -0.12 : 0.08;
        blade.set(s * 0.05, rise, -1).normalize(); hand.copy(P).addScaledVector(blade, -(L + 0.05 + 0.22 * back - (q.on === 'face' ? 0.32 : 0.52) * inn + 0.55 * out)); edge.set(-s, 0, 0); return { torque: 60, force: 850, stiff: 26 };
      }
      return this.hewing(P, q.go === 'flat', n ? Math.max(0.12, t - q.at + 0.73) : t, L, s, hand, blade, edge);
    }
    if (f.kind === 'impale') b.chest.toWorld(P.set(-0.02, 0.05, 0), P); else if (f.kind === 'open') b.pelvis.toWorld(P.set(0, 0.1, -0.1), P);
    else if (f.kind === 'behead' || f.kind === 'throat') { if (neck) b.head.toWorld(P.set(0, -0.112, 0.012), P); else b.chest.toWorld(P.set(0, 0.24, 0), P); } else b.head.toWorld(P.set(0, 0.03, 0), P);
    P.sub(this.origin).applyQuaternion(qe2.copy(this.frameQ).conjugate());
    if (f.kind === 'impale') {
      const up = smooth(0, 0.45, t), down = smooth(0.52, 0.62, t), out = smooth(1.02, 1.28, t);
      blade.set(0, -0.96, -0.28); hand.copy(P).addScaledVector(blade, -(L - 0.17 + 0.42 * up * (1 - down) + 0.5 * out)); edge.set(1, 0, 0);
      return { torque: 60, force: 800, stiff: 26 };
    }
    if (f.kind === 'open') {
      const inn = smooth(0.24, 0.36, t), rip = smooth(0.6, 0.8, t), out = smooth(0.86, 1.05, t);
      blade.set(s * 0.42 * rip - s * 0.05, 0.05, -1).normalize(); hand.copy(P).addScaledVector(blade, -(L + 0.12 - 0.27 * inn + 0.35 * out)); hand.x -= s * 0.16 * rip; edge.set(-s, 0, 0);
      return { torque: 60, force: 800, stiff: 26 };
    }
    if (f.kind === 'throat') {
      const lay = smooth(0, 0.32, t), draw = smooth(0.38, 0.6, t);
      hand.set(P.x + s * (0.32 + 0.42 * draw), P.y - 0.02, P.z + 0.14 - 0.05 * lay); blade.set(-s, 0.06, -0.12).normalize(); edge.set(0, 0, -1);
      return { torque: 50, force: 600, stiff: 22 };
    }
    return this.hewing(P, f.kind === 'behead', t, L, s, hand, blade, edge);
  }
  /** Overhand: swing round a point at the shoulder so the strong part of the blade meets the mark. */
  private hewing(P: Vector3, flat: boolean, t: number, L: number, s: number, hand: Vector3, blade: Vector3, edge: Vector3) {
    const c = m2.set(s * 0.08, 1.3, -0.1), to = m3.copy(P).sub(c), far = to.length() || 1; to.multiplyScalar(1 / far);
    const travel = flat ? m4.set(-0.72 * s, -0.7, 0) : m4.set(-0.06 * s, -1, 0); travel.addScaledVector(to, -travel.dot(to)).normalize();
    const phi = -0.5 - 1.6 * smooth(0, 0.5, t) + 2.5 * smooth(0.58, 0.8, t) ** 1.4, hp = phi * 0.8, r = clamp(far - 0.6 * L, 0.18, 0.56);
    hand.copy(c).addScaledVector(to, Math.cos(hp) * r).addScaledVector(travel, Math.sin(hp) * r);
    blade.copy(to).multiplyScalar(Math.cos(phi)).addScaledVector(travel, Math.sin(phi)); edge.copy(to).multiplyScalar(-Math.sin(phi)).addScaledVector(travel, Math.cos(phi));
    return { torque: 70, force: 800, stiff: 26 };
  }

  /**
   * Choosing the line is the player's job; finding the blade along that line is the trained arm's.
   * If the guard is on the side the blow is coming from, steer the strong part of our blade
   * across where theirs is about to be. A wrong guess gets no help at all.
   */
  private sweep = 0;
  private meet(hand: Vector3, blade: Vector3) {
    this.cover = 0;
    const o = this.threat ?? this.foe, w = o?.weapon;
    if (o?.phase !== 'release' && o?.phase !== 'windup') this.sweep = 0;
    if (!o || !w || !(o.phase === 'release' || (o.phase === 'windup' && o.phaseT > o.windupTime * 0.7))) return;
    let match: number;
    if (o.thrust) match = 1 - smooth(0.45, 0.8, Math.hypot(this.gx, Math.max(0, this.gy)));
    else {
      const l = Math.hypot(this.gx, this.gy);
      match = l < 0.25 ? 0 : smooth(0.5, 0.8, (this.gx * o.dir.x - this.gy * o.dir.y) / l) * smooth(0.25, 0.5, l);
    }
    if (match <= 0) return;
    const inv = qe2.copy(this.frameQ).conjugate(), ahead = 0.05;
    const p = m1.copy(w.v).multiplyScalar(ahead).add(w.p).sub(this.origin).applyQuaternion(inv);
    const u = m2.set(0, 1, 0).applyQuaternion(w.q);
    u.addScaledVector(m3.crossVectors(w.w, u), ahead).applyQuaternion(inv).normalize();
    // Meet it about a forearm's length in front of the chest.
    const plane = -0.44;
    let s = u.z > 0.15 ? (plane - p.z) / u.z : w.def.length * 0.5;
    s = clamp(s, 0.18, w.def.length * 0.85);
    const c = m3.copy(p).addScaledVector(u, s);
    if (Math.abs(c.x) > 0.85 || c.y > 2.1 || c.y < 0.35 || c.z < -1.1) return;
    if (o.thrust) {
      // Beat a thrust aside: sweep through it from whichever side our blade is on.
      const mine = m4.copy(hand).addScaledVector(blade, this.weapon!.def.length * 0.4).x;
      if (this.sweep === 0) this.sweep = mine < c.x ? 1 : -1;
      c.x += this.sweep * (o.phase === 'release' ? 0.44 : -0.12); // tools/thrusts.ts: 0.28 stopped 56 in 100, this 99
    }
    else {
      // Never give ground along the blow's travel: hold the stance's line, pushed slightly into it.
      m4.copy(hand).addScaledVector(blade, this.weapon!.def.length * 0.4);
      const tx = -o.dir.x, ty = o.dir.y, hold = m4.x * tx + m4.y * ty - 0.07, now = c.x * tx + c.y * ty;
      c.x += tx * (hold - now); c.y += ty * (hold - now);
    }
    // Turn our blade square across theirs, keeping the way the stance was pointing.
    m4.copy(blade).addScaledVector(u, -blade.dot(u));
    if (m4.lengthSq() < 0.05) return;
    m4.normalize();
    const k = match * 0.9;
    this.cover = match;
    blade.lerp(m4, k).normalize();
    hand.lerp(c.addScaledVector(blade, -this.weapon!.def.length * 0.4), k);
  }

  /** Where a dying man's hand goes: to the hurt place, or, for one in three, out to the side to catch himself. */
  private sore(at: Vector3, s: number) {
    const on = this.flinch?.part ?? this.lastPart, far = (this.id * 7 + (s > 0 ? 1 : 0)) % 3 === 0; if (far) { at.set(s * 0.5, 0.92, -0.22); return; }
    if (on === 'head') at.set(s * 0.07, 1.58, -0.16); else if (on === 'chest') at.set(s * 0.05, 1.24 + 0.03 * s, -0.15); else at.set(s * 0.06, 1.02, -0.15);
  }
  private lastPart: PartName = 'chest';
  /** Radians per second of body turn that go WITH the current swing (negative works against it). */
  get bodyTurn() { return this.thrust ? 0 : -this.dir.x * this.yawRate; }

  private driveArms(dt: number, tone: number) {
    const parts = this.rig.parts, chest = parts.chest;
    const up = parts[this.weaponUpper], fore = parts[this.weaponFore];
    const hand = h1, blade = h2, edge = h3, hv = h4, spin = h5;
    const lim = this.weaponPose(hand, blade, edge, hv, spin); if (this.mien && !this.weapon) this.lounge(this.side, hand, dt); if (this.sinkT > 0 && !this.weapon) this.sore(hand, this.side);
    this.toWorld(hand);
    blade.applyQuaternion(this.frameQ); edge.applyQuaternion(this.frameQ); hv.applyQuaternion(this.frameQ); spin.applyQuaternion(this.frameQ);
    const sh = h6.set(this.side * DIM.shoulderX, DIM.shoulderY - DIM.chestY, 0).applyQuaternion(chest.q).add(chest.p);
    const reach = (DIM.upperArm + DIM.foreArm) * 0.97;
    tmp1.copy(hand).sub(sh); if (tmp1.length() > reach) hand.copy(sh).add(tmp1.setLength(reach));
    const str = this.strength * tone * Math.min(1, this.armTone);
    const w = this.weapon;
    if (w) {
      w.readVel();
      edge.addScaledVector(blade, -edge.dot(blade)).normalize();
      // Either edge will do on a double-edged blade: use the nearer one.
      tmp2.set(1, 0, 0).applyQuaternion(w.q);
      if (tmp2.dot(edge) < 0 && !w.def.single) edge.negate();
      basis(edge, blade, qa);
      rotErr(w.q, qa, tmp3);
      const wantW = tmp3.multiplyScalar(lim.stiff);
      // Do not ask the wrist for more than it could ever give.
      if (wantW.length() > 24) wantW.setLength(24);
      if (spin.lengthSq() > 0) { // keep plane-correction but use the swing's own speed along the cut
        tmp4.copy(spin).normalize(); wantW.addScaledVector(tmp4, -wantW.dot(tmp4)).add(spin);
      }
      wantW.addScaledVector(Y, this.yawRate);
      const wantV = tmp4.copy(hand).sub(w.p).multiplyScalar(lim.stiff);
      if (wantV.length() > 6) wantV.setLength(6);
      if (hv.lengthSq() > 0) { tmp5.copy(hv).normalize(); const al = wantV.dot(tmp5); wantV.addScaledVector(tmp5, -al).add(hv); }
      const pel = parts.pelvis;
      wantV.x += pel.v.x; wantV.z += pel.v.z;
      // Desired velocity at the balance point.
      tmp5.copy(w.com).sub(w.p); tmp6.crossVectors(wantW, tmp5).add(wantV).sub(w.v);
      const force = tmp6.multiplyScalar((w.mass * 0.45) / dt); force.y += w.mass * 9.81;
      if (force.length() > lim.force * str) force.setLength(lim.force * str);
      tmp5.copy(wantW).sub(w.w);
      const torque = w.inertiaMul(tmp5, tmp1).multiplyScalar(0.45 / dt);
      if (torque.length() > lim.torque * str) torque.setLength(lim.torque * str);
      w.v.addScaledVector(force, dt / w.mass);
      w.invInertiaMul(torque, tmp5); w.w.addScaledVector(tmp5, dt);
      w.writeVel();
      chest.v.addScaledVector(force, (-0.5 * dt) / chest.mass);
      // Work done tires the arm.
      const work = Math.abs(force.dot(w.v)) + Math.abs(torque.dot(w.w));
      this.stamina -= work * dt * (this.phase === 'release' ? 0.00055 : 0.00012);
      w.velAt(tmp1.set(0, w.def.length, 0).applyQuaternion(w.q).add(w.p), this.tipVel);
      if (this.phase === 'release') this.peakTip = Math.max(this.peakTip, this.tipVel.length());
    }
    // Weapon arm follows the grip, elbow out and down.
    const target = w ? tmp1.copy(w.p).lerp(hand, 0.35) : tmp1.copy(hand);
    const elbow = tmp2.set(this.side * (this.phase === 'windup' || this.phase === 'release' ? 0.75 : 0.32), -0.9, 0.35); if (w?.def.bow && this.phase === 'windup') elbow.set(this.side * 0.9, -0.3, 0);
    if (hand.y > sh.y + 0.05) elbow.set(this.side * 1, 0.1, 0.1);
    if (this.armDamage() >= 1 && !this.weapon) { target.set(this.side * 0.07, -(DIM.upperArm + DIM.foreArm) * 0.97, -0.05).applyQuaternion(this.frameQ).add(sh); elbow.set(this.side * 0.4, 0, 1); } /* a broken arm hangs */
    twoBone(sh, target, DIM.upperArm, DIM.foreArm, elbow.applyQuaternion(this.frameQ), false, qa, qb);
    const numb = this.flinch && this.flinch.k > 0.25 ? this.flinch : null, dead = (d: number) => (numb && (numb.part === (d > 0 ? 'upperArmR' : 'upperArmL') || numb.part === (d > 0 ? 'foreArmR' : 'foreArmL')) ? 1 - 0.85 * (1 - smooth(0.5, 1, numb.t / numb.dur)) * Math.min(1, numb.k * 1.4) : 1);
    const at = tone * (this.armDamage() >= 1 ? 0.12 : 1) * (this.phase === 'stunned' && this.rise < 0 ? 0.55 : 1) * dead(this.side), quick = this.phase === 'punch' ? 1.6 : 1;
    if (this.rig.has(this.weaponUpper)) drive(up, qa, 30, 0.45, 900 * (this.armDamage() >= 1 ? 0.35 * tone : at) * quick * dt, 0);
    if (this.rig.has(this.weaponFore)) drive(fore, qb, 30, 0.45, 1000 * at * quick * dt, 0);

    // Off arm: balance, shoving, clutching, begging.
    const o = -this.side, oUp = parts[o > 0 ? 'upperArmR' : 'upperArmL'], oFore = parts[o > 0 ? 'foreArmR' : 'foreArmL'];
    const oh = h1.set(o * 0.19, 1.06, -0.3);
    if (this.phase === 'windup') oh.set(o * 0.2, 1.3, -0.36);
    else if (this.phase === 'release') oh.set(o * 0.3, 1.0, -0.06);
    else if (this.guarding) oh.set(o * 0.25, 1.0, -0.12); // free hand kept low, out of the blade's way
    else if (this.phase === 'shove') { const k = smooth(0.1, 0.2, this.phaseT) * (1 - smooth(0.3, 0.5, this.phaseT)); oh.set(o * (0.2 - 0.1 * k), 1.28, -0.2 - 0.38 * k); }
    else if (this.phase === 'kick') oh.set(o * 0.45, 1.25, -0.1);
    else if (this.phase === 'yield') oh.set(o * 0.3, 1.5, -0.4);
    else if (this.phase === 'pickup') oh.set(o * 0.2, 1.0, -0.2);
    else if (this.phase === 'grab') { const k = smooth(0.02, 0.16, this.phaseT) * (1 - smooth(0.3, 0.42, this.phaseT)); oh.set(o * (0.2 - 0.12 * k), 1.36, -0.22 - 0.42 * k); }
    else if (this.phase === 'throw') oh.set(o * 0.18, 1.42, -0.5);
    else if (this.vit.spilled) oh.set(o * 0.03, 1.03, -0.17); // holding himself together
    else if (this.vit.windpipe < 0.7) oh.set(o * 0.04, 1.47, -0.13);
    else if (this.armDamage() > 0.5) oh.set(this.side * 0.1, 1.1, -0.2);
    else if (this.wounds.chest > 0.35 || this.wounds.pelvis > 0.35) oh.set(o * 0.05, 1.08, -0.16);
    // A man who is hit puts his hand where it hurts.
    if (numb && numb.k > 0.4 && this.phase === 'stunned') { if (numb.part === 'head') oh.set(o * 0.06, 1.6, -0.2); else if (numb.part === 'pelvis') oh.set(0, 1.0, -0.17); else if (numb.part === 'chest') oh.set(o * 0.02, 1.25, -0.2); else if (/fore|upper/.test(numb.part)) oh.set(this.side * 0.12, 1.15, -0.2); else oh.set(o * 0.3, 0.85, -0.25); }
    if (this.mien) this.lounge(o, oh, dt); if (this.sinkT > 0) this.sore(oh, o); if (this.rise >= 0) { const u = this.rise; oh.set(o * 0.34, 0.1 - this.origin.y, this.supine ? 0.34 : -0.4); if (u > 0.4) oh.lerp(tmpB.set(o * 0.14, 0.62, -0.34), smooth(0.4, 0.6, u)); if (u > 0.75) oh.lerp(tmpB.set(o * 0.2, 1.05, -0.3), smooth(0.75, 1, u)); }
    if (this.air > 0) oh.set(o * 0.42, 1.35, -0.1);
    if (this.weapon?.def.bow && (this.phase === 'windup' || this.phase === 'release')) {
      // The string hand: to the quiver, to the string, and back to the ear.
      const k = this.phaseT / this.windupTime, c = Math.cos(this.pitch), sn = Math.sin(this.pitch);
      if (this.phase === 'release') oh.set(o * 0.2, 1.48 - 0.3 * sn, 0.14 + 0.12 * smooth(0, 0.1, this.phaseT)); else { const far = 0.52 - 0.6 * this.pull; oh.set(o * 0.03, 1.47 + sn * far, -c * far); if (k < 0.12) oh.lerp(tmpB.set(o * 0.3, 0.95, 0.05), 1 - k / 0.12); }
    }
    if (this.phase === 'swap') oh.set(o * 0.2, 0.98, -0.1);
    { const hold = !!w && this.twoHanded && (this.phase === 'windup' || this.phase === 'release' || this.phase === 'recover' || (!!this.fin && !['open', 'throat', 'face', 'back', 'spit'].includes(this.fin.kind)) || (this.phase === 'ready' && !this.guarding && this.taut > 0.6)), stab = !!w && this.fin?.kind === 'impale' && !this.shield && !this.holding && !this.mount && this.canHold(-this.side); this.both = clamp(this.both + (hold || stab ? 11 : -7) * dt, 0, w && (stab || this.twoHanded) ? 1 : 0);
      /* The off fist closes on the butt, under the other: from there it can follow the haft all the way round. */ if (w && this.both > 0) oh.lerp(w.velAt(tmpB.set(0, w.def.length < 0.5 ? -0.03 : -0.095, 0).applyQuaternion(w.q).add(w.p), tmp6).multiplyScalar(0.022).add(tmpB).sub(this.origin).applyQuaternion(qi.copy(this.frameQ).conjugate()), smooth(0, 1, this.both)); }
    if (w?.def.couch && !this.shield && this.phase !== 'pickup' && this.phase !== 'punch') { oh.copy(w.p).addScaledVector(tmpB.set(0, 1, 0).applyQuaternion(w.q), 0.42).sub(this.origin).applyQuaternion(qi.copy(this.frameQ).conjugate()); }
    else if (this.mount && !this.shield && (this.phase === 'ready' || this.phase === 'release' || this.phase === 'recover' || (this.phase === 'windup' && !w?.def.bow))) oh.set(0, 1.62 - 0.36, -0.34).setY(1.04); // the rein hand
    if (this.pacing >= 0 && !this.shield) { const a = Math.sin(this.pacing * 2 * Math.PI + (o > 0 ? 2.4 : -0.7)); oh.set(o * (0.24 - 0.06 * a), 1.08 + 0.12 * a, -0.18 - 0.26 * a); }
    if (this.shield) { this.carry(o, oh, dt, tone); return; }
    this.toWorld(oh);
    if (this.holding) this.holding.rig.parts.chest.toWorld(oh.set(0.05, 0.12, -0.13), oh);
    const osh = h6.set(o * DIM.shoulderX, DIM.shoulderY - DIM.chestY, 0).applyQuaternion(chest.q).add(chest.p), broken = this.armDamage(o) >= 1; if (broken) oh.set(o * 0.07, -(DIM.upperArm + DIM.foreArm) * 0.97, -0.05).applyQuaternion(this.frameQ).add(osh);
    twoBone(osh, oh, DIM.upperArm, DIM.foreArm, (broken ? tmp2.set(o * 0.4, 0, 1) : w?.def.bow && this.phase === 'windup' ? tmp2.set(o * 0.9, 0.35, 0.6) : tmp2.set(o * 0.35, -0.9, 0.35)).applyQuaternion(this.frameQ), false, qa, qb);
    const ot = tone * (this.armDamage(o) >= 1 ? 0.12 : 1) * dead(o) * (1 + this.both), firm = 20 + 18 * this.both;
    if (oUp.chunk === 0) drive(oUp, qa, firm, 0.4, 600 * (this.armDamage(o) >= 1 ? 0.35 * tone : ot) * dt, 0);
    if (oFore.chunk === 0) drive(oFore, qb, firm, 0.4, 700 * ot * dt, 0);
  }

  /** The shield arm: covers the side at rest, and goes where the guard is put. */
  private carry(o: number, at: Vector3, dt: number, tone: number) {
    const s = this.shield!, parts = this.rig.parts, chest = parts.chest, n = h2.set(o * 0.3, 0.06, -1), ph = this.phase, tired = 1 - smooth(0.05, 0.45, this.stamina);
    if (this.guarding) {
      at.set(o * 0.05 + this.gx * 0.24, 1.2 + this.gy * 0.27 - 0.05 * tired, -0.44); n.set(this.gx * 0.35, this.gy * 0.3 + 0.04, -1);
      // Shift the boards a little to where his weapon is really coming through.
      const w = (this.threat ?? this.foe)?.weapon, who = this.threat ?? this.foe; if (w && who && (who.phase === 'release' || who.phase === 'windup')) {
        const inv = qe2.copy(this.frameQ).conjugate(), p = m1.copy(w.v).multiplyScalar(0.05).add(w.p).sub(this.origin).applyQuaternion(inv), u = m2.set(0, 1, 0).applyQuaternion(w.q).applyQuaternion(inv);
        const k = clamp(u.z > 0.15 ? (-0.44 - p.z) / u.z : w.def.length * 0.6, 0.15, w.def.length); p.addScaledVector(u, k); m3.set(p.x - at.x, p.y - at.y, 0); const l = m3.length(); if (l < 0.75) { if (l > 0.2) m3.setLength(0.2); at.add(m3); this.cover = 1 - smooth(0.2, 0.6, l); }
      }
    } else if (ph === 'release') { at.set(o * 0.3, 1.12, -0.16); n.set(o * 0.9, 0.05, -0.8); }
    else if (ph === 'windup') { at.set(o * 0.12, 1.24, -0.4); n.set(o * 0.15, 0.08, -1); }
    else if (ph === 'shove') { const k = smooth(0.06, 0.18, this.phaseT) * (1 - smooth(0.3, 0.5, this.phaseT)); at.set(o * (0.18 - 0.1 * k), 1.25, -0.28 - 0.32 * k); n.set(0, 0.05, -1); }
    else if (ph === 'stunned') { at.set(o * 0.3, 0.98, -0.18); n.set(o * 0.8, 0.3, -0.7); }
    else if (ph === 'ready' || ph === 'recover') at.set(o * 0.17, 1.17 - 0.08 * tired, -0.36);
    if (this.air > 0) at.set(o * 0.32, 1.3, -0.2);
    this.toWorld(at); n.normalize().applyQuaternion(this.frameQ);
    const sh = h6.set(o * DIM.shoulderX, DIM.shoulderY - DIM.chestY, 0).applyQuaternion(chest.q).add(chest.p), reach = (DIM.upperArm + DIM.foreArm) * 0.95; tmp1.copy(at).sub(sh); if (tmp1.length() > reach) at.copy(sh).add(tmp1.setLength(reach));
    const str = this.strength * tone * (1 - 0.6 * Math.min(1, this.armDamage(o))); s.readVel();
    const y = tmp1.set(0, 1, 0).addScaledVector(n, -n.y).normalize(), x = tmp2.crossVectors(y, tmp3.copy(n).negate()).normalize(); basis(x, y, qa); rotErr(s.q, qa, tmp3);
    const wantW = tmp3.multiplyScalar(15); if (wantW.length() > 16) wantW.setLength(16); wantW.addScaledVector(Y, this.yawRate);
    const wantV = tmp4.copy(at).sub(s.p).multiplyScalar(17); if (wantV.length() > 5) wantV.setLength(5); wantV.x += parts.pelvis.v.x; wantV.z += parts.pelvis.v.z;
    tmp5.copy(s.com).sub(s.p); tmp6.crossVectors(wantW, tmp5).add(wantV).sub(s.v); const force = tmp6.multiplyScalar((s.mass * 0.45) / dt), most = (this.guarding ? 520 : 340) * str; force.y += s.mass * 9.81; if (force.length() > most) force.setLength(most);
    const torque = s.inertiaMul(tmp5.copy(wantW).sub(s.w), tmp1).multiplyScalar(0.45 / dt), tm = (this.guarding ? 34 : 20) * str; if (torque.length() > tm) torque.setLength(tm);
    s.v.addScaledVector(force, dt / s.mass); s.invInertiaMul(torque, tmp5); s.w.addScaledVector(tmp5, dt); s.writeVel(); chest.v.addScaledVector(force, (-0.5 * dt) / chest.mass);
    twoBone(sh, tmp1.copy(s.p).lerp(at, 0.35), DIM.upperArm, DIM.foreArm, tmp2.set(o * 0.8, -0.9, 0.2).applyQuaternion(this.frameQ), false, qa, qb); const oUp = parts[o > 0 ? 'upperArmR' : 'upperArmL'], oFore = parts[o > 0 ? 'foreArmR' : 'foreArmL'], ot = tone * (this.armDamage(o) >= 1 ? 0.12 : 1);
    if (oUp.chunk === 0) drive(oUp, qa, 26, 0.45, 800 * ot * dt, 0); if (oFore.chunk === 0) drive(oFore, qb, 26, 0.45, 900 * ot * dt, 0);
  }

  /** Dead and lying still: nothing more to work out until something moves him. */
  cold = false; private chill = 0; /** Down for good, and past struggling. */ private spent = false;
  /** Called now and then. Once the dead have come to rest the engine may leave them alone. */
  settle(dt: number) {
    this.spent = this.alive && this.dying && this.phase === 'down' && this.phaseT > 11 && this.pinned <= 0;
    if ((this.alive && !this.spent) || this.support > 0 || this.rig.list.some((r) => r.lost)) { this.chill = 0; this.cold = false; return; }
    this.chill += dt; if (this.chill < 1.5) return; for (const r of this.rig.list) r.doze(true);
    this.cold = this.rig.list.every((r) => r.still);
  }
  read() { if (!this.cold) for (const r of this.rig.list) r.read(); }
  save() { for (const r of this.rig.list) r.save(); }
}

export function handOf(fore: Rigid, out = new Vector3()) {
  return out.set(0, -DIM.foreArm / 2, 0).applyQuaternion(fore.q).add(fore.p);
}

const BODY_PARTS: PartName[] = ['pelvis', 'chest', 'head', 'upperArmR', 'upperArmL', 'foreArmR', 'foreArmL', 'thighR', 'thighL'];
const LEG_R: PartName[] = ['thighR', 'shinR', 'footR'], LEG_L: PartName[] = ['thighL', 'shinL', 'footL'];
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), F = new Vector3();
const [tmp1, tmp2, tmp3, tmp4, tmp5, tmp6, tmpT, tmpB, h1, h2, h3, h4, h5, h6, eA, eB] = Array.from({ length: 16 }, () => new Vector3());
const [qa, qb, qc, qd, qi, qe] = Array.from({ length: 6 }, () => new Quaternion());

/** Rotation vector taking `from` to `to`. */
export function rotErr(from: Quaternion, to: Quaternion, out: Vector3): Vector3 {
  qe.copy(to).multiply(qi2.copy(from).conjugate());
  const s = qe.w < 0 ? -1 : 1, l = Math.hypot(qe.x, qe.y, qe.z);
  if (l < 1e-6) return out.set(0, 0, 0);
  const a = 2 * Math.atan2(l, Math.abs(qe.w));
  return out.set(qe.x, qe.y, qe.z).multiplyScalar((s * a) / l);
}
const qi2 = new Quaternion(), qe2 = new Quaternion();
/** What a man held for the finish wants: nothing. */
const HELD: Intent = idleIntent(), SEAT: Intent = idleIntent();
const [m1, m2, m3, m4] = Array.from({ length: 4 }, () => new Vector3());

/** Muscle: turn a body toward a pose, changing its spin by at most `maxDw` this step. */
function drive(r: Rigid, target: Quaternion, stiff: number, gain: number, maxDw: number, yawRate: number) {
  rotErr(r.q, target, eA).multiplyScalar(stiff);
  if (eA.length() > 28) eA.setLength(28);
  eA.y += yawRate;
  eB.copy(eA).sub(r.w).multiplyScalar(gain);
  if (eB.length() > maxDw) eB.setLength(maxDw);
  r.w.add(eB);
}
const RIDE = { lean: 0, roll: 0, up: 0 };
/** He has a bow in his hands. */
function archer0(f: Fighter) { return !!f.weapon?.def.bow; }
