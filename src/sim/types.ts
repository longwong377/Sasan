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
}

export const idleIntent = (yaw = 0): Intent => ({
  moveX: 0, moveZ: 0, run: false, yaw, pitch: 0, attack: false, dirX: -0.8, dirY: -0.6, thrust: false,
  guard: false, guardX: 0.3, guardY: 0.2, feint: false, kick: false, shove: false, dodge: false,
  pickup: false, yield: false,
});

export type HitKind = 'cut' | 'thrust' | 'blunt' | 'flat';
export type Severity = 'graze' | 'cut' | 'deep' | 'ruined' | 'fatal';

export interface Vec { x: number; y: number; z: number }

export type SimEvent =
  | { type: 'swing'; who: number; thrust: boolean }
  | { type: 'whiff'; who: number }
  | {
      type: 'hit'; attacker: number; victim: number; kind: HitKind; part: PartName; severity: Severity;
      speed: number; energy: number; edgeAngle: number; weapon: string; pos: Vec; dir: Vec; why: string;
      /** Contact point in the struck part's own frame, for drawing the wound. */
      local: Vec; bodyTurn: number;
      /** Share of the damage needed to kill (head, chest, belly) or to ruin the limb. */
      harm: number;
      /** True when the victim is practising, so the wound is only reported. */
      safe: boolean;
    }
  | {
      type: 'clash'; a: number; b: number; defender: number; speed: number; energy: number; pos: Vec; heavy: boolean;
      result: 'parry' | 'perfect' | 'weak' | 'glance' | 'bind' | 'counter' | 'touch';
    }
  | { type: 'kick'; who: number; landed: boolean; shove: boolean }
  | { type: 'feint'; who: number }
  | { type: 'step'; who: number; pos: Vec }
  | { type: 'drop'; who: number }
  | { type: 'pickup'; who: number }
  | { type: 'fall'; who: number; dead: boolean }
  | { type: 'yield'; who: number }
  | { type: 'death'; who: number; cause: string };
