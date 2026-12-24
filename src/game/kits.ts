// Who wears what. Pieces are shared; colour, metal and cut change with the man.
import type { ShellLook } from './materials';

export interface Piece { id: string; look?: ShellLook; tint?: number }
export interface Kit { name: string; skin?: number; pieces: Piece[] }

const iron = 0xd8d4cc, gilt = 0xffd28a, dark = 0x8d8a86;
export const KITS: Record<string, Kit> = {
  plain: {
    name: 'Unarmoured', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x6b5a3e, rough: 0.9 } }, { id: 'boots', look: { tile: 'leather', tint: 0x6b4a32, rough: 0.62, scale: 0.4 } }, { id: 'tunic', look: { tile: 'linen', tint: 0xb9a98a, rough: 0.9 } }, { id: 'hair' }, { id: 'beard' },
    ],
  },
  bare: { name: 'Stripped', pieces: [{ id: 'trousers', look: { tile: 'linen', tint: 0x6b5a3e, rough: 0.9 } }, { id: 'hair' }, { id: 'beard' }] },
  savar: {
    name: 'Savar', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x8c1f1a, rough: 0.8 } },
      { id: 'boots', look: { tile: 'leather', tint: 0x9a5c36, rough: 0.6, scale: 0.4 } },
      { id: 'tunic', look: { tile: 'linen', tint: 0x1d4a6b, rough: 0.62 } },
      { id: 'mail', look: { tile: 'mail', tint: iron, scale: 1.25 } },
      { id: 'cuirass', look: { tile: 'lamellar', tint: iron } },
      { id: 'shoulders', look: { tile: 'lamellar', tint: iron, scale: 0.85 } },
      { id: 'vambraces', look: { tile: 'bands', tint: iron, scale: 0.8 } },
      { id: 'greaves', look: { tile: 'bands', tint: iron } },
      { id: 'aventail', look: { tile: 'mail', tint: iron, scale: 1.15 } },
      { id: 'helm_persian' },
    ],
  },
  boukellarios: {
    name: 'Boukellarios', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x6b5a3e, rough: 0.9 } },
      { id: 'boots', look: { tile: 'leather', tint: 0x6b4a32, rough: 0.62, scale: 0.4 } },
      { id: 'tunic', look: { tile: 'linen', tint: 0xa83a24, rough: 0.85 } },
      { id: 'mail', look: { tile: 'mail', tint: dark, scale: 1.25 } },
      { id: 'cuirass', look: { tile: 'lamellar', tint: 0xc9a36a } },
      { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 1.15 } },
      { id: 'helm_roman' },
    ],
  },
  hephthalite: {
    name: 'Hephthalite', skin: 0xf0d8c4, pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x3d4a37, rough: 0.9 } },
      { id: 'boots', look: { tile: 'leather', tint: 0x4a3426, rough: 0.55, scale: 0.4 } },
      { id: 'tunic', look: { tile: 'linen', tint: 0x8a6a22, rough: 0.8 } },
      { id: 'longcoat', look: { tile: 'scale', tint: 0xb59a78, scale: 2.4 } },
      { id: 'vambraces', look: { tile: 'bands', tint: dark, scale: 0.8 } },
      { id: 'neckmail', look: { tile: 'mail', tint: dark, scale: 1.15 } },
      { id: 'helm_steppe' },
    ],
  },
  guard: {
    name: 'Gyan-avspar', pieces: [
      { id: 'trousers', look: { tile: 'linen', tint: 0x3a1030, rough: 0.7 } },
      { id: 'boots', look: { tile: 'leather', tint: 0x7a2018, rough: 0.5, scale: 0.4 } },
      { id: 'tunic', look: { tile: 'linen', tint: 0x4a1030, rough: 0.6 } },
      { id: 'mail', look: { tile: 'mail', tint: gilt, scale: 1.25 } },
      { id: 'cuirass', look: { tile: 'scale', tint: gilt, scale: 2.2 } },
      { id: 'shoulders', look: { tile: 'scale', tint: gilt, scale: 1.8 } },
      { id: 'vambraces', look: { tile: 'bands', tint: gilt, scale: 0.8 } },
      { id: 'greaves', look: { tile: 'bands', tint: gilt } },
      { id: 'aventail', look: { tile: 'mail', tint: iron, scale: 1.15 } },
      { id: 'mask' }, { id: 'helm_guard' },
    ],
  },
};
