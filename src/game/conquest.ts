// The other half of a war: going there. A foreign city is marched on, its wall is fought for and then its streets, and afterwards somebody has to say what is to become of it.
// That Persia took Dara, Antioch, Damascus and Jerusalem in this war is history, and so is what was done in some of them. How it goes here, and everybody in it, is made up. Constantinople was never taken: that is the player's own doing.
import type { SquadPlan } from '../sim/battle';
import { makeRng } from '../sim/rng';
import type { Saga } from './saga';
import type { Scene, War } from './scenes';

export type Fate = 'spared' | 'ransom' | 'sacked';
export interface Held { fate: Fate; /** How long it stays quiet with nobody sent there. */ hold: number; /** Who took it. */ by: string }
export interface Siege { city: string; /** The outworks, the wall, the streets. */ n: number }
interface City { name: string; n: number; tax: number; place: Scene['place']; wall: string; street: string }
export const CITIES: City[] = [
  { name: 'Dara', n: 30, tax: 5, place: 'dara', wall: 'The Romans built Dara to look at Persia, and it has been looking for a hundred years. There is a mound of earth going up against the wall. It is as high as the third row of windows. Somebody has hung a washing line between it and the tower, and nobody will say which side did it.', street: 'You are over. It is all stairs in here, and cisterns, and people who were told that this could not happen. The captain of the garrison is in the square by the granary, putting on his other boot.' },
  { name: 'Dvin', n: 30, tax: 5, place: 'valley', wall: 'Dvin has changed hands so often that the gate has two kinds of hinge. The men in front of it are Romans, and cold. They have been told that they are defending Armenia, and have asked some Armenians about it, and were not encouraged.', street: 'The market is where they have decided to stand. They have turned over the cheese stalls. It is good cheese.' },
  { name: 'Edessa', n: 33, tax: 6, place: 'plain', wall: 'There is a letter over the gate of Edessa which says that no enemy will ever come in by it. It is supposed to be from Jesus. Your engineers have read it with respect, and are going in by the drain.', street: 'You come up in a fish pond. The fish are holy, someone shouts, mind the fish. There are a great many soldiers standing round the edge of it, and they are minding the fish as well.' },
  { name: 'Antioch', n: 36, tax: 8, place: 'valley', wall: 'Antioch goes up one side of a mountain and down the other, and the wall goes with it. It has been burnt, and drowned, and shaken down twice, and it still has street lamps. They have lit them tonight. It is very beautiful, and it helps the archers.', street: 'Four miles of columns, with shops behind them. Every door is shut. A parrot is saying the same thing over and over in Greek, and one of your men, who has Greek, will not tell you what it is.' },
  { name: 'Damascus', n: 36, tax: 8, place: 'garden', wall: 'There are orchards right up to the walls of Damascus, and there are Romans in the orchards. The apricots are ripe. Several men have been wounded today with their mouths full.', street: 'They opened one gate to talk and did not manage to shut it again. The street that is called Straight is not. The captain is at the bend.' },
  { name: 'Jerusalem', n: 38, tax: 7, place: 'desert', wall: 'Nobody who is here wanted to be. The Romans on the wall are singing. Your own Christians are at the back, and have asked whether they might look after the horses. It is twenty days since you sent somebody up with terms, and somebody else threw him down.', street: 'The wall came down at the north corner at about breakfast time. You have been in many towns on a morning like this one, and you know what it is like. It has never been this quiet before. Then it is not quiet.' },
];
export const ROME = 'Constantinople';
const LAST: City[] = [{ name: ROME, n: 40, tax: 30, place: 'strait', wall: '', street: '' }];
const STAGES = [
  'You have done what the King’s generals could not: you have found some boats. They belong to smugglers, and smell of it. It is a mile across, at night, with no lamps. Halfway over, a man asks what happens if they turn us back at the beach, and the smuggler says, very kindly, that he has already been paid.',
  'This wall has stood for two hundred years. The Goths looked at it and went away. Attila looked at it and went away. There are three walls, in fact, with a ditch in front, and they have shut the gates in all of them but one. Your boat people have a cousin who sells onions there. He has gone for a walk, and left it on the latch.',
  'So this is what it looks like from inside. There is a street as wide as a river, and a gold man on a pillar. The guard of the palace has come out in white cloaks, in step, because nobody has ever told them how one does this. Behind them somebody is running from church to church, ringing all the bells.',
];
export const cityOf = (n: string) => [...CITIES, ...LAST].find((c) => c.name === n);
export const held = (s: Saga): string[] => Object.keys(s.abroad ?? {});
export const roman = (s: Saga) => !!s.abroad?.[ROME];
export const tribute = (s: Saga): number => Object.entries(s.abroad ?? {}).reduce((a, [n, h]) => a + Math.round((cityOf(n)?.tax ?? 0) * (h.fate === 'spared' ? 1.5 : h.fate === 'ransom' ? 1 : 0.3)), 0);
/** What it costs to march there: bread, ladders, and for the last of them boats. */
export const MARCH = (s: Saga, city: string): number => (city === ROME ? 160 : 25) + Object.values(s.men).reduce((a, n) => a + n, 0);
/** Which cities can be marched on, and what stands in the way. */
export function within(s: Saga): { city: string; cost: number; bar: string }[] {
  if (s.act !== 1 || s.oath === 'rebel') return []; const has = held(s), open = CITIES.filter((c) => !has.includes(c.name) && (c.name === 'Dara' || c.name === 'Dvin' || (c.name === 'Edessa' ? has.length > 0 : c.name === 'Antioch' ? has.length > 1 : has.includes('Antioch')))).map((c) => c.name), l = has.length >= 4 && !roman(s) ? [...open, ROME] : open;
  return l.map((city) => { const cost = MARCH(s, city); return { city, cost, bar: s.silver < cost ? 'Not enough silver' : city === ROME && rankOf(s) < 4 ? `They follow a ${TITLES[4][0]} there, or better` : '' }; });
}
const Q = (team: 0 | 1, kind: string, n: number, x: number, z: number, more: Partial<SquadPlan> = {}): SquadPlan => ({ team, kind, n, x, z, ...more });
export const steps = (city: string) => (city === ROME ? 3 : 2);
/** A city that has heard what became of the last one shuts its gate and means it. */
export const stubborn = (s: Saga) => 1 + 0.12 * Object.values(s.abroad ?? {}).filter((h) => h.fate === 'sacked').length - 0.05 * Object.values(s.abroad ?? {}).filter((h) => h.fate === 'spared').length;
const CAPTAIN = ['Valentinos', 'Kosmas of Emesa', 'Philaretos', 'Bonakis', 'Ioannes the Isaurian', 'Tiberios', 'The count of the white cloaks'];
function storm(s: Saga, S: Siege): War {
  const c = cityOf(S.city)!, k = (S.city === ROME ? [1.8, 1.25, 1.7][S.n] : S.n ? 1.6 : 1.4) * stubborn(s) * (1 + 0.04 * Math.min(4, held(s).length)), m = (q: number) => Math.max(4, Math.round(c.n * q * k)), last = S.n === steps(S.city) - 1, big = S.city === ROME, name = CAPTAIN[big ? 6 : CITIES.indexOf(c)], chief = { name, kit: 'boukellarios', weapon: 'spathion', shield: 'scutum', bot: 'swordsman' as const, might: big ? 1.12 : 1.06, gifts: { skin: 1.35, poise: 1.3 } };
  if (last) return { from: { x: 0, z: 13, wide: 5 }, near: 9, goal: { kind: 'take', at: [[0, 2], [0, -12]] }, then: [{ goal: { kind: 'chief' }, say: `${name} is coming out himself. That is the end of it, one way or the other` }], squads: [Q(0, 'spearman', 13, 0, 16, { wide: 6 }), Q(0, 'guard', 6, 0, 20, { wide: 6 }), Q(1, 'roman', m(0.3), 0, 0, { wide: 6, order: 'hold', wait: 10 }), Q(1, 'romansword', m(0.18), 0, -14, { wide: 6, order: 'hold', wait: 30 }), Q(1, 'romansword', m(0.15), 0, -19, { wide: 6, step: 1, chief })] };
  if (big && S.n === 0) return { near: 9, from: { x: 0, z: 17 }, goal: { kind: 'reach', z: -2 }, engines: [{ team: 1, x: -17, z: -56, every: 11, wait: 8 }, { team: 1, x: 19, z: -58, every: 13, wait: 15 }], then: [{ goal: { kind: 'break' }, say: 'You are on the sand! Push them off it before the next boats come in' }], squads: [Q(0, 'spearman', 20, 0, 20), Q(0, 'daylamite', 9, -12, 20), Q(0, 'bowman', 10, 0, 28), Q(1, 'roman', m(0.4), 0, -12, { order: 'hold' }), Q(1, 'romansword', m(0.2), 14, -20, { enter: 18 })] };
  const breach: War = { from: { x: 0, z: 17 }, goal: { kind: 'burn', at: [[-14, -8], [13, -10]] }, then: [{ goal: { kind: 'hold', secs: 35 }, say: 'Their engines are burning! They are coming out to save them. Hold here while the ladders go up' }, { goal: { kind: 'reach', z: -20 }, say: 'The ladders are up! Now, over the wall' }], squads: [Q(0, 'spearman', 20, 0, 21), Q(0, 'daylamite', 8, 14, 20), Q(0, 'bowman', 10, 0, 30), Q(1, 'roman', m(0.45), 0, -11, { order: 'hold', wait: 26 }), Q(1, 'romansword', m(0.2), -14, -18, { step: 1 }), Q(1, 'bucellarius', m(0.13), 22, -20, { enter: 26 })] };
  if (big) breach.beasts = [{ team: 0, x: 9, z: 15 }]; if (c.place === 'garden') return { ...breach, near: 7, from: { x: 0, z: 6, wide: 5 }, goal: { kind: 'break' }, then: [], squads: [Q(0, 'spearman', 7, 0, 7, { wide: 6 }), Q(1, 'roman', m(0.22), 0, -5, { wide: 6 }), Q(1, 'romansword', m(0.14), 0, -7, { wide: 6, enter: 14 })] }; return breach;
}
export function stormScene(s: Saga): Scene {
  const S = s.siege!, c = cityOf(S.city)!, big = S.city === ROME, last = S.n === steps(S.city) - 1;
  return { id: 'storm', acts: [], row: 'battle', title: big ? ['Across the water', 'The wall of Theodosius', 'The city'][S.n] : last ? `In the streets of ${S.city}` : `The wall of ${S.city}`, place: last ? 'town' : big ? (S.n ? 'dara' : 'strait') : c.place, sky: last ? undefined : big ? (S.n ? 'dusk' : 'night') : undefined, text: big ? STAGES[S.n] : last ? c.street : c.wall, pay: 0, fame: big ? [10, 14, 40][S.n] : last ? 12 : 6, war: () => storm(s, S),
    after: big ? 'It is over by the evening. Nobody has ever done this. You sit on the steps of the great church, because your legs have stopped, and an old woman comes out and asks whether you are the new one. The new what? you say. She shrugs. There is always a new one. She has brought you some soup.' : 'It is over by the evening. The keys are brought to you on a cushion. There are eleven of them, and the man who brings them does not know which is for what. Everybody is looking at you, outside and inside. They would like to know what is to become of them.' };
}
export function advance(s: Saga): boolean { const S = s.siege!; if (S.n < steps(S.city) - 1) { S.n++; return true; } return false; }

