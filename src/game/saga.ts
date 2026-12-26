// The rules of the long game: a house, its people, the map they choose their way across, and what every choice costs.
// No drawing and no browser here, so whole campaigns can be played by a test.
import { comeHome, hunting, type Bag } from './hunt';
import type { BotName } from '../sim/bout';
import type { Gifts } from '../sim/fighter';
import type { PartName } from '../sim/rig';
import { DUELISTS } from './duelists';
import { groundOf } from '../sim/grounds';
import { KINDS } from '../sim/ranks';
import { makeRng, type Rng } from '../sim/rng';
import { boon, BOONS } from './legends';
import { lifeOf, talkOf, THREADS, trait, TRAITS, voiceOf } from './cast';
import { called, heal, killed, leads, type Rival, spared, story, words } from './rivals';
import { type Lesson, LESSONS, lessonOf, pairWith, type School, schoolOf } from '../sim/schools';
import { AWAY, mayStay, SHAME } from './away';
import { armyOf, FEED, bled, broken, fieldScene, type Front, type Side, lostTowns, march, muster, relieve, taxes } from './front';
import { season, tilled } from './estate';
import { type Folk, advance, decide, type Fate, FATES, type Held, MARCH, cityOf, promote, rankOf, steps, type Siege, stormScene, tribute, within } from './conquest';
import * as W from './roam';
import { boutLost, boutWon, type Games, gamesScene } from './games';
import { FRIENDS, tie } from './parley';
import { aidOf, FALLEN, HELD, HELD_TALES, holds, INSTEAD, lastDay, LASTWAR, TOOLATE, TOOLATE_WEST } from './held';
import { enough, NEED, near, NEW_LAST, OTHERWISE, realm, standing, STANDS, TURNED, turned, general } from './turn';
import { WEAPONS, weaponStats } from '../sim/weapons';
import { ALLIES, FOES, OWN, type Foe } from './people';
import { ACTS, LOST, scene, SCENES, tale, TALES, type Deed, type Pick, type Row, type Scene, type Tale, type War, word } from './scenes';
import type { Loss } from './days';

