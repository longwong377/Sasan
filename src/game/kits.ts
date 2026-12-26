// Who wears what. Pieces are shared; colour, metal and cut change with the man.
import type { Folk, Person } from './faces';
import type { ShellLook } from './materials';

export interface Piece { id: string; /** Another garment cut for the same place: a gown for a coat. */ cut?: string; look?: ShellLook; tint?: number; /** Worn beneath something that hides it. */ under?: boolean }
export interface Kit { name: string; skin?: number; pieces: Piece[]; folk?: Folk; /** One particular man; without it he is drawn by lot. */ person?: Partial<Person>; shaved?: boolean; /** What is painted on his shield. */ board?: string; /** A riding cloak, clasped on the breast. */ cloak?: ShellLook; /** Pleated streamers tied behind the helmet: the mark of the great houses. */ ribbons?: ShellLook }

const iron = 0xd8d4cc, gilt = 0xffd28a, dark = 0x8d8a86;
const silk = (ground: number, main: number, second: number): ShellLook => ({ tile: 'linen', tint: ground, tint2: main, tint3: second, pattern: 't_roundel', patternScale: 0.17, rough: 0.72, trim: second, dirt: 0.25 });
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
      { id: 'tunic', look: { tile: 'linen', tint: 0xa83a24, rough: 0.85, trim: 0x2c2a4a } },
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
      { id: 'tunic', look: { tile: 'linen', tint: 0x8a6a22, rough: 0.8, trim: 0x5a1c1c } },
      { id: 'longcoat', look: { tile: 'scale', tint: 0xb59a78, scale: 2.4 } },
      { id: 'vambraces', look: { tile: 'bands', tint: dark, scale: 0.8 } },
      { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 0.68 } },
      { id: 'helm_steppe' },
    ],
  },
  guard: {
    name: 'Gyan-avspar', board: 'wings', pieces: [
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
  archer: { name: 'Bowman', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2f4a4a, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4a2a18, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: silk(0x2c5a56, 0xd9c08a, 0x7a2a1c) }, { id: 'quilted', look: { tile: 'quilt', tint: 0x8a7a58, rough: 0.92, dirt: 0.75 } }, { id: 'belt' }, { id: 'hair' }, { id: 'beard' }] },
  goodwife: { name: 'Goodwife', shaved: true, person: { woman: true, beard: 0, scalp: 1 }, pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x6a5a48, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4a2e1e, rough: 0.7, scale: 0.4 } }, { id: 'tunic', cut: 'gown', look: { tile: 'linen', tint: 0x7a3a34, rough: 0.9, trim: 0xc8a860, dirt: 0.35 } }, { id: 'veil', look: { tile: 'linen', tint: 0xd8ccb4, rough: 0.92, scale: 1.4, dirt: 0.25 } }] },
  levy: { name: 'Levy', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x5a4c38, rough: 0.92, dirt: 0.75 } }, { id: 'boots', look: { tile: 'leather', tint: 0x2e1e14, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x9a8a68, rough: 0.92, dirt: 0.75 } }, { id: 'belt' }, { id: 'hair' }, { id: 'beard' }] },
  bully: { name: 'Collector', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2e2a30, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4a2c1e, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x5e2320, rough: 0.85, trim: 0xa88648 } }, { id: 'quilted', look: { tile: 'quilt', tint: 0x4a2a20, rough: 0.85 } }, { id: 'belt_war' }, { id: 'vambraces', look: { tile: 'leather', tint: 0x6b4228, rough: 0.6, scale: 0.4 } }, { id: 'hair' }, { id: 'beard' }] },
  daylamite: {
    name: 'Daylamite', folk: 'hills', board: 'hills', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x4a4536, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x5c4028, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x35503c, rough: 0.88, trim: 0x8a2e20 } },
      { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } }, { id: 'greaves', look: { tile: 'leather', tint: 0x70492c, rough: 0.6, scale: 0.4 } }, { id: 'belt_war' }, { id: 'hair' }, { id: 'beard' },
    ],
  },
  hillman: { name: 'Hillman', folk: 'hills', board: 'hills', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x3a382e, rough: 0.92, dirt: 0.75 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4c3420, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x5a5a32, rough: 0.92, trim: 0xb8923c, dirt: 0.7 } }, { id: 'quilted', look: { tile: 'leather', tint: 0x7a5a3a, rough: 0.85, scale: 0.7, dirt: 0.6 } }, { id: 'belt' }, { id: 'hair' }, { id: 'beard' }] },
  armenian: { name: 'Foot of Armenia', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2e2a34, rough: 0.9, dirt: 0.6 } }, { id: 'boots', look: { tile: 'leather', tint: 0x3a2014, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x9a4a1e, rough: 0.9, trim: 0xe6dcc0, dirt: 0.6 } }, { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } }, { id: 'belt' }, { id: 'beard' }, { id: 'helm_steppe', tint: 0x9a9488 }] },
  nakharar: harness('Nakharar', { cloth: silk(0x1c3a6a, 0xe8dcc0, 0x9a4a1e), legs: 0x2a2430, metal: iron, plate: { tile: 'scale', tint: 0xc8c0b0, scale: 2.2 }, helm: 'helm_persian' }),
  khazar: { name: 'Khazar', folk: 'steppe', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x6a3a26, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x2c1c14, rough: 0.55, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0xb8862c, rough: 0.85, trim: 0x2a3a5a } }, { id: 'cuirass', look: { tile: 'lamellar', tint: 0x7a4c2c } }, { id: 'vambraces', look: { tile: 'leather', tint: 0x4a2c1a, rough: 0.6, scale: 0.4 } }, { id: 'belt_war' }, { id: 'hair' }, { id: 'beard' }] },
  khazarfoot: { name: 'Man of the steppe', folk: 'steppe', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x4a4a3a, rough: 0.92, dirt: 0.75 } }, { id: 'boots', look: { tile: 'leather', tint: 0x2e1e14, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x7c5a30, rough: 0.92, trim: 0x2a3a5a, dirt: 0.7 } }, { id: 'quilted', look: { tile: 'quilt', tint: 0x8a6a4a, rough: 0.92, dirt: 0.75 } }, { id: 'belt' }, { id: 'hair' }, { id: 'beard' }] },
  turk: { name: 'Turk', folk: 'steppe', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2e3440, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x3a2418, rough: 0.55, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x2c4a6a, rough: 0.82, trim: 0xd8c08a } }, { id: 'longcoat', look: { tile: 'lamellar', tint: 0x6e6a66 } }, { id: 'vambraces', look: { tile: 'bands', tint: dark, scale: 0.8 } }, { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 0.68 } }, { id: 'helm_steppe' }] },
  spearman: { name: 'Foot of the levy', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x4a4034, rough: 0.92, dirt: 0.75 } }, { id: 'boots', look: { tile: 'leather', tint: 0x2e1e14, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x7a2a1e, rough: 0.92, dirt: 0.75 } }, { id: 'quilted', look: { tile: 'quilt', tint: 0xb8a67e, rough: 0.92, dirt: 0.75 } }, { id: 'belt' }, { id: 'beard' }, { id: 'helm_steppe', tint: 0xb0a898 }] },
  rebelfoot: { name: 'Foot of the rebellion', board: 'rebel', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2a2c30, rough: 0.92, dirt: 0.75 } }, { id: 'boots', look: { tile: 'leather', tint: 0x2e1e14, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x2a4a30, rough: 0.92, dirt: 0.75 } }, { id: 'quilted', look: { tile: 'quilt', tint: 0x5c7054, rough: 0.92, dirt: 0.75 } }, { id: 'belt' }, { id: 'beard' }, { id: 'helm_steppe', tint: 0xb0a898 }] },
  roman: { name: 'Skoutatos', folk: 'roman', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x7a6a50, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4e3626, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0xb8b0a0, rough: 0.88 } }, { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } }, { id: 'belt' }, { id: 'helm_roman' }] },
  arab: { name: 'Man of the desert', folk: 'arab', board: 'desert', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0xa89a80, rough: 0.92, dirt: 0.75 } }, { id: 'boots', look: { tile: 'leather', tint: 0x452c1c, rough: 0.7, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0xcabfa4, rough: 0.92, dirt: 0.75 } }, { id: 'belt' }, { id: 'beard' }, { id: 'turban' }] },
  mubariz: { name: 'Champion of the desert', folk: 'arab', board: 'desert', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x2e3a34, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x5e3c24, rough: 0.6, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0x3a4a3a, rough: 0.88, trim: 0xb09050 } }, { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } }, { id: 'vambraces', look: { tile: 'leather', tint: 0x6a4428, rough: 0.6, scale: 0.4 } }, { id: 'belt_war' }, { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 0.68 } }, { id: 'beard' }, { id: 'turban', tint: 0xd8d4c8 }] },
  karin: harness('Savar of Karin', { cloth: silk(0x1f4a3a, 0xe0c070, 0x7a1f1a), legs: 0x3c2f22, metal: dark, plate: { tile: 'lamellar', tint: 0xb98a5a }, helm: 'helm_persian' }),
  mihran: harness('House of Mihran', { cloth: silk(0x16161c, 0xd8b45a, 0x8a1a16), legs: 0x1a1a20, metal: 0x77736e, plate: { tile: 'lamellar', tint: 0x6d6a68 }, helm: 'helm_persian' }),
  hazarmard: { ...harness('Hazarmard', { cloth: silk(0x5a0f12, 0xf0cf80, 0x141418), legs: 0x1c1014, metal: 0x6a625c, plate: { tile: 'scale', tint: 0x7d7168, scale: 2.2 }, helm: 'helm_guard' }) },
};
KITS.hazarmard.pieces.splice(-1, 0, { id: 'mask' });
/** Plain wool with a woven border, and figured silk for those who can pay. */
const wool = (tint: number, trim: number, dirt = 0.5, badge?: number): ShellLook => ({ tile: 'linen', tint, trim, rough: 0.92, dirt, badge }), rich = (ground: number, main: number, second: number): ShellLook => ({ ...silk(ground, main, second), patternScale: 0.26 }), streamer = (tint: number, trim: number): ShellLook => ({ tile: 'linen', tint, trim, rough: 0.55, scale: 0.4, dirt: 0.05 });
for (const [k, cloak, ribbons] of [
  ['savar', wool(0x7a1a18, 0xd9b060, 0.35, 0x1c3f63), streamer(0xe9dcc0, 0x8a1a16)], ['guard', rich(0x3a0f34, 0xe8d6a8, 0x1f5a48), streamer(0xefe2c4, 0x5a1548)], ['mihran', wool(0x1a1a22, 0xc9a24e, 0.35, 0x6a1620), streamer(0xd8b45a, 0x16161c)], ['karin', wool(0x1f4436, 0xd8b868, 0.35, 0x6e2014), streamer(0xe0c070, 0x1f4a3a)], ['hazarmard', rich(0x4a0c10, 0xe0bc6c, 0x141418), streamer(0xe9c987, 0x5a0f12)],
  ['boukellarios', wool(0x8a3020, 0x2c2a4a), undefined], ['mubariz', wool(0xb8a888, 0x3a4a3a), undefined], ['hephthalite', wool(0x5a4a34, 0x5a1c1c, 0.8), undefined], ['turk', wool(0x33445a, 0xc8a860, 0.7), undefined], ['khazar', wool(0x7a3a20, 0x2a3a5a, 0.8), undefined], ['nakharar', wool(0x7a3418, 0xe6dcc0, 0.4, 0x1c3a6a), streamer(0xe8dcc0, 0x1c3a6a)],
] as [string, ShellLook, ShellLook | undefined][]) Object.assign(KITS[k], { cloak, ribbons });

