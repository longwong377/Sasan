// The country, and those who are walking into it. While the house rides from one meeting to the next, armies move from town to town; a town that nobody relieves is lost, and what is lost is not there when it is wanted.
// The towns are real, and so are the sides. These armies, their captains and these days are made up.
import { makeRng, type Rng } from '../sim/rng';
import type { SquadPlan } from '../sim/battle';
import { KINDS } from '../sim/ranks';
import lands from './lands.json';
import type { Saga } from './saga';
import type { Scene, War } from './scenes';

export type Side = 'rebel' | 'roman' | 'turk' | 'arab';
export interface Army { id: number; side: Side; captain: string; /** How many. */ n: number; /** Where it is, or where it is going. */ at: string; /** Steps until it is there; at 0 it sits before the walls. */ off: number; /** Led by a man who has killed one of the house. */ foe?: boolean; /** He has left the walls to look for you: steps until he finds your valley instead. */ hunts?: number }
export interface Front { /** How long each town can still hold out. A town that is not here has fallen. */ towns: Record<string, number>; armies: Army[]; /** Those still to come, by the step on which they cross the border. */ due: number[]; step: number; next: number; news: string[]; /** Beaten in the field. */ beaten: number; /** How many of those the other generals have heard about. */ heard?: number }
const Q = (team: 0 | 1, kind: string, n: number, x: number, z: number, more: Partial<SquadPlan> = {}): SquadPlan => ({ team, kind, n, x, z, ...more });
/** Whose men a man would be found among. */
export const sideOf = (foe: string): Side => (['arab', 'mubariz', 'rider', 'amir'].includes(foe) ? 'arab' : ['roman', 'scholarios', 'bucellarius', 'emperor'].includes(foe) ? 'roman' : ['turk', 'hephthalite', 'tarkhan'].includes(foe) ? 'turk' : 'rebel');
const from = <T,>(a: readonly T[], g: Rng): T => a[Math.floor(g() * a.length)];
/** How long a town with nobody near it holds out. */
const WALLS: Record<string, number> = { Ctesiphon: 5, Istakhr: 4, Shushtar: 4, Nisibis: 4, Hamadan: 3, Merv: 4 };
const FOREIGN = new Set(['Dara', 'Edessa', 'Antioch', 'Jerusalem', 'Dvin', 'Damascus']);
export const townsOf = (act: number): [string, number, number][] => (lands[Math.min(3, act)].towns as [string, number, number][]).filter(([n]) => !FOREIGN.has(n));
/** Where each side comes in, part by part. */
const GATES: Record<number, [Side, string[]][]> = {
  0: [['rebel', ['Rayy', 'Ganzak', 'Hamadan']], ['turk', ['Rayy', 'Kerman']]], 1: [['roman', ['Nisibis', 'Nineveh', 'Ganzak']]], 2: [['rebel', ['Ctesiphon', 'Rayy', 'Istakhr']], ['turk', ['Rayy', 'Isfahan']], ['roman', ['Nineveh']]],
  3: [['arab', ['Hira', 'Hira', 'Jalula', 'Gor']]], 4: [['arab', ['Hira', 'Gor']], ['turk', ['Merv', 'Nishapur']]],
};
/** Invented, all of them: nobody here bears the name of a commander of those wars. */
const CAPTAINS: Record<Side, string[]> = { rebel: ['Zadesprat', 'Mihr-Adur', 'Shahran the Lame', 'Bozorg of Rayy', 'Yalan', 'Varaz-Mihr'], roman: ['Theodore the Thracian', 'Markianos', 'Leontios of Side', 'George of the Taurus', 'Anastasios the younger', 'Paulos of Melitene'], turk: ['Bagha Tarkhan', 'Chorpan', 'Inal', 'Arslan the Grey', 'Kul-chor', 'Alp Boyla'], arab: ['Ghurab', 'Kulayb of the wells', 'Mutlaq', 'Musafir', 'Sakhr the tall', 'Layth of the salt road'] };
const PEOPLE: Record<Side, string> = { rebel: 'rebels', roman: 'Romans', turk: 'Turks', arab: 'men of the desert' };
const PLACES: Record<string, Scene['place'][]> = { Ctesiphon: ['plain', 'shore'], Nineveh: ['plain', 'bridge'], Hira: ['desert'], Jalula: ['desert', 'passage'], Shushtar: ['shore', 'bridge'], Hamadan: ['valley', 'passage'], Nihavand: ['passage', 'valley'], Rayy: ['valley', 'plain'], Ganzak: ['valley', 'passage'], Istakhr: ['valley', 'plain'], Gor: ['valley', 'plain'], Isfahan: ['town', 'plain'], Kerman: ['desert'], Nisibis: ['dara', 'plain'], Merv: ['plain', 'town'], Nishapur: ['valley'] };
const where = (act: number, t: string) => townsOf(act).find((q) => q[0] === t) ?? townsOf(act)[0];
/** The nearest town that still stands, for somebody who has just taken the last one. */
function onwards(f: Front, act: number, t: string, not: string[]): string | null { const [, x, y] = where(act, t), l = townsOf(act).filter(([n]) => f.towns[n] > 0 && n !== t).sort((a, b) => (not.includes(a[0]) ? 1 : 0) - (not.includes(b[0]) ? 1 : 0) || Math.hypot((a[1] - x) * 1.5, a[2] - y) - Math.hypot((b[1] - x) * 1.5, b[2] - y)); return l[0]?.[0] ?? null; }

