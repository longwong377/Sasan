// The road from the family's yard to the empty throne: who stands in the way, what is won, and who comes after.
// No drawing and no browser here, so the whole journey can be tested.
import type { BotName } from '../sim/bout';
import type { Gifts } from '../sim/fighter';
import type { PartName } from '../sim/rig';
import { makeRng, type Rng } from '../sim/rng';
import type { PlaceId } from './place';

export const HOUSE = 'Burzen';
export type Hurt = Partial<Record<PartName, number>>;

// ------------------------------------------------------------------ gifts seen in dreams
export interface Boon { id: string; name: string; tale: string; effect: (n: number) => string; give: (g: Gifts, n: number) => void; max: number; /** Strong, with a price. */ dark?: boolean }
const pc = (v: number) => `${Math.round(v * 100)}%`;
export const BOONS: Boon[] = [
  { id: 'rostam', name: 'Rostam’s arm', tale: 'He pulled a tree from the ground, put an ox on it, and called it a spit.', effect: (n) => `Every blow lands ${pc(0.1 * n)} harder.`, give: (g, n) => { g.edge *= 1 + 0.1 * n; g.crush *= 1 + 0.1 * n; }, max: 3 },
  { id: 'rakhsh', name: 'Rakhsh’s wind', tale: 'The dappled horse that killed a lion while his master slept, and was scolded for it.', effect: (n) => `Effort costs you ${pc(1 - 1 / (1 + 0.3 * n))} less breath.`, give: (g, n) => { g.wind *= 1 + 0.3 * n; }, max: 3 },
  { id: 'simurgh', name: 'The Simurgh’s feather', tale: 'She raised Zal in her nest and gave him a feather to burn when he had need of her.', effect: (n) => `Your bleeding stops ${['', 'twice', 'three times', 'four times'][n]} as fast.`, give: (g, n) => { g.clot *= 1 + n; }, max: 3 },
  { id: 'babr', name: 'Babr-e Bayan', tale: 'Rostam’s coat of beast-skin, which neither fire, water nor steel would enter.', effect: (n) => `Your armour turns ${pc(0.3 * n)} more.`, give: (g, n) => { g.coat *= 1 + 0.3 * n; }, max: 3 },
  { id: 'esfandiyar', name: 'Esfandiyar’s skin', tale: 'Bathed so that no blade could bite him. He closed his eyes in the water.', effect: (n) => `Your flesh and bone resist ${pc(0.2 * n)} more.`, give: (g, n) => { g.skin *= 1 + 0.2 * n; }, max: 3 },
  { id: 'kaveh', name: 'Kaveh’s hammer', tale: 'The smith who had lost his sons tied his apron to a spear, and a people walked behind it.', effect: (n) => `Maces, fists, boots and pommels hit ${pc(0.22 * n)} harder.`, give: (g, n) => { g.crush *= 1 + 0.22 * n; }, max: 3 },
  { id: 'arash', name: 'Arash’s cast', tale: 'He put his life into one arrow. It flew from dawn to noon, and where it fell was the border.', effect: (n) => `A javelin in your hand at the start of every fight, thrown ${pc(0.35 * n)} harder.`, give: (g, n) => { g.cast *= 1 + 0.35 * n; }, max: 2 },
  { id: 'siyavash', name: 'Siyavash’s fire', tale: 'To prove himself he rode in white through a mountain of flame, and came out unburnt.', effect: (n) => (n > 1 ? `${['', '', 'Twice', 'Three times'][n]} in each fight, a mortal wound leaves you standing.` : 'Once in each fight, a mortal wound leaves you standing.'), give: (g, n) => { g.ward += n; }, max: 2 },
  { id: 'bahram', name: 'The boar of Bahram', tale: 'The god of victory came running as a boar, sharp in tusk, that kills at a blow.', effect: (n) => `You are ${pc(0.3 * n)} harder to stagger.`, give: (g, n) => { g.poise *= 1 + 0.3 * n; }, max: 3 },
  { id: 'tahmuras', name: 'Tahmuras’s bridle', tale: 'He caught the Evil Spirit, saddled him, and rode him around the earth for thirty years.', effect: (n) => `Your holds last ${pc(0.35 * n)} longer. Shoves and throws hit as much harder.`, give: (g, n) => { g.grip *= 1 + 0.35 * n; }, max: 2 },
  { id: 'fereydun', name: 'Fereydun’s oath', tale: 'Three hundred years he had waited, and the cow that nursed him was on his mace.', effect: (n) => `Edges and points bite ${pc(0.16 * n)} deeper.`, give: (g, n) => { g.edge *= 1 + 0.16 * n; }, max: 3 },
  { id: 'jamshid', name: 'Jamshid’s cup', tale: 'All seven climes of the world could be seen turning in the wine.', effect: (n) => `When a foe strikes at you, time slows${n > 1 ? ' further' : ''}.`, give: () => {}, max: 2 },
  { id: 'sohrab', name: 'Sohrab’s youth', tale: 'At ten there was no man in his land who would wrestle him.', effect: (n) => `Your blows gather ${pc(1 - 1 / (1 + 0.1 * n))} faster.`, give: (g, n) => { g.quick *= 1 + 0.1 * n; }, max: 3 },
  { id: 'mihr', name: 'Mihr’s sun', tale: 'He crosses the mountain before the sun does, and sees every promise broken and kept.', effect: (n) => `Your breath returns ${pc(0.4 * n)} faster.`, give: (g, n) => { g.breath *= 1 + 0.4 * n; }, max: 3 },
  { id: 'zahhak', name: 'Zahhak’s bargain', tale: 'The cook asked one thing: to kiss the king on both shoulders. Two black snakes grew there.', effect: () => 'Every blow lands a quarter harder and foes lose heart sooner. Your own wounds bleed half as fast again.', give: (g, n) => { g.edge *= 1 + 0.25 * n; g.crush *= 1 + 0.25 * n; g.dread *= 1.35; g.clot *= 0.55; }, max: 1, dark: true },
];
export const boon = (id: string) => BOONS.find((b) => b.id === id)!;

