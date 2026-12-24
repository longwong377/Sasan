// Weapons are lists of physical pieces. Mass, balance point and inertia all come
// from the pieces, so changing a piece changes how the weapon handles.
// Local frame: origin at the hand, +Y toward the tip, +/-X the edges, Z the flat.
//
// Overall sword length follows a surviving piece; weights and the mace are guesses.
// docs/SOURCES.md says which is which.

export type Zone = 'blade' | 'tip' | 'head' | 'haft' | 'guard' | 'pommel';

export interface Piece {
  zone: Zone;
  kind: 'box' | 'cylinder' | 'sphere' | 'disc';
  /** Half extents (box), or [radius, halfHeight, radius] for a cylinder/sphere. Collision size. */
  half: [number, number, number];
  y: number;
  /** Offsets from the shaft, for axe heads and the like. */
  x?: number; z?: number;
  mass: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  pieces: Piece[];
  /** Distance from the hand to the far end. */
  length: number;
  sharp: boolean;
  canThrust: boolean;
  /** Sharp stretch along the length, and how far the edge stands off the shaft (axes). */
  edge: [number, number]; edgeX?: number;
  /** Cutting quality; 1 is a good sword. */
  bite?: number;
  throwSpeed?: number;
  /** Only +X is sharp (axes); the other side strikes like a hammer. */
  single?: boolean;
  /** How readily its owner thrusts rather than swings, 0..1. */
  thrusty?: number;
  /** Kilos of arm and shoulder that follow a thrust in. */ press?: number;
  /** A bow: speed of the arrow at full draw, and seconds to get there. Held in the hand he does not draw with; +X looks at the mark. */
  bow?: { speed: number; draw: number };
  /** Held in the off hand, face toward local -Z. `boards`: joules it takes before it comes apart. */
  shield?: { r: number; boards: number };
  /** Levelled under the arm on horseback, with the horse's speed behind it. */
  couch?: boolean;
}

export const SASANIAN_SWORD: WeaponDef = {
  id: 'sasanian-sword', name: 'Long sword', length: 0.92, sharp: true, canThrust: true, edge: [0.12, 0.92],
  pieces: [
    { zone: 'pommel', kind: 'box', half: [0.022, 0.02, 0.014], y: -0.1, mass: 0.12 },
    { zone: 'haft', kind: 'box', half: [0.016, 0.08, 0.012], y: 0, mass: 0.12 },
    { zone: 'guard', kind: 'box', half: [0.055, 0.012, 0.014], y: 0.085, mass: 0.12 },
    { zone: 'blade', kind: 'box', half: [0.024, 0.2, 0.009], y: 0.297, mass: 0.38 },
    { zone: 'blade', kind: 'box', half: [0.021, 0.16, 0.009], y: 0.657, mass: 0.24 },
    { zone: 'tip', kind: 'box', half: [0.014, 0.05, 0.008], y: 0.867, mass: 0.05 },
  ],
};

export const SPATHION: WeaponDef = {
  id: 'spathion', name: 'Spathion', length: 0.84, sharp: true, canThrust: true, edge: [0.12, 0.84],
  pieces: [
    { zone: 'pommel', kind: 'box', half: [0.024, 0.022, 0.016], y: -0.1, mass: 0.15 },
    { zone: 'haft', kind: 'box', half: [0.016, 0.08, 0.012], y: 0, mass: 0.11 },
    { zone: 'guard', kind: 'box', half: [0.05, 0.012, 0.014], y: 0.085, mass: 0.1 },
    { zone: 'blade', kind: 'box', half: [0.026, 0.18, 0.009], y: 0.277, mass: 0.36 },
    { zone: 'blade', kind: 'box', half: [0.023, 0.145, 0.009], y: 0.6, mass: 0.23 },
    { zone: 'tip', kind: 'box', half: [0.015, 0.0475, 0.008], y: 0.7925, mass: 0.05 },
  ],
};

export const MACE: WeaponDef = {
  id: 'mace', name: 'Iron mace', length: 0.8, sharp: false, canThrust: false, edge: [0, 0], bite: 0.72,
  pieces: [
    { zone: 'pommel', kind: 'box', half: [0.018, 0.015, 0.018], y: -0.13, mass: 0.06 },
    { zone: 'haft', kind: 'cylinder', half: [0.015, 0.4, 0.015], y: 0.28, mass: 0.45 },
    { zone: 'head', kind: 'cylinder', half: [0.042, 0.055, 0.042], y: 0.745, mass: 0.8 },
  ],
};