/** A new part of the story: what was lost is still lost, and others have heard about it. */
export function muster(s: Saga) {
  const g = makeRng(s.seed * 13 + s.act * 101 + 5), was = s.front, gone = new Set(was ? townsOf(s.act).map(([n]) => n).filter((n) => was.towns[n] === undefined && was.step >= 0 && was.known?.includes(n)) : []), towns: Record<string, number> = {};
  for (const [n] of townsOf(s.act)) if (!gone.has(n)) towns[n] = WALLS[n] ?? 2; const rows = 6 + Math.min(2, s.act), many = 2 + (s.act > 0 ? 1 : 0) + (s.act >= 3 ? 1 : 0) + (s.cycle > 1 ? 1 : 0);
  s.front = { towns, armies: [], due: Array.from({ length: many }, (_, i) => 1 + Math.floor(((i + g() * 0.6) * rows) / many)), step: 0, next: 1, news: [], beaten: was?.beaten ?? 0, heard: was?.beaten ?? 0, known: townsOf(s.act).map(([n]) => n) };
}
export interface Front { /** Every town there was when this part began. */ known?: string[] }
export const lostTowns = (s: Saga): string[] => (s.front?.known ?? []).filter((n) => s.front!.towns[n] === undefined);
export const heldTowns = (s: Saga): number => Object.keys(s.front?.towns ?? {}).length;
/** One step on the road is a season for everybody else. */
export function march(s: Saga) {
  const f = s.front; if (!f) return; f.step++; f.news = []; const g = makeRng(s.seed * 17 + s.act * 211 + f.step * 7), cap = (t: string) => t[0].toUpperCase() + t.slice(1);
  const r = s.rivals[0], mine = r && r.why === 'killer' ? sideOf(r.foe) : null;
  /* Somebody else has to lead the men of a man who has met you on another road. */ for (const a of f.armies) if (a.foe && a.captain !== r?.name) { a.foe = false; a.captain = from(CAPTAINS[a.side].filter((n) => !f.armies.some((b) => b.captain === n)), g); }
  /* They hear what became of the last one who stood in front of you, and one of them comes to see for himself. */
  if (f.beaten > (f.heard ?? 0)) { f.heard = f.beaten; const l = f.armies.filter((a) => !a.off && !a.hunts); if (l.length && g() < 0.65) { const a = l.sort((p, q) => q.n - p.n)[0]; a.hunts = 3; f.news.push(`${a.captain} has left the walls of ${a.at}. He is looking for you.`); } }
  while (f.due.length && f.due[0] <= f.step) { f.due.shift(); const [side, ways] = from(GATES[s.act] ?? GATES[3], g), open = ways.filter((w) => f.towns[w] && !f.armies.some((a) => a.at === w)), at = open.length ? from(open, g) : onwards(f, s.act, ways[0], f.armies.map((a) => a.at)); if (!at) break; const used = f.armies.map((a) => a.captain), names = CAPTAINS[side].filter((n) => !used.includes(n)); const a: Army = { id: f.next++, side, captain: from(names.length ? names : CAPTAINS[side], g), n: 30 + 4 * s.act + Math.floor(g() * 10), at, off: 2 }; if (mine === side && !f.armies.some((b) => b.foe) && g() < 0.6) { a.captain = r!.name; a.foe = true; a.n += 3; } f.armies.push(a); f.news.push(`${cap(PEOPLE[side])} under ${a.captain} are on the road to ${at}.`); }
  for (const a of f.armies) {
    if (a.hunts) { if (--a.hunts) continue; delete a.hunts; const took = Math.round(s.silver * 0.25), men = Math.min(3, s.men.spearman ?? 0); s.silver -= took; if (men) { s.men.spearman -= men; if (!s.men.spearman) delete s.men.spearman; } a.n = Math.max(18, a.n - 3); f.news.push(`${a.captain} did not find you, and found your valley. ${took ? `${took} silver is gone` : 'There was no silver to take'}${men ? `, and ${men} of your men` : ''}. He has gone back to ${a.at}.`); continue; }
    if (a.off > 0) { a.off--; if (!a.off) f.news.push(f.towns[a.at] ? `${a.captain} is before the walls of ${a.at}.` : `${a.captain} is at ${a.at}.`); continue; }
    if (f.towns[a.at] === undefined) { const to = onwards(f, s.act, a.at, f.armies.map((b) => b.at)); if (to) { a.at = to; a.off = 2; f.news.push(`${a.captain} is moving on ${to}.`); } continue; }
    f.towns[a.at]--; a.n = Math.max(18, a.n - 2); if (f.towns[a.at] <= 0) { delete f.towns[a.at]; f.news.push(`${a.at} has fallen to ${a.captain}.`); }
  }
}
export const FARM = 30, SENT = 6;
/** What it costs to feed your people on a march across country. */
export const FEED = (s: Saga): number => Math.min(s.silver, 10 + Object.values(s.men).reduce((a, n) => a + n, 0));
/** Send somebody, or something, to a town that is waiting. */
export function relieve(s: Saga, town: string, how: 'men' | 'silver'): boolean {
  const f = s.front; if (!f || !f.towns[town] || f.towns[town] > 7) return false; if (how === 'men') { if ((s.men.spearman ?? 0) < SENT) return false; s.men.spearman -= SENT; if (!s.men.spearman) delete s.men.spearman; f.towns[town] += 3; } else { if (s.silver < FARM) return false; s.silver -= FARM; f.towns[town] += 3; } return true;
}
/** What the country sends to a new part of the story. */
export const taxes = (s: Saga): number => 5 * heldTowns(s);
export const armyOf = (s: Saga, id: string | null | undefined): Army | undefined => (id?.startsWith('field:') ? s.front?.armies.find((a) => a.id === +id.slice(6)) : undefined);
/** It has been met in the field. */
export function broken(s: Saga, id: string) { const f = s.front, a = armyOf(s, id); if (!f || !a) return; f.armies = f.armies.filter((q) => q !== a); f.beaten++; if (f.towns[a.at] !== undefined) f.towns[a.at] = Math.max(f.towns[a.at], WALLS[a.at] ?? 2); else if (f.known?.includes(a.at)) { f.towns[a.at] = 1; f.news = [`${a.at} has opened its gates to you.`]; } }
/** He went against them, and it did not go well. It did not go well for them either. */
export function bled(s: Saga, id: string, felled: number) { const a = armyOf(s, id); if (a) a.n = Math.max(16, a.n - Math.max(4, Math.round(felled * 0.6))); }

