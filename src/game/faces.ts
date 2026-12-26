// Who a man is to look at: the shape of his head and body, his colouring, and what his face is doing.
// Shapes are pushed about in the pose the body was modelled in, so one model gives as many people as there are numbers.
import * as THREE from 'three/webgpu';
import type { Fighter } from '../sim/fighter';

export type Folk = 'iran' | 'roman' | 'steppe' | 'arab' | 'hills';
/** What sets a man apart. Anything left out is drawn from the seed. */
export interface Person { seed: number; woman?: boolean; folk?: Folk; /** 0 = twenty, 1 = seventy. */ age?: number; build?: number; skin?: number; hair?: number; eyes?: number; /** 0 shaved, 0.4 stubble, 1 grown. */ beard?: number; scalp?: number; genes?: Partial<Record<Gene, number>>; mane?: Mane; whiskers?: Beard }
export type Mane = 'locks' | 'crop' | 'knot' | 'bunch' | 'plait'; export type Beard = 'full' | 'trim' | 'tache' | 'long' | 'royal';
export interface Looks { mane: Mane; whiskers: Beard; skin: THREE.Color; hair: THREE.Color; eyes: THREE.Color; beard: number; scalp: number; age: number; /** Share of white hairs. */ grey: number; /** How much blood shows, 0.6 sallow to 1.5 red. */ ruddy: number; dirt: number; sweat: number; /** How far the hair has drawn back from the forehead and crown. */ bald: number; /** Healed cuts: from, to, half width, in the modelling pose. */ scars: number[][]; /** How he holds his eyes when nothing happens: lids, squint, frown. */ gaze: number[]; /** What the face is doing now, so that the skin can fold with it. */ mien?: Mien }

type Brush = [x: number, y: number, z: number, rx: number, ry: number, rz: number, dx: number, dy: number, dz: number];
/** A soft push at one spot, mirrored on the other side. `mid` ones sit on the middle line. */
const GENES = {
  noseLong: [[0, 1.612, -0.110, 0.016, 0.017, 0.022, 0, -0.0034, -0.0026]], noseHook: [[0, 1.643, -0.099, 0.010, 0.012, 0.018, 0, 0.0004, -0.0030]], noseTip: [[0, 1.6135, -0.112, 0.011, 0.010, 0.014, 0, 0.0028, -0.0006]], noseWide: [[0.0135, 1.613, -0.099, 0.010, 0.011, 0.016, 0.0024, 0, 0]], bridge: [[0.009, 1.645, -0.092, 0.008, 0.018, 0.016, 0.0016, 0, 0]],
  jawWide: [[0.054, 1.575, -0.010, 0.022, 0.028, 0.042, 0.0050, -0.0012, 0]], chinLong: [[0, 1.546, -0.076, 0.028, 0.017, 0.030, 0, -0.0046, -0.0014]], chinOut: [[0, 1.549, -0.084, 0.022, 0.016, 0.024, 0, 0, -0.0042]],
  cheekBone: [[0.052, 1.634, -0.050, 0.018, 0.013, 0.028, 0.0030, 0, -0.0020]], cheekFull: [[0.046, 1.600, -0.044, 0.027, 0.032, 0.036, 0.0042, -0.0006, -0.0026], [0, 1.535, -0.050, 0.040, 0.016, 0.034, 0, -0.0050, 0]],
  browHeavy: [[0.026, 1.6765, -0.082, 0.030, 0.009, 0.020, 0, -0.0010, -0.0030]], browHigh: [[0.032, 1.681, -0.079, 0.026, 0.011, 0.022, 0, 0.0030, 0]], eyeTilt: [[0.0475, 1.6545, -0.073, 0.007, 0.007, 0.012, 0.0004, 0.0016, 0]],
  mouthWide: [[0.0262, 1.578, -0.082, 0.012, 0.009, 0.018, 0.0028, 0, 0.0008]], lipFull: [[0, 1.5848, -0.097, 0.017, 0.0045, 0.012, 0, 0.0009, -0.0012], [0, 1.5715, -0.095, 0.016, 0.0055, 0.012, 0, -0.0010, -0.0016]], muzzle: [[0, 1.592, -0.090, 0.030, 0.018, 0.026, 0, 0, -0.0032]],
  noseBulb: [[0.0055, 1.6135, -0.110, 0.012, 0.011, 0.013, 0.0022, -0.0006, -0.0014]], hood: [[0.0400, 1.6640, -0.0780, 0.015, 0.0062, 0.015, 0.0002, -0.0022, -0.0014]], bags: [[0.0310, 1.6410, -0.0800, 0.014, 0.0050, 0.013, 0, -0.0008, -0.0019]], jowl: [[0.0400, 1.5580, -0.0440, 0.018, 0.016, 0.028, 0.0030, -0.0052, -0.0010]], faceLong: [[0.02, 1.540, -0.055, 0.075, 0.034, 0.075, 0, -0.0052, 0]], fold: [[0.0330, 1.6060, -0.0800, 0.009, 0.015, 0.014, -0.0012, -0.0008, -0.0022]],
  brow: [[0, 1.718, -0.066, 0.055, 0.026, 0.036, 0, 0, 0.0050]], skullWide: [[0.074, 1.690, 0.010, 0.030, 0.050, 0.070, 0.0024, 0, 0]], earOut: [[0.086, 1.650, 0.024, 0.009, 0.034, 0.022, 0.0040, 0, -0.0010]], earLong: [[0.081, 1.622, 0.012, 0.009, 0.013, 0.018, 0.0006, -0.0042, 0]], neck: [[0.055, 1.525, 0.012, 0.030, 0.048, 0.055, 0.0070, 0, 0]],
  /** A nose that was broken and set by nobody. */ crook: [[0, 1.640, -0.100, 0.014, 0.010, 0.020, 0.0030, 0, 0.0016], [0, 1.6140, -0.110, 0.016, 0.012, 0.020, -0.0016, 0, 0]],
} satisfies Record<string, Brush[]>;
export type Gene = keyof typeof GENES;
const NAMES = Object.keys(GENES) as Gene[];
/** One side unlike the other: nobody is a mirror. */
const LEAN: Brush[] = [[0, 1.628, -0.105, 0.016, 0.020, 0.024, 0.0022, 0, 0], [0.032, 1.679, -0.078, 0.022, 0.010, 0.022, 0, 0.0018, 0], [0.026, 1.578, -0.082, 0.013, 0.010, 0.018, 0, 0.0012, 0], [0, 1.548, -0.080, 0.026, 0.018, 0.028, 0.0020, 0, 0]];
const HEAVY: Brush[] = [[0, 1.060, -0.075, 0.150, 0.115, 0.110, 0, 0, -0.034], [0.130, 1.040, -0.005, 0.075, 0.100, 0.110, 0.017, 0, 0], [0, 1.300, -0.085, 0.130, 0.090, 0.070, 0, 0, -0.010], [0.170, 1.380, 0.010, 0.090, 0.110, 0.130, 0.010, 0, 0]];