/** What is to become of it. Nobody but him can say. */
export const FATES: Record<Fate, { title: string; text: (c: string) => string }> = {
  spared: { title: 'Nobody is to touch anything', text: (c) => `You put your own guards on the bakers and the churches, and hang two of your men, whom you liked. ${c} pays its taxes, a little stiffly, and stays quiet longest. The next town will have heard.` },
  ransom: { title: 'Let them buy it back', text: (c) => `So much for each door, and so much for the bishop. It takes four days to weigh. ${c} hates you in the ordinary way, as one does a landlord.` },
  sacked: { title: 'Three days', text: (c) => `It is what the men were promised, and it is the most silver you will ever see. You can stop it being said that you gave the order, but not that you were there. ${c} will pay almost nothing for years, and rise when it can, and every other gate will be shut in your face and mean it.` },
};
export const spoilsOf = (city: string, f: Fate) => { const n = cityOf(city)!.n * (city === ROME ? 4 : 1); return f === 'sacked' ? n * 6 : f === 'ransom' ? n * 3 : Math.round(n * 0.8); };
export function decide(s: Saga, f: Fate): string {
  const S = s.siege!, city = S.city, got = spoilsOf(city, f); s.silver += got; (s.abroad ??= {})[city] = { fate: f, hold: f === 'spared' ? 9 : f === 'ransom' ? 6 : 3, by: s.hero.name }; s.siege = null; const f2 = s.front; if (f2) (f2.ties ??= {}).roman = Math.max(-4, Math.min(4, (f2.ties.roman ?? 0) + (f === 'spared' ? 1 : f === 'sacked' ? -2 : 0)));
  if (f === 'spared') s.fame += 8; if (f === 'sacked') { s.dread += 3; if (s.vow === 'mercy') { s.vow = null; s.flags.push('vow:broken'); } s.flags.push('sacked:' + city); } if (city === ROME) { s.flags.push('rome'); /* there is nobody left to send them, or to pay them */ if (f2) f2.armies = f2.armies.filter((a) => a.side !== 'roman'); }
  return `${got} silver. ` + (f === 'spared' ? `On the second morning a shop opens in ${city}, and then the one next to it, so as not to be left out.` : f === 'ransom' ? `The last of ${city}’s silver is spoons. Somebody has scratched a name on one of them, to know it again.` : `On the third day it stops, mostly because there is nothing left to do. You walk through ${city} with your hand on the wall. There is a shoe on a step, a small one, put down neatly, as if someone were coming back for it. Your men are very cheerful, and do not look at one another.`);
}
/** One step on the road: a city nobody looks after remembers who it was. */
export function hold(s: Saga): string[] {
  const out: string[] = [], g = makeRng(s.seed * 37 + s.act * 53 + (s.front?.step ?? 0) * 11); for (const [n, h] of Object.entries(s.abroad ?? {})) { if (g() < (h.fate === 'spared' ? 0.45 : h.fate === 'ransom' ? 0.7 : 1)) h.hold--; if (h.hold <= 0) { delete s.abroad![n]; out.push(h.fate === 'sacked' ? `${n} has risen. Nobody whom you left there has come back.` : `${n} has opened its gate to the Romans, and sent your governor home on a mule.`); } else if (h.hold === 2) out.push(`They are singing in the streets of ${n}, and stop when your governor goes by.`); } return out;
}
export function garrison(s: Saga, city: string, how: 'men' | 'silver'): boolean {
  const h = s.abroad?.[city]; if (!h || h.hold > 8) return false; if (how === 'men') { if ((s.men.spearman ?? 0) < 6) return false; s.men.spearman -= 6; if (!s.men.spearman) delete s.men.spearman; h.hold += 4; } else { if (s.silver < 30) return false; s.silver -= 30; h.hold += 3; } return true;
}