// ------------------------------------------------------------------ who is on the road
export interface Foe { title: string; kit: string; weapon: string; spare?: string[]; shield?: string; bot: BotName; might?: number; gifts?: Partial<Gifts>; names: string[]; about: string }
export const FOES: Record<string, Foe> = {
  levy: { title: 'levy', kit: 'levy', weapon: 'spathion', bot: 'novice', might: 0.92, names: ['Mahdad', 'Zadoy', 'Windad', 'Kardag', 'Burzoy'], about: 'Pressed into the king’s war and never paid. No armour, slow to read you.' },
  bully: { title: 'collector', kit: 'bully', weapon: 'axe', bot: 'novice', might: 1.06, names: ['Rashnen', 'Gurdag', 'Pusak'], about: 'Works for a moneylender. Strong, careless, and fond of the axe.' },
  daylamite: { title: 'Daylamite', kit: 'daylamite', weapon: 'spear', spare: ['axe'], shield: 'shield', bot: 'soldier', might: 0.97, names: ['Shirzil', 'Gurgen', 'Harosindan', 'Lashkarwarz'], about: 'Hillman from the Caspian. Throws his javelin, then comes in with the axe behind a painted shield.' },
  archer: { title: 'bowman', kit: 'archer', weapon: 'bow', spare: ['dagger'], bot: 'archer', names: ['Adurfarn', 'Mahgushnasp', 'Shabuhr', 'Yazdgird'], about: 'Was paid by the arrow until the pay stopped. Close the distance, or carry a shield.' },
  hephthalite: { title: 'Hephthalite', kit: 'hephthalite', weapon: 'sasanian-sword', bot: 'swordsman', names: ['Khingal', 'Mehama', 'Gatfar', 'Tirek'], about: 'A White Hun who sells his sword. Long scale coat, quick feet.' },
  roman: { title: 'Roman', kit: 'boukellarios', weapon: 'spathion', shield: 'scutum', bot: 'swordsman', names: ['Theodoros', 'Leontios', 'Sergios', 'Valentinos'], about: 'The war is over and he has not gone home. Keeps behind his round shield, then answers.' },
  karin: { title: 'savar of Karin', kit: 'karin', weapon: 'mace', spare: ['sasanian-sword'], bot: 'swordsman', might: 1.05, names: ['Zarmihr', 'Sukhra', 'Wistahm'], about: 'A horseman of a great house, on foot for once. Full harness, iron mace.' },
  mihran: { title: 'of the House of Mihran', kit: 'mihran', weapon: 'sasanian-sword', spare: ['dagger'], bot: 'master', might: 1.04, names: ['Siyavakhsh'], about: 'Grandson of the great Bahram Chobin. Feints, slips blows, finds the gaps.' },
  guard: { title: 'gyan-avspar', kit: 'guard', weapon: 'mace', bot: 'swordsman', might: 1.05, names: ['The first mask', 'The second mask', 'The third mask'], about: 'One of those who sold their lives to the king. Masked and gilded.' },
  captain: { title: 'captain of the gyan-avspar', kit: 'guard', weapon: 'sasanian-sword', spare: ['dagger'], bot: 'master', might: 1.08, gifts: { poise: 1.15 }, names: ['The captain'], about: 'Guards an empty room because he swore to. Misses nothing.' },
  hazarmard: { title: 'Worth a Thousand Men', kit: 'hazarmard', weapon: 'oxmace', spare: ['sasanian-sword'], bot: 'master', might: 1.2, gifts: { poise: 1.45, skin: 1.15, ward: 1, breath: 1.2 }, names: ['Hazarmard'], about: 'His name is a title: worth a thousand men. He carries the ox-headed mace, and he gets up again.' },
};
export interface Meeting { id: string; title: string; place: PlaceId; men: string[]; says: string; /** An ally may stand with you. */ company?: boolean; /** The man who killed someone of your house. */ grudge?: boolean }
export interface Stop { where: string; text: string; offers: Meeting[] }
export const ROAD: Stop[] = [
  { where: 'The yard at home', text: 'Your father went to court with the old king and did not come back. The debts did.', offers: [
    { id: '1a', title: 'The collector', place: 'yard', men: ['bully'], says: 'Your father owed for the horses. I will take the house.' },
    { id: '1b', title: 'A levy at the gate', place: 'yard', men: ['levy'], says: 'I have not eaten since Nahrawan. I am not asking.' }] },
  { where: 'The road to Istakhr', text: 'Two kings in one winter, and no one is paid to keep the roads.', offers: [
    { id: '2a', title: 'The hillman', place: 'yard', men: ['daylamite'], says: 'That is a good horse for a boy.' },
    { id: '2b', title: 'Two runaways', place: 'yard', men: ['levy', 'levy'], says: 'Go round behind him.', company: true }] },
  { where: 'The high pass', text: 'Snow took the road. An old fire still burns up here, and it draws men who have no other.', offers: [
    { id: '3a', title: 'The White Hun', place: 'temple', men: ['hephthalite'], says: 'Your grandfathers broke my people. I have waited politely.' },
    { id: '3b', title: 'The Roman who stayed', place: 'temple', men: ['roman'], says: 'They signed a peace. Nobody asked me.' }] },
  { where: 'The fire on the mountain', text: 'The priest is gone. Someone has kept feeding the fire.', offers: [
    { id: '4a', title: 'Three at the fire', place: 'temple', men: ['levy', 'daylamite', 'levy'], says: 'There is room by the fire for one more body.', company: true },
    { id: '4b', title: 'A horseman of Karin', place: 'temple', men: ['karin'], says: 'Minor houses should stay in their yards.' }] },
  { where: 'A great house at Rayy', text: 'The House of Mihran has made kings and killed them. It is choosing again.', offers: [
    { id: '5a', title: 'Siyavakhsh of Mihran', place: 'yard', men: ['mihran'], says: 'My grandfather sat on that throne. Whose grandson are you?' },
    { id: '5b', title: 'Two hired swords', place: 'yard', men: ['hephthalite', 'roman'], says: 'We are told you will not be missed.', company: true }] },
  { where: 'Ctesiphon', text: 'The greatest vault ever raised stands open to the river wind. The guard has not left it.', offers: [
    { id: '6a', title: 'Two of the king’s guard', place: 'vault', men: ['guard', 'guard'], says: 'No one passes.', company: true },
    { id: '6b', title: 'The captain, alone', place: 'vault', men: ['captain'], says: 'I swore to a man, and then to a chair. Come.' }] },
  { where: 'The empty throne', text: 'Whoever holds this room will say who is king. One man holds it.', offers: [
    { id: '7a', title: 'Hazarmard', place: 'vault', men: ['hazarmard'], says: 'They sent a thousand once. You came alone. Good.' }] },
];

