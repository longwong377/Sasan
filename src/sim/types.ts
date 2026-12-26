import type { PartName } from './rig';

/** Everything a fighter can want to do. Players, AI and (later) a remote co-op player all produce this. */
export interface Intent {
  /** Strafe right, step forward; -1..1, relative to facing. */
  moveX: number; moveZ: number;
  run: boolean;
  /** Desired heading (radians, + is a left turn) and vertical aim. */
  yaw: number; pitch: number;
  /** Held to wind up; released to strike. */
  attack: boolean;
  /** The way the weapon should travel (x right, y up). */
  dirX: number; dirY: number;
  thrust: boolean;
  guard: boolean;
  /** Where the guard is held, -1..1. */
  guardX: number; guardY: number;
  feint: boolean; kick: boolean; shove: boolean; dodge: boolean; pickup: boolean;
  yield: boolean;
  crouch: boolean; jump: boolean;
  /** Body lean: right +, back +; -1..1. */
  leanX: number; leanZ: number;
  /** Seize a man at arm's length, let the weapon fly, or end a beaten man. */
  grab: boolean; hurl: boolean; finish: boolean;
  /** Throw a pot of naphtha. */ pot: boolean;
  /** Held: bind the worst wound. */ tend: boolean;
  /** Put this weapon up and take the next from the belt. */
  swap: boolean;
  /** The spot an archer looks at. */
  aim: Vec | null;
  /** Climb into the nearest empty saddle, or out of this one. */
  ride: boolean;
  /** A trained man's trick: `quick` shortens the gathering of this blow, `heavy` puts so much behind it that no guard holds. */
  quick?: number; heavy?: boolean;
  /** What a rider asks of his horse; without it, stepping forward and back sets the pace. */
  reins: { go: number; turn: number } | null;
}

export const idleIntent = (yaw = 0): Intent => ({
  moveX: 0, moveZ: 0, run: false, yaw, pitch: 0, attack: false, dirX: -0.8, dirY: -0.6, thrust: false,
  guard: false, guardX: 0.3, guardY: 0.2, feint: false, kick: false, shove: false, dodge: false,
  pickup: false, yield: false, crouch: false, jump: false, leanX: 0, leanZ: 0, grab: false, hurl: false, finish: false, pot: false, tend: false, swap: false, aim: null, ride: false, reins: null,
});

export type Art = 'smash' | 'flurry' | 'lie' | 'rush' | 'stone' | 'cast';
export type HitKind = 'cut' | 'thrust' | 'blunt' | 'flat';
export type FinishKind = 'behead' | 'impale' | 'open' | 'crush' | 'throat' | 'cleave' | 'quarter' | 'hew' | 'split' | 'face' | 'back' | 'spit' | 'pulp' | 'stave';
export type Severity = 'graze' | 'cut' | 'deep' | 'ruined' | 'fatal';

export interface Vec { x: number; y: number; z: number }

export type SimEvent =
  | { type: 'ward'; who: number; cause: string; /** By luck, not by a gift. */ lucky?: boolean }
  | { type: 'swing'; who: number; thrust: boolean }
  | { type: 'whiff'; who: number }
  /** Fought off a killing blow. */
  | { type: 'escape'; who: number; foe: number }
  | {
      type: 'hit'; attacker: number; victim: number; kind: HitKind; part: PartName; severity: Severity;
      speed: number; energy: number; edgeAngle: number; weapon: string; pos: Vec; dir: Vec; why: string;
      /** Contact point in the struck part's own frame, for drawing the wound. */
      local: Vec; bodyTurn: number;
      /** Share of the damage needed to kill (head, chest, belly) or to ruin the limb. */
      harm: number;
      /** True when the victim is practising, so the wound is only reported. */
      safe: boolean;
      /** What the blow met and did, in plain words. */
      met: { id: string; word: string; through: boolean }[]; notes: string[]; broke: string | null; spill: boolean;
      /** Which loose piece of the victim was struck; 0 is the man himself. */
      chunk: number;
      /** The opening, in the struck part's own frame: middle of the mouth, along the blade, into the body, half length, depth (m). */
      gash: { at: Vec; u: Vec; d: Vec; half: number; depth: number } | null;
      /** Where armour or cloth gave way, in the part's own frame. */
      holes: { id: string; at: Vec }[];
      thrown: boolean;
    }
  | {
      /** A part came off along a plane (part frame; normal points to the piece that left). */
      type: 'sever'; who: number; part: PartName; from: number; chunk: number; at: Vec; normal: Vec; lost: PartName[]; moved: PartName[]; by: number; name: string;
    }
  | { type: 'strip'; who: number; piece: string; pos: Vec; vel: Vec; spin: Vec }
  | { type: 'collapse'; who: number; cause: string }
  | { type: 'grab'; who: number; foe: number; on: boolean }
  | { type: 'hurl'; who: number }
  | { type: 'draw'; who: number } | { type: 'loose'; who: number; pos: Vec; pull: number } | { type: 'stick'; pos: Vec; into: 'ground' | 'wall' }
  | { type: 'hoof'; horse: number; leg: number; pos: Vec; hard: number } | { type: 'beast'; horse: number; by: number; pos: Vec; harm: number; stopped: boolean; dead: boolean }
  | { type: 'bound'; who: number }
  | { type: 'blaze'; what: 'burst' | 'alight' | 'out' | 'toss'; pos: Vec; who: number }
  | { type: 'wild'; horse: number; what: 'flush' | 'come' | 'roar' | 'bay' | 'maul' | 'bite' | 'set'; pos: Vec; who?: number }
  | { type: 'tusker'; horse: number; what: 'trumpet' | 'mad' | 'tower' | 'trunk' | 'blind' | 'crew' | 'quake' | 'swat'; pos: Vec; who?: number }
  | { type: 'mount'; who: number; up: boolean; thrown: boolean } | { type: 'trample'; who: number; by: number; pos: Vec; hard: number }
  | { type: 'splash'; who: number; pos: Vec; /** Not water. */ hard?: boolean }
  | { type: 'jump'; who: number } | { type: 'land'; who: number; hard: number }
  | { type: 'finish'; who: number; foe: number; kind: FinishKind }
  | {
      type: 'clash'; a: number; b: number; defender: number; speed: number; energy: number; pos: Vec; heavy: boolean; /** A shield took it. */ wood?: boolean;
      result: 'parry' | 'perfect' | 'weak' | 'glance' | 'bind' | 'counter' | 'touch' | 'shield';
    }
  | { type: 'split'; who: number; pos: Vec }
  /** A lance has gone to pieces. */
  | { type: 'splinter'; who: number; pos: Vec }
  | { type: 'kick'; who: number; landed: boolean; shove: boolean; /** He was set for it, and it rebounded. */ braced?: boolean; tackle?: boolean; foe?: number }
  /** Something he is known for, about to come. */
  | { type: 'art'; who: number; art: Art }
  | { type: 'feint'; who: number }
  | { type: 'step'; who: number; pos: Vec }
  | { type: 'reel'; who: number }
  | { type: 'turn'; who: number; say: string }
  | { type: 'drop'; who: number }
  | { type: 'pickup'; who: number }
  | { type: 'fall'; who: number; dead: boolean }
  | { type: 'yield'; who: number }
  /** A dream's gift did its work. */
  | { type: 'boon'; who: number; id: string }
  | { type: 'death'; who: number; cause: string };