/** Faces cast from life: each a set of strong features that belong together. Chance softens them, so two men from one mould are cousins, not twins. */
const CASTS = {
  hawk: { noseHook: 2, noseLong: 1.3, bridge: 0.7, cheekFull: -0.9, cheekBone: 0.9, browHeavy: 0.6, chinOut: 0.4, lipFull: -0.6, noseWide: -0.4 }, bull: { jawWide: 1.9, neck: 1.6, noseWide: 1.7, noseBulb: 0.8, browHeavy: 1.4, cheekFull: 0.9, brow: 0.8, lipFull: 0.5, noseHook: -0.6, noseLong: -0.4, faceLong: -0.6 },
  broken: { crook: 1.7, bridge: 1.7, noseHook: -0.8, noseWide: 0.6, jawWide: 1.0, browHeavy: 1.1, chinOut: 0.9, cheekBone: 0.5, lipFull: -0.4 }, gaunt: { cheekFull: -1.4, cheekBone: 0.8, chinLong: 1.2, faceLong: 1.2, noseLong: 1.1, noseHook: 0.6, bags: 1.1, lipFull: -1.1, jawWide: -0.8, neck: -0.9 },
  round: { cheekFull: 1.9, jowl: 1.5, noseBulb: 1.6, noseLong: -0.5, chinOut: -1.1, jawWide: 0.9, hood: 0.5, browHigh: 0.7, faceLong: -0.9, noseHook: -0.4, fold: 0.6 }, steppe: { cheekBone: 1.9, noseHook: -1.6, bridge: 1.2, noseLong: -1.0, noseWide: 0.7, eyeTilt: 1.7, hood: 1.5, browHeavy: -1.2, skullWide: 1.2, browHigh: 0.5, cheekFull: 0.3 },
  fine: { noseHook: 0.7, noseWide: -1.1, bridge: -0.7, jawWide: -0.7, chinOut: 0.2, lipFull: 1.1, browHigh: 0.6, cheekBone: 0.5, bags: -0.6, browHeavy: -0.6, neck: -0.7 }, elder: { hood: 1.7, bags: 1.8, jowl: 1.4, noseLong: 1.7, noseBulb: 1.0, noseHook: 0.8, earLong: 1.6, browHeavy: 0.9, cheekFull: -0.7, fold: 1.1, lipFull: -0.9 },
  square: { jawWide: 1.7, chinOut: 1.7, chinLong: -0.3, cheekBone: 0.9, brow: 0.9, noseHook: 0.2, lipFull: -0.5, noseWide: 0.3, browHeavy: 0.8 }, desert: { noseHook: 1.3, noseLong: 0.7, bridge: -0.4, cheekFull: -1.1, faceLong: 0.9, chinLong: 0.6, lipFull: 1.0, eyeTilt: 0.4, cheekBone: 0.7, hood: 0.4 },
} satisfies Record<string, Partial<Record<Gene, number>>>;
export type Cast = keyof typeof CASTS;
const GAZE: Record<Cast, number[]> = { hawk: [-0.06, 0.25, 0.25], bull: [0.02, 0.55, 0.35], broken: [0.0, 0.45, 0.45], gaunt: [-0.12, 0.0, 0.1], round: [0.0, 0.1, -0.35], steppe: [0.0, 0.35, 0.0], fine: [-0.12, 0.05, -0.2], elder: [0.05, 0.3, 0.1], square: [-0.05, 0.45, 0.3], desert: [-0.03, 0.2, 0.2] };
const LOTS: Record<Folk, Cast[]> = { iran: ['hawk', 'bull', 'square', 'gaunt', 'fine', 'broken', 'hawk', 'elder', 'round'], roman: ['square', 'fine', 'round', 'gaunt', 'broken', 'elder'], steppe: ['steppe'], arab: ['desert', 'hawk', 'gaunt', 'desert', 'fine'], hills: ['bull', 'broken', 'square', 'elder', 'gaunt'] };
/** Old cuts that a man can carry: from, to, half width. */
const SCARS = { brow: [0.0400, 1.6960, -0.0800, 0.0470, 1.6250, -0.0660, 0.0013], cheek: [0.0300, 1.6180, -0.0850, 0.0640, 1.6000, -0.0300, 0.0015], left: [-0.0250, 1.6260, -0.0860, -0.0560, 1.5820, -0.0420, 0.0017], nose: [-0.0150, 1.6440, -0.0900, 0.0170, 1.6360, -0.0880, 0.0012], lip: [0.0110, 1.6040, -0.0980, 0.0180, 1.5640, -0.0900, 0.0011], forehead: [-0.0360, 1.7180, -0.0780, -0.0040, 1.6930, -0.0920, 0.0014], temple: [-0.0480, 1.7000, -0.0700, -0.0620, 1.6300, -0.0400, 0.0016] };
/** Men with a name sit for their portrait: which mould each was cast from and what has happened to him since. By seed, see likeness.ts. */
const SITTERS: Record<number, { cast?: Cast; also?: Cast; scars?: (keyof typeof SCARS)[]; ruddy?: number; dirt?: number; sweat?: number; whiskers?: Beard; mane?: Mane }> = {
  11: { cast: 'gaunt', dirt: 0.9 }, 23: { cast: 'bull', ruddy: 1.35, dirt: 0.9 }, 37: { cast: 'fine', dirt: 0.7, ruddy: 1.1 }, 41: { cast: 'elder', mane: 'locks', dirt: 0.8, ruddy: 0.8 }, 59: { cast: 'broken', scars: ['cheek'], dirt: 1 }, 71: { cast: 'round', ruddy: 1.45, sweat: 1 }, 83: { cast: 'broken', scars: ['brow', 'lip'], ruddy: 1.2 }, 97: { cast: 'square', scars: ['left'] },
  101: { cast: 'bull', ruddy: 1.25, dirt: 0.8 }, 113: { cast: 'hawk', dirt: 0.7 }, 127: { cast: 'elder', scars: ['forehead'], ruddy: 1.3 }, 131: { cast: 'square', scars: ['nose'], dirt: 0.8 }, 151: { cast: 'elder', dirt: 0.9, ruddy: 0.8 }, 163: { cast: 'fine', ruddy: 1.15 }, 173: { cast: 'steppe', whiskers: 'long', scars: ['temple'] }, 181: { cast: 'steppe', also: 'elder' }, 191: { cast: 'steppe', also: 'fine', mane: 'plait' }, 197: { cast: 'steppe', also: 'gaunt', whiskers: 'long', mane: 'plait' }, 211: { cast: 'steppe', also: 'bull', whiskers: 'long', scars: ['cheek'] },
  223: { cast: 'gaunt', dirt: 0.8 }, 227: { cast: 'round', ruddy: 1.3 }, 229: { cast: 'square', scars: ['left'] }, 233: { cast: 'gaunt' }, 239: { cast: 'round', ruddy: 1.3 }, 241: { cast: 'fine' }, 251: { cast: 'elder', scars: ['brow'] }, 257: { cast: 'square', ruddy: 1.1 }, 263: { cast: 'square', also: 'hawk', ruddy: 1.25 }, 269: { cast: 'hawk', whiskers: 'royal', mane: 'bunch' }, 271: { cast: 'elder', scars: ['temple'] }, 277: { cast: 'fine' },
  281: { cast: 'square' }, 283: { cast: 'hawk', scars: ['cheek'] }, 293: { cast: 'gaunt', also: 'elder' }, 307: { cast: 'hawk', also: 'fine', whiskers: 'royal', mane: 'bunch' }, 317: { cast: 'bull', whiskers: 'royal', scars: ['brow', 'left'], ruddy: 1.25 }, 353: { cast: 'round', also: 'elder', whiskers: 'royal', mane: 'bunch', ruddy: 1.35, sweat: 0.9 }, 359: { cast: 'desert' }, 367: { cast: 'gaunt', also: 'desert' }, 373: { cast: 'fine', also: 'desert' }, 379: { cast: 'desert', scars: ['forehead'] }, 383: { cast: 'elder', also: 'desert' }, 389: { cast: 'hawk', also: 'desert' }, 397: { cast: 'broken', scars: ['nose', 'cheek'] }, 401: { cast: 'desert', also: 'elder', scars: ['temple'] },
};
export const dice = (seed: number) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const named = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) % 100003; };
/** How a people tends to look, before chance has its say. */
const TEND: Record<Folk, { genes: Partial<Record<Gene, number>>; skin: number[]; hair: number[]; eyes: number[] }> = {
  iran: { genes: { noseHook: 0.5, noseLong: 0.4, browHeavy: 0.2 }, skin: [0xffffff, 0xf2ddc8, 0xe4c6aa, 0xf8e8da], hair: [0x120c08, 0x1a110b, 0x241710, 0x0c0907], eyes: [0x3a1c0c, 0x2a150a, 0x4a2a12, 0x3f3a1c] },
  roman: { genes: { noseHook: 0.1, chinOut: 0.3 }, skin: [0xffeee2, 0xf6dcc8, 0xfff6ee, 0xeacdb2], hair: [0x1c120a, 0x2e1c0e, 0x4a2e16, 0x120d09], eyes: [0x3a200e, 0x4a3a1c, 0x3c4a4a, 0x2a160a] },
  steppe: { genes: { cheekBone: 1.5, noseHook: -1.1, bridge: 0.7, noseLong: -0.7, browHeavy: -0.8, eyeTilt: 1.3, skullWide: 1 }, skin: [0xf2d8ba, 0xe6c49e, 0xf6e2c8, 0xd8b088], hair: [0x0a0807, 0x100c09, 0x1c120a, 0x0c0908], eyes: [0x20100a, 0x2c180c, 0x3a200e, 0x1a0e08] },
  arab: { genes: { noseHook: 0.7, cheekFull: -0.7, chinLong: 0.4 }, skin: [0xd8b088, 0xc89a70, 0xe2c09c, 0xb88860], hair: [0x0a0706, 0x0e0a08, 0x140d09, 0x0a0807], eyes: [0x20100a, 0x2a150a, 0x341a0c, 0x1a0e08] },
  hills: { genes: { jawWide: 0.8, neck: 0.8, browHeavy: 0.7 }, skin: [0xffeadc, 0xfadcc8, 0xf0cfb6, 0xfff2e6], hair: [0x2a180c, 0x3a200e, 0x160e08, 0x4a2a12], eyes: [0x3a200e, 0x46401e, 0x40504e, 0x2a160a] },
};
const MANES: Record<Folk, Mane[]> = { /* side curls are for kings and great lords, who are named */ iran: ['locks', 'locks', 'crop', 'locks', 'crop'], roman: ['crop'], steppe: ['knot', 'plait', 'plait'], arab: ['locks', 'crop'], hills: ['locks', 'locks', 'crop'] };
const WHISKERS: Record<Folk, Beard[]> = { iran: ['royal', 'full', 'royal', 'trim', 'tache'], roman: ['trim', 'full', 'trim'], steppe: ['long', 'tache', 'trim'], arab: ['full', 'trim'], hills: ['full', 'trim', 'tache'] };
const pick = <T,>(l: T[], r: number) => l[Math.min(l.length - 1, Math.floor(r * l.length))];
/** Everything about how someone looks, worked out from a short description. */
/** Narrower in the shoulder and the ribs than the man she is modelled on. */
const SLIGHT: Brush[] = [[0.185, 1.390, 0.005, 0.080, 0.120, 0.130, -0.020, -0.004, 0], [0.120, 1.250, 0, 0.080, 0.130, 0.130, -0.010, 0, 0]];
/** How a woman's face differs from the man's that all of them are modelled on: what is left of each feature, and what is added. */
const SOFT: [Gene, number, number][] = [['jawWide', 0.4, -1.5], ['neck', 0.2, -1.7], ['browHeavy', 0.4, -1.5], ['brow', 0.4, -0.9], ['chinOut', 0.5, -0.8], ['chinLong', 0.5, -0.9], ['noseHook', 0.5, -0.1], ['noseLong', 0.5, -0.7], ['noseWide', 0.4, -0.9], ['noseBulb', 0.4, -0.5], ['lipFull', 0.6, 1.3], ['cheekFull', 0.6, 0.5], ['cheekBone', 0.7, 0.3], ['faceLong', 0.5, -0.7], ['browHigh', 0.7, 0.9], ['skullWide', 0.5, -0.7], ['muzzle', 0.5, -0.4], ['jowl', 0.5, 0], ['earOut', 0.2, 0], ['crook', 0, 0]];
export function reveal(p: Person) {
  const r = dice(p.seed), folk = p.folk ?? 'iran', T = TEND[folk], sat = SITTERS[p.seed] ?? {}, lot = dice(p.seed * 31 + 7), had = pick(LOTS[folk], lot()), main: Partial<Record<Gene, number>> = CASTS[sat.cast ?? had], second: Partial<Record<Gene, number>> = sat.also ? CASTS[sat.also] : {}, bell = () => (r() + r() + r() - 1.5) * 1.5, genes = {} as Record<Gene, number>; for (const n of NAMES) genes[n] = Math.max(-2, Math.min(2, (T.genes[n] ?? 0) * 0.4 + (main[n] ?? 0) + (second[n] ?? 0) * 0.55 + bell() * (n === 'crook' ? 0.12 : 0.42))); Object.assign(genes, p.genes);
  if (p.woman) { for (const [n, k, by] of SOFT) genes[n] = genes[n] * k + by; }
  const lean = LEAN.map(() => bell() * 0.8), age = p.age ?? Math.min(0.95, 0.12 + 0.62 * r() ** 1.4), build = p.build ?? Math.max(-0.8, Math.min(1.1, bell() * 0.7)); genes.cheekFull += build * 0.7 - age * 0.5; genes.neck += build * 0.8; genes.earLong += age; genes.bags += (age - 0.35) * 1.4; genes.hood += Math.max(0, age - 0.45) * 1.6; genes.jowl += Math.max(0, age - 0.4) * 1.3 + Math.max(0, build) * 0.5; genes.fold += (age - 0.3) * 1.2;
  const hair = new THREE.Color(p.hair ?? pick(T.hair, r())), grey = Math.max(0, (age - 0.52 + 0.16 * bell()) / 0.36); 
  const cuts = !p.woman && lot() < 0.28 ? [pick(Object.values(SCARS), lot())] : [], looks: Looks = { mane: sat.mane ?? p.mane ?? pick(MANES[folk], r()), whiskers: sat.whiskers ?? p.whiskers ?? pick(WHISKERS[folk], r()), skin: new THREE.Color(p.skin ?? pick(T.skin, r())), hair, eyes: new THREE.Color(p.eyes ?? pick(T.eyes, r())), beard: p.beard ?? 1, scalp: p.scalp ?? 1, age, grey: Math.min(1, grey) * (p.hair === undefined ? 1 : 0.35), ruddy: sat.ruddy ?? (p.woman ? 0.62 : 0.85) + 0.4 * lot(), dirt: sat.dirt ?? 0.25 + 0.5 * lot(), sweat: sat.sweat ?? 0.25 + 0.6 * lot(), bald: (p.scalp ?? 1) < 0.9 ? Math.max(0, Math.min(1, (age - 0.35) * 2.2)) : 0, gaze: GAZE[sat.cast ?? had], scars: sat.scars ? sat.scars.map((s) => SCARS[s]) : sat.cast ? [] : cuts };
  return { genes, lean, build, looks, woman: !!p.woman };
}
export type Nature = ReturnType<typeof reveal>;