// ------------------------------------------------------------------ the family
export interface Hero {
  name: string; kin: string;
  harness: string[]; weapon: string; spare: string[]; shield?: string | null;
  /** Levels of each gift. */
  boons: Record<string, number>;
  hurt: Hurt; blood: number;
  /** Carries the weapon of someone of the house who fell with it. */
  heirloom: string | null;
}
export interface Gone { name: string; kin: string; stop: number; how: string; by: string; alive: boolean }
export interface Spoil { id: string; title: string; text: string; kind: 'weapon' | 'armour' | 'rest' | 'shield'; what?: string }
export interface Run {
  v: 1; seed: number; /** How many times the house has reached the throne before. */ cycle: number; stop: number; hero: Hero; gone: Gone[]; heirs: number;
  /** Whoever took a weapon of the house, and with it whose. */
  grudge: { foe: string; name: string; weapon: string; from: string } | null;
  /** Someone you let live, who will stand beside you once. */
  sworn: { foe: string; name: string } | null;
  /** Begged and were killed. Word gets about. */
  killed: number;
  stage: 'road' | 'spoils' | 'dream' | 'heir' | 'crowned' | 'ended';
  spoils: Spoil[]; dreams: string[]; draw: number;
}
const NAMES = ['Mihrdad', 'Narseh', 'Adurbad', 'Farrukh', 'Peroz', 'Mardan', 'Yazdin', 'Rashn', 'Dadmihr', 'Zurvandad', 'Gushnasp', 'Ohrmazd'];
const KIN = ['eldest son', 'second son', 'brother’s son', 'youngest son'];
export const HEIRS = 3;
export const FIRST_HARNESS = ['quilted', 'helm_persian'];
/** What the house can still afford, and what can be won on the road. */
export const ARMOUR_NAMES: Record<string, [string, string]> = {
  mail: ['Mail coat', 'Stops most cuts. Points can still burst the rings.'], cuirass: ['Lamellar cuirass', 'Laced iron plates over the chest and belly.'], shoulders: ['Lamellar shoulders', 'Cover the upper arms.'],
  vambraces: ['Splint vambraces', 'Iron bands to the wrist. Most men lose a hand first.'], greaves: ['Splint greaves', 'Iron bands from knee to ankle.'], aventail: ['Mail aventail', 'A curtain of rings around the neck.'],
};
const ALSO: Record<string, string[]> = { longcoat: ['cuirass', 'greaves'], neckmail: ['aventail'] };
export const WEAPON_NAMES: Record<string, string> = { shield: 'small shield', scutum: 'round shield', 'sasanian-sword': 'long sword', spathion: 'Roman sword', mace: 'iron mace', oxmace: 'ox-headed mace', axe: 'axe', spear: 'javelin', dagger: 'dagger', bow: 'horn bow' };