/** The ox-headed mace of the old stories: heavier, and worse to be hit by. */
export const OX_MACE: WeaponDef = {
  id: 'oxmace', name: 'Ox-headed mace', length: 0.86, sharp: false, canThrust: false, edge: [0, 0], bite: 0.78,
  pieces: [
    { zone: 'pommel', kind: 'box', half: [0.018, 0.015, 0.018], y: -0.13, mass: 0.08 },
    { zone: 'haft', kind: 'cylinder', half: [0.015, 0.4, 0.015], y: 0.28, mass: 0.48 },
    { zone: 'head', kind: 'box', half: [0.05, 0.062, 0.042], y: 0.765, x: 0.02, mass: 0.98 },
  ],
};
export const AXE: WeaponDef = {
  id: 'axe', name: 'Axe', length: 0.74, sharp: true, canThrust: false, edge: [0.585, 0.735], edgeX: 0.12, single: true, bite: 0.82, throwSpeed: 11,
  pieces: [
    { zone: 'pommel', kind: 'box', half: [0.018, 0.015, 0.018], y: -0.146, mass: 0.05 },
    { zone: 'haft', kind: 'cylinder', half: [0.0145, 0.41, 0.0145], y: 0.27, mass: 0.42 },
    { zone: 'head', kind: 'box', half: [0.03, 0.022, 0.014], y: 0.66, x: -0.022, mass: 0.27 },
    { zone: 'blade', kind: 'box', half: [0.05, 0.056, 0.008], y: 0.655, x: 0.07, mass: 0.34 },
  ],
};
/** Zhupin: a short heavy javelin, for stabbing or throwing. */
export const JAVELIN: WeaponDef = {
  id: 'spear', name: 'Javelin', length: 0.886, sharp: true, canThrust: true, edge: [0.70, 0.886], bite: 0.8, press: 2.7, throwSpeed: 15, thrusty: 0.85,
  pieces: [
    { zone: 'haft', kind: 'cylinder', half: [0.0135, 0.625, 0.0135], y: -0.01, mass: 0.62 },
    { zone: 'blade', kind: 'box', half: [0.016, 0.05, 0.007], y: 0.765, mass: 0.16 },
    { zone: 'tip', kind: 'box', half: [0.012, 0.0355, 0.006], y: 0.85, mass: 0.06 },
  ],
};
export const DAGGER: WeaponDef = {
  id: 'dagger', name: 'Dagger', length: 0.302, sharp: true, canThrust: true, edge: [0.08, 0.302], thrusty: 0.6, throwSpeed: 13,
  pieces: [
    { zone: 'pommel', kind: 'box', half: [0.017, 0.013, 0.012], y: -0.077, mass: 0.05 },
    { zone: 'haft', kind: 'box', half: [0.014, 0.065, 0.011], y: 0, mass: 0.06 },
    { zone: 'guard', kind: 'box', half: [0.04, 0.009, 0.011], y: 0.066, mass: 0.05 },
    { zone: 'blade', kind: 'box', half: [0.016, 0.078, 0.007], y: 0.153, mass: 0.11 },
    { zone: 'tip', kind: 'box', half: [0.011, 0.0355, 0.006], y: 0.2665, mass: 0.03 },
  ],
};

/** Short, stiff, recurved: made of horn, wood and sinew, and meant for the saddle. */
export const BOW: WeaponDef = {
  id: 'bow', name: 'Bow', length: 0.6, sharp: false, canThrust: false, edge: [0, 0], single: true, bow: { speed: 56, draw: 1.2 },
  pieces: [{ zone: 'haft', kind: 'box', half: [0.016, 0.06, 0.014], y: 0, mass: 0.25 }, { zone: 'haft', kind: 'box', half: [0.022, 0.24, 0.014], y: 0.3, x: -0.05, mass: 0.27 }, { zone: 'haft', kind: 'box', half: [0.022, 0.24, 0.014], y: -0.3, x: -0.05, mass: 0.27 }],
};
/** The horseman's long lance: ash shaft, long iron point, held in both hands. */
export const LANCE: WeaponDef = { id: 'lance', name: 'Lance', length: 2.25, sharp: true, canThrust: true, thrusty: 1, couch: true, edge: [2.0, 2.25],
  pieces: [{ zone: 'haft', kind: 'box', half: [0.016, 0.98, 0.016], y: 0.98, mass: 1.0 }, { zone: 'haft', kind: 'box', half: [0.017, 0.55, 0.017], y: -0.55, mass: 0.9 }, { zone: 'tip', kind: 'box', half: [0.016, 0.145, 0.006], y: 2.105, mass: 0.28 }] };
const shield = (id: string, name: string, r: number, mass: number, boards: number): WeaponDef => ({
  id, name, length: r, sharp: false, canThrust: false, edge: [0, 0], shield: { r, boards },
  pieces: [{ zone: 'guard', kind: 'disc', half: [r, 0.009, r], y: 0, z: -0.05, mass: mass * 0.8 }, { zone: 'guard', kind: 'sphere', half: [0.062, 0.062, 0.062], y: 0, z: -0.058, mass: mass * 0.2 }],
});
/** Small, light and quick; and the big Roman boards. */
export const PERSIAN_SHIELD = shield('shield', 'Shield', 0.29, 2.6, 360), ROMAN_SHIELD = shield('scutum', 'Round shield', 0.38, 4.6, 340);

export const WEAPONS: Record<string, WeaponDef> = Object.fromEntries([PERSIAN_SHIELD, ROMAN_SHIELD, SASANIAN_SWORD, SPATHION, MACE, OX_MACE, AXE, JAVELIN, DAGGER, BOW, LANCE].map((w) => [w.id, w]));

export interface WeaponStats {
  mass: number;
  /** Balance point: distance of the centre of mass from the hand. */
  balance: number;
  /** Inertia about the hand: how hard the weapon is to swing. */
  swingInertia: number;
}

export function weaponStats(d: WeaponDef): WeaponStats {
  let mass = 0, my = 0, i = 0;
  for (const p of d.pieces) {
    mass += p.mass;
    my += p.mass * p.y;
    i += p.mass * (p.y * p.y + (4 * p.half[1] * p.half[1]) / 12);
  }
  return { mass, balance: my / mass, swingInertia: i };
}

export function zoneAt(d: WeaponDef, y: number, x = 0): Zone {
  let best: Zone = 'haft', bd = Infinity;
  for (const p of d.pieces) {
    const dist = Math.max(0, Math.abs(y - p.y) - p.half[1]) + (p.x ? Math.max(0, Math.abs(x - p.x) - p.half[0]) : 0);
    if (dist < bd) { bd = dist; best = p.zone; }
  }
  return best;
}