export type Hurt = Partial<Record<PartName, number>>;
export interface Horse { coat: number; bard: boolean; name: string }
export interface Hero { name: string; kin: string; harness: string[]; weapon: string; spare: string[]; shield?: string | null; boons: Record<string, number>; hurt: Hurt; blood: number; /** Whose hand it was in before, or who reworked it. */ heirloom: string | null; horse: Horse | null; /** What sort of person he is. */ trait: string }
export interface Gone { name: string; kin: string; act: number; year: number; where: string; how: string; by: string; alive: boolean; trait?: string }
export interface Friend { id: string; foe: string; name: string; line: string; /** Too badly hurt to come to the next fight. */ sore: number; /** Hard things he has watched you do. */ hard?: number }
export type { Rival } from './rivals';
export interface Node { id: number; row: number; x: number; kind: Row; ref: string; to: number[] }
export interface Good { id: string; kind: 'armour' | 'weapon' | 'shield' | 'men' | 'horse' | 'bard' | 'pots' | 'linen' | 'rest' | 'fate'; what?: string; n?: number; title: string; text: string; price: number }
export type Stage = /** On the open road, in a town, and face to face with somebody (roam.ts). */ 'roam' | 'town' | 'meet' | 'close' | 'act' | 'map' | 'ready' | 'tale' | 'told' | 'spoils' | 'dream' | 'market' | 'home' | 'heir' | 'choice' | 'crowned' | 'ended';
export interface Livery { ground: number; main: number; second: number; legs: number; helm: string }
export interface Lore { house: string; hero: string; end: string | null }
export interface Saga {
  v: 3; seed: number; cycle: number; act: number; house: string; livery: Livery; oath: 'king' | 'rebel' | null;
  hero: Hero; gone: Gone[]; heirs: number; silver: number; fame: number; dread: number; men: Record<string, number>; friends: Friend[]; rivals: Rival[]; works: string[]; flags: string[]; /** What stood in the valley when he set out (estate.ts). */ land?: string[]; /** The other child is to follow. */ second?: boolean; /** What the family knows about fighting (sim/schools.ts), and what he could be shown just now. */ lessons: string[]; teach: string[]; /** The country, and who is in it (front.ts). */ front?: Front | null;
  pots: number; linen: number; map: { nodes: Node[]; at: number; path: number[] }; stage: Stage; here: number; scene: string | null; seen: string[];
  goods: Good[]; dreams: string[]; told: string; next: Stage; draw: number; kills: number; fights: number; end: string | null; rested: boolean;
  /** Foreign cities that are the house's to answer for, and the one he is in front of (conquest.ts). */ abroad?: Record<string, Held>; siege?: Siege | null; /** What they call him. */ rank?: number; /** No story: the whole country, and whoever is in it. */ roam?: W.Roam;
  /** The games he is in the middle of (games.ts). */ games?: Games | null; /** What the market is talking about. */ gossip?: string;
  /** The last fight of the part just over. */ boss: string | null; /** Steps taken when somebody last came by. */ met: number; /** A fight that a meeting led to, off the map. */ side: string | null; /** Those who rode with the house and are dead. */ mourned: string[]; /** Who of the house was there, for each scene in somebody’s life. */ knew: Record<string, string>; /** What earlier houses have already been through, so that this one meets something else. */ old: string[]; /** The house before this one, and how it came out. */ lore: Lore | null; /** A great day that was lost, and has not been told yet. */ day?: string | null; /** What the house swore when it was founded. */ vow?: string | null; /** Its great days are counted as they are won. */ weighed?: boolean;
}
// ------------------------------------------------------------------ the house
export const HOUSES: { id: string; name: string; text: string; unlock: number; /** No mail to begin with. */ bare?: boolean; weapon: string; spare?: string[]; shield?: string; harness?: string[]; men: Record<string, number>; silver: number; horse?: Horse; livery: Livery }[] = [
  { id: 'burzen', name: 'Burzen', text: 'Four fields, a yard, and a name. Your father’s sword, his mail, and a good helmet.', unlock: 0, weapon: 'sasanian-sword', men: { spearman: 6 }, silver: 30, livery: { ground: 0x8a1a16, main: 0xe9c987, second: 0x1c3f63, legs: 0x2a3f58, helm: 'helm_persian' } },
  { id: 'daylam', name: 'Lashkar', text: 'Hill people who came down once and stayed. An axe, a painted shield, and eight cousins who fight like nine.', unlock: 0, weapon: 'axe', spare: ['spear'], shield: 'shield', men: { daylamite: 8 }, silver: 15, livery: { ground: 0x24452f, main: 0xd9c08a, second: 0x7a2a1c, legs: 0x4a4536, helm: 'helm_steppe' } },
  { id: 'gurgan', name: 'Gurgan', text: 'Border riders from the long wall. A bow, a mare, and no opinion of infantry.', unlock: 1, weapon: 'bow', spare: ['sasanian-sword'], men: { bowman: 6 }, silver: 20, horse: { coat: 2, bard: false, name: 'Shabrang' }, livery: { ground: 0x1d3f6e, main: 0xe8dcc0, second: 0x8a1f16, legs: 0x3a2c22, helm: 'helm_persian' } },
  { id: 'none', name: 'Nobody', text: 'There is no house. There is a hut, and a spear that was in it. You have a coat, a helmet with someone else’s name inside, and two friends who owe you money. The scribe wrote down Nobody, and here we are.', unlock: 0, weapon: 'spear', shield: 'shield', bare: true, men: { spearman: 2 }, silver: 4, livery: { ground: 0x6a5a40, main: 0xb8a888, second: 0x4a4536, legs: 0x4a4030, helm: 'helm_persian' } },
];
export const DYES: [string, Omit<Livery, 'helm'>][] = [
  ['Madder and gold', { ground: 0x8a1a16, main: 0xe9c987, second: 0x1c3f63, legs: 0x2a3f58 }], ['Indigo and bone', { ground: 0x1d3f6e, main: 0xe8dcc0, second: 0x8a1f16, legs: 0x3a2c22 }], ['Hill green', { ground: 0x24452f, main: 0xd9c08a, second: 0x7a2a1c, legs: 0x4a4536 }],
  ['Black and brass', { ground: 0x16161c, main: 0xd8b45a, second: 0x8a1a16, legs: 0x1a1a20 }], ['Saffron', { ground: 0xb9791c, main: 0x5a1512, second: 0x1f4a3a, legs: 0x3a2430 }], ['Purple of Tyre', { ground: 0x4a1040, main: 0xf0e2c0, second: 0x1f5a48, legs: 0x2a1426 }], ['White for the temple', { ground: 0xd8d0be, main: 0x8a1a16, second: 0x1d3f6e, legs: 0x8a8070 }],
];
/** Sworn at the gate, for those who have done this before. */
export const VOWS: Record<string, { name: string; text: string }> = {
  mercy: { name: 'Nobody who begs', text: 'You will never kill a man who has asked you not to. Do it once and the vow is broken.' }, last: { name: 'The last of the house', text: 'There are no heirs, and there will not be any.' },
  sword: { name: 'My father’s weapon', text: 'You carry what you set out with, to the end. No other will be offered.' }, bare: { name: 'No more iron', text: 'Helmet and mail, and nothing else, ever.' }, alone: { name: 'Nobody else', text: 'No men, no friends. You go to every battle by yourself, and fight beside strangers.' },
};
export const HELMS: [string, string][] = [['helm_persian', 'Ridged helmet'], ['helm_guard', 'Guard’s helmet'], ['helm_steppe', 'Steppe helmet'], ['helm_roman', 'Roman helmet']];
export const WORKS: Record<string, { name: string; text: string; price: number }> = {
  forge: { name: 'A forge', text: 'Everything you wear turns a tenth more.', price: 90 }, stable: { name: 'Stables', text: 'There is always a horse for whoever rides out, and barding costs half.', price: 80 },
  butts: { name: 'Archery butts', text: 'Six bowmen join you now, and six at the start of each part.', price: 80 }, granary: { name: 'A granary', text: 'Six spearmen join you now, and six at the start of each part.', price: 70 },
  altar: { name: 'A fire altar', text: 'Four figures come to every dream, not three.', price: 100 }, books: { name: 'The book chest', text: 'An heir keeps two dreams, not one.', price: 70 }, infirmary: { name: 'A physician’s room', text: 'Two more dressings in every fight. Half as many of your men die of their wounds.', price: 85 },
};
const NAMES = ['Mihrdad', 'Narseh', 'Adurbad', 'Farrukh', 'Peroz', 'Mardan', 'Yazdin', 'Rashn', 'Dadmihr', 'Zurvandad', 'Farnbag', 'Ohrmazd', 'Artabaz', 'Shahpur', 'Vahram', 'Kavad'];
const MARES = ['Shabdiz', 'Golgun', 'Rakhshan', 'Simin', 'Tundar', 'Zarrin', 'Shabrang', 'Behzad'];
export const HEIRS = 3, FIRST_HARNESS = ['quilted', 'helm_persian', 'mail'];
export const ARMOUR_NAMES: Record<string, [string, string, number]> = {
  mail: ['Mail coat', 'Stops most cuts. Points can still burst the rings.', 70], cuirass: ['Lamellar cuirass', 'Laced iron plates over the chest and belly.', 80], shoulders: ['Lamellar shoulders', 'Cover the upper arms.', 45],
  vambraces: ['Splint vambraces', 'Iron bands to the wrist. Most men lose a hand first.', 45], greaves: ['Splint greaves', 'Iron bands from knee to ankle.', 40], aventail: ['Mail aventail', 'Closes the rings over throat and face. Only the eyes are bare.', 50],
};
const ALSO: Record<string, string[]> = { longcoat: ['cuirass', 'greaves'], neckmail: ['aventail'] };
export const WEAPON_NAMES: Record<string, string> = { shield: 'small shield', scutum: 'round shield', 'sasanian-sword': 'long sword', spathion: 'Roman sword', mace: 'iron mace', oxmace: 'ox-headed mace', axe: 'axe', spear: 'javelin', dagger: 'dagger', bow: 'horn bow', lance: 'lance' };
const PRICE: Record<string, number> = { 'sasanian-sword': 45, spathion: 35, mace: 40, axe: 30, spear: 20, bow: 45, shield: 20, scutum: 30 };
export const MEN_NAMES: Record<string, [string, string, string]> = { spearman: ['spearman', 'spearmen', 'Hold a line. Stop horses.'], bowman: ['bowman', 'bowmen', 'Shoot over the line. Useless in a hug.'], daylamite: ['Daylamite', 'Daylamites', 'Axes and painted shields. They like it up close.'], savar: ['savar', 'savaran', 'Armoured horse. They go through things.'], guard: ['guardsman', 'guardsmen', 'Gilded, masked, and hard to kill.'], rebel: ['old rebel', 'old rebels', 'They fought for Bahram. They fight for you now.'] };
/** Keeping to what was sworn. */
const bound = (s: Saga) => { if (s.vow === 'alone') { s.men = {}; s.friends = []; } if (s.vow === 'last') s.heirs = 0; };
/** Which armour each kind of man wears, for picking over afterwards. Kept in step with kits.ts by a test. */
export const KIT_PIECES: Record<string, string[]> = {
  levy: [], archer: ['quilted'], bully: ['vambraces'], daylamite: ['mail', 'greaves'], hephthalite: ['longcoat', 'vambraces', 'neckmail'], boukellarios: ['mail', 'cuirass', 'neckmail'], arab: [], mubariz: ['mail'], roman: ['mail'],
  karin: ['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail'], mihran: ['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail'], guard: ['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail'], hazarmard: ['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail'],
};
const rngOf = (s: Saga, salt: number): Rng => makeRng(s.seed * 7919 + s.act * 1009 + s.draw * 131 + s.gone.length * 17 + salt);
const from = <T>(a: readonly T[], g: Rng) => a[Math.floor(g() * a.length)];
function shuffle<T>(a: readonly T[], g: Rng) { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(g() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
const clampMen = (s: Saga) => { for (const k of Object.keys(s.men)) if (s.men[k] <= 0) delete s.men[k]; };
export const headcount = (s: Saga) => Object.values(s.men).reduce((a, b) => a + b, 0);

export function born(s: { seed: number; gone: Gone[]; act: number; second?: boolean }, weapon: string): Hero {
  const n = s.gone.length, first = Math.floor(makeRng(s.seed)() * NAMES.length), here = s.gone.filter((g) => g.act === s.act).length;
  return { name: NAMES[(first + n * 5 + (s.second ? 3 : 0)) % NAMES.length], kin: ACTS[s.act].kin[Math.min(here, 3)], harness: [...FIRST_HARNESS], weapon, spare: weapon === 'spear' || weapon === 'bow' ? ['sasanian-sword'] : [], boons: {}, hurt: {}, blood: 1, heirloom: null, horse: null, trait: temper(s) };
}
/** Everyone in the family is a different sort of person, until there are no sorts left. */
export function temper(s: { seed: number; gone: Gone[]; second?: boolean }) { const had = new Set(s.gone.map((g) => g.trait)), left = TRAITS.filter((t) => !had.has(t.id)), a = left.length ? left : TRAITS; return a[(Math.floor(makeRng(s.seed * 31 + s.gone.length * 7 + 5)() * a.length) + (s.second ? 1 : 0)) % a.length].id; }
export function newSaga(seed: number, houseId = 'burzen', cycle = 0, livery?: Livery, weapon?: string, old: string[] = [], lore: Lore | null = null, vow: string | null = null): Saga {
  const H = HOUSES.find((h) => h.id === houseId) ?? HOUSES[0], base = { seed, gone: [] as Gone[], act: 0 }, hero = born(base, weapon ?? H.weapon); if (H.bare) { hero.harness = hero.harness.filter((p) => p !== 'mail'); hero.spare = []; } hero.shield = H.shield ?? null; if (H.spare && !weapon) hero.spare = [...H.spare]; if (H.horse) hero.horse = { ...H.horse };
  const s: Saga = { v: 3, seed, cycle, act: 0, house: H.name, livery: livery ?? { ...H.livery }, oath: null, hero, gone: [], heirs: HEIRS - 1, silver: H.silver, fame: 0, dread: 0, men: { ...H.men }, friends: [], rivals: [], works: [], flags: [], pots: 0, linen: 2, map: { nodes: [], at: -1, path: [] }, stage: 'act', here: -1, scene: null, seen: [], goods: [], dreams: [], told: '', next: 'map', draw: 0, kills: 0, fights: 0, end: null, rested: false, boss: null, met: 0, side: null, mourned: [], knew: {}, old, lore, day: null, vow, weighed: true, land: [], second: false, lessons: [], teach: [], front: null };
  bound(s); return s;
}
// ------------------------------------------------------------------ the map
/** The part that ends the story: the fourth, or, if the empire was saved, the one after it. */
const lastPart = (s: Saga) => (s.act >= 4 ? 4 : 3);
const suits = (s: Saga, q: Scene) => q.acts.includes(s.act) && (!q.when || q.when(s)) && !(holds(s) && FALLEN.has(q.id));
/** Somebody's life goes on, and it has to do with you. */
const part = (id: string) => id.replace(/(\d)[a-z]$/, '$1');
const threads = (s: Saga): (Tale & { who: string })[] => THREADS.filter((t) => t.part === s.act && (!t.when || t.when(s)) && !(holds(s) && FALLEN.has(t.id)) && !s.seen.some((q) => q === t.id || (q.includes(':') && part(q) === part(t.id))));
const between = (q: { years?: [number, number] }, year: number) => !q.years || (year >= q.years[0] && year <= q.years[1]);
/** What waits at a place on the map: never twice in one house, nor what an earlier house has seen while there is anything else, and nothing out of its time. */
function refFor(s: Saga, kind: Row, g: Rng, used: Set<string>, year: number): string {
  const pick = <T extends { id: string }>(...lots: T[][]) => { for (const all of lots) for (const ok of [(q: T) => !used.has(q.id) && !s.seen.includes(q.id) && !s.old.includes(q.id), (q: T) => !used.has(q.id) && !s.seen.includes(q.id)]) { const a = all.filter(ok); if (a.length) { const q = from(a, g); used.add(q.id); return q.id; } } const all = lots.find((l) => l.length)!, rest = all.filter((q) => !used.has(q.id)), q = from(rest.length ? rest : all, g); used.add(q.id); return q.id; };
  if (kind === 'boss' && s.act === lastPart(s)) return 'last'; if (!['event', 'duel', 'fight', 'battle', 'boss'].includes(kind)) return kind;
  if (kind === 'event') { const own = threads(s).filter((t) => !used.has(t.id)), all = TALES.filter((t) => t.acts.includes(s.act) && (!t.when || t.when(s)) && !(holds(s) && FALLEN.has(t.id))), now = all.filter((t) => between(t, year)); return own.length && g() < (own.some((t) => !s.old.includes(t.id)) ? 0.35 : 0.12) ? pick(own) : pick(...(g() < 0.6 ? [now.filter(rare)] : []), now, all); }
  const all = SCENES.filter((q) => q.row === kind && suits(s, q) && !FIXED.has(q.id)), now = all.filter((q) => between(q, year)), mine = now.filter((q) => q.own && !used.has(q.id) && !s.seen.includes(q.id)); if (mine.length && g() < 0.75) return pick(mine); return pick(...(g() < 0.4 ? [now.filter(rare)] : []), now, all);
}
/** Battles that have their own day are never dealt for another. */
const FIXED = new Set([...ACTS.flatMap((a) => Object.values(a.fixed ?? {}).flat()), ...LASTWAR.flat()]);
/** The same day may be told from another place, if an earlier house has already stood where most people stood. */
const dayOf = (s: Saga, row: number, g: Rng): string | undefined => { const all = ACTS[s.act].fixed?.[row]; if (!all) return undefined; const fresh = all.filter((id) => !s.old.includes(id)); return fresh[0] ?? from(all, g); };
/** Things that belong to one time, or follow from something you did, go before things that could happen to anybody. */
const rare = (q: { years?: unknown; when?: unknown }) => !!q.years || !!q.when;
/** What you have done gets about: further along the road, somebody may now be waiting who was not there when you set out. */
/** A great day has been held, and the road ahead is another road: the next army comes another way, and nobody is met there who could only have been met in a country that has gone under. */
function reroute(s: Saga) {
  if (!holds(s)) return; const here = s.map.nodes[s.map.at]?.row ?? -1, k = LASTWAR.findIndex((l) => l.includes(lastDay(s)!.slice(4))) + 1, g = rngOf(s, 23), rows = Object.entries(ACTS[3].fixed ?? {}).filter(([, l]) => l.some((id) => LASTWAR[k]?.includes(id))).map(([r]) => +r), used = new Set(s.map.nodes.map((n) => n.ref));
  for (const n of s.map.nodes) { if (n.row <= here || n.kind === 'boss') continue; if (rows.includes(n.row)) { const all = INSTEAD[k], fresh = all.filter((id) => !s.old.includes(id) && !s.seen.includes(id)); n.ref = from(fresh.length ? fresh : all, g); } else if (FALLEN.has(n.ref)) n.ref = refFor(s, n.kind, g, used, ACTS[3].dates[n.row]); }
  // And some of what the winning of it has brought about is on the way.
  for (const n of shuffle(s.map.nodes.filter((q) => q.row > here && !FIXED.has(q.ref) && ['event', 'duel', 'fight'].includes(q.kind) && q.ref !== 'rival'), g)) { const lot = (n.kind === 'event' ? HELD_TALES : HELD.filter((q) => q.acts.length && q.row === n.kind)).filter((q) => !used.has(q.id) && !s.seen.includes(q.id) && (!s.old.includes(q.id) || g() < 0.3)); if (lot.length && g() < 0.75) { n.ref = from(lot, g).id; used.add(n.ref); } }
}
function stir(s: Saga) {
  const here = s.map.nodes[s.map.at]; if (!here) return; const g = rngOf(s, 19), on = new Set(s.map.nodes.map((n) => n.ref)), dates = ACTS[s.act].dates;
  for (const n of shuffle(s.map.nodes.filter((q) => q.row > here.row + 1 && ['event', 'duel', 'fight', 'battle'].includes(q.kind) && q.ref !== 'rival' && !FIXED.has(q.ref) && !q.ref.includes(':')), g)) {
    const lot = (n.kind === 'event' ? TALES.filter((t) => t.acts.includes(s.act)) : SCENES.filter((q) => q.row === n.kind && !FIXED.has(q.id) && suits(s, q))).filter((q: { id: string; when?: (s: Saga) => boolean; years?: [number, number] }) => q.when && q.when(s) && between(q, dates[n.row]) && !on.has(q.id) && !s.seen.includes(q.id) && !s.old.includes(q.id));
    if (lot.length && g() < 0.5) { n.ref = from(lot as { id: string }[], g).id; return; }
  }
}
export function draw(s: Saga) {
  const g = rngOf(s, 11), fresh = s.act === 0 && !s.flags.includes('veteran'), rows = [...ACTS[s.act].rows.map((r) => shuffle(r, g)), ['boss'] as Row[]], nodes: Node[] = [], used = new Set<string>(), ids: number[][] = []; /** Nobody's first fight is against two. */ const easy = shuffle(['gate', 'collector'], g); if (fresh) { rows[0] = ['duel', 'duel']; for (const k of easy) used.add(k); }
  rows.forEach((r, row) => { ids.push(r.map((kind, k) => { const n: Node = { id: nodes.length, row, x: r.length === 1 ? 0.5 : 0.14 + (0.72 * (k + 0.5 + (g() - 0.5) * 0.4)) / r.length, kind, ref: fresh && row === 0 ? easy[k] : dayOf(s, row, g) ?? refFor(s, kind, g, used, ACTS[s.act].dates[row]), to: [] }; nodes.push(n); return n.id; })); });
  for (let r = 0; r + 1 < ids.length; r++) {
    const A = ids[r], B = ids[r + 1]; for (let i = 0; i < A.length; i++) { const j = Math.min(B.length - 1, Math.round(((i + 0.5) / A.length) * B.length - 0.5)); nodes[A[i]].to.push(B[j]); if (B[j + 1] !== undefined && g() < (tilled(s, 'inn') ? 0.95 : 0.55)) nodes[A[i]].to.push(B[j + 1]); else if (B[j - 1] !== undefined && g() < 0.35 && !(i && nodes[A[i - 1]].to.some((t) => t > B[j - 1]))) nodes[A[i]].to.unshift(B[j - 1]); }
    for (let j = 0; j < B.length; j++) if (!A.some((a) => nodes[a].to.includes(B[j]))) { const i = Math.max(0, Math.min(A.length - 1, Math.round(((j + 0.5) / B.length) * A.length - 0.5))); nodes[A[i]].to.push(B[j]); nodes[A[i]].to.sort((a, b) => a - b); }
  }
  family(s, nodes, g); s.map = { nodes, at: -1, path: [] }; s.met = 0;
}
/** The house’s own story is the one thing on the road that is not left to luck: each piece of it waits in as many as three places, chosen so that most ways round will come past one of them. */
function family(s: Saga, nodes: Node[], g: Rng) {
  const hinges = new Set((ACTS[s.act].hinge ?? []).map((h) => h[0] as string)), dates = ACTS[s.act].dates, free = (n: Node) => ['duel', 'fight', 'battle', 'event'].includes(n.kind) && !hinges.has(n.ref) && n.ref !== 'rival' && !FIXED.has(n.ref) && !(s.act === 0 && n.row === 0) && !own(n.ref), own = (id: string) => SCENES.some((q) => q.id === id && q.own);
  const mine = shuffle(SCENES.filter((q) => q.own && suits(s, q) && !s.seen.includes(q.id)), g); if (!mine.length) return;
  /** The share of all the ways round that come past one of these. */
  const share = (at: Set<number>) => { const miss = (id: number, memo: Map<number, [number, number]>): [number, number] => { const was = memo.get(id); if (was) return was; const n = nodes[id], sum = n.to.length ? n.to.map((t) => miss(t, memo)).reduce((a, b) => [a[0] + b[0], a[1] + b[1]]) : [1, 1] as [number, number], r: [number, number] = [at.has(id) ? 0 : sum[0], sum[1]]; memo.set(id, r); return r; }, memo = new Map<number, [number, number]>(), t = nodes.filter((n) => n.row === 0).map((n) => miss(n.id, memo)); return 1 - t.reduce((a, b) => a + b[0], 0) / t.reduce((a, b) => a + b[1], 0); };
  for (const q of mine) { const at = new Set(nodes.filter((n) => n.ref === q.id).map((n) => n.id)); while (at.size < 3 && share(at) < 0.8) { const worth = (n: Node) => share(new Set([...at, n.id])) - (n.kind === q.row ? 0 : 0.1), lot = nodes.filter((n) => free(n) && (n.kind === q.row || n.kind !== 'battle' && at.size < 3) && between(q, dates[n.row])), best = shuffle(lot, g).sort((a, b) => worth(b) - worth(a))[0]; if (!best || share(new Set([...at, best.id])) <= share(at)) break; best.kind = q.row; best.ref = q.id; at.add(best.id); } }
}
/** Where he can go from here. */
export function open(s: Saga): number[] { const m = s.map; return m.at < 0 ? m.nodes.filter((n) => n.row === 0).map((n) => n.id) : m.nodes[m.at].to; }
/** The year a battle was fought, for those fought outside a story. */
const DATED: Record<string, number> = { blarathon: 591, blarathonr: 591, nineveh: 627, nahrawan: 628, rostam631: 631, dhiqar: 609 };
export const fought = (q: Scene): number => { if (DATED[q.id]) return DATED[q.id]; for (const a of ACTS) for (const [row, id] of Object.entries(a.fixed ?? {})) if (id.includes(q.id)) return Math.floor(a.dates[+row]); return Math.floor(q.years?.[0] ?? ACTS[q.acts[0] ?? 0].dates[0]); };
export const yearOf = (s: Saga, row?: number) => { if (s.roam) return W.year(s); const d = ACTS[s.act].dates, r = row ?? (s.map.at < 0 ? 0 : s.map.nodes[s.map.at].row); return Math.floor(d[Math.min(r, d.length - 1)]); };
/** The part begins: the letters first, then the road. */
export function setOut(s: Saga) {
  if (s.stage !== 'act') return; if (s.act === 0 && !s.oath) { s.scene = 'oath'; s.stage = 'tale'; return; }
  draw(s); muster(s); s.stage = 'map';
}
/** He leaves the road to go and meet an army. It takes as long as another stretch of the road would have. */
export function ride(s: Saga, army: number) { const id = 'field:' + army; if (s.stage !== 'map' || !armyOf(s, id)) return; const f = s.front!, was = { ...f.towns }, a = armyOf(s, id)!, at = a.at, off = a.off, n = a.n; s.silver -= FEED(s); delete a.hunts; march(s); delete a.hunts; a.at = at; a.off = off; a.n = n; if (was[at] !== undefined) f.towns[at] = was[at]; f.news = f.news.filter((t) => !t.includes(a.captain)); s.draw++; s.side = id; s.scene = id; s.stage = 'ready'; }
/** He takes the war to them. It is as long a road as any other. */
export function invade(s: Saga, city: string): boolean { const w = within(s).find((q) => q.city === city); if (s.stage !== 'map' || !w || w.bar) return false; s.silver -= MARCH(s, city); march(s); s.draw++; s.siege = { city, n: 0 }; s.side = s.scene = 'storm'; s.stage = 'ready'; return true; }
export const SCOUT = (n: Node, s: Saga): { title: string; text: string } => n.ref === 'last' ? { title: s.act === 4 ? 'The last day' : 'The end of the road', text: 'How it ends is up to you.' } : n.kind === 'event' ? { title: tale(n.ref).title, text: gist(tale(n.ref)) } : n.kind === 'market' ? { title: 'A market town', text: 'Armour, horses, and men for hire.' } : n.kind === 'home' ? { title: 'Home', text: 'Rest, and see to the house.' } : n.kind === 'dream' ? { title: 'An old shrine', text: 'Sleep here, and dream.' } : n.ref === 'rival' && s.rivals[0] ? { title: s.rivals[0].name, text: s.rivals[0].why === 'killer' ? `${cap(called(s.rivals[0]))}: he killed ${s.rivals[0].from}.` : 'You let him live. He has been thinking about it.' } : { title: scene(n.ref).title, text: LOST[n.ref] && !turned(s) ? near(s) ? 'A great day. Win it, and the empire will stand.' : 'A great day. The empire leans on it.' : n.kind === 'duel' ? 'One man.' : n.kind === 'fight' ? `${['', 'One man', 'Two men', 'Three men', 'Four men'][scene(n.ref).men?.length ?? 3]} at once.` : n.kind === 'battle' ? 'A battle.' : 'The last fight of this part.' };
/** What might come of a meeting, in a few words. */
function gist(t: Tale): string {
  if (t.who) { const l = lifeOf(t.who); return `${l.name}. ${l.tag}`; } const d = t.picks.map((p) => p.get ?? {}), has = (f: (q: Deed) => unknown) => d.some((q) => f(q)), out = [has((q) => q.men || q.ally) && 'men', has((q) => q.armour || q.weapon || q.heirloom) && 'gear', has((q) => q.horse) && 'a horse', has((q) => (q.silver ?? 0) > 0) && 'silver', has((q) => q.heal || (q.linen ?? 0) > 0) && 'healing', has((q) => q.dream || q.boon) && 'a dream', has((q) => q.heir) && 'an heir', has((q) => q.pots) && 'fire', has((q) => (q.fame ?? 0) > 3) && 'renown'].filter(Boolean).slice(0, 3);
  return out.length ? `A meeting. It could bring you ${out.join(', ').replace(/, ([^,]*)$/, ' or $1')}.` : 'A meeting.';
}
/** It has happened, and he was the one it happened to. */
function saw(s: Saga, id: string) { s.seen.push(id); if (id.includes(':')) s.knew[id] = s.hero.name; }
export function go(s: Saga, id: number) {
  if (s.stage !== 'map' || !open(s).includes(id)) return; const n = s.map.nodes[id]; s.map.at = id; s.map.path.push(id); s.draw++; s.here = id; march(s); s.rested = false; if (n.kind === 'event') { const t = tale(n.ref); if (t.who ? !threads(s).some((q) => q.id === t.id) : s.seen.includes(t.id) || (t.when && !t.when(s))) n.ref = refFor(s, 'event', rngOf(s, 13), new Set(s.map.nodes.map((q) => q.ref)), ACTS[s.act].dates[n.row]); s.met = s.map.path.length; } if (!['market', 'home', 'dream', 'rival', 'last'].includes(n.ref)) saw(s, n.ref); for (const q of s.map.nodes) if (q !== n && q.ref === n.ref && q.row > n.row && SCENES.some((c) => c.id === n.ref && c.own)) q.ref = refFor(s, q.kind, rngOf(s, 29 + q.id), new Set(s.map.nodes.map((k) => k.ref)), ACTS[s.act].dates[q.row]); for (const f of s.friends) f.sore = Math.max(0, f.sore - 1);
  if (n.ref === 'last') s.stage = 'choice'; else if (n.kind === 'event') { s.scene = n.ref; s.stage = 'tale'; } else if (n.kind === 'market') { s.goods = stock(s); s.stage = 'market'; } else if (n.kind === 'home') s.stage = 'home'; else if (n.kind === 'dream') sleep(s); else { s.scene = n.ref; s.stage = 'ready'; }
}
// ------------------------------------------------------------------ fights
export interface Opponent extends Foe { name: string; id: string; /** What has not healed since last time. */ hurt?: Hurt }
const FOUND: Record<string, [Scene['place'], Scene['sky']]> = { levy: ['yard', undefined], hephthalite: ['temple', undefined], karin: ['garden', undefined], roman: ['shore', undefined], arab: ['desert', 'dusk'], mubariz: ['desert', 'dusk'], guard: ['vault', undefined], daylamite: ['passage', undefined], archer: ['valley', undefined], rebel: ['valley', 'dusk'] };
const RIVAL = (r: Rival): Scene => { const [place, sky] = FOUND[r.foe] ?? ['passage', undefined], w = WEAPON_NAMES[r.weapon]; return { id: 'rival', acts: [], row: 'duel', title: r.name, place, sky, men: [r.foe], text: story(r, w), says: words(r), after: killed(r, w), mercy: spared(r, w), pay: 40 + 25 * Math.max(0, (r.slain?.length ?? 1) - 1), fame: 5 + 4 * Math.max(0, (r.slain?.length ?? 1) - 1) }; };
export const sceneOf = (s: Saga): Scene => { if (s.scene === 'rival') return RIVAL(s.rivals[0]); if (s.scene === 'games' && s.games) return gamesScene(s); if (s.scene === 'roam' && s.roam?.meet) return W.roamScene(s); if (s.scene === 'storm' && s.siege) { const q = stormScene(s); return s.roam ? { ...q, war: (t) => W.honest(t, q.war!(t)) } : q; } if (s.scene?.startsWith('field:')) return fieldScene(s, s.scene); const q = scene(s.scene!); return q.id === 'end_stand' && s.flags.includes('sha:mill') ? { ...q, men: ['mahoe'] } : q.id === 'end_sell' && s.flags.includes('den:king') ? { ...q, names: ['Denag', 'The cook'], who: { title: 'gyan-avspar', about: 'She has told you often enough what she would do to a man who came for the King.' } } : q.id === 'end_throne' ? { ...q, names: [general(s) + ' Farrokhzad'] } : q; };
export const sceneById = scene;
/** The men of a scene, named, armed, and as strong as the times require. */
export function opponents(s: Saga): Opponent[] {
  const q = sceneOf(s), g = rngOf(s, 3), used = new Set<string>(), up = s.cycle, hard = ((s.act || up ? 1 : 0.95) + 0.035 * s.act + 0.05 * up) * [1, 1, 0.92, 0.88, 0.86][Math.min(4, q.men?.length ?? 1)];
  // Men who come in numbers are each a step less skilled: two masters at once is not a fight, it is an execution.
  const step: Partial<Record<BotName, BotName>> = { knight: 'rider', master: 'swordsman', swordsman: 'soldier', soldier: 'novice', ...(s.act < 2 ? { novice: 'levy' } : {}) }, many = (q.men?.length ?? 0) > 1;
  return (q.men ?? []).map((id, i) => {
    const f = i ? FOES[id] : { ...FOES[id], ...(q.touch && q.ride ? { weapon: 'lance', shield: undefined, spare: ['sasanian-sword'], bot: 'knight' as const, mount: { coat: 3, bard: false } } : {}), ...DUELISTS[q.id], gifts: { ...FOES[id].gifts, ...DUELISTS[q.id]?.gifts } }; if (s.scene === 'rival') { const r = s.rivals[0]; return { ...f, id, name: r.name, hurt: r.hurt, weapon: r.weapon, spare: [], style: { manner: f.style?.manner, arts: ['lie', 'rush', 'flurry'] }, might: (f.might ?? 1) * hard * 1.08, /* he has thought about nothing else since */ gifts: { ...f.gifts, poise: (f.gifts?.poise ?? 1) * 1.2, breath: (f.gifts?.breath ?? 1) * 1.15, skin: (f.gifts?.skin ?? 1) * 1.08, way: schooled({ weapon: r.weapon }, 'master', s.act, makeRng(r.name.length * 31 + s.seed)) }, bot: !s.act && !up ? (f.bot === 'novice' ? 'soldier' : f.bot) : f.bot === 'novice' ? 'soldier' : f.bot === 'soldier' ? 'swordsman' : 'master' }; }
    let name = q.names?.[i] ?? from(f.names, g); for (let k = 0; used.has(name) && k < 9; k++) name = f.names[(f.names.indexOf(name) + 1) % f.names.length]; used.add(name);
    const green = !up && !s.act && s.fights < 3 && !s.flags.includes('veteran') && q.row !== 'boss'; const bot: BotName = green && q.row === 'duel' ? step[f.bot] ?? f.bot : up > 0 && (f.bot === 'novice' || f.bot === 'soldier') ? 'swordsman' : up > 1 && f.bot === 'swordsman' ? 'master' : many && !up && (q.row !== 'boss' || i) ? step[f.bot] ?? f.bot : s.act > 0 && f.bot === 'novice' ? 'soldier' : s.act > 1 && f.bot === 'soldier' ? 'swordsman' : s.act > 2 && f.bot === 'swordsman' && !many ? 'master' : f.bot, tough = 1 + 0.05 * s.act; return { ...f, title: q.who?.title ?? f.title, about: q.who?.about ?? f.about, id, name, bot, might: (f.might ?? 1) * hard * (green ? 0.93 : 1), gifts: { ...f.gifts, /* A duel has a first half and a second. */ ward: f.gifts?.ward ?? (q.row === 'duel' && f.style?.turn && (s.act > 0 || up || q.id === 'hillman' || q.id === 'thirdson') ? 1 : 0), skin: (f.gifts?.skin ?? 1) * tough, poise: (f.gifts?.poise ?? 1) * tough, way: { ...schooled(f, bot, s.act, makeRng(s.seed * 7 + i * 13 + s.fights)), ...f.gifts?.way } } };
  });
}
/** Everything the hero's dreams, house and name add up to. */
export function gifts(s: Saga): Partial<Gifts> {
  const g: Gifts = { wind: 1, breath: 1, clot: 1, skin: 1, coat: 1, edge: 1, crush: 1, poise: 1, grip: 1, cast: 1, quick: 1, dread: 1 + Math.min(0.35, 0.05 * s.dread + 0.004 * s.fame), ward: 0, luck: 0, arrows: 24, way: { ...s.hero.boons, ...Object.fromEntries((s.lessons ?? []).map((l) => [l, 1])) } };
  for (const [id, n] of Object.entries(s.hero.boons)) if (n > 0) boon(id).give(g, n); if (s.hero.heirloom) { g.edge *= 1.12; g.crush *= 1.12; } if (s.works.includes('forge')) g.coat *= 1.1; for (const [k, v] of Object.entries(trait(s.hero.trait).give)) (g as unknown as Record<string, number>)[k] *= v; return g;
}
export function arms(s: Saga): { weapon: string; spare: string[] } { const h = s.hero; return h.boons.arash && h.weapon !== 'spear' ? { weapon: 'spear', spare: [h.weapon, ...h.spare] } : { weapon: h.weapon, spare: [...h.spare] }; }
/** One that goes with something he already knows is put in front, if there is one. */
const ripe = (ls: Lesson[], have: string[]) => { const k = ls.findIndex((l) => pairWith(have, l.id).length); return k > 0 ? [ls[k], ...ls.filter((_, i) => i !== k)] : ls; };
/** What there is still to learn from a man with this in his hand: his own school first, and what he does with his hands. */
const lore_ = (s: Saga, foes: Opponent[], n: number, g: Rng): string[] => {
  const f = foes[0]; if (!f) return []; const own: School | null = schoolOf(WEAPONS[f.weapon]), rides = !!f.mount || s.scene === 'land_race', fresh = shuffle(LESSONS.filter((l) => !s.lessons.includes(l.id)), g), mine = fresh.filter((l) => l.school === (rides ? 'saddle' : own ?? 'hands')), also = ripe(fresh.filter((l) => l.school === 'hands' || l.school === schoolOf(WEAPONS[s.hero.weapon])), s.lessons); return [...new Set([...mine.slice(0, Math.max(1, n - 1)), ...also, ...mine].map((l) => l.id))].slice(0, n);
};
export function learn(s: Saga, id: string) { if (!s.teach.includes(id) || !lessonOf(id)) return; s.lessons.push(id); s.teach = []; }
/** Those who live by it know some of it themselves. */
const schooled = (f: { weapon: string; mount?: unknown }, bot: BotName, act: number, g: Rng): Record<string, number> => { const n = bot === 'master' || bot === 'knight' ? 3 + act : bot === 'swordsman' ? 1 + (act > 1 ? 1 : 0) : 0; if (!n) return {}; const own = schoolOf(WEAPONS[f.weapon]); return Object.fromEntries(shuffle(LESSONS.filter((l) => l.school === (f.mount ? 'saddle' : own) || l.school === 'hands'), g).sort((a, b) => Number(a.school === 'hands') - Number(b.school === 'hands')).slice(0, n).map((l) => [l.id, 1])); };
export const dressings = (s: Saga) => s.linen + (s.works.includes('infirmary') ? 2 : 0);
/** Friends well enough to come, at most two at a time. */
export const company = (s: Saga): Friend[] => { const q = sceneOf(s); return q.company || q.war ? s.friends.filter((f) => !f.sore).slice(0, 2) : []; };
/** Who comes to a great day because of what was done before it, and what the country could send. */
export interface Help { say: string; share?: number; squads?: War['squads'] }
export function support(s: Saga): Help[] {
  if (s.side || !s.scene) return []; const out: Help[] = [...aidOf(s, s.scene)], lost = s.front ? lostTowns(s) : []; if (!s.front || !LOST[s.scene]) return out;
  for (const [k, h] of Object.entries(FRIENDS) as [Side, { say: string; kind: string; n: number }][]) if (tie(s, k) >= 2 && !out.some((o) => o.squads?.some((q) => q.kind === h.kind))) { const w = groundOf(sceneOf(s).place), far = Math.min(16, w.x - 3); out.push({ say: h.say, squads: [{ team: 0, kind: h.kind, n: h.n, x: far, z: warFrom(s) }] }); break; }
  if (!lost.length) out.push({ say: 'Not one town in the country has fallen, and each of them has sent somebody.', squads: [{ team: 0, kind: 'spearman', n: 7, x: -16, z: warFrom(s) }] }); else if (lost.length > 2) out.push({ say: `${lost.slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' and $1')} ${lost.length > 3 ? 'and others ' : ''}are lost, and those who took them have come on here.`, share: 1 + Math.min(0.16, 0.03 * lost.length) }); return out;
}
const warFrom = (s: Saga) => (sceneOf(s).war!(s).from.z ?? 16) + 5;
/** The battle, with your own men standing behind you. `own` are the places of your own squads in the list. */
/** From sardar up the whole line listens to him, and from marzban up there is a reserve: the horse that a warden is owed, and whoever of his own there was no room for. */
export const LEADS = 3, KEEPS = 4;
export const heldBack = (s: Saga): { kind: string; n: number } | null => { const r = rankOf(s); if (r < KEEPS) return null; const over = Object.values(s.men).reduce((a, n) => a + Math.max(0, n - 24), 0); return { kind: 'savar', n: Math.min(20, 4 + 2 * (r - KEEPS) + Math.round(over / 4)) }; };
export function warOf(s: Saga): (War & { own: { i: number; kind: string }[] }) | null {
  if (!s.scene) return null; const q = sceneOf(s); if (!q.war) return null; const Z = groundOf(q.place).z - 4; const w = q.war(s), own: { i: number; kind: string }[] = [], tight = (w.from.wide ?? 99) < 9, scale = 1 + 0.12 * s.cycle; let z = w.from.z + (tight ? 7 : 3), side = 0;
  const aid = support(s), share = aid.reduce((a, q) => a * (q.share ?? 1), 1), squads = [...w.squads.map((p) => (p.team === 1 && !p.chief ? { ...p, n: Math.round(p.n * scale * share) } : { ...p })), ...aid.flatMap((q) => q.squads ?? []).map((q) => ({ ...q }))];
  for (const [kind, n] of Object.entries(s.men)) { if (n <= 0) continue; const k = kind === 'savar', far = kind === 'bowman'; own.push({ i: squads.length, kind }); const x = tight ? 0 : far ? -9 : k ? 24 : side++ % 2 ? 13 : -13; squads.push({ team: 0, kind, n: Math.min(n, tight ? 10 : 24), x, z: Math.min(Z, tight ? (z += 3) : w.from.z + (far ? 11 : 4)), wide: tight ? w.from.wide : undefined, yours: true }); }
  /* A general keeps somebody back. */ const keep = heldBack(s); if (keep && !tight) squads.push({ team: 0, ...keep, x: side % 2 ? -10 : 10, z: Z, call: true }); else if (keep) squads.push({ team: 0, kind: 'spearman', n: Math.min(8, keep.n), x: 0, z: Z, wide: w.from.wide, call: true });
  const beasts = [...(w.beasts ?? [])]; if (s.flags.includes('elephant') && !tight && !q.ride && !beasts.some((b) => b.team === 0)) beasts.push({ team: 0, x: -9, z: w.from.z - 1 });
  // A line with nobody in particular in front of it may have somebody in front of it after all.
  const r = s.side ? undefined : s.rivals[0]; for (const p of squads) if (p.chief && /^The /.test(p.chief.name ?? '') && leads(r, p.chief.kit)) p.chief = { ...p.chief, name: r!.name, weapon: r!.weapon };
  return { ...w, squads, own, beasts };
}
// ------------------------------------------------------------------ after a fight
export interface Report { won: boolean; /** The last man begged. */ yielded: boolean; spared: boolean; how: string; /** Which of the opponents ended it, counted from 0. */ by: number; byName?: string; /** And what sort of soldier, if it was one from the ranks. */ byKind?: string; wounds: Hurt; blood: number; maimed: string | null; felled: number; /** What was done to the opponent who mattered. */ theirs?: Hurt; /** Friends who did not get up, by id. */ dead: string[]; sore: string[]; /** How many of each of your own squads still stand, in the order of `own`. */ left?: number[]; /** What became of the people of the town. */ folk?: Folk; lostHorse?: boolean; /** What was brought down in a hunt. */ hunt?: Bag; /** What is left in the bag. */ pots?: number; linen?: number }
const mend = (h: Hero, keep: number, blood: number) => { for (const [p, w] of Object.entries(h.hurt) as [PartName, number][]) { const v = Math.min(0.9, w) * keep; if (v < 0.04) delete h.hurt[p]; else h.hurt[p] = v; } h.blood = Math.min(1, h.blood + blood); };
const DIED: Record<string, string> = { sergios: 'ser:dead', denag: 'den:dead', wistahm: 'wis:dead' };
/** They have eyes. */
function witnessed(s: Saga, n = 1): string[] { const out: string[] = []; for (const f of s.friends) f.hard = (f.hard ?? 0) + n; s.friends = s.friends.filter((f) => { const v = voiceOf(f); if ((f.hard ?? 0) * 2.2 < v.limit) return true; out.push(v.goes); return false; }); return out; }
/** What those with you, and you yourself, have to say about it. */
export function said(s: Saga, when: 'before' | 'after'): { name: string; text: string }[] {
  // Each of them goes through everything he has to say before he says any of it again.
  const turn = (lines: string[], who: number) => shuffle(lines, makeRng(s.seed * 31 + who * 7 + (when === 'before' ? 1 : 2)))[Math.max(0, s.fights - (when === 'after' ? 1 : 0)) % lines.length];
  const out: { name: string; text: string }[] = [], t = trait(s.hero.trait), own = turn(when === 'before' ? t.sets : t.wins, s.gone.length), with_ = when === 'before' ? company(s) : s.friends.filter((f) => !f.sore).slice(0, 2);
  if (own) out.push({ name: s.hero.name, text: own }); with_.forEach((f) => out.push({ name: f.name, text: turn(voiceOf(f)[when], [...f.name].reduce((a, c) => a + c.charCodeAt(0), 3)) })); return out.slice(0, 3);
}
/** An evening in the camp, when two of them are at one fire. */
export function evening(s: Saga): string { if (s.friends.length < 2) return ''; const g = rngOf(s, 63), [a, b] = shuffle(s.friends, g), t = talkOf(a.id, b.id); return t.length ? from(t, g) : ''; }
function buried(s: Saga, rep: Report) {
  for (const f of s.friends) if (rep.dead.includes(f.id)) { s.mourned.push(f.name); if (DIED[f.id]) s.flags.push(DIED[f.id]); }
  s.friends = s.friends.filter((f) => !rep.dead.includes(f.id)); for (const f of s.friends) if (rep.sore.includes(f.id)) f.sore = 2; const w = warOf(s); if (w && rep.left) w.own.forEach((o, k) => { const sent = w.squads[o.i].n, back = rep.left![k] ?? 0, lost = sent - back, dead = Math.round(lost * (s.works.includes('infirmary') ? 0.3 : 0.6)); s.men[o.kind] -= dead; }); clampMen(s); if (rep.lostHorse) s.hero.horse = tilled(s, 'foals') ? foal(s) : null; if (rep.pots !== undefined) s.pots = Math.min(s.pots, rep.pots); if (rep.linen !== undefined) s.linen = Math.min(s.linen, rep.linen); s.kills += rep.felled; s.fights++;
}
/** He leaves in the middle of it. It is still there in the morning, and so is what was done to him, and people talk. */
export function flee(s: Saga, wounds: Hurt, blood: number) { if (s.stage !== 'ready') return; s.hero.hurt = { ...wounds }; s.hero.blood = Math.max(0.55, blood); if (hunting(s)) { W.back(s); return; } s.fame = Math.max(0, s.fame - 9); /* the men he hired saw his back */ s.silver = Math.floor(s.silver * 0.85); }
export function won(s: Saga, foes: Opponent[], rep: Report) { won_(s, foes, rep); const t = s.stage === 'ready' ? '' : promote(s); if (t) s.told = [s.told, t].filter(Boolean).join('\n'); }
function won_(s: Saga, foes: Opponent[], rep: Report) {
  if (s.scene === 'games' && s.games) { const q = sceneOf(s), n = s.games.bet * 3; s.fights++; s.draw++; s.fame += q.fame; if (boutWon(s)) { s.stage = 'ready'; return; } s.told = [word(q.after, s), n ? `${n} silver.` : ''].filter(Boolean).join('\n'); s.teach = lore_(s, foes, 3, rngOf(s, 44)); s.goods = prizes(s); s.stage = 'spoils'; return; }
  if (rep.hunt && hunting(s)) { const h = s.hero; buried(s, rep); h.hurt = { ...rep.wounds }; h.blood = rep.blood; s.draw++; s.told = comeHome(s, rep.hunt); s.teach = []; s.goods = []; s.scene = s.side = null; s.next = 'map'; if (rep.maimed) { pass(s, { how: `hunting, and lost ${rep.maimed}`, by: '', alive: true }); if (s.stage === 'heir') s.next = 'map'; return; } bound(s); s.stage = 'told'; return; }
  const q = sceneOf(s), h = s.hero, last = foes[Math.max(0, rep.by)] ?? foes[0], wasElephant = q.war && s.flags.includes('elephant') && !!warOf(s)?.beasts?.some((b) => b.team === 0 && b.x === -9); buried(s, rep); if (wasElephant) s.flags = s.flags.filter((f) => f !== 'elephant'); h.hurt = { ...rep.wounds }; h.blood = rep.blood; s.draw++; const g = rngOf(s, 50);
  const pay = Math.round(q.pay * (0.9 + 0.2 * g())); s.silver += pay; s.fame += Math.round(q.fame * (trait(h.trait).fame ?? 1)); const left: string[] = []; const field = s.scene?.startsWith('field:') ? s.scene : null; if (s.scene === s.side) s.side = null; const notes = [pay ? `${pay} silver` : ''];
  if (s.scene === 'rival') { const r = s.rivals.shift()!, let_ = rep.yielded && rep.spared; s.scene = null; if (r.why === 'killer') { h.weapon = r.weapon; h.heirloom = r.from; if (let_) { s.heirs = Math.min(4, s.heirs + (s.vow === 'last' ? 0 : 1)); s.fame += 6; notes.push('a child for the house'); } }
    else if (let_ && (r.let ?? 1) < 2) s.rivals.push({ ...r, from: '', let: 2, hurt: heal(rep.theirs) }); else if (let_) { if (s.friends.length > 2) s.friends.shift(); s.friends.push({ id: 'x' + s.draw, foe: r.foe, name: r.name, line: 'He came to kill you three times. He says that it got to be a habit, coming.', sore: 1 }); notes.push(`${r.name} rides with you`); s.fame += 4; } }
  else if (rep.yielded && last) { if (rep.spared) { if (q.settled || q.row === 'boss') { /* that was all there was to say */ } else if (g() < 0.35 && q.row === 'duel') s.rivals.push({ foe: last.id, name: last.name, weapon: last.weapon === 'lance' || last.weapon === 'bow' ? 'sasanian-sword' : last.weapon, from: '', why: 'spared', hurt: heal(rep.theirs) }); else if (s.friends.length < 3 && !last.gifts?.ward) { s.friends.push({ id: 'x' + s.draw, foe: last.id, name: last.name, line: 'You had your weapon at his throat and put it away. He is still thinking about why.', sore: 1 }); notes.push(`${last.name} will ride with you`); } s.fame += 1; } else { s.dread++; const purse = q.row === 'boss' ? 0 : 20 + Math.round(20 * (last.might ?? 1) * g()); if (purse) { s.silver += purse; notes.push(`${purse} silver out of his belt`); } left.push(...witnessed(s)); if (s.vow === 'mercy') { s.vow = null; s.flags.push('vow:broken'); left.push('You swore something once, at the gate. You remember the words quite well.'); } } }
  if (LOST[s.scene ?? ''] && s.scene !== s.side && !s.flags.includes('won:' + s.scene)) { s.flags.push('won:' + s.scene); if (s.act === 3 && LASTWAR[2].includes(s.scene!) && enough(s)) s.flags.push('tide'); reroute(s); }
  s.told = notes.filter(Boolean).join(', '); if (s.told) s.told = cap(s.told) + '.'; const lives = rep.yielded && rep.spared, mark = lives ? q.marks?.spared : q.marks?.killed; if (mark && !s.flags.includes(mark)) s.flags.push(mark); s.told = [word(lives && q.mercy ? q.mercy : q.after, s), LASTWAR[2].includes(q.id) && !turned(s) ? (LASTWAR[1].some((id) => s.flags.includes('won:' + id)) ? TOOLATE : TOOLATE_WEST) : '', ...left, s.told].filter(Boolean).join('\n');
  if (s.scene === 'roam') { const t = W.beatenThem(s, rep.felled); if (t) s.told += '\n' + t; }
  if (rep.maimed) { if (field) broken(s, field); if (s.scene === 'storm' && s.siege && s.siege.n === steps(s.siege.city) - 1) { const S = s.siege!; settle(s, S.sack ? 'sacked' : 'ransom', S.sack ? rep.folk : undefined); s.siege = S; /* somebody else had to say it */ } pass(s, { how: `won, but lost ${rep.maimed}`, by: '', alive: true }); if (s.stage === 'heir') s.next = q.row === 'boss' ? 'act' : 'map'; if (q.row === 'boss') { s.flags.push('turn'); s.boss = q.id; } return; }
  if (s.scene === 'storm' && s.siege?.sack) { s.teach = []; s.told = settle(s, 'sacked', rep.folk); bound(s); s.goods = []; s.scene = s.side = null; s.next = 'map'; s.stage = 'told'; return; }
  if (s.scene === 'storm' && s.siege) { if (advance(s)) { s.side = 'storm'; mend(h, 0.35, 0.3); s.stage = 'ready'; s.told = ''; return; } bound(s); s.teach = []; const c = s.siege.city; s.goods = (['spared', 'ransom', 'sacked'] as Fate[]).map((f) => ({ id: 'f:' + f, kind: 'fate', what: f, title: FATES[f].title, text: FATES[f].text(c), price: 0 })); s.stage = 'spoils'; return; }
  { const r = s.rivals[0], led = q.war && r ? warOf(s)?.squads.some((p) => p.chief?.name === r.name) : false; if (led) { s.rivals.shift(); rivals(s); h.weapon = r.weapon; h.heirloom = r.from; s.fame += 8; s.told += `\nIt was ${r.name} who led them. You go back for him yourself, before the light is gone, and take ${r.from}’s ${WEAPON_NAMES[r.weapon]} out of his hand.`; } }
  bound(s); if (q.end) { s.end = q.end; s.stage = 'crowned'; return; }
  /* A man who is let live shows you what he was doing. From a dead one you have only what you saw. */ s.teach = q.row === 'duel' && last && schoolOf(WEAPONS[last.weapon]) ? lore_(s, [last], lives ? 3 : 1, rngOf(s, 44)) : [];
  s.goods = spoils(s, foes, g, rep.yielded ? (lives ? last : null) : undefined); if (field) broken(s, field); s.stage = 'spoils';
}
/** What is to become of the town, and who has it now. */
function settle(s: Saga, f: Fate, folk?: Folk): string { const c = s.siege!.city, t = decide(s, f, folk); if (s.roam) W.seized(s, c, f, folk); return t; }
/** `let_`: the man who begged and lives, who goes home in his coat and on his horse; null if he begged and does not. */
function prizes(s: Saga): Good[] {
  const h = s.hero, g = rngOf(s, 71), l = KIT_PIECES.mihran.flatMap((p) => ALSO[p] ?? [p]).filter((p) => ARMOUR_NAMES[p] && !h.harness.includes(p)), out: Good[] = []; if (l.length && s.vow !== 'bare') { const p = from(l, g); out.push({ id: 'a:' + p, kind: 'armour', what: p, title: ARMOUR_NAMES[p][0], text: ARMOUR_NAMES[p][1], price: 0 }); }
  if (!h.horse) out.push({ id: 'h', kind: 'horse', title: 'The prize horse', text: 'She has had ribbons plaited into her, and is waiting for somebody to take them out.', price: 0 }); if (s.vow !== 'alone') out.push({ id: 'm:savar', kind: 'men', what: 'savar', n: 3, title: 'Three horsemen', text: 'They had money on Vandoy, and have none now, and are looking for a position.', price: 0 });
  out.push({ id: 'r', kind: 'rest', title: 'The cup, and a night’s sleep', text: 'Somebody else sees to the horses. Your wounds close and your blood comes back.', price: 0 }); return out;
}
function spoils(s: Saga, foes: Opponent[], g: Rng, let_?: Opponent | null): Good[] {
  const h = s.hero, out: Good[] = [], worn = new Set(h.harness), pool = new Set<string>(), w = warOf(s), kits = foes.length ? foes.filter((f) => f !== let_).map((f) => f.kit) : w ? w.squads.filter((q) => q.team === 1).map((q) => ({ rebel: 'daylamite', rebelrider: 'karin', roman: 'boukellarios', romansword: 'boukellarios', bucellarius: 'boukellarios', arab: 'mubariz', arabsword: 'mubariz', turk: 'hephthalite', guard: 'guard', bowman: 'archer', hillspear: 'daylamite', daylamite: 'daylamite', armenian: 'boukellarios', nakharar: 'karin', hunsword: 'hephthalite', hunlancer: 'hephthalite', khazar: 'hephthalite', khazaraxe: 'daylamite' } as Record<string, string>)[q.kind] ?? 'levy') : [];
  for (const k of kits) for (const p of KIT_PIECES[k] ?? []) for (const q of ALSO[p] ?? [p]) if (ARMOUR_NAMES[q] && !worn.has(q) && s.vow !== 'bare') pool.add(q);
  for (const p of shuffle([...pool], g).slice(0, let_ === null ? 3 : 2)) out.push({ id: 'a:' + p, kind: 'armour', what: p, title: ARMOUR_NAMES[p][0], text: ARMOUR_NAMES[p][1], price: 0 });
  const have = foes.length ? foes.flatMap((f) => [f.weapon, ...(f.spare ?? [])]) : ['mace', 'axe', 'sasanian-sword', 'spathion', 'bow'], wp = shuffle([...new Set(have)].filter((q) => PRICE[q] !== undefined && q !== h.weapon && !h.spare.includes(q)), g)[0]; if (s.vow !== 'sword' && (wp || (have.includes('oxmace') && h.weapon !== 'oxmace'))) { const v = have.includes('oxmace') && h.weapon !== 'oxmace' ? 'oxmace' : wp; out.push({ id: 'w:' + v, kind: 'weapon', what: v, title: cap(WEAPON_NAMES[v]), text: h.heirloom ? `You would hang up the one from ${h.heirloom}.` : `In place of your ${WEAPON_NAMES[h.weapon]}, which goes to the belt.`, price: 0 }); }
  const sh = foes.map((f) => f.shield).find((q) => q && q !== h.shield) ?? (w && g() < 0.4 && !h.shield ? 'shield' : undefined); if (sh) out.push({ id: 's:' + sh, kind: 'shield', what: sh, title: cap(WEAPON_NAMES[sh]), text: 'Covers your weapon-free side while you strike. Heavy blows and axes split it.', price: 0 });
  if (!h.horse && (foes.some((f) => f.mount && f !== let_) || w?.squads.some((q) => q.team === 1 && !!KINDS[q.kind].mount))) out.push({ id: 'h', kind: 'horse', title: 'A riderless horse', text: 'She has stopped at the edge of the field and is waiting for someone to be in charge.', price: 0 });
  const sore = Object.keys(h.hurt).length > 0 || h.blood < 0.95; out.push({ id: 'r', kind: 'rest', title: sore ? 'Stay and heal' : 'Stay a while', text: sore ? 'Leave the dead what they have. Your wounds close and your blood comes back.' : 'You take nothing. Someone will speak well of it.', price: 0 }); return out;
}
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
function own(s: Saga, q: Good) {
  const h = s.hero; if (q.kind === 'armour') h.harness.push(q.what!); else if (q.kind === 'weapon') { const was = h.weapon; h.weapon = q.what!; h.heirloom = null; h.spare = [was, ...h.spare.filter((k) => k !== q.what && k !== was)].slice(0, 2); } else if (q.kind === 'shield') h.shield = q.what!; else if (q.kind === 'horse') h.horse = foal(s); else if (q.kind === 'bard') h.horse!.bard = true; else if (q.kind === 'men') s.men[q.what!] = (s.men[q.what!] ?? 0) + q.n!; else if (q.kind === 'pots') s.pots += q.n!; else if (q.kind === 'linen') s.linen += q.n!;
}
const foal = (s: Saga): Horse => { const g = rngOf(s, 77); return { coat: Math.floor(g() * 5), bard: false, name: from(MARES, g) }; };
export function take(s: Saga, id: string) {
  const q = s.goods.find((k) => k.id === id); if (!q || s.stage !== 'spoils') return; if (q.kind === 'fate' && s.siege) { if (q.what === 'sacked') { s.siege.sack = true; s.scene = s.side = 'storm'; s.stage = 'ready'; s.goods = []; s.told = ''; return; } s.told = settle(s, q.what as Fate); const t = promote(s); if (t) s.told += '\n' + t; mend(s.hero, 0.5, 0.45); bound(s); s.goods = []; s.scene = s.side = null; s.next = 'map'; s.stage = 'told'; return; } own(s, q); if (q.kind === 'rest') { mend(s.hero, 0.08, 1); if (!Object.keys(s.hero.hurt).length) s.fame++; } else mend(s.hero, 0.5, 0.45);
  bound(s); s.goods = []; s.teach = []; s.told = ''; /* Not every day in the field is followed by a dream. */ if (s.scene?.startsWith('field:') && (s.front?.beaten ?? 0) % 2 === 0) onward(s); else if (s.roam && s.fights % 3) onward(s); else sleep(s);
}
/** Night: figures from the old book come and offer. */
export function sleep(s: Saga) {
  s.draw++; const g = rngOf(s, 90), h = s.hero, avail = BOONS.filter((b) => (h.boons[b.id] ?? 0) < b.max && !b.dark), bag = avail.flatMap((b) => (h.boons[b.id] ? [b.id, b.id] : [b.id])); s.dreams = [...new Set(shuffle(bag, g))].slice(0, 3 + Number(s.works.includes('altar')) + Number(h.trait === 'bookish')); s.stage = 'dream'; if (!s.dreams.length) onward(s);
}
export function dream(s: Saga, id: string) { if (s.stage !== 'dream' || !s.dreams.includes(id)) return; s.hero.boons[id] = (s.hero.boons[id] ?? 0) + 1; s.dreams = []; onward(s); }
/** Back to the map, or on to the next part when the last fight of this one is behind him. */
export function onward(s: Saga) {
  if (s.roam) { s.told = ''; W.back(s); return; } const n = s.map.nodes[s.map.at]; s.scene = null; s.told = ''; if (tide(s)) return; if (n?.kind !== 'boss') { s.stage = 'map'; stir(s); visit(s); return; }
  if (s.act >= lastPart(s)) { s.stage = 'choice'; return; } s.boss = n.ref; if (s.front && !lostTowns(s).length) s.flags.push('whole:' + s.act); s.stage = 'close';
}
/** The day on which it turned was the last of that part. The road that was to have gone on to Merv is not taken. */
function tide(s: Saga): boolean { if (!turned(s) || s.act !== 3) return false; s.boss = lastDay(s)!.slice(4); if (!TURNED[s.boss]) s.boss = 'nihavand'; s.stage = 'close'; return true; }
/** Told to one house, and not told over again to the next: it has other people to meet. */
const ONCE = new Set(['khosrow', 'boar1']);
/** Somebody comes by. Those you know already come first. */
function visit(s: Saga) {
  const n = s.map.path.length, call = (id: string) => { s.met = n; saw(s, id); s.scene = id; s.stage = 'tale'; s.told = ''; }; if (!n) return;
  for (const [id, k] of ACTS[s.act].hinge ?? []) { if (n < k) continue; if (!id.includes(':')) { if (!s.seen.includes(id) && !(ONCE.has(id) && s.old.includes(id))) { call(id); return; } continue; } const own = threads(s).filter((t) => part(t.id) === id), t = own.filter((q) => !s.old.includes(q.id)); if (own.length) { call(from(t.length ? t : own, rngOf(s, 18)).id); return; } }
  if (n - s.met < 1 || (n - s.met < 2 && rngOf(s, 16)() < 0.35)) return; const ahead = new Set(open(s).map((i) => part(s.map.nodes[i].ref))), due = new Set((ACTS[s.act].hinge ?? []).map(([id]) => id)), all = threads(s).filter((t) => !ahead.has(part(t.id)) && !due.has(part(t.id))); if (!all.length) return;
  // A house that has heard it all before is more likely to be told something new.
  if (all.every((t) => s.old.includes(t.id)) && rngOf(s, 20)() < 0.6) { const year = yearOf(s), on = new Set(s.map.nodes.map((q) => q.ref)), lot = TALES.filter((t) => t.acts.includes(s.act) && between(t, year) && (!t.when || t.when(s)) && !on.has(t.id) && !s.seen.includes(t.id) && !s.old.includes(t.id)); if (lot.length) { call(from(lot, rngOf(s, 21)).id); return; } }
  const old = all.filter((t) => s.seen.some((q) => q.startsWith(t.who + ':'))), lot = old.length ? old : all, fresh = lot.filter((t) => !s.old.includes(t.id)); call(from(fresh.length ? fresh : lot, rngOf(s, 17)).id);
}
/** The part is over, and has been read. */
export function close(s: Saga) { if (s.stage === 'close') { s.boss = null; nextAct(s); } }
export const LAST = ['end_stand', 'end_terms', 'end_east', 'end_hills', 'end_gate', 'end_wall', 'end_sell', ...NEW_LAST];
/** The way the story ends is chosen, not dealt. */
export const barred = (s: Saga, id: string): string => {
  const f = (...q: string[]) => q.some((k) => s.flags.includes(k)), cruel = s.dread >= 6; if (NEW_LAST.includes(id) !== (s.act === 4)) return s.act === 4 ? 'It has not come to that.' : 'The empire is past saving now.';
  if (id === 'end_terms') return cruel && !f('sal:gate') ? 'They have asked about you in the villages along the road. They will take the valley, they say. They would rather that you were not in it.' : f('terms', 'sal:gate') || (s.fame >= 110 && !f('noarmy')) ? '' : f('noarmy') ? 'There is no army left behind you, and you have never sat down with one of them. They see no reason to come to your gate and talk.' : 'They do not know your name well enough to offer you anything.';
  if (id === 'end_east') return f('sold') ? 'The boy’s father was chased down a road once, for money, when he was five. He has found out whose money. He will not hand you another child.' : f('east') || (s.hero.horse && s.fame >= 60) ? '' : 'You do not know the passes, or anybody who does. The boy would be dead in a week.';
  if (id === 'end_hills') return s.house === 'Lashkar' || f('ni:room') || (s.men.daylamite ?? 0) >= 6 || s.friends.some((q) => q.id === 'shirzil') ? (cruel ? 'The hill people have heard about you. They have begun to pile up stones.' : '') : 'You have nobody up there. They roll rocks on people whom they do not know.';
  if (id === 'end_gate' || id === 'end_wall') return s.house === (id === 'end_gate' ? 'Burzen' : 'Gurgan') ? '' : 'That is another family’s story.';
  if (id === 'end_throne') return s.dread >= 3 || s.fame >= 150 ? '' : 'It would not occur to anyone, least of all to you. A man would have to be feared, or a good deal more famous.';
  if (id === 'end_sell') return f('sold') || s.dread >= 5 ? '' : 'Nobody has asked you. It would not occur to them.'; return '';
};
export function choose(s: Saga, id: string) { if (s.stage !== 'choice' || !LAST.includes(id) || barred(s, id)) return; s.scene = id; s.stage = 'ready'; if (id === 'end_stand' && s.flags.includes('den:king') && !s.flags.includes('den:dead') && !s.friends.some((f) => f.id === 'denag')) { s.friends = [{ ...ALLIES.find((q) => q.id === 'denag')!, sore: 0 }, ...s.friends.slice(0, 3)]; } }
function nextAct(s: Saga) {
  s.act++; s.stage = 'act'; s.day = null; s.map = { nodes: [], at: -1, path: [] }; s.heirs = Math.min(HEIRS, s.heirs + 1); s.linen = Math.max(s.linen, 2); mend(s.hero, 0, 1);
  season(s); s.silver += taxes(s) + tribute(s); if (s.works.includes('granary')) s.men.spearman = (s.men.spearman ?? 0) + 6; if (s.works.includes('butts')) s.men.bowman = (s.men.bowman ?? 0) + 6; if (s.oath === 'rebel' && s.act === 1) s.men.rebel = (s.men.rebel ?? 0) + 6;
  if (s.act === 4) s.fame += 20; if (s.act === 4 && s.vow !== 'alone') { s.men.guard = (s.men.guard ?? 0) + 5; s.men.savar = (s.men.savar ?? 0) + 3; }
  // Twenty-five years of war: the sword goes from hand to hand.
  if (s.act === 2) { s.friends = s.friends.filter((f) => f.id === 'denag'); const old = s.hero; s.gone.push({ name: old.name, kin: old.kin, trait: old.trait, act: 1, year: 628, where: 'at home', how: 'grew old in the saddle, and handed over the keys', by: '', alive: true }); const h = (s.hero = born(s, old.weapon)); h.kin = 'eldest child'; h.harness = [...old.harness]; h.spare = [...old.spare]; h.shield = old.shield; h.horse = old.horse; h.heirloom = old.name; const kept = Object.entries(old.boons).sort((a, b) => b[1] - a[1]).slice(0, s.works.includes('books') ? 5 : 4); h.boons = Object.fromEntries(kept); }
  bound(s);
}
// ------------------------------------------------------------------ losing one
function pass(s: Saga, end: { how: string; by: string; alive: boolean }) {
  s.gone.push({ name: s.hero.name, kin: s.hero.kin, trait: s.hero.trait, act: s.act, year: yearOf(s), where: s.scene ? sceneOf(s).title : 'on the road', ...end }); s.dreams = Object.keys(s.hero.boons).filter((b) => s.hero.boons[b] > 0); s.goods = []; s.stage = s.heirs > 0 ? 'heir' : 'ended'; s.next = 'map';
}
/** Who a man from the ranks turns out to be, when he has killed one of yours and is somebody at last. */
export const RANKS: Record<string, string> = { townknife: 'levy', townsman: 'levy', townswoman: 'levy', spearman: 'levy', rebel: 'rebel', rebelrider: 'karin', savar: 'karin', roman: 'roman', romansword: 'roman', bucellarius: 'roman', arab: 'arab', arabsword: 'mubariz', arabrider: 'arab', turk: 'turk', guard: 'guard', bowman: 'archer', daylamite: 'daylamite', hillspear: 'daylamite', armenian: 'nakharar', nakharar: 'nakharar', hunsword: 'hephthalite', hunlancer: 'hephthalite', khazar: 'khazar', khazaraxe: 'khazar' };
export function fell(s: Saga, foes: Opponent[], rep: Report) {
  if (s.scene === 'games' && s.games) { s.fights++; s.draw++; s.gossip = boutLost(s); s.scene = null; s.stage = 'market'; return; }
  const by = foes[Math.max(0, rep.by)] ?? null, name = by?.name ?? rep.byName ?? ''; buried(s, rep); const rival = s.scene === 'rival' || (!!name && s.rivals[0]?.name === name), lost = !rival && !s.side && LOST[s.scene ?? ''] ? s.scene! : null; pass(s, { how: rep.how, by: name, alive: false }); const w = s.hero.weapon; if (lost) { s.flags.push('lost:' + lost); if (s.stage === 'heir') s.day = lost; }
  if (s.roam) { W.lostThere(s, rep.felled); s.side = null; }
  if (s.scene === 'storm') s.side = null; /* the army goes home with him on a cart */ if (s.scene?.startsWith('field:')) bled(s, s.scene, rep.felled);
  if (rep.byKind && RANKS[rep.byKind]) { const id = RANKS[rep.byKind]; if (s.stage === 'heir' && !rival && sceneOf(s).row !== 'boss') s.rivals.unshift({ foe: id, name: from(FOES[id].names, rngOf(s, 71)), weapon: w === 'bow' || w === 'lance' ? 'sasanian-sword' : w, from: s.hero.name, why: 'killer' }); return; }
  if (rival) { const r = s.rivals[0]; r.slain = [...(r.slain ?? (r.why === 'killer' ? [r.from] : [])), s.hero.name]; if (r.why === 'spared') { r.weapon = w === 'bow' || w === 'lance' ? r.weapon : w; } r.why = 'killer'; r.old = false; r.from = s.hero.name; r.hurt = heal(rep.theirs); return; }
  // The killer keeps what he took.
  if (s.stage === 'heir' && !rival && by && !by.gifts?.ward && sceneOf(s).row !== 'boss') s.rivals.unshift({ foe: by.mount ? 'karin' : by.id, name, weapon: w === 'bow' || w === 'lance' ? 'sasanian-sword' : w, from: s.hero.name, why: 'killer', hurt: heal(rep.theirs) });
}
/** He does not go. The day is lost without him, and nobody of his is dead, and the road turns all the same. */
export function stay(s: Saga) {
  if (!mayStay(s)) return; const id = s.scene!, L = LOST[id]; s.draw++; s.flags.push('lost:' + id, 'away:' + id); s.fame = Math.max(0, s.fame - SHAME); s.day = null; s.told = AWAY[id]; deed(s, L.get ?? {}); s.next = 'map'; s.stage = 'told'; aftermath(s, L);
}
/** A great day is fought once. It was lost, and the world goes on from there, and somebody has come to fetch him. */
function beaten(s: Saga) {
  const id = s.day!, L = LOST[id], cousin = /nephew|brother/.test(s.hero.kin + s.gone[s.gone.length - 1].kin); s.day = null; s.scene = id; s.next = 'map'; s.told = word(L.text, s).replaceAll('your brother', cousin ? 'your cousin' : 'your brother').replaceAll('Your brother', cousin ? 'Your cousin' : 'Your brother');
  s.silver = Math.floor(s.silver * (L.purse ?? 1)); for (const k of Object.keys(s.men)) s.men[k] = Math.floor(s.men[k] * 0.6); deed(s, L.get ?? {}); s.next = 'map'; s.stage = 'told'; aftermath(s, L);
}
/** Where a lost day sends the road. */
function aftermath(s: Saga, L: Loss) {
  const here = s.map.nodes[s.map.at]; for (const [row, told, kinds] of L.roads ?? []) { /* Where it can be told from two places, a later house gets the one it has not stood in. */ const lot = [told].flat(), ref = lot.find((id) => !s.old.includes(id)) ?? from(lot, rngOf(s, 47)), all = s.map.nodes.filter((n) => n.row === row && n.row > (here?.row ?? -1)), some = all.filter((n) => (kinds ?? ['battle', 'fight']).includes(n.kind)); for (const n of some.length ? some : all.slice(0, 1)) { n.kind = 'battle'; n.ref = ref; } }
  if (L.ends) { s.seen.push('twobridges'); s.flags.push('go:' + L.ends); const b = s.map.nodes.find((n) => n.kind === 'boss'); if (b) b.ref = L.ends; }
}
/** The next of the house takes up some of the dreams of the one before, and a little of his harness. */
export function rise(s: Saga, keep: string[], weapon = 'sasanian-sword') {
  if (s.stage !== 'heir') return; const old = s.hero, last = s.gone[s.gone.length - 1]; s.draw++; const g = rngOf(s, 70); s.heirs--; const h = (s.hero = born(s, last.alive ? old.weapon : weapon)); s.second = false; const turn = s.flags.includes('turn');
  if (last.alive) { h.spare = [...old.spare]; h.heirloom = old.heirloom; h.harness = [...old.harness]; h.shield = old.shield; h.horse = old.horse; } else { h.harness.push(...shuffle(old.harness.filter((p) => !FIRST_HARNESS.includes(p)), g).slice(0, 3)); s.silver = Math.floor(s.silver * 0.7); } if (!h.horse && (s.works.includes('stable') || tilled(s, 'paddock'))) h.horse = foal(s); if (tilled(s, 'mailer') && !h.harness.includes('mail')) h.harness.push('mail'); s.linen = Math.max(2, s.linen);
  for (const k of keep.slice(0, s.works.includes('books') ? 2 : 1)) if (old.boons[k]) h.boons[k] = last.alive ? old.boons[k] : Math.max(1, old.boons[k] - 1); s.dreams = []; if (turn) { s.flags = s.flags.filter((f) => f !== 'turn'); if (s.act >= lastPart(s)) { s.stage = sceneOf(s).end ? 'crowned' : 'choice'; s.end = sceneOf(s).end ?? null; } else { s.scene = null; s.stage = 'close'; } return; }
  if (s.roam) { s.day = null; s.siege = null; W.back(s, !last.alive); return; }
  if (last.alive && tide(s)) return; if (s.day) { beaten(s); return; }
  if (s.side) { s.side = null; s.scene = null; s.stage = 'map'; rivals(s); return; }
  // He has to do again what the last one failed to do, unless it was won.
  s.scene = null; s.stage = 'map'; if (!last.alive) { const m = s.map, n = m.nodes[m.at]; if (n) { m.path.pop(); m.at = m.path[m.path.length - 1] ?? -1; if (n.ref === 'rival' || LAST.includes(last.where)) { /* the same men, waiting */ } if (s.rivals[0]?.why === 'killer' && n.kind !== 'boss') { n.ref = 'rival'; n.kind = 'duel'; } } if (s.act === lastPart(s) && n?.kind === 'boss') { s.map.at = n.id; m.path.push(n.id); s.stage = 'choice'; } }
  rivals(s);
}
// ------------------------------------------------------------------ words, markets, home
/** Some things can only be said by somebody who has done something. */
export const fits = (s: Saga, p: Pick) => (!p.need?.flag || s.flags.includes(p.need.flag)) && (!p.need?.notflag || !s.flags.includes(p.need.notflag));
export const can = (s: Saga, p: Pick) => fits(s, p) && (p.need?.silver ?? 0) <= s.silver && (p.need?.men ?? 0) <= (s.men.spearman ?? 0);
export function answer(s: Saga, k: number) {
  const t = tale(s.scene!), p = t?.picks[k]; if (s.stage !== 'tale' || !p || !can(s, p)) return; s.draw++; const bad = p.risk !== undefined && rngOf(s, 21)() < p.risk - (trait(s.hero.trait).luck ?? 0); s.told = bad ? p.badly! : word(p.then, s); s.next = 'map'; deed(s, (bad ? p.bad : p.get) ?? {}); bound(s); s.stage = 'told'; if (p.on && !bad) { s.scene = p.on; s.seen.push(p.on); s.stage = 'tale'; }
}
function deed(s: Saga, d: Deed) {
  const h = s.hero, g = rngOf(s, 31); if ((d.dread ?? 0) > 0) { const l = witnessed(s, d.dread!); if (l.length) s.told += '\n' + l.join('\n'); } s.silver = Math.max(0, s.silver + (d.silver ?? 0)); s.fame = Math.max(0, s.fame + (d.fame ?? 0)); s.dread = Math.max(0, s.dread + (d.dread ?? 0)); s.linen = Math.max(0, s.linen + (d.linen ?? 0)); s.pots += d.pots ?? 0; s.heirs = Math.min(4, s.heirs + (d.heir ?? 0)); for (const [k, n] of Object.entries(d.men ?? {})) s.men[k] = (s.men[k] ?? 0) + n;
  if (d.heal) mend(h, 1 - d.heal, 1); if (d.hurt) { const p = from(['chest', 'upperArmL', 'thighL', 'shinR'] as PartName[], g); h.hurt[p] = Math.min(0.7, (h.hurt[p] ?? 0) + d.hurt); h.blood = Math.max(0.6, h.blood - d.hurt * 0.4); } if (d.horse && !h.horse) h.horse = foal(s); if (d.boon) h.boons[d.boon] = (h.boons[d.boon] ?? 0) + 1; if (d.heirloom) h.heirloom = d.heirloom; if (d.oath) { s.oath = d.oath; s.next = 'act'; } for (const f of [d.flag, ...(d.flags ?? [])]) if (f && !s.flags.includes(f)) { s.flags.push(f); if (f.startsWith('go:')) { const b = s.map.nodes.find((n) => n.kind === 'boss'); if (b) b.ref = f.slice(3); } /* and one can choose which side of a great day to stand on */ if (f.startsWith('day:')) { const b = s.map.nodes.find((n) => n.row > (s.map.nodes[s.map.at]?.row ?? -1) && FIXED.has(n.ref)); if (b) b.ref = f.slice(4); } } clampMen(s); if (d.work && !s.works.includes(d.work)) raiseWork(s, d.work);
  if (d.friend && !s.friends.some((f) => f.id === d.friend)) { const a = ALLIES.find((q) => q.id === d.friend)!; if (s.friends.length > 3) s.friends.shift(); s.friends.push({ ...a, sore: 0 }); s.told += ` ${a.name} rides with you now.`; } if (d.fight) { s.side = d.fight; s.next = 'ready'; }
  if (d.weapon && s.vow === 'sword') { s.silver += 40; s.told += ' It is not the one that you swore to carry. You sell it for 40.'; } else if (d.weapon) { h.spare = [h.weapon, ...h.spare].slice(0, 2); h.weapon = d.weapon; h.heirloom = null; } if (d.armour) { const left = s.vow === 'bare' ? [] : Object.keys(ARMOUR_NAMES).filter((p) => !h.harness.includes(p)); if (left.length) { const p = from(left, g); h.harness.push(p); s.told += ` You have a ${ARMOUR_NAMES[p][0].toLowerCase()}.`; } else { s.silver += 40; s.told += ' You sell it on for 40.'; } }
  if (d.ally) { const a = shuffle(ALLIES.filter((q) => !OWN.includes(q.id) && !s.friends.some((f) => f.id === q.id) && !s.seen.includes('ally:' + q.id)), g)[0]; if (a && s.friends.length < 3) { s.friends.push({ ...a, sore: 0 }); s.seen.push('ally:' + a.id); s.told += ` ${a.name} rides with you now.`; } else { s.men.spearman = (s.men.spearman ?? 0) + 3; s.told += ' Three spearmen come with the message.'; } } if (d.foe) s.rivals.push({ foe: d.foe, name: from(FOES[d.foe].names, g), weapon: FOES[d.foe].weapon, from: '', why: 'spared' }); if (d.dream) s.next = 'dream';
}
/** The page has been read. */
export function read(s: Saga) { if (s.stage !== 'told') return; if (s.next === 'dream') { sleep(s); return; } if (s.next === 'ready' && s.side) { s.scene = s.side; s.stage = 'ready'; s.told = ''; return; } if (s.next === 'act') { draw(s); muster(s); s.stage = 'map'; s.scene = null; s.told = ''; return; } onward(s); rivals(s); }
/** Somebody who has been thinking about you turns up on the road ahead. */
function rivals(s: Saga) {
  // Somebody who was waiting further on may have been met, or died, somewhere else.
  { const wait = s.map.nodes.filter((n) => n.ref === 'rival' && !s.map.path.includes(n.id)); for (const n of wait.slice(s.rivals.length)) n.ref = refFor(s, 'duel', rngOf(s, 17 + n.id), new Set(s.map.nodes.map((q) => q.ref)), ACTS[s.act].dates[n.row]); }
  if (!s.rivals.length || s.stage !== 'map' || s.map.nodes.some((n) => n.ref === 'rival' && !s.map.path.includes(n.id))) return; const n = open(s).map((i) => s.map.nodes[i]).flatMap((k) => k.to.map((t) => s.map.nodes[t])).find((k) => k && (k.kind === 'duel' || k.kind === 'fight' || k.kind === 'event')); if (n) { n.kind = 'duel'; n.ref = 'rival'; } }
function stock(s: Saga): Good[] {
  const g = rngOf(s, 41), h = s.hero, out: Good[] = [], k = 0.9 + 0.25 * g(), price = (p: number) => Math.round((p * k) / 5) * 5;
  for (const p of s.vow === 'bare' ? [] : shuffle(Object.keys(ARMOUR_NAMES).filter((q) => !h.harness.includes(q)), g).slice(0, 2)) out.push({ id: 'a:' + p, kind: 'armour', what: p, title: ARMOUR_NAMES[p][0], text: ARMOUR_NAMES[p][1], price: price(ARMOUR_NAMES[p][2]) });
  const w = shuffle(Object.keys(PRICE).filter((q) => q !== h.weapon && !h.spare.includes(q) && q !== h.shield && (s.vow !== 'sword' || q === 'shield' || q === 'scutum')), g)[0]; if (w) out.push({ id: 'w:' + w, kind: w === 'shield' || w === 'scutum' ? 'shield' : 'weapon', what: w, title: cap(WEAPON_NAMES[w]), text: w === 'shield' || w === 'scutum' ? 'Covers your weapon-free side.' : `In place of your ${WEAPON_NAMES[h.weapon]}, which goes to the belt.`, price: price(PRICE[w]) });
  if (!h.horse) out.push({ id: 'h', kind: 'horse', title: 'A horse', text: 'Four legs and most of her teeth.', price: price(75) }); else if (!h.horse.bard) out.push({ id: 'b', kind: 'bard', title: `Barding for ${h.horse.name}`, text: 'Scales to the chest. Arrows and spears turn; so does she, a little slower.', price: price(s.works.includes('stable') ? 45 : 90) });
  const men = s.vow === 'alone' ? [] : shuffle([['spearman', 6, 30], ['bowman', 5, 35], ['daylamite', 4, 40], ['savar', 3, 80]] as [string, number, number][], g).slice(0, 2); for (const [m, n, p] of men) out.push({ id: 'm:' + m, kind: 'men', what: m, n, title: `${cap(['', 'one', 'two', 'three', 'four', 'five', 'six'][n])} ${MEN_NAMES[m][1]}`, text: MEN_NAMES[m][2], price: price(p) });
  out.push({ id: 'l', kind: 'linen', n: 2, title: 'Two dressings', text: 'Clean linen. Hold {KeyB} in a fight to bind the worst of your wounds.', price: 10 }); if (s.act) out.push({ id: 'p', kind: 'pots', n: 2, title: 'Two fire pots', text: 'Naphtha. {KeyT} throws one.', price: 20 }); return out;
}
/** What a thing on the stall would change, set beside what he has now. */
export function beside(s: Saga, q: Good): string {
  const h = s.hero, a = arms(s), kg = (w: string) => `${weaponStats(WEAPONS[w]).mass.toFixed(1)} kg`, long = (w: string) => `${Math.round(WEAPONS[w].length * 100)} cm`;
  if (q.kind === 'armour') { const on = h.harness.filter((p) => ARMOUR_NAMES[p]).length; return `You wear nothing better there. ${on ? `${on} of ${Object.keys(ARMOUR_NAMES).length} pieces of a full harness so far.` : 'So far you have the padded coat and the helmet.'}`; }
  if (q.kind === 'weapon' && q.what && WEAPONS[q.what]) return WEAPONS[q.what].bow ? `Beside your ${WEAPON_NAMES[a.weapon]}: reaches across a field.` : WEAPONS[a.weapon].bow ? `${long(q.what)}, ${kg(q.what)}. You carry a bow now.` : `${long(q.what)}, ${kg(q.what)}. Yours: ${long(a.weapon)}, ${kg(a.weapon)}.`;
  if (q.kind === 'shield' && q.what) return h.shield ? `${kg(q.what)}. Yours: ${WEAPON_NAMES[h.shield]}, ${kg(h.shield)}.` : `${kg(q.what)}. You carry none, and stop blows with the blade.`;
  if (q.kind === 'men' && q.what) return `You have ${s.men[q.what] ?? 0} now.`; if (q.kind === 'linen') return `You have ${dressings(s)}.`; if (q.kind === 'pots') return `You have ${s.pots}.`; return '';
}
/** How much trouble a place is likely to be, 1 to 5, for a man as he is now. */
/** How the two sides weigh against each other: heads, and what each head is worth. */
export function odds(w: War): { ours: number; theirs: number; n: [number, number]; danger: number } {
  const v = [0, 0], n: [number, number] = [0, 0]; for (const q of w.squads) { const k = KINDS[q.kind]; v[q.team] += q.n * k.hp * (0.5 + k.skill) * (q.chief ? 1.6 : 1); n[q.team] += q.n; } for (const b of w.beasts ?? []) v[b.team] += 40; v[1] += (w.engines?.length ?? 0) * 12;
  return { ours: v[0], theirs: v[1], n, danger: Math.max(1, Math.min(5, Math.round(3 + 1.6 * Math.log2(v[1] / Math.max(1, v[0]))))) };
}
export function danger(n: Node, s: Saga): number {
  if (['event', 'market', 'home', 'dream'].includes(n.kind)) return 0; if (n.ref === 'last' || n.kind === 'boss') return 5; if (n.kind === 'battle') { const w = warOf({ ...s, scene: n.ref }); return w ? odds(w).danger : 3; } const ids = n.ref === 'rival' ? [s.rivals[0]?.foe ?? 'levy'] : scene(n.ref).men ?? [];
  const w = ids.reduce((t, id) => t + ({ novice: 0.6, soldier: 1.3, swordsman: 2.1, master: 3.1 } as Record<string, number>)[FOES[id]?.bot ?? 'soldier'] * (0.7 + 0.3 * (FOES[id]?.might ?? 1)) || t + 1.6, 0) * (ids.length > 1 ? 1.15 : 1); return Math.max(1, Math.min(5, Math.round(w)));
}
/** The market of a town, out in the open country. */
export function shop(s: Saga) { if (s.stage !== 'town') return; s.goods = stock(s).filter((q) => q.kind !== 'men'); s.stage = 'market'; }
export function buy(s: Saga, id: string) { const q = s.goods.find((k) => k.id === id); if (s.stage !== 'market' || !q || q.price > s.silver) return; s.silver -= q.price; own(s, q); s.goods = s.goods.filter((k) => k !== q); }
export function leave(s: Saga) { if (s.stage !== 'market' && s.stage !== 'home') return; if (s.stage === 'home' && tilled(s, 'market')) { s.goods = stock(s); s.stage = 'market'; return; } s.goods = []; delete s.gossip; onward(s); rivals(s); }
export function build(s: Saga, id: string) { const w = WORKS[id]; if (s.stage !== 'home' || !w || s.works.includes(id) || w.price > s.silver) return; s.silver -= w.price; raiseWork(s, id); }
function raiseWork(s: Saga, id: string) { s.works.push(id); if (id === 'granary') s.men.spearman = (s.men.spearman ?? 0) + 6; if (id === 'butts') s.men.bowman = (s.men.bowman ?? 0) + 6; if (id === 'stable' && !s.hero.horse) s.hero.horse = foal(s); }
/** A lesson at home, for silver, if there is somebody there to give it. */
export const LESSON_PRICE = 45;
export function study(s: Saga, id: string) { if (s.stage !== 'home' || !tilled(s, 'shouter') || s.silver < LESSON_PRICE || s.lessons.includes(id) || !lessonOf(id)) return; s.silver -= LESSON_PRICE; s.lessons.push(id); s.teach = []; s.draw++; }
export const onOffer = (s: Saga): string[] => (s.stage === 'home' && tilled(s, 'shouter') ? ripe(shuffle(LESSONS.filter((l) => !s.lessons.includes(l.id) && (l.school === 'hands' || l.school === 'saddle' || l.school === schoolOf(WEAPONS[s.hero.weapon]))), makeRng(s.seed * 19 + s.act * 3 + s.map.path.length)), s.lessons).slice(0, 3).map((l) => l.id) : []);
/** One night in his own bed. */
export function rest(s: Saga) { if (s.stage !== 'home' || s.rested) return; s.rested = true; mend(s.hero, 0, 1); for (const f of s.friends) f.sore = 0; }
/** Take another weapon in hand from what hangs at the belt. */
export function hold(s: Saga, w: string) { const h = s.hero; if (!h.spare.includes(w)) return; h.spare = [h.weapon, ...h.spare.filter((q) => q !== w)]; h.weapon = w; h.heirloom = null; }
export const score = (s: Saga) => s.fame * 10 + s.kills * 5 + s.silver + s.works.length * 40 + s.act * 200 + (s.end ? 600 : 0) + (s.end === 'crown' ? 1500 : 0) + s.cycle * 300 + (s.vow && s.end ? 500 : 0);
export const save = (s: Saga) => JSON.stringify(s);
export function load(t: string | null): Saga | null { if (!t) return null; try { const s = JSON.parse(t) as Saga; if (!s || s.v !== 3 || !s.hero || !ACTS[s.act]) return null; return repair(s); } catch { return null; } }
/** A story written by an older game, or half written, is made whole where it can be. Anything missing gets what a new house would have, and a road that leads nowhere is drawn again. */
export function repair(s: Saga): Saga {
  const whole = newSaga(s.seed || 1, HOUSES.find((h) => h.name === s.house)?.id); whole.hero.horse = null;
  const like = (into: Record<string, unknown>, from: Record<string, unknown>) => { for (const [k, v] of Object.entries(from)) { const have = into[k]; if (have === undefined || (Array.isArray(v) && !Array.isArray(have)) || (typeof v === 'number' && !Number.isFinite(have)) || (v && typeof v === 'object' && !Array.isArray(v) && (!have || typeof have !== 'object'))) into[k] = v; } };
  s.hero.trait ??= temper(s); /* from before the empire could be saved */ if (!s.weighed && Array.isArray(s.flags) && Array.isArray(s.seen)) for (const d of Object.keys(LOST)) if (s.seen.includes(d) && d !== s.scene && !s.flags.includes('lost:' + d)) s.flags.push('won:' + d); like(s as never, whole as never); like(s.hero as never, whole.hero as never); like(s.livery as never, whole.livery as never);
  const real = (id: string | null | undefined) => { try { return id === 'games' ? !!s.games && s.games.men?.length === 3 && s.games.men.every((q) => !!FOES[q[0]]) && s.games.n >= 0 && s.games.n < 3 : id === 'storm' ? !!s.siege && !!cityOf(s.siege.city) && s.siege.n >= 0 && s.siege.n < steps(s.siege.city) : id === 'rival' ? s.rivals.length > 0 : id === 'roam' ? !!s.roam?.meet : id?.startsWith('field:') ? !!armyOf(s, id) : !!id && !!sceneById(id); } catch { return false; } }, m = s.map, fights = new Set<Row>(['duel', 'fight', 'battle', 'boss'] as Row[]);
  const out = s.stage === 'roam' || s.stage === 'town' || s.stage === 'meet'; if (s.roam && !W.sound(s)) { delete s.roam; s.act = 0; s.oath = null; s.stage = 'act'; } if (s.roam) { if ((s.stage === 'meet' && !s.roam.meet) || (s.stage === 'ready' && !real(s.scene)) || (s.stage === 'tale' && !tale(s.scene ?? '')) || (out && s.stage !== 'meet') || s.stage === 'map') W.back(s); if (!WEAPONS[s.hero.weapon]) s.hero.weapon = whole.hero.weapon; return s; } if (out) { s.stage = 'map'; s.scene = null; }
  const sound = Array.isArray(m?.nodes) && m.nodes.length > 0 && Array.isArray(m.path) && Number.isInteger(m.at) && m.at < m.nodes.length && m.nodes.every((n) => Array.isArray(n.to) && n.to.every((k) => !!m.nodes[k]) && (!fights.has(n.kind) || n.ref === 'last' || n.ref === 'rival' || real(n.ref)));
  if (s.act === 0 && !s.oath) { if ((s.stage !== 'tale' || s.scene !== 'oath') && !(s.stage === 'ready' && real(s.scene))) s.stage = 'act'; } else if (!sound && !(s.stage === 'told' && s.scene === 'oath') && !['act', 'close', 'ended', 'crowned', 'heir', 'choice'].includes(s.stage)) { draw(s); if (s.stage === 'ready' && real(s.scene)) { s.map.at = 0; s.map.path = [0]; } else { s.stage = 'map'; s.scene = null; } s.side = null; }
  if (s.stage === 'ready' && !real(s.scene)) { s.scene = null; s.side = null; s.stage = 'map'; } if (s.stage === 'tale' && !tale(s.scene ?? '')) { s.scene = null; s.stage = 'map'; } if (s.side && !real(s.side)) s.side = null; if (!WEAPONS[s.hero.weapon]) s.hero.weapon = whole.hero.weapon; return s;
}

export { relieve };
export { aidOf, NEED, near, realm, standing, STANDS, turned, OTHERWISE };
export { W as roam };
