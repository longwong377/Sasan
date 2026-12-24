// Which man is which: a fixed face and dress for everyone who has a name, the same in the book and on the ground.
import { FOES } from './people';
import { KITS, heroKit, type Kit } from './kits';
import type { Livery } from './saga';
import { named, type Person } from './faces';

interface Like extends Partial<Person> { tunic?: number; legs?: number; metal?: number; plate?: number; /** Hair or beard he does without. */ bald?: boolean; shaved?: boolean; /** The mail curtain hangs open, so that his face can be seen. */ open?: boolean; board?: string }
const nose = { noseLong: 2, noseHook: 2, bridge: 1.2 };
/** By sort of man. Names take a place in the list by turns. */
const LIKE: Record<string, Like[]> = {
  levy: [{ seed: 11, age: 0.25, whiskers: 'full', mane: 'locks' }, { seed: 23, tunic: 0x4f6238, legs: 0x3a3128, bald: true, age: 0.55, whiskers: 'full', build: 0.7 }, { seed: 37, tunic: 0x8a4a2a, shaved: true, age: 0.05, mane: 'crop', build: -0.7 }, { seed: 41, tunic: 0x3d5a6e, legs: 0x4a3c2c, age: 0.75, whiskers: 'tache', build: -0.3 }, { seed: 59, tunic: 0x77694c, legs: 0x32302c, age: 0.35, whiskers: 'trim', mane: 'crop' }],
  bully: [{ seed: 71, age: 0.4, whiskers: 'full', build: 1 }, { seed: 83, tunic: 0x33413a, legs: 0x4a3626, bald: true, whiskers: 'tache', build: 0.8, age: 0.5 }, { seed: 97, tunic: 0x6e5322, legs: 0x2e2a30, shaved: true, mane: 'crop', build: 0.4, age: 0.2 }],
  daylamite: [{ seed: 101, age: 0.45, whiskers: 'full', mane: 'locks', build: 0.8 }, { seed: 113, tunic: 0x6a3a22, age: 0.2, whiskers: 'tache', mane: 'crop' }, { seed: 127, tunic: 0x4a4c58, legs: 0x3a2e24, age: 0.7, whiskers: 'full', bald: true, build: 0.5 }, { seed: 131, tunic: 0x7a6634, age: 0.3, whiskers: 'trim', mane: 'locks' }],
  archer: [{ seed: 151, age: 0.82, whiskers: 'full', build: -0.4 }, { seed: 163, tunic: 0x7a3a28, legs: 0x4a3c2c, shaved: true, age: 0.1, mane: 'locks', build: -0.6 }],
  hephthalite: [{ seed: 173, age: 0.4, whiskers: 'tache' }, { seed: 181, tunic: 0x5a2030, age: 0.65, whiskers: 'trim', build: 0.5 }],
  turk: [{ seed: 191, age: 0.15, shaved: true, tunic: 0x2c4a6a, plate: 0x8a7a68 }, { seed: 197, age: 0.5, whiskers: 'tache', plate: 0x6a5a48 }],
  tarkhan: [{ seed: 211, age: 0.6, whiskers: 'tache', mane: 'knot', build: 0.8, plate: 0xe0b060, tunic: 0x7a1c1c }],
  forager: [{ seed: 223, age: 0.2, whiskers: 'trim' }, { seed: 227, tunic: 0x8a5a48, shaved: true, age: 0.1 }],
  roman: [{ seed: 229, age: 0.45, whiskers: 'full' }, { seed: 233, age: 0.35, whiskers: 'trim', tunic: 0x3a5a4a }, { seed: 239, age: 0.55, whiskers: 'full', hair: 0x2a1a0e, build: 0.2 }],
  bucellarius: [{ seed: 241, age: 0.3, whiskers: 'trim', tunic: 0x2a4a7a }, { seed: 251, age: 0.55, whiskers: 'full', tunic: 0x6a2030 }],
  scholarios: [{ seed: 257, board: 'chirho', age: 0.35, shaved: true, build: 0.8, tunic: 0xd8d0c0, plate: 0xe8c070 }],
  emperor: [{ seed: 263, age: 0.5, whiskers: 'full', hair: 0x9a6a30, eyes: 0x5a6a70, build: 0.4, tunic: 0x5a1a4a, plate: 0xf0c060, metal: 0xd8c9a0 }],
  karin: [{ seed: 269, age: 0.35, whiskers: 'full', open: true }, { seed: 271, age: 0.6, whiskers: 'tache', legs: 0x5a1f1a, metal: 0x9a9690 }, { seed: 277, age: 0.08, whiskers: 'tache', mane: 'locks', open: true, build: -0.4 }],
  rebel: [{ seed: 281, board: 'rebel', age: 0.3, whiskers: 'full', tunic: 0x1f3a5a, plate: 0x8a8a90 }, { seed: 283, board: 'rebel', age: 0.4, whiskers: 'tache', open: true, tunic: 0x6a2a1c, plate: 0x9a8a70, genes: nose }, { seed: 293, board: 'rebel', age: 0.7, whiskers: 'full', open: true, tunic: 0x3a3a3a, plate: 0x7a6a5a }],
  mihran: [{ seed: 307, age: 0.3, whiskers: 'trim', open: true }], lancer: [{ seed: 311, age: 0.4, plate: 0x9a4a2a, tunic: 0x2a1c3a }, { seed: 313, age: 0.5, plate: 0x4a5a6a }],
  chobin: [{ seed: 317, board: 'rebel', age: 0.45, whiskers: 'full', open: true, build: 1, plate: 0xa03a24, metal: 0x5a5552 }],
  guard: [{ seed: 331 }, { seed: 337, plate: 0x8a8278 }], captain: [{ seed: 347, metal: 0x8a7a58, plate: 0xd89a50 }], hazarmard: [{ seed: 349, build: 1.1 }],
  mahoe: [{ seed: 353, age: 0.8, whiskers: 'full', open: true, build: 1, tunic: 0x4a1a3a, plate: 0xc09a50, legs: 0x2a1a24 }],
  arab: [{ seed: 359, age: 0.3, whiskers: 'full' }, { seed: 367, age: 0.6, whiskers: 'trim', tunic: 0x9a7a50 }, { seed: 373, age: 0.12, whiskers: 'trim', tunic: 0x6a7a74, build: -0.6 }], rider: [{ seed: 379, age: 0.35, whiskers: 'trim', tunic: 0x7a3a2a }, { seed: 383, age: 0.55, whiskers: 'full', tunic: 0xd8ccb0 }],
  mubariz: [{ seed: 389, age: 0.3, whiskers: 'full' }, { seed: 397, age: 0.5, whiskers: 'trim', tunic: 0x5a2a20, metal: 0x8a8680 }], amir: [{ seed: 401, age: 0.68, whiskers: 'full', build: 0.4, tunic: 0x18181c, metal: 0x9a9690 }],
};
/** Which face of his sort a name has. */
export function likeOf(foe: string, name = ''): number { const l = LIKE[foe], n = FOES[foe]?.names.indexOf(name) ?? -1; return !l ? 0 : (n >= 0 ? n : named(name)) % l.length; }
/** Everyone's place in his list, so that no two standing together share a face while there are faces left. */
export function apart(men: { id: string; name: string }[]): number[] { const had = new Set<string>(); return men.map((m) => { const N = LIKE[m.id]?.length ?? 1; let k = likeOf(m.id, m.name); for (let i = 0; i < N && had.has(m.id + k); i++) k = (k + 1) % N; had.add(m.id + k); return k; }); }
/** The picture of him in the book. */
export const portrait = (foe: string, k: number) => `f_${LIKE[foe] ? foe : 'levy'}${k ? k + 1 : ''}`;
export const portraits = () => Object.entries(LIKE).flatMap(([id, l]) => l.map((_, k) => ({ id, k, name: portrait(id, k) })));