/** Push points and turn their normals to suit one man. `limbs`: middle lines of arms and legs, which thicken with his build. */
export function mould(pos: Float32Array, nrm: Float32Array, n: Nature, limbs: { a: THREE.Vector3; d: THREE.Vector3; l: number }[], keep?: (i: number) => boolean): { pos: Float32Array; nrm: Float32Array } {
  const list: { b: Brush; k: number; lean: boolean }[] = []; for (const g of NAMES) if (Math.abs(n.genes[g]) > 0.02) for (const b of GENES[g]) list.push({ b: b as Brush, k: n.genes[g], lean: g === 'crook' }); LEAN.forEach((b, i) => list.push({ b, k: n.lean[i], lean: true })); const body = HEAVY.map((b) => ({ b, k: n.build, lean: false })); if (n.woman) for (const b of SLIGHT) body.push({ b, k: 1, lean: false });
  const out = pos.slice(), on = nrm.slice(), q = [0, 0, 0], w = [0, 0, 0], thick = 0.085 * n.build;
  const move = (x: number, y: number, z: number, o: number[]) => {
    const s = x < 0 ? -1 : 1, ax = x * s; let ox = 0, oy = 0, oz = 0;
    for (const { b, k, lean } of y > 1.49 ? list : y > 0.8 ? body : []) {
      const ex = (ax - b[0]) / b[3], ey = (y - b[1]) / b[4], ez = (z - b[2]) / b[5], e = ex * ex + ey * ey + ez * ez; if (e > 5.5) continue; const g = Math.exp(-e) * k; ox += lean && b[0] === 0 ? b[6] * g * s : b[6] * g * (b[0] === 0 && !lean ? ax / 0.02 : 1); oy += lean ? b[7] * g * s : b[7] * g; oz += b[8] * g;
    }
    o[0] = x + ox * s; o[1] = y + oy; o[2] = z + oz;
    if (thick) for (const l of limbs) { const X = o[0] - l.a.x, Y = o[1] - l.a.y, Z = o[2] - l.a.z, t = X * l.d.x + Y * l.d.y + Z * l.d.z; if (t < 0 || t > l.l) continue; const px = X - l.d.x * t, py = Y - l.d.y * t, pz = Z - l.d.z * t, r2 = px * px + py * py + pz * pz; if (r2 > 0.03) continue; const u = t / l.l, f = thick * Math.min(1, u * 5) * Math.min(1, (1 - u) * 4) * (r2 > 0.015 ? (0.03 - r2) / 0.015 : 1); o[0] += px * f; o[1] += py * f; o[2] += pz * f; break; }
    return o;
  };
  const E = 0.0012, N = pos.length / 3, a = [0, 0, 0], b = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    if (keep?.(i)) continue; const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (y < 0.1) continue; move(x, y, z, q); const d = Math.abs(q[0] - x) + Math.abs(q[1] - y) + Math.abs(q[2] - z); if (d < 1e-6) continue; out[i * 3] = q[0]; out[i * 3 + 1] = q[1]; out[i * 3 + 2] = q[2];
    // The normal turns with two short steps along the surface.
    const nx = nrm[i * 3], ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2], ref = Math.abs(ny) < 0.8; let tx = ref ? nz : 0, ty = ref ? 0 : -nz, tz = ref ? -nx : ny; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl; const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    move(x + tx * E, y + ty * E, z + tz * E, a); move(x + bx * E, y + by * E, z + bz * E, b); const ux = a[0] - q[0], uy = a[1] - q[1], uz = a[2] - q[2], vx = b[0] - q[0], vy = b[1] - q[1], vz = b[2] - q[2]; w[0] = uy * vz - uz * vy; w[1] = uz * vx - ux * vz; w[2] = ux * vy - uy * vx; const l = Math.hypot(w[0], w[1], w[2]) || 1, sg = w[0] * nx + w[1] * ny + w[2] * nz < 0 ? -1 / l : 1 / l; on[i * 3] = w[0] * sg; on[i * 3 + 1] = w[1] * sg; on[i * 3 + 2] = w[2] * sg;
  }
  return { pos: out, nrm: on };
}

