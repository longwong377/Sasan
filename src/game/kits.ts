// Who wears what. Pieces are shared; colour, metal and cut change with the man.
import type { Folk, Person } from './faces';
import type { ShellLook } from './materials';

export interface Piece { id: string; look?: ShellLook; tint?: number; /** Worn beneath something that hides it. */ under?: boolean }
export interface Kit { name: string; skin?: number; pieces: Piece[]; folk?: Folk; /** One particular man; without it he is drawn by lot. */ person?: Partial<Person>; shaved?: boolean }

const iron = 0xd8d4cc, gilt = 0xffd28a, dark = 0x8d8a86;
const silk = (ground: number, main: number, second: number): ShellLook => ({ tile: 'linen', tint: ground, tint2: main, tint3: second, pattern: 't_roundel', patternScale: 0.17, rough: 0.72 });
export const KITS: Record<string, Kit> = {
  plain: {
    name: 'Unarmoured', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x6b5a3e, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x3f2718, rough: 0.62, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0xb9a98a, rough: 0.9 } }, { id: 'belt' }, { id: 'hair' }, { id: 'beard' },
    ],
  },
  bare: { name: 'Stripped', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x6b5a3e, rough: 0.9 } }, { id: 'hair' }, { id: 'beard' }] },
  savar: {
    name: 'Savar', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x2a3f58, rough: 0.8 } },
      { id: 'boots', look: { tile: 'leather', tint: 0x4e1f14, rough: 0.48, scale: 0.4 } },
      { id: 'tunic', look: silk(0x8a1a16, 0xe9c987, 0x1c3f63) },
      { id: 'mail', look: { tile: 'mail', tint: iron, scale: 0.72 } },
      { id: 'cuirass', look: { tile: 'lamellar', tint: iron } },
      { id: 'shoulders', look: { tile: 'lamellar', tint: iron, scale: 0.85 } },
      { id: 'vambraces', look: { tile: 'bands', tint: iron, scale: 0.8 } },
      { id: 'greaves', look: { tile: 'bands', tint: iron } },
      { id: 'belt_war' }, { id: 'scabbard' },
      { id: 'aventail', look: { tile: 'mail', tint: iron, scale: 0.68 } },
      { id: 'helm_persian' },
    ],
  },
  boukellarios: {
    name: 'Boukellarios', folk: 'roman', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x6b5a3e, rough: 0.9 } },
      { id: 'boots', look: { tile: 'leather', tint: 0x3f2718, rough: 0.62, scale: 0.4 } },
      { id: 'tunic', look: { tile: 'linen', tint: 0xa83a24, rough: 0.85 } },
      { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } },
      { id: 'cuirass', look: { tile: 'lamellar', tint: 0xc9a36a } },
      { id: 'belt_war' },
      { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 0.68 } },
      { id: 'helm_roman' },
    ],
  },
  hephthalite: {
    name: 'Hephthalite', folk: 'steppe', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x3d4a37, rough: 0.9 } },
      { id: 'boots', look: { tile: 'leather', tint: 0x4a3426, rough: 0.55, scale: 0.4 } },
      { id: 'tunic', look: { tile: 'linen', tint: 0x8a6a22, rough: 0.8 } },
      { id: 'longcoat', look: { tile: 'scale', tint: 0xb59a78, scale: 2.4 } },
      { id: 'vambraces', look: { tile: 'bands', tint: dark, scale: 0.8 } },
      { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 0.68 } },
      { id: 'helm_steppe' },
    ],
  },
  guard: {
    name: 'Gyan-avspar', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x3a1030, rough: 0.7 } },
      { id: 'boots', look: { tile: 'leather', tint: 0x7a2018, rough: 0.5, scale: 0.4 } },
      { id: 'tunic', look: silk(0x4a1040, 0xf0e2c0, 0x1f5a48) },
      { id: 'mail', look: { tile: 'mail', tint: gilt, scale: 0.72 } },
      { id: 'cuirass', look: { tile: 'scale', tint: gilt, scale: 2.2 } },
      { id: 'shoulders', look: { tile: 'scale', tint: gilt, scale: 1.8 } },
      { id: 'vambraces', look: { tile: 'bands', tint: gilt, scale: 0.8 } },
      { id: 'greaves', look: { tile: 'bands', tint: gilt } },
      { id: 'belt_war' }, { id: 'scabbard' },
      { id: 'aventail', look: { tile: 'mail', tint: iron, scale: 0.68 } },
      { id: 'mask' }, { id: 'helm_guard' },
    ],
  },
  archer: { name: 'Bowman', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2f4a4a, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4a2a18, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: silk(0x2c5a56, 0xd9c08a, 0x7a2a1c) }, { id: 'quilted', look: { tile: 'quilt', tint: 0x8a7a58, rough: 0.92 } }, { id: 'belt' }, { id: 'hair' }, { id: 'beard' }] },
  levy: { name: 'Levy', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x5a4c38, rough: 0.92 } }, { id: 'boots', look: { tile: 'leather', tint: 0x2e1e14, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x9a8a68, rough: 0.92 } }, { id: 'belt' }, { id: 'hair' }, { id: 'beard' }] },
  bully: { name: 'Collector', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2e2a30, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4a2c1e, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x5e2320, rough: 0.85 } }, { id: 'belt_war' }, { id: 'vambraces', look: { tile: 'leather', tint: 0x6b4228, rough: 0.6, scale: 0.4 } }, { id: 'hair' }, { id: 'beard' }] },
  daylamite: {
    name: 'Daylamite', folk: 'hills', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x4a4536, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x5c4028, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x35503c, rough: 0.88 } },
      { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } }, { id: 'greaves', look: { tile: 'leather', tint: 0x70492c, rough: 0.6, scale: 0.4 } }, { id: 'belt_war' }, { id: 'hair' }, { id: 'beard' },
    ],
  },
  spearman: { name: 'Foot of the levy', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x4a4034, rough: 0.92 } }, { id: 'boots', look: { tile: 'leather', tint: 0x2e1e14, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x7a2a1e, rough: 0.92 } }, { id: 'quilted', look: { tile: 'quilt', tint: 0xb8a67e, rough: 0.92 } }, { id: 'belt' }, { id: 'beard' }, { id: 'helm_steppe', tint: 0xb0a898 }] },
  rebelfoot: { name: 'Foot of the rebellion', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2a2c30, rough: 0.92 } }, { id: 'boots', look: { tile: 'leather', tint: 0x2e1e14, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x1f3a4a, rough: 0.92 } }, { id: 'quilted', look: { tile: 'quilt', tint: 0x4a5a74, rough: 0.92 } }, { id: 'belt' }, { id: 'beard' }, { id: 'helm_steppe', tint: 0xb0a898 }] },
  roman: { name: 'Skoutatos', folk: 'roman', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x7a6a50, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4e3626, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0xb8b0a0, rough: 0.88 } }, { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } }, { id: 'belt' }, { id: 'helm_roman' }] },
  arab: { name: 'Man of the desert', folk: 'arab', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0xa89a80, rough: 0.92 } }, { id: 'boots', look: { tile: 'leather', tint: 0x452c1c, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0xcabfa4, rough: 0.92 } }, { id: 'belt' }, { id: 'beard' }, { id: 'turban' }] },
  mubariz: { name: 'Champion of the desert', folk: 'arab', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2e3a34, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x5e3c24, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x3a4a3a, rough: 0.88 } }, { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } }, { id: 'vambraces', look: { tile: 'leather', tint: 0x6a4428, rough: 0.6, scale: 0.4 } }, { id: 'belt_war' }, { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 0.68 } }, { id: 'beard' }, { id: 'turban', tint: 0xd8d4c8 }] },
  karin: harness('Savar of Karin', { cloth: silk(0x1f4a3a, 0xe0c070, 0x7a1f1a), legs: 0x3c2f22, metal: dark, plate: { tile: 'lamellar', tint: 0xb98a5a }, helm: 'helm_persian' }),
  mihran: harness('House of Mihran', { cloth: silk(0x16161c, 0xd8b45a, 0x8a1a16), legs: 0x1a1a20, metal: 0x77736e, plate: { tile: 'lamellar', tint: 0x6d6a68 }, helm: 'helm_persian' }),
  hazarmard: { ...harness('Hazarmard', { cloth: silk(0x5a0f12, 0xf0cf80, 0x141418), legs: 0x1c1014, metal: 0x6a625c, plate: { tile: 'scale', tint: 0x7d7168, scale: 2.2 }, helm: 'helm_guard' }) },
};
KITS.hazarmard.pieces.splice(-1, 0, { id: 'mask' });

