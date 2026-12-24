// Everyone who can stand in your way or at your side, one by one.
import type { BotName } from '../sim/bout';
import type { Gifts } from '../sim/fighter';

export interface Foe { title: string; kit: string; weapon: string; spare?: string[]; shield?: string; bot: BotName; might?: number; gifts?: Partial<Gifts>; names: string[]; about: string; /** Comes on horseback. */ mount?: { coat: number; bard: boolean }; /** Portrait to use, if not his own. */ face?: string; pots?: number }
export const FOES: Record<string, Foe> = {
  levy: { title: 'levy', kit: 'levy', weapon: 'spathion', bot: 'novice', might: 0.92, names: ['Mahdad', 'Zadoy', 'Windad', 'Kardag', 'Burzoy'], about: 'Pressed into the king’s war and never paid. No armour, slow to read you.' },
  bully: { title: 'collector', kit: 'bully', weapon: 'axe', bot: 'novice', might: 1.06, names: ['Rashnen', 'Gurdag', 'Pusak'], about: 'Works for a moneylender. Strong, careless, and fond of the axe.' },
  daylamite: { title: 'Daylamite', kit: 'daylamite', weapon: 'spear', spare: ['axe'], shield: 'shield', bot: 'soldier', might: 0.97, names: ['Shirzil', 'Gurgen', 'Harosindan', 'Lashkarwarz'], about: 'Hillman from the Caspian. Throws his javelin, then comes in with the axe behind a painted shield.' },
  archer: { title: 'bowman', kit: 'archer', weapon: 'bow', spare: ['dagger'], bot: 'archer', gifts: { arrows: 14 }, names: ['Adurfarn', 'Mahgushnasp', 'Shabuhr', 'Yazdgird'], about: 'Was paid by the arrow until the pay stopped. Close the distance, or carry a shield.' },
  hephthalite: { title: 'Hephthalite', kit: 'hephthalite', weapon: 'sasanian-sword', bot: 'swordsman', names: ['Khingal', 'Mehama', 'Gatfar', 'Tirek'], about: 'A White Hun who sells his sword. Long scale coat, quick feet.' },
  forager: { title: 'Roman', kit: 'roman', weapon: 'spathion', bot: 'novice', face: 'roman', names: ['Markos', 'Petros', 'Ioannes', 'Stephanos'], about: 'Left his shield with the baggage, because you cannot carry a shield and a goat.' },
  roman: { title: 'Roman', kit: 'boukellarios', weapon: 'spathion', shield: 'scutum', bot: 'soldier', names: ['Theodoros', 'Leontios', 'Sergios', 'Valentinos'], about: 'The war is over and he has not gone home. Keeps behind his round shield, then answers.' },
  karin: { title: 'savar of Karin', kit: 'karin', weapon: 'mace', spare: ['sasanian-sword'], bot: 'swordsman', might: 1.05, names: ['Zarmihr', 'Sukhra', 'Wistahm'], about: 'A horseman of a great house, on foot for once. Full harness, iron mace.' },
  mihran: { title: 'of the House of Mihran', kit: 'mihran', weapon: 'sasanian-sword', spare: ['dagger'], bot: 'master', might: 1.04, names: ['Siyavakhsh'], about: 'Grandson of the great Bahram Chobin. Feints, slips blows, finds the gaps.' },
  guard: { title: 'gyan-avspar', kit: 'guard', weapon: 'mace', bot: 'swordsman', might: 1.05, names: ['The first mask', 'The second mask', 'The third mask'], about: 'One of those who sold their lives to the king. Masked and gilded.' },
  captain: { title: 'captain of the gyan-avspar', kit: 'guard', weapon: 'sasanian-sword', spare: ['dagger'], bot: 'master', might: 1.08, gifts: { poise: 1.15 }, names: ['The captain'], about: 'Guards an empty room because he swore to. Misses nothing.' },
  hazarmard: { title: 'Worth a Thousand Men', kit: 'hazarmard', weapon: 'oxmace', spare: ['sasanian-sword'], bot: 'master', might: 1.12, gifts: { poise: 1.35, skin: 1.05, ward: 1, breath: 1.1 }, names: ['Hazarmard'], about: 'His name is a title: worth a thousand men. He carries the ox-headed mace, and he gets up again.' },
  rebel: { title: 'horseman of the rebellion', kit: 'karin', weapon: 'mace', spare: ['sasanian-sword'], shield: 'shield', bot: 'soldier', might: 1, face: 'karin', names: ['Izad', 'Mushel', 'Dadbuzurg', 'Zoarab'], about: 'Rode out for Bahram Chobin and never looked back. Mace and shield.' },
  lancer: { title: 'lancer', kit: 'mihran', weapon: 'lance', spare: ['mace'], bot: 'knight', might: 1, mount: { coat: 0, bard: true }, face: 'mihran', names: ['Bahram-Gushnasp', 'Pirag', 'Shahrwaraz'], about: 'A savar as he should be met: at the gallop, behind a lance.' },
  bucellarius: { title: 'Roman horseman', kit: 'boukellarios', weapon: 'lance', spare: ['spathion'], bot: 'knight', might: 0.97, mount: { coat: 1, bard: false }, face: 'roman', names: ['Germanos', 'Priskos', 'Kommentiolos'], about: 'A general’s own man, fed from his table. Lance first, then the long sword.' },
  turk: { title: 'horse archer', kit: 'hephthalite', weapon: 'bow', spare: ['sasanian-sword'], bot: 'horsebow', might: 0.95, gifts: { arrows: 9 }, mount: { coat: 4, bard: false }, face: 'hephthalite', names: ['Tardu', 'Bagha', 'Il-Tegin', 'Kutlug'], about: 'Shoots as he comes, as he turns, and as he goes. Run him down or make him come close.' },
  mubariz: { title: 'champion', kit: 'mubariz', weapon: 'spathion', shield: 'shield', bot: 'swordsman', might: 1.04, names: ['Rabia', 'Harith', 'Zayd', 'Qays', 'Asim'], about: 'Walks out between the lines and calls for one man. Light on his feet and in no hurry.' },
  rider: { title: 'desert rider', kit: 'arab', weapon: 'lance', spare: ['spathion'], bot: 'knight', might: 0.95, mount: { coat: 2, bard: false }, face: 'arab', names: ['Hurqus', 'Salim', 'Uthal'], about: 'Little armour, a long reed lance, and a horse that never seems to tire.' },
  arab: { title: 'spearman', kit: 'arab', weapon: 'spear', spare: ['spathion'], shield: 'shield', bot: 'soldier', might: 0.95, names: ['Bilal', 'Thabit', 'Hassan', 'Umayr'], about: 'Has walked here from the other side of the desert, and slept well every night.' },
  chobin: { title: 'champion of Bahram Chobin', kit: 'mihran', weapon: 'oxmace', spare: ['sasanian-sword'], bot: 'master', might: 1.08, gifts: { poise: 1.25 }, face: 'mihran', names: ['Mardansina'], about: 'Carries the rebel’s standard, and has killed everyone who tried to take it.' },
  scholarios: { title: 'champion of the Emperor’s guard', kit: 'boukellarios', weapon: 'spathion', shield: 'scutum', bot: 'master', might: 1.06, gifts: { poise: 1.2 }, face: 'roman', names: ['Komentas'], about: 'Lent by the Emperor Maurice to put a Persian king back on a Persian throne.' },
  emperor: { title: 'the man on the dun horse', kit: 'boukellarios', weapon: 'lance', spare: ['spathion'], bot: 'knight', might: 1.12, gifts: { poise: 1.4, skin: 1.15, ward: 1 }, mount: { coat: 1, bard: true }, face: 'emperor', names: ['The man on the dun horse'], about: 'He wears purple boots and rides ahead of his own army. The soldiers call his horse Dorkon.' },
  mahoe: { title: 'lord of Merv', kit: 'karin', weapon: 'sasanian-sword', spare: ['mace'], shield: 'shield', bot: 'swordsman', might: 1.08, gifts: { poise: 1.2, breath: 1.2 }, face: 'karin', names: ['Mahoe'], about: 'He has fed the king for a month and is tired of the expense.' },
  tarkhan: { title: 'tarkhan of the Turks', kit: 'hephthalite', weapon: 'sasanian-sword', spare: ['axe'], bot: 'master', might: 1.12, gifts: { quick: 1.1, poise: 1.2 }, face: 'hephthalite', names: ['Nezak'], about: 'Holds the last pass before the road to China, and has not been asked nicely.' },
  amir: { title: 'commander of the vanguard', kit: 'mubariz', weapon: 'spathion', spare: ['axe'], shield: 'shield', bot: 'master', might: 1.12, gifts: { wind: 1.3, breath: 1.3, poise: 1.2 }, face: 'mubariz', names: ['Mundhir'], about: 'Offers terms first, in a level voice, and means them. Then he draws.' },
};
/** Who may ride with you: hired, spared, or come of their own accord. */
export interface Ally { id: string; foe: string; name: string; line: string }
/** These three have lives of their own and join only in their own scenes. */
export const OWN = ['denag', 'sergios', 'wistahm'];
export const ALLIES: Ally[] = [
  { id: 'shirzil', foe: 'daylamite', name: 'Shirzil', line: 'He says the hills are full of cousins and the plains are full of money.' },
  { id: 'adurfarn', foe: 'archer', name: 'Adurfarn', line: 'Taught the king’s sons to shoot. Outlived most of them.' },
  { id: 'denag', foe: 'guard', name: 'Denag', line: 'She wears her dead brother’s mask and harness. Nobody has asked her to take them off twice.' },
  { id: 'khingal', foe: 'hephthalite', name: 'Khingal', line: 'Counts his fights on a knotted string. He has started a second string.' },
  { id: 'sergios', foe: 'roman', name: 'Sergios', line: 'A Christian from Edessa who has been on both sides of the wall, and prefers company.' },
  { id: 'mushel', foe: 'rebel', name: 'Mushel', line: 'An Armenian prince with a famous nose, and a grudge against geography.' },
  { id: 'wistahm', foe: 'karin', name: 'Wistahm', line: 'Your sister’s son. Third in line to a great house, and second to the bottle.' },
];