// ------------------------------------------------------------------ a day in the field
const FOOT: Record<Side, string> = { rebel: 'rebel', roman: 'roman', turk: 'turk', arab: 'arab' }, SWORD: Record<Side, string> = { rebel: 'guard', roman: 'romansword', turk: 'rebel', arab: 'arabsword' }, HORSE: Record<Side, string> = { rebel: 'rebelrider', roman: 'bucellarius', turk: 'turk', arab: 'arabrider' }, KIT: Record<Side, [string, string, string | undefined]> = { rebel: ['karin', 'mace', 'shield'], roman: ['boukellarios', 'spathion', 'scutum'], turk: ['hephthalite', 'sasanian-sword', undefined], arab: ['mubariz', 'spathion', 'shield'] };
type Shape = 'walls' | 'meeting' | 'camp' | 'through' | 'rear' | 'captain';
const TITLES: Record<Shape, string> = { walls: 'Before the walls of %', meeting: 'The road to %', camp: 'The camp outside %', through: 'The way into %', rear: 'Behind the column', captain: 'A word with %c' };
const OPEN: Record<Shape, string[]> = {
  walls: ['They have ladders. %c has had them made from the roof beams of the houses outside the wall, and the people who lived in those houses are on the wall, watching.', 'There are people standing on the wall at %. Some of them are holding kitchen knives. When they see your banner a noise goes up that you will remember.', '% has eaten its horses. You can tell because the gate opens on foot, forty men with spears that are too long for them, and they form up beside you without being asked.'],
  meeting: ['You come over the rise, and so do they. For a moment both sides are simply surprised, and somebody over there laughs.', '%c has been told that there is nobody in front of him. One can see them all sitting on the ground, eating. Then one of them stands up and points.', 'Neither of you had wanted it to be here. It is a bad piece of ground for everybody. That seems to settle it.'],
  camp: ['There are fires, and a smell of onions. %c has put his tents too far apart. It is the kind of thing that one does when one has been winning.', 'Their sentries are looking at %. It does not seem to have struck any of them that there might be something to look at in the other direction.', 'It is the hour when everyone is looking for his boots.'],
  through: ['%c has shut the road. There are a thousand people behind his line with a wall round them and nine days’ flour, and you have brought the flour.', 'There is one way into %, and it has men standing in it. The carts are behind you. The drivers have been paid as far as here.', 'They light a lamp on the gate at % every evening, to show that they are still there. Last night it was a very small one.'],
  rear: ['An army is a long thing. The front of this one is already half way to %, and singing. The end of it is here, with the carts, and it is not singing at all.', '%c rides at the front. His baggage, his pay chest and his second-best tent are at the back, and so, since this morning, are you.', 'You let them go by for the whole of an hour. You count carts. Then there is a gap.'],
  captain: ['%c has sent a present of melons to the people of %, with a list of the houses that he will burn. He can be seen from here. He has a chair.', 'They would go home if it were not for him. You have it from three of them, one after the other, and you did not even have to ask the third one.', '%c fought before you were born, and has not lost yet. His men will tell you so for nothing. Take him out of the middle of them, and see what they say then.'],
};
const TWIST: Partial<Record<Scene['sky'] & string, string>> = { storm: 'It has rained since the middle of the night.', mist: 'You hear them long before there is anything to be seen.', dust: 'The wind has got up, and there is a good deal of the desert in it.', dusk: 'There is about an hour of light left.', night: 'There is no moon.' };
const AFTER = ['The gate of % stays shut for some time afterwards. Then it opens a little, and a child looks out, and is pulled back in, and then it opens the whole way.', 'They bring you out what they have, which is a cheese. It has been kept for an occasion. It is cut into two hundred pieces, by somebody with a very good eye.', 'You find his papers. There is a list in them of the towns that he meant to take, in a neat hand, and beside % he had written: easy.', 'Those who ran are still running. You can see the dust of it from the wall. The people of % have come up to look, and have brought cushions.', 'You dig all that day and part of the next. The people of % dig with you. Nobody tells them which ones to bury first, and they do not ask.', '% rings whatever it has got to ring. Mostly it is pans.', 'By evening somebody has already made a song about it. You are taller in it. %c is as well.', 'A clerk comes out and asks you to sign for the town, since you are the first person of any rank that he has seen since the spring. You sign.'];