interface Dress { cloth: ShellLook; legs: number; metal: number; plate: ShellLook; helm: string }
/** A horseman's full harness in the colours of his house. `only` leaves out what he does not own. */
function harness(name: string, d: Dress, only?: string[]): Kit {
  const all: Piece[] = [
    { id: 'trousers', look: { tile: 'linen', tint: d.legs, rough: 0.8 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4e2114, rough: 0.5, scale: 0.4 } }, { id: 'tunic', look: d.cloth }, { id: 'quilted', look: { tile: 'linen', tint: 0xa89468, rough: 0.92, scale: 0.6 } },
    { id: 'mail', look: { tile: 'mail', tint: d.metal, scale: 0.72 } }, { id: 'cuirass', look: d.plate }, { id: 'shoulders', look: { ...d.plate, scale: (d.plate.scale ?? 1) * 0.85 } }, { id: 'vambraces', look: { tile: 'bands', tint: d.metal, scale: 0.8 } }, { id: 'greaves', look: { tile: 'bands', tint: d.metal } },
    { id: 'belt_war' }, { id: 'scabbard' }, { id: 'aventail', look: { tile: 'mail', tint: d.metal, scale: 0.68 } }, { id: 'beard' }, { id: d.helm },
  ], base = ['trousers', 'boots', 'tunic', 'belt_war', 'scabbard'];
  if (!only) return { name, pieces: all.filter((p) => p.id !== 'quilted' && p.id !== 'beard') };
  const has = (id: string) => base.includes(id) || only.includes(id) || id === d.helm && only.includes('helm_persian');
  return { name, pieces: all.filter((p) => (p.id === 'beard' ? !only.includes('aventail') : p.id === 'quilted' ? has('quilted') : has(p.id))).map((p) => (p.id === 'quilted' && only.includes('mail') ? { ...p, under: true } : p)) };
}
/** The hero in what he owns so far. */
export const heroKit = (owned: string[], l = { ground: 0x8a1a16, main: 0xe9c987, second: 0x1c3f63, legs: 0x2a3f58, helm: 'helm_persian' }): Kit => harness('House', { cloth: silk(l.ground, l.main, l.second), legs: l.legs, metal: iron, plate: { tile: 'lamellar', tint: iron }, helm: l.helm }, owned);