// ------------------------------------------------------------------ what they call him
/** Spahbed is a real title, and so are marzban and the rest. There had been one Eran-spahbed for the whole country, until the first Khosrow, they say, made four generals out of him so as to sleep better. */
export const TITLES: [string, string, number][] = [
  ['nobody', 'Ask in the next village and they will say, who', 0], ['azad', 'A free man, and known in two villages', 12], ['savar', 'A horseman of the army list', 35], ['sardar', 'He leads other people’s sons', 70], ['marzban', 'Warden of a border', 120], ['spahbed', 'General of one of the four quarters', 190], ['Eran-spahbed', 'General of all Iran. There has not been one for eighty years', 280],
];
export const standing_ = (s: Saga) => s.fame + 4 * (s.front?.beaten ?? 0) + 14 * held(s).length + (roman(s) ? 60 : 0);
/** The highest he has been called: nobody is made a captain twice. The last step has to be earned abroad. */
export const rankOf = (s: Saga): number => { const p = standing_(s); let r = 0; TITLES.forEach(([, , n], i) => { if (p >= n && (i < 6 || held(s).length >= 5 || roman(s))) r = i; }); return Math.max(r, s.rank ?? 0); };
const GIFT: ([string, number, string] | null)[] = [null, ['spearman', 3, 'Three men come up the road and ask whether this is the place.'], ['savar', 2, 'The army list has a line with your name on it, spelt wrongly, and two horsemen to go with it.'], ['bowman', 6, 'Somebody hands you a drum, a tent, and six archers.'], ['spearman', 12, 'A border comes with a chair. It wobbles. Twelve men come with the chair.'], ['guard', 6, 'The King’s own guard sends you six men, and a very long letter about their diet.'], ['guard', 10, 'They bring you the old seal in a box. It was made for one man, and then there were four, and it has been in a drawer since. It fits.']];
/** Tells him if they call him something new, and sends what goes with it. */
export function promote(s: Saga): string { const was = s.rank ?? 0, now = rankOf(s); if (now <= was) return ''; s.rank = now; const g = GIFT[now]; if (g && s.vow !== 'alone') s.men[g[0]] = (s.men[g[0]] ?? 0) + g[1]; return `They call you ${TITLES[now][0]} now.${g && s.vow !== 'alone' ? ' ' + g[2] : ''}`; }