/** What a face can do. All 0 = at rest, mouth closed, eyes open. */
export interface Mien { jaw: number; wide: number; up: number; sneer: number; brow: number; pain: number; frown: number; shut: number; squint: number; cheek: number; gx: number; gy: number; /** How far the eyes turn in toward something close. */ near?: number }
const REST: Mien = { jaw: 0, wide: 0, up: 0, sneer: 0, brow: 0, pain: 0, frown: 0, shut: 0.06, squint: 0, cheek: 0, gx: 0, gy: 0 };
const KEYS = Object.keys(REST) as Exclude<keyof Mien, 'near'>[];
export const MOODS: Record<string, Partial<Mien>> = {
  calm: {}, stern: { frown: 0.85, squint: 0.45, brow: -0.35, up: -0.30, cheek: 0.2, shut: 0.07 }, strain: { frown: 1.2, squint: 1, brow: -0.7, sneer: 0.9, wide: 0.9, jaw: 0.24, cheek: 0.5, up: -0.1 }, shout: { jaw: 1.15, wide: 0.35, frown: 1.1, brow: -0.4, sneer: 0.9, squint: 0.55, cheek: 0.5 },
  agony: { jaw: 0.95, wide: 0.75, frown: 0.5, pain: 1.1, brow: 0.5, shut: 0.12, squint: 0.5, sneer: 0.75, cheek: 0.7, up: -0.6 },
  pain: { jaw: 0.6, wide: 0.9, frown: 0.8, pain: 1, shut: 0.75, squint: 1, sneer: 0.6, cheek: 0.9, up: -0.5 }, fear: { brow: 1, pain: 0.8, shut: -0.22, jaw: 0.3, up: -0.4 }, spent: { jaw: 0.42, pain: 0.5, shut: 0.3, brow: 0.2, up: -0.2 }, out: { jaw: 0.22, shut: 1 }, dead: { jaw: 0.34, shut: 0.42, gy: 0.22, gx: 0.12, up: -0.25 }, glad: { up: 0.9, wide: 0.6, cheek: 0.7, squint: 0.4 },
};
/** Keeps a face alive: breath, blinks, glances, and whatever has just happened to its owner. */
export class Face {
  readonly now: Mien = { ...REST }; habit = [0, 0, 0]; mood: string | null = null; private want: Mien = { ...REST }; private t = Math.random() * 9; private blink = 1 + Math.random() * 3; private lid = 0; private glance = 0; private gx = 0; private gy = 0; private ache = 0; private hurt = 0; private yell = 0;
  /** A blow landed on him: how hard. */ flinch(k: number) { this.ache = Math.max(this.ache, Math.min(1.3, 0.35 + k)); }
  private ax = 0; private ay = 0;
  /** Turn the eyes to the man in front of him, as far as eyes turn. */
  private aim(f: Fighter) {
    const h = f.rig.parts.head, o = f.foe?.rig.parts.head; this.near = 0; if (!h || !o || !f.foe!.alive) { this.ax = this.ay = 0; return; } v.copy(o.p).sub(h.p); const d = v.length(); v.applyQuaternion(q.copy(h.q).invert()); const x = Math.atan2(-v.x, -v.z), y = Math.atan2(v.y - 0.02, Math.hypot(v.x, v.z));
    const k = Math.abs(x) > 1.1 || d > 14 ? 0 : 1; this.ax = k * Math.max(-0.52, Math.min(0.52, x)); this.ay = k * Math.max(-0.38, Math.min(0.30, y)); this.near = k * Math.min(0.09, 0.032 / Math.max(d, 0.3));
  }
  private near = 0;
  run(f: Fighter, dt: number) {
    const w = this.want, set = (m: Partial<Mien>, k = 1) => { for (const n of KEYS) w[n] += ((m[n] ?? REST[n]) - w[n]) * k; }; this.t += dt; Object.assign(w, REST); const alive = f.alive, harm = 1 - Math.min(1, f.blood) + f.vit.shock; if (harm > this.hurt + 0.04) this.flinch((harm - this.hurt) * 2); this.hurt = harm;
    if (this.mood) set(MOODS[this.mood] ?? {}); else if (!alive) { /* the face goes on hurting for a moment after the rest has stopped mattering */ const t = f.phaseT, cut = /beheaded|brain|skull/.test(f.cause); set(MOODS.agony, cut ? 0.35 : 1); set(MOODS.dead, Math.min(1, Math.max(0, (t - (cut ? 0.1 : 0.9)) / 0.9))); } else if (f.vit.wits < 0.15 || (f.phase === 'down' && f.vit.wits < 0.5)) set(MOODS.out);
    else {
      set(MOODS.stern, 0.95); const tired = Math.max(0, 0.5 - f.stamina) * 2; if (tired > 0) { set(MOODS.spent, Math.min(0.85, tired)); w.jaw += 0.14 * tired * Math.sin(this.t * 7.5); }
      if (f.phase === 'windup') set(MOODS.strain, 0.55); if (f.phase === 'release' || f.phase === 'kick' || f.phase === 'shove' || f.phase === 'finish') { if (this.yell <= 0) this.yell = Math.random() < 0.45 ? 1 : 0.5; set(this.yell > 0.7 ? MOODS.shout : MOODS.strain); } else this.yell = 0;
      if (f.phase === 'yield') set(MOODS.fear); if (f.phase === 'down') set(MOODS.pain, 0.6); if (this.ache > 0) { set(MOODS.pain, Math.min(1, this.ache)); this.ache -= dt * 0.9; }
      // Eyes jump from the blade to the hands to the face, and shut for a moment now and then.
      this.glance -= dt; if (this.glance < 0) { this.glance = 0.4 + Math.random() * 1.8; this.gx = (Math.random() - 0.5) * 0.26; this.gy = (Math.random() - 0.65) * 0.2; } this.aim(f); w.gx = this.gx * 0.35 + this.ax; w.gy = this.gy * 0.35 + this.ay; this.blink -= dt; if (this.blink < 0) { this.blink = 1.6 + Math.random() * 3.6; this.lid = 1; }
    }
    if (alive) { const [a, b, c] = this.habit; w.shut += a * (1 - w.shut); w.squint += b; w.frown += c; } this.now.near = this.near; this.lid = Math.max(0, this.lid - dt * 6); const go = 1 - Math.exp(-dt * (alive ? (this.ache > 0.3 ? 26 : 13) : f.phaseT < 0.9 ? 24 : 4)); for (const n of KEYS) this.now[n] += (w[n] - this.now[n]) * (n === 'gx' || n === 'gy' ? 1 - Math.exp(-dt * 40) : go); if (alive && this.lid > 0) this.now.shut = Math.max(this.now.shut, Math.sin(Math.min(1, this.lid) * Math.PI));
  }
}
const v = new THREE.Vector3(), o = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
/** Place the small bones of a face on a head. `put` takes a bone's name and its place in the world. */
export function pose(m: Mien, head: { p: THREE.Vector3; q: THREE.Quaternion }, at: Record<string, THREE.Vector3>, headY: number, put: (n: string, p: THREE.Vector3, q: THREE.Quaternion) => void) {
  const set = (n: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { o.copy(at[n]); v.set(o.x + x, o.y + y - headY, o.z + z).applyQuaternion(head.q).add(head.p); q.setFromEuler(e.set(rx, ry, rz)).premultiply(head.q); put(n, v, q); };
  const j = Math.max(0, m.jaw), drop = 0.0075 * j; set('jaw', 0, -0.002 * j, -0.004 * j, 0.034 - 0.40 * j); set('lipU', 0, 0.0040 * m.sneer + 0.0012 * j, -0.0006 * m.sneer); set('frown', 0, -0.0046 * m.frown + 0.0020 * m.pain, -0.0024 * m.frown);
  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L'; set('corn' + S, s * (0.0052 * m.wide - 0.0035 * j * (1 - m.wide)), 0.0054 * m.up - drop, 0.0040 * m.wide); set('cheek' + S, s * 0.0010 * m.cheek, 0.0042 * m.cheek, -0.0018 * m.cheek);
    set('brow' + S, -s * 0.0026 * m.frown, 0.0060 * m.brow - 0.0046 * m.frown * (1 - m.pain), -0.0014 * m.frown, 0, 0, -s * 0.27 * (m.pain - 0.6 * m.frown * (1 - m.pain)));
    set('lid' + S, 0, 0, 0.0002, -0.80 * Math.max(-0.3, m.shut) - 0.20 * m.squint * (1 - m.shut) + 0.35 * m.gy); set('low' + S, 0, 0, 0.0002, 0.12 * m.shut + 0.20 * m.squint); set('eye' + S, 0, 0, 0, m.gy, m.gx + s * (m.near ?? 0.01));
  }
}