interface Dress { cloth: ShellLook; legs: number; metal: number; plate: ShellLook; helm: string }
/** A horseman's full harness in the colours of his house. `only` leaves out what he does not own. */
function harness(name: string, d: Dress, only?: string[]): Kit {
  const all: Piece[] = [
    { id: 'trousers', look: { tile: 'linen', tint: d.legs, rough: 0.8 } }, { id: 'boots', look: { tile: 'leather', tint: 0x4e2114, rough: 0.5, scale: 0.4 } }, { id: 'tunic', look: d.cloth }, { id: 'quilted', look: { tile: 'linen', tint: 0xa89468, rough: 0.92, scale: 0.6 } },
    { id: 'mail', look: { tile: 'mail', tint: d.metal, scale: 0.72 } }, { id: 'cuirass', look: d.plate }, { id: 'shoulders', look: { ...d.plate, scale: (d.plate.scale ?? 1) * 0.85 } }, { id: 'vambraces', look: { tile: 'bands', tint: d.metal, scale: 0.8 } }, { id: 'greaves', look: { tile: 'bands', tint: d.metal } },
    { id: 'belt_war' }, { id: 'scabbard' }, { id: 'aventail', look: { tile: 'mail', tint: d.metal, scale: 0.68 } }, { id: 'neckmail', look: { tile: 'mail', tint: d.metal, scale: 0.68 } }, { id: 'beard' }, { id: d.helm },
  ], base = ['trousers', 'boots', 'tunic', 'belt_war', 'scabbard'];
  if (!only) return { name, pieces: all.filter((p) => p.id !== 'quilted' && p.id !== 'beard' && p.id !== 'neckmail') };
  const has = (id: string) => base.includes(id) || only.includes(id) || id === d.helm && only.includes('helm_persian');
  return { name, pieces: all.filter((p) => (p.id === 'beard' ? !only.includes('aventail') : p.id === 'neckmail' ? /* every good helmet has rings hung at the back of it */ only.includes('helm_persian') && !only.includes('aventail') : p.id === 'quilted' ? has('quilted') : has(p.id))).map((p) => (p.id === 'quilted' && only.includes('mail') ? { ...p, under: true } : p)) };
}
/** The hero in what he owns so far. */
export const heroKit = (owned: string[], l = { ground: 0x8a1a16, main: 0xe9c987, second: 0x1c3f63, legs: 0x2a3f58, helm: 'helm_persian' }): Kit => ({ cloak: wool(l.second, l.main, 0.35, l.ground), ...(owned.includes('helm_persian') ? { ribbons: streamer(l.main, l.ground) } : {}), ...harness('House', { cloth: silk(l.ground, l.main, l.second), legs: l.legs, metal: iron, plate: { tile: 'lamellar', tint: iron }, helm: l.helm }, owned) });

