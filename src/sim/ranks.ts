// The kinds of men who stand in a line of battle, and what each can do.
import type { BotName } from './bout';

/** How a man in the crowd moves his arms: which set of recorded movements he uses. */
export type Way = 'spear' | 'sword' | 'bow' | 'lance' | 'saddlebow' | /** Lives here, and has nothing in his hands. */ 'folk' | /** Come to look on, with empty hands. */ 'watch';
export interface Kind {
  id: string; name: string; kit: string; weapon: string; shield?: string; spare?: string[]; bot: BotName; way: Way; might?: number; /** How much he will stand, 1 for a champion. */ grit?: number;
  /** Blows he can take in the crowd, and how good he is at landing his own. */ hp: number; skill: number;
  /** Chance that a shield or armour turns an arrow. */ cover: number;
  /** Walking and running pace on foot, or in the saddle. */ walk: number; run: number;
  mount?: { coat: number; bard: boolean };
  /** He is not a soldier. He runs, or hides, or begs, and nobody's battle waits for him. */ meek?: boolean;
}
const foot = { walk: 1.35, run: 3.4 }, horse = { walk: 2.4, run: 8.6 };
export const KINDS: Record<string, Kind> = Object.fromEntries(([
  { id: 'spearman', name: 'a spearman', kit: 'spearman', weapon: 'spear', shield: 'shield', spare: ['sasanian-sword'], bot: 'levy', grit: 0.4, might: 0.75, way: 'spear', hp: 3, skill: 0.28, cover: 0.62, ...foot },
  { id: 'daylamite', name: 'a Daylamite', kit: 'daylamite', weapon: 'axe', shield: 'shield', spare: ['dagger'], bot: 'novice', grit: 0.6, might: 0.95, way: 'sword', hp: 4, skill: 0.36, cover: 0.7, ...foot },
  { id: 'bowman', name: 'a bowman', kit: 'archer', weapon: 'bow', spare: ['dagger'], bot: 'archer', grit: 0.35, might: 0.7, way: 'bow', hp: 2, skill: 0.2, cover: 0.2, ...foot },
  { id: 'savar', name: 'a savar', kit: 'mihran', weapon: 'lance', spare: ['mace', 'sasanian-sword'], bot: 'rider', grit: 0.8, might: 0.95, way: 'lance', hp: 6, skill: 0.45, cover: 0.8, ...horse, mount: { coat: 0, bard: true } },
  { id: 'rebel', name: 'a rebel', kit: 'rebelfoot', weapon: 'spear', shield: 'shield', spare: ['sasanian-sword'], bot: 'levy', grit: 0.45, might: 0.78, way: 'spear', hp: 3, skill: 0.31, cover: 0.64, ...foot },
  { id: 'rebelrider', name: 'a rebel horseman', kit: 'karin', weapon: 'lance', spare: ['mace', 'sasanian-sword'], bot: 'rider', grit: 0.75, might: 0.92, way: 'lance', hp: 5, skill: 0.43, cover: 0.78, ...horse, mount: { coat: 3, bard: false } },
  { id: 'guard', name: 'a man of the guard', kit: 'guard', weapon: 'sasanian-sword', shield: 'shield', spare: ['mace'], bot: 'soldier', grit: 0.75, might: 0.95, way: 'sword', hp: 6, skill: 0.5, cover: 0.85, ...foot },
  { id: 'roman', name: 'a Roman', kit: 'roman', weapon: 'spear', shield: 'scutum', spare: ['spathion'], bot: 'levy', grit: 0.5, might: 0.75, way: 'spear', hp: 4, skill: 0.33, cover: 0.75, ...foot },
  { id: 'romansword', name: 'a Roman', kit: 'roman', weapon: 'spathion', shield: 'scutum', bot: 'novice', grit: 0.5, might: 0.75, way: 'sword', hp: 4, skill: 0.35, cover: 0.75, ...foot },
  { id: 'bucellarius', name: 'a bucellarius', kit: 'boukellarios', weapon: 'lance', spare: ['spathion'], bot: 'rider', grit: 0.7, might: 0.9, way: 'lance', hp: 5, skill: 0.4, cover: 0.7, ...horse, mount: { coat: 1, bard: false } },
  { id: 'arab', name: 'a spearman of the desert', kit: 'arab', weapon: 'spear', shield: 'shield', spare: ['spathion'], bot: 'levy', grit: 0.45, might: 0.8, way: 'spear', hp: 3, skill: 0.36, cover: 0.55, ...foot, run: 3.8 },
  { id: 'arabsword', name: 'a swordsman of the desert', kit: 'mubariz', weapon: 'spathion', shield: 'shield', bot: 'novice', grit: 0.6, might: 0.85, way: 'sword', hp: 4, skill: 0.42, cover: 0.7, ...foot },
  { id: 'arabrider', name: 'a rider of the desert', kit: 'arab', weapon: 'lance', spare: ['spathion'], bot: 'rider', grit: 0.6, might: 0.85, way: 'lance', hp: 4, skill: 0.4, cover: 0.4, ...horse, run: 9.6, mount: { coat: 2, bard: false } },
  { id: 'hillspear', name: 'a hillman', kit: 'hillman', weapon: 'spear', shield: 'shield', spare: ['axe'], bot: 'levy', grit: 0.5, might: 0.85, way: 'spear', hp: 3, skill: 0.34, cover: 0.7, ...foot, run: 3.7 },
  { id: 'armenian', name: 'an Armenian', kit: 'armenian', weapon: 'spear', shield: 'shield', spare: ['sasanian-sword'], bot: 'levy', grit: 0.5, might: 0.82, way: 'spear', hp: 4, skill: 0.33, cover: 0.68, ...foot },
  { id: 'nakharar', name: 'a man of a lord’s house', kit: 'nakharar', weapon: 'lance', spare: ['mace', 'sasanian-sword'], bot: 'rider', grit: 0.8, might: 0.95, way: 'lance', hp: 6, skill: 0.44, cover: 0.8, ...horse, run: 8.2, mount: { coat: 1, bard: true } },
  { id: 'hunsword', name: 'a Hephthalite', kit: 'hephthalite', weapon: 'sasanian-sword', bot: 'novice', grit: 0.6, might: 0.92, way: 'sword', hp: 4, skill: 0.46, cover: 0.5, ...foot, run: 3.8 },
  { id: 'hunlancer', name: 'a Hephthalite rider', kit: 'hephthalite', weapon: 'lance', spare: ['sasanian-sword'], bot: 'rider', grit: 0.7, might: 0.92, way: 'lance', hp: 5, skill: 0.43, cover: 0.55, ...horse, run: 9, mount: { coat: 2, bard: false } },
  { id: 'khazaraxe', name: 'a man of the steppe', kit: 'khazarfoot', weapon: 'axe', shield: 'shield', spare: ['dagger'], bot: 'novice', grit: 0.5, might: 0.9, way: 'sword', hp: 3, skill: 0.36, cover: 0.6, ...foot },
  { id: 'khazar', name: 'a Khazar', kit: 'khazar', weapon: 'bow', spare: ['axe'], bot: 'horsebow', grit: 0.6, might: 0.88, way: 'saddlebow', hp: 4, skill: 0.31, cover: 0.55, ...horse, run: 9.4, mount: { coat: 3, bard: false } },
  { id: 'turk', name: 'a horse archer', kit: 'turk', weapon: 'bow', spare: ['sasanian-sword'], bot: 'horsebow', grit: 0.6, might: 0.85, way: 'saddlebow', hp: 4, skill: 0.3, cover: 0.6, ...horse, run: 9.2, mount: { coat: 4, bard: false } },
  { id: 'townsman', name: 'a man of the town', kit: 'plain', weapon: 'dagger', bot: 'levy', grit: 0.12, might: 0.55, way: 'folk', hp: 1, skill: 0, cover: 0.02, walk: 1.4, run: 3.2, meek: true },
  { id: 'townswoman', name: 'a woman of the town', kit: 'goodwife', weapon: 'dagger', bot: 'levy', grit: 0.12, might: 0.5, way: 'folk', hp: 1, skill: 0, cover: 0, walk: 1.4, run: 3.1, meek: true },
  { id: 'townknife', name: 'a man with a kitchen knife', kit: 'plain', weapon: 'dagger', bot: 'levy', grit: 0.3, might: 0.6, way: 'sword', hp: 2, skill: 0.12, cover: 0.05, ...foot },
] satisfies Kind[]).map((k) => [k.id, k]));