/** Men of one sort who are not the same man: the nth of them in his own cloth, with his own hair. 0 is the man in the pictures. */
export function another(kit: string, n: number): Kit | undefined {
  const V: Record<string, { tunic: number; legs: number; skin?: number; bald?: boolean; shaved?: boolean }[]> = {
    levy: [{ tunic: 0x4f6238, legs: 0x3a3128, bald: true }, { tunic: 0x8a4a2a, legs: 0x5a4c38, shaved: true, skin: 0xf3dccb }, { tunic: 0x3d5a6e, legs: 0x4a3c2c, skin: 0xd9b79c }],
    bully: [{ tunic: 0x33413a, legs: 0x4a3626, bald: true }, { tunic: 0x6e5322, legs: 0x2e2a30, shaved: true, skin: 0xe6c8b2 }],
    archer: [{ tunic: 0x7a3a28, legs: 0x4a3c2c, shaved: true }],
  };
  const k = KITS[kit], v = n > 0 && V[kit] ? V[kit][(n - 1) % V[kit].length] : null; if (!v) return undefined;
  return { ...k, skin: v.skin ?? k.skin, pieces: k.pieces.filter((q) => !(v.bald && q.id === 'hair') && !(v.shaved && q.id === 'beard')).map((q) => (q.id === 'tunic' ? { ...q, look: { ...q.look!, tint: v.tunic } } : q.id === 'trousers' ? { ...q, look: { ...q.look!, tint: v.legs } } : q)) };
}