const rngOf = (r: Run, salt: number): Rng => makeRng(r.seed * 7919 + r.stop * 131 + r.gone.length * 17 + salt);
const pickFrom = <T>(a: readonly T[], g: Rng) => a[Math.floor(g() * a.length)];
function shuffle<T>(a: T[], g: Rng) { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(g() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }

function born(r: { seed: number; gone: Gone[] }, weapon: string): Hero {
  const n = r.gone.length, first = Math.floor(makeRng(r.seed)() * NAMES.length);
  return { name: NAMES[(first + n * 5) % NAMES.length], kin: KIN[Math.min(n, KIN.length - 1)], harness: [...FIRST_HARNESS], weapon, spare: weapon === 'spear' || weapon === 'bow' ? ['sasanian-sword'] : [], boons: {}, hurt: {}, blood: 1, heirloom: null };
}
export function newRun(seed: number, weapon: string, cycle = 0): Run {
  const r = { v: 1 as const, seed, cycle, stop: 0, gone: [] as Gone[], heirs: HEIRS - 1, grudge: null, sworn: null, killed: 0, stage: 'road' as const, spoils: [], dreams: [], draw: 0 };
  return { ...r, hero: born(r, weapon) };
}
/** Who can be met here. A man who killed one of the house turns up wherever the house goes next. */
export function meetings(r: Run): Meeting[] {
  const s = ROAD[r.stop], own = [...s.offers];
  if (r.grudge && r.stop < ROAD.length - 1) own.unshift({ id: 'g' + r.stop, title: r.grudge.name, place: own[0].place, men: [r.grudge.foe], says: `This? I had it from ${r.grudge.from}. He held it badly.`, grudge: true });
  return own;
}
export interface Opponent extends Foe { name: string; id: string }
/** The men of a meeting, named, armed, and as strong as the times require. */
export function opponents(r: Run, m: Meeting): Opponent[] {
  const g = rngOf(r, 3 + m.id.charCodeAt(1)), used = new Set<string>();
  return m.men.map((id) => {
    const f = FOES[id]; let name = m.grudge ? r.grudge!.name : pickFrom(f.names, g); for (let k = 0; used.has(name) && k < 9; k++) name = f.names[(f.names.indexOf(name) + 1) % f.names.length]; used.add(name);
    const up = r.cycle, bot: BotName = up > 0 && (f.bot === 'novice' || f.bot === 'soldier') ? 'swordsman' : up > 1 && f.bot === 'swordsman' ? 'master' : f.bot;
    return { ...f, id, name, bot, might: (f.might ?? 1) * (1 + 0.05 * up) * (m.grudge ? 1.04 : 1), weapon: m.grudge ? r.grudge!.weapon : f.weapon, spare: m.grudge ? [] : f.spare };
  });
}
/** Everything the hero's dreams add up to. */
export function gifts(r: Run): Partial<Gifts> {
  const g: Gifts = { wind: 1, breath: 1, clot: 1, skin: 1, coat: 1, edge: 1, crush: 1, poise: 1, grip: 1, cast: 1, quick: 1, dread: 1 + Math.min(0.3, 0.06 * r.killed), ward: 0 };
  for (const [id, n] of Object.entries(r.hero.boons)) if (n > 0) boon(id).give(g, n);
  if (r.hero.heirloom) { g.edge *= 1.12; g.crush *= 1.12; } return g;
}
/** What he walks in with: Arash's javelin goes in the hand and the rest hangs at the belt. */
export function arms(r: Run): { weapon: string; spare: string[] } {
  const h = r.hero; return h.boons.arash && h.weapon !== 'spear' ? { weapon: 'spear', spare: [h.weapon, ...h.spare] } : { weapon: h.weapon, spare: [...h.spare] };
}

// ------------------------------------------------------------------ after a fight
export interface Report { won: boolean; /** The last man begged. */ yielded: boolean; spared: boolean; how: string; by: number; wounds: Hurt; blood: number; /** Something of him was cut off for good. */ maimed: string | null }
/** Wounds knit between fights: half gone after a night, nearly all after a proper rest. */
const mend = (h: Hero, keep: number, blood: number) => { for (const [p, w] of Object.entries(h.hurt) as [PartName, number][]) { const v = Math.min(0.9, w) * keep; if (v < 0.04) delete h.hurt[p]; else h.hurt[p] = v; } h.blood = Math.min(1, h.blood + blood); };

export function won(r: Run, m: Meeting, foes: Opponent[], rep: Report) {
  const h = r.hero, g = rngOf(r, 50 + r.draw++), last = foes[Math.max(0, rep.by - 1)] ?? foes[0]; h.hurt = { ...rep.wounds }; h.blood = rep.blood;
  if (m.company) r.sworn = null;
  if (rep.yielded && rep.spared && last.id !== 'hazarmard') r.sworn = { foe: last.id, name: last.name }; else if (rep.yielded && !rep.spared) r.killed++;
  if (m.grudge && r.grudge) { h.weapon = r.grudge.weapon; h.heirloom = r.grudge.from; r.grudge = null; }
  if (r.stop >= ROAD.length - 1) { r.stage = 'crowned'; return; }
  if (rep.maimed) { pass(r, { how: `won, but lost ${rep.maimed}`, by: '', alive: true }); r.stop++; return; }
  // What there is to take.
  const out: Spoil[] = [], worn = new Set(h.harness), pool = new Set<string>();
  for (const f of foes) for (const p of KIT_PIECES[f.kit] ?? []) for (const q of ALSO[p] ?? [p]) if (ARMOUR_NAMES[q] && !worn.has(q)) pool.add(q);
  for (const p of shuffle([...pool], g).slice(0, 2)) out.push({ id: 'a:' + p, kind: 'armour', what: p, title: ARMOUR_NAMES[p][0], text: ARMOUR_NAMES[p][1] });
  const w = shuffle([...new Set(foes.flatMap((f) => [f.weapon, ...(f.spare ?? [])]))].filter((q) => q !== h.weapon && !h.spare.includes(q) && q !== 'dagger'), g)[0];
  if (w) out.push({ id: 'w:' + w, kind: 'weapon', what: w, title: `His ${WEAPON_NAMES[w]}`, text: h.heirloom ? `You would hang up ${h.heirloom}’s weapon.` : `In place of your ${WEAPON_NAMES[h.weapon]}, which goes to the belt.` });
  const sh = foes.map((f) => f.shield).find((q) => q && q !== h.shield); if (sh) out.push({ id: 's:' + sh, kind: 'shield', what: sh, title: `His ${WEAPON_NAMES[sh]}`, text: 'Covers your weapon-free side while you strike. Heavy blows and axes split it.' });
  const sore = Object.keys(h.hurt).length > 0 || h.blood < 0.95;
  out.push({ id: 'r', kind: 'rest', title: sore ? 'Stay and heal' : 'Stay a while', text: sore ? 'Leave the dead what they have. Your wounds close and your blood comes back.' : 'You take nothing. Someone will speak well of it.' });
  r.spoils = out; r.stage = 'spoils';
}
export function take(r: Run, id: string) {
  const s = r.spoils.find((q) => q.id === id), h = r.hero; if (!s) return;
  if (s.kind === 'armour') h.harness.push(s.what!);
  else if (s.kind === 'weapon') { const was = h.weapon; h.weapon = s.what!; h.heirloom = null; h.spare = [was, ...h.spare.filter((q) => q !== s.what && q !== was)].slice(0, 2); }
  else if (s.kind === 'shield') h.shield = s.what!;
  if (s.kind === 'rest') mend(h, 0.08, 1); else mend(h, 0.5, 0.45);
  const g = rngOf(r, 90 + r.draw++), open = BOONS.filter((b) => (h.boons[b.id] ?? 0) < b.max && !(b.dark && r.stop < 1));
  // Gifts already held come up a little more often, so a man can grow in one direction.
  const bag = open.flatMap((b) => (h.boons[b.id] ? [b.id, b.id] : [b.id])); r.dreams = [...new Set(shuffle(bag, g))].slice(0, 3); r.spoils = []; r.stage = 'dream';
}
export function dream(r: Run, id: string) { if (!r.dreams.includes(id)) return; r.hero.boons[id] = (r.hero.boons[id] ?? 0) + 1; r.dreams = []; r.stop++; r.stage = 'road'; }

/** The hero is out of it. Someone of the house comes next, if there is anyone. */
function pass(r: Run, end: { how: string; by: string; alive: boolean }) {
  r.gone.push({ name: r.hero.name, kin: r.hero.kin, stop: r.stop, ...end }); r.dreams = Object.keys(r.hero.boons).filter((b) => r.hero.boons[b] > 0); r.spoils = []; r.stage = r.heirs > 0 ? 'heir' : 'ended';
}
export function fell(r: Run, foes: Opponent[], rep: Report) {
  const by = foes[Math.max(0, rep.by - 1)] ?? foes[0]; pass(r, { how: rep.how, by: by.name, alive: false });
  // The killer keeps what he took.
  if (r.stage === 'heir' && by.id !== 'hazarmard') r.grudge = { foe: by.id, name: by.name, weapon: r.hero.weapon, from: r.hero.name };
}
/** The next of the house: takes up one gift of the one before, and a little of his harness. */
export function rise(r: Run, keep: string | null, weapon = 'sasanian-sword') {
  if (r.stage !== 'heir') return; const old = r.hero, last = r.gone[r.gone.length - 1], g = rngOf(r, 70 + r.draw++); r.heirs--; const h = (r.hero = born(r, last.alive ? old.weapon : weapon));
  if (last.alive) { h.spare = [...old.spare]; h.heirloom = old.heirloom; h.harness = [...old.harness]; } else { h.harness.push(...shuffle(old.harness.filter((p) => !FIRST_HARNESS.includes(p)), g).slice(0, 2)); r.stop = Math.max(0, r.stop - 1); }
  if (keep && old.boons[keep]) h.boons[keep] = last.alive ? old.boons[keep] : 1; r.dreams = []; r.stage = 'road';
}

/** Which armour each kind of man wears, for picking over afterwards. Kept in step with kits.ts by a test. */
export const KIT_PIECES: Record<string, string[]> = {
  levy: [], archer: ['quilted'], bully: ['vambraces'], daylamite: ['mail', 'greaves'], hephthalite: ['longcoat', 'vambraces', 'neckmail'], boukellarios: ['mail', 'cuirass', 'neckmail'],
  karin: ['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail'], mihran: ['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail'], guard: ['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail'], hazarmard: ['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail'],
};
export const save = (r: Run) => JSON.stringify(r);
export function load(s: string | null): Run | null { if (!s) return null; try { const r = JSON.parse(s) as Run; return r && r.v === 1 && r.hero && ROAD[r.stop] ? r : null; } catch { return null; } }