export function fieldScene(s: Saga, id: string): Scene {
  const a = armyOf(s, id) ?? { id: 0, side: 'arab' as Side, captain: 'Musafir', n: 30, at: 'Hira', off: 0 }, g = makeRng(s.seed * 23 + a.id * 331 + s.act * 17), place = from(PLACES[a.at] ?? ['plain'], g), narrow = place === 'passage' || place === 'bridge' || place === 'town', fallen = s.front?.towns[a.at] === undefined;
  const shapes: Shape[] = a.off > 0 ? (narrow ? ['meeting', 'rear'] : ['meeting', 'rear', 'captain']) : narrow ? ['walls', 'through', 'captain'] : ['walls', 'camp', 'through', 'captain'], drawn = from(shapes, g), shape: Shape = a.foe ? 'captain' : drawn, sky = from<Scene['sky']>(place === 'desert' ? ['dust', 'dusk', undefined, 'night'] : place === 'town' ? ['night', 'dusk'] : [undefined, 'storm', 'mist', 'dusk', undefined], g);
  const put = (t: string) => t.replaceAll('%c', a.captain).replaceAll('%', a.at), title = put(TITLES[shape]), text = `${put(from(OPEN[shape], g))}${sky && TWIST[sky] ? ` ${TWIST[sky]}` : ''}${fallen ? ` ${a.at} is theirs now, and they have hung washing on the wall.` : ''}`;
  return { id, acts: [], row: 'battle', title, place, sky, text, pay: 25 + a.n, fame: 6 + (shape === 'captain' ? 2 : 0), after: put(from(AFTER, g)), war: () => fieldWar(s, a, shape, narrow) };
}
/** So many of them for so many of you: a fresh army is a little more than a match for a town and whoever came with you, a tired one a little less. */
function even(w: War, n: number): War {
  const v = [0, 0]; for (const q of w.squads) v[q.team] += q.n * KINDS[q.kind].hp * (0.5 + KINDS[q.kind].skill) * (q.chief ? 1.6 : 1); const k = ((0.72 + 0.011 * n) * v[0]) / v[1]; for (const q of w.squads) if (q.team === 1) q.n = Math.max(q.chief ? 5 : 3, Math.round(q.n * k)); return w;
}
const fieldWar = (s: Saga, a: Army, shape: Shape, narrow: boolean): War => even(lay(s, a, shape, narrow), a.n);
function lay(s: Saga, a: Army, shape: Shape, narrow: boolean): War {
  const n = a.n, w = narrow ? { wide: 6 } : {}, k = a.side, [kit, plain, shield] = KIT[k], weapon = a.foe ? s.rivals[0]?.weapon ?? plain : plain, chief = { name: a.captain, kit, weapon, shield: weapon === 'spear' || weapon === 'bow' ? undefined : shield, bot: 'swordsman' as const, might: 1.04 + 0.015 * s.act, gifts: { skin: 1.35, poise: 1.3 } }, near = narrow ? 9 : undefined;
  const hold = s.front?.towns[a.at] ?? 0, big = narrow ? 0.62 : 1, m = (q: number) => Math.max(4, Math.round(n * q * big)), turks = k === 'turk', foot = turks ? 'rebel' : FOOT[k], town = narrow ? 7 + hold : 12 + 2 * hold;
  const z0 = narrow ? 12 : 18, own = [Q(0, 'spearman', town, 0, z0 + 3, w), ...(narrow ? [Q(0, 'guard', 5, 0, z0 + 7, w)] : [Q(0, 'bowman', 8, 0, z0 + 12), Q(0, 'savar', 6, 22, z0 + 6)])], zf = narrow ? -9 : -12, zb = narrow ? -17 : -22;
  const horse = (q: number, more: Partial<SquadPlan>) => (narrow ? Q(1, SWORD[k], m(q), 0, zb, { ...w, ...more }) : Q(1, HORSE[k], m(q * 0.75), 22, zb, more)), base = { from: { x: 0, z: z0, ...(narrow ? { wide: 5 } : {}) }, near };
  switch (shape) {
    case 'walls': return { ...base, goal: { kind: 'hold', secs: 40 }, then: [{ goal: { kind: 'break' }, say: 'The gate is open! The whole town is coming out. Forward' }], squads: [...own, Q(1, foot, m(0.5), 0, zf, w), horse(0.25, { enter: 22 }), Q(1, SWORD[k], m(0.2), narrow ? 0 : -14, zb, { ...w, step: 1 }), Q(0, 'spearman', 8, narrow ? 0 : -18, z0 + 5, { ...w, step: 1 } as Partial<SquadPlan>)] };
    case 'meeting': return { ...base, goal: { kind: 'break' }, squads: [...own, Q(1, foot, m(0.55), 0, zf, w), Q(1, SWORD[k], m(0.2), narrow ? 0 : -14, zb, { ...w, enter: narrow ? 14 : 8 }), horse(0.25, { enter: 24 })] };
    case 'camp': return { ...base, goal: { kind: 'reach', z: -4 }, then: [{ goal: { kind: 'break' }, say: 'They have found their boots. Finish it before they find their captain' }], squads: [...own, Q(1, foot, m(0.45), 0, zf + 3, { order: 'hold' }), Q(1, SWORD[k], m(0.25), 14, zb, { step: 1 }), horse(0.25, { step: 1 })] };
    case 'through': return { ...base, goal: { kind: 'reach', z: narrow ? -11 : -8 }, then: [{ goal: { kind: 'hold', secs: 35 }, say: 'You are through! Now keep it open until the carts are in' }], squads: [...own, Q(1, foot, m(0.5), 0, zf + 2, w), Q(1, SWORD[k], m(0.22), 0, zb, { ...w, step: 1 }), horse(0.24, { step: 1 })] };
    case 'rear': return { ...base, goal: { kind: 'break' }, then: [{ goal: { kind: 'hold', secs: 40 }, say: 'They have heard it at the front. They are coming back! Hold the carts' }], squads: [...own, Q(1, foot, m(0.4), 0, zf, w), Q(1, SWORD[k], m(0.22), narrow ? 0 : 14, zb, { ...w, step: 1 }), horse(0.3, { step: 1 })] };
    default: return { ...base, goal: { kind: 'chief' }, squads: [...own, Q(1, foot, m(0.5), 0, zf, w), Q(1, SWORD[k], m(0.25), 0, zb + 4, { ...w, chief }), horse(0.24, { enter: 22 })] };
  }
}
export const LOOKS: Record<Side, string> = { rebel: 'Rebels', roman: 'Romans', turk: 'Turks', arab: 'Men of the desert' };
/** In words, how long a town has. */
export const urgent = (s: Saga, a: Army): string => { if (a.hunts) return a.hunts > 1 ? 'looking for you, and not far off' : 'a day from your valley'; const h = s.front?.towns[a.at]; return h === undefined ? `holds ${a.at}` : a.off ? `on the road to ${a.at}` : h === 1 ? `before ${a.at}, which cannot hold much longer` : `before ${a.at}, which can hold for ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][Math.min(8, h)]} more steps of your road`; };