/* No body of men is cut from one cloth. Beside its usual dress every kind of soldier has one or two others: another head-covering, an older coat, a richer or a poorer man. */
type Change = (p: Piece[]) => Piece[];
const less = (...ids: string[]): Change => (p) => p.filter((q) => !ids.includes(q.id)), more = (...n: Piece[]): Change => (p) => [...p, ...n], then = (...c: Change[]): Change => (p) => c.reduce((o, f) => f(o), p), hue = (id: string, look: Partial<ShellLook>): Change => (p) => p.map((q) => (q.id === id ? { ...q, look: { ...q.look!, ...look } } : q));
/** Puts a coat straight after the tunic, where a coat belongs. */
const coat = (n: Piece): Change => (p) => { const i = p.findIndex((q) => q.id === 'tunic') + 1; return [...p.slice(0, i), n, ...p.slice(i)]; };
const pad = (tint: number): Piece => ({ id: 'quilted', look: { tile: 'quilt', tint, rough: 0.92, dirt: 0.7 } }), rings: Piece = { id: 'mail', look: { tile: 'mail', tint: dark, scale: 0.72 } }, bare: Piece = { id: 'hair' }, wrap = (tint: number): Piece => ({ id: 'turban', tint });
const MIX: Record<string, Change[]> = {
  townswoman: [then(hue('tunic', { tint: 0x3f5a4c, trim: 0xb89a5c }), hue('veil', { tint: 0x8a4a34 })), then(hue('tunic', { tint: 0x55507a, trim: 0xd0c0a0 }), hue('veil', { tint: 0x2e3a52 })), then(hue('tunic', { tint: 0xa08a68, trim: 0x6a3a2c }), hue('veil', { tint: 0x3a3230 }))],
  townsman: [then(hue('tunic', { tint: 0x7a4a34 }), less('hair'), more(wrap(0xa8987a))), then(hue('tunic', { tint: 0x5a6a58 }), less('beard')), then(hue('tunic', { tint: 0x8a7a9a, trim: 0x4a3a2a }), less('hair'), more(wrap(0x6a3a2c)))], townknife: [then(hue('tunic', { tint: 0x6a5238 }), less('hair'), more(wrap(0x8a8068)))],
  spearman: [then(less('quilted', 'helm_steppe'), hue('tunic', { trim: 0x7a4a2c }), more(bare)), then(less('helm_steppe'), hue('quilted', { tint: 0x7a6a4c }), more(wrap(0x9a8a6a)))],
  rebel: [then(less('quilted', 'helm_steppe'), hue('tunic', { trim: 0x9a8a4c }), more(bare)), then(less('helm_steppe'), more(wrap(0x6c7258)))],
  bowman: [then(less('quilted', 'hair'), more(wrap(0x8a5a3a))), then(less('hair'), more({ id: 'helm_steppe' }))],
  daylamite: [then(less('mail', 'greaves'), coat(pad(0x6a5438))), then(less('hair'), more({ id: 'helm_steppe' }))],
  savar: [then(less('cuirass', 'shoulders', 'helm_persian'), more({ id: 'helm_guard' })), less('shoulders', 'greaves')],
  rebelrider: [then(less('cuirass', 'shoulders', 'helm_persian'), more({ id: 'helm_guard' })), less('shoulders', 'greaves')],
  guard: [then(less('mask', 'aventail'), (p) => { const i = p.findIndex((q) => q.id === 'helm_guard'); return [...p.slice(0, i), { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 0.68 } }, { id: 'beard' }, ...p.slice(i)]; })],
  roman: [then(less('mail'), coat(pad(0x8a7a62))), more({ id: 'beard' })], romansword: [then(less('mail'), coat({ id: 'longcoat', look: { tile: 'lamellar', tint: 0xb8a888 } })), more({ id: 'beard' })],
  bucellarius: [less('cuirass')],
  arab: [coat(pad(0x8a7450)), then(hue('tunic', { tint: 0x6a5a48, trim: 0x2a2622 }), less('turban'), more(wrap(0x2c2a30)))], arabrider: [coat(rings), then(hue('tunic', { tint: 0x5a4a3c, trim: 0x2a2622 }), less('turban'), more(wrap(0x7a2e22)))], arabsword: [then(less('mail', 'neckmail'), coat(pad(0x6a4a34)))],
  turk: [then(less('longcoat', 'neckmail'), coat(pad(0x4a5a6a)))],
  hillspear: [then(less('quilted'), hue('tunic', { tint: 0x7a3a26, trim: 0x2a2a20 }))], armenian: [then(less('mail', 'helm_steppe'), coat(pad(0x5a4a6a)), more(bare))], nakharar: [less('shoulders', 'greaves')],
  hunsword: [then(less('longcoat', 'neckmail', 'helm_steppe'), hue('tunic', { tint: 0x5e2432, trim: 0xd8b860 }), more(bare, { id: 'beard' }))], hunlancer: [then(less('neckmail', 'helm_steppe'), more(bare))], khazar: [then(less('cuirass', 'hair'), coat(pad(0x5a3a2a)), more({ id: 'helm_steppe' }))], khazaraxe: [then(less('quilted', 'hair'), hue('tunic', { tint: 0x4a5a3a }), more({ id: 'helm_steppe' }))],
};
export const variants = (kind: string) => 1 + (MIX[kind]?.length ?? 0);
/** Which of them this man is. */
export const variant = (kind: string, seed: number) => Math.floor((((seed * 53.71) % 1) + 1) % 1 * variants(kind));
const made = new WeakMap<Kit, Map<string, Kit>>();
export function mixed(kit: Kit, kind: string, i: number): Kit {
  const c = MIX[kind]?.[i - 1]; if (!c) return kit; let m = made.get(kit); if (!m) made.set(kit, (m = new Map())); const k = kind + i; let r = m.get(k); if (!r) m.set(k, (r = { ...kit, pieces: c(kit.pieces) })); return r;
}