const made = new Map<string, Kit>();
/** Everything he wears, and who is inside it. */
export function dressed(foe: string, k = 0): Kit {
  const key = foe + k, had = made.get(key); if (had) return had; const f = FOES[foe], base = KITS[f.kit], l = LIKE[foe]?.[k]; if (!l) return base;
  const { tunic, legs, metal, plate, bald, shaved, open, board, ...person } = l, pieces = base.pieces.filter((q) => !(bald && q.id === 'hair') && !(shaved && q.id === 'beard')).map((q) => {
    const c = q.id === 'tunic' || q.id === 'smock' ? tunic : q.id === 'trousers' ? legs : q.look?.tile === 'mail' || q.look?.tile === 'bands' ? metal : q.look?.tile === 'lamellar' || q.look?.tile === 'scale' ? plate : undefined, w = c === undefined ? q : { ...q, look: { ...q.look!, tint: c } }; return open && q.id === 'aventail' ? { ...w, id: 'neckmail' } : w;
  });
  if (!shaved && !pieces.some((q) => q.id === 'beard') && !pieces.some((q) => q.id === 'aventail')) pieces.splice(-1, 0, { id: 'beard' });
  const kit: Kit = { ...base, board: board ?? base.board, shaved, pieces, person: person as Person }; made.set(key, kit); return kit;
}
/** The one of the family whose turn it is, with a face of his own. */
export function family(name: string, house: string, harness: string[], l?: Livery): Kit { const s = named(house + name), age = 0.1 + (s % 37) / 100; return { ...heroKit(harness, l), person: { seed: s, folk: 'iran', age, beard: 1 } as Person }; }
