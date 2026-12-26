// The ends of the free campaign: seven things that a nobody might come to be remembered for, how near he is to each, and what is said when he stops.
import { swornPeople } from './desert';
import { TOWNS } from './realms';
import type { Hold } from './roam';
import type { Saga } from './saga';

export interface Fame { id: string; name: string; about: string; /** How far along he is, and how far there is to go. */ at: (s: Saga) => [number, number]; then: (s: Saga) => string[] }
const R = (s: Saga) => s.roam!, held = (s: Saga, n: string) => { const t = R(s).towns[n] as Hold; return t.own === 'you' || (!!t.by && t.own === 'persia' && R(s).sworn); };
const first = (s: Saga, p: string) => TOWNS.filter((t) => t.own[R(s).start === 603 ? 0 : 1] === p).map((t) => t.name), year = (s: Saga) => R(s).start + Math.floor((R(s).day + 60) / 365);
const own = (s: Saga) => TOWNS.filter((t) => held(s, t.name)), cruel = (s: Saga) => TOWNS.filter((t) => R(s).towns[t.name].fate === 'sacked' && R(s).towns[t.name].by).length;
export const YEARS = 12;
export const FAMES: Fame[] = [
  { id: 'rome', name: 'The city of the Emperor', about: 'Take Constantinople, and be holding it.', at: (s) => [held(s, 'Constantinople') ? 1 : 0, 1], then: (s) => {
    const f = R(s).towns.Constantinople.fate; return [f === 'sacked' ? 'There is grass in the race-course. The great church is still there, because it was too big to do anything with. You are said to have walked in, in your boots, and to have stood under the gold for quite a long time, and to have come out again and asked for something to eat.' : 'They found that they could get used to it. The Blues and the Greens each let it be known that you were secretly one of them. The Emperor’s chair turned out to have a machine in it, that lifted it to the ceiling when ambassadors came. You had it stopped, and then, one evening, when everybody had gone, started again.',
      'Everybody had always known that it could not be taken. There was a wall, and then another wall, and the sea, and the Mother of God walking up and down on top in the evenings. After you there had to be a reason why it had not counted.'];
  } },
  { id: 'sands', name: 'Nobody out of the desert', about: 'Hold every town that belongs to the tribes when you set out, or see it in the hands of the King.', at: (s) => { const l = first(s, 'arab'); return [l.filter((n) => held(s, n) || R(s).towns[n].own === 'persia').length, l.length]; }, then: (s) => [
    R(s).start === 632 ? 'Nothing happened. That was the whole of it. In a certain year, out of the south, nothing came. No one put up a stone to it. There are some scholars who say that nothing ever would have.' : 'You kept a garrison at every well from Hira to the sea. They were bored for thirty years. They wrote home that it was a waste of good men, and it is the only reason that anybody here can still read what they wrote.',
    'The tribes made songs about you. In most of them you are a sort of weather.'] },
  { id: 'crown', name: 'King of Kings', about: 'Hold fifteen towns in your own name, with Ctesiphon among them, and be sworn to nobody.', at: (s) => [R(s).sworn ? 0 : Math.min(held(s, 'Ctesiphon') ? 15 : 14, own(s).length), 15], then: (s) => [
    'The crown hangs on a chain from the roof, because no neck could carry it. You sit down underneath. For four hundred years nobody has sat there who was not of the family of Sasan, and the priests had been worried about it, and had looked, and had found that you were. It was on your mother’s side. She would have been surprised.',
    `The coin has your face on it and says: ${s.hero.name}, King of Kings, may his glory increase. On the back is the fire of your first year. The man who cut the die had been told to make you look like a king. He made you look like somebody who is listening for something behind him, and you let it stand.`] },
  { id: 'shield', name: 'The empire stands', about: `Be sworn to the King of Kings, and see him hold every town that he had, or as many, ${YEARS} years after you set out.`, at: (s) => [!R(s).sworn ? 0 : year(s) < R(s).start + YEARS ? Math.min(YEARS - 1, year(s) - R(s).start) : TOWNS.filter((t) => R(s).towns[t.name].own === 'persia').length >= first(s, 'persia').length ? YEARS : YEARS - 1, YEARS], then: () => [
    'It is still there. That sounds like very little. The canals are cleaned in the winter. The post comes. An old priest in Istakhr reads out the names of the kings in order, and when he gets to the end he does not have to stop, and think how to put it.',
    'You are in the list of the men who stood on the King’s right hand. It is a long list, and yours is the only name in it without another name after it.'] },
  { id: 'tents', name: 'Salt with seven peoples', about: 'Have all seven peoples of the desert ride for you, and nobody made to.', at: (s) => [swornPeople(s).length, 7], then: (s) => [
    `${R(s).desert?.house ? 'There is a king at Hira who used to sell leather. He has kept the stall.' : 'There is nobody at Hira in the chair, and somebody dusts it.'} When it is a bad year they send to one another, and when it is a good one they steal each other’s camels, and there is a day in the autumn on which the camels are given back, and that is the great feast.`,
    'You asked them once, when you were old, all seven, why they had come. They were embarrassed. They looked at one another. In the end the Widow said that you had sat down.'] },
  { id: 'purse', name: 'The richest man on the road', about: 'Have two thousand silver.', at: (s) => [Math.min(2000, Math.max(0, Math.round(s.silver))), 2000], then: () => [
    'You bought the hut. You had it pulled down, and built a very large house there, and it was not as warm. So you had the hut put up again, from memory, in the garden, and people were told that it was for the tools.',
    'Merchants from Samarkand to the sea will still take a piece of pottery with your mark on it, and give silver. They say that nobody ever went to see whether there was anything behind it. That is what being rich is.'] },
  { id: 'seen', name: 'He had been everywhere', about: 'Go and look at the great sight of every town in the world.', at: (s) => [Math.min(TOWNS.length, R(s).seen.length), TOWNS.length], then: () => [
    'You dictated it to a scribe, in the last winter. He asked what was the best of all of it. You said that there had been a man selling hats. He waited, with his pen up. You said to put down: the lighthouse.',
    'It was the only book of its kind for four hundred years. Every copy leaves out something different, and all of them keep the hats.'] },
  { id: 'dread', name: 'A thing to frighten children with', about: 'Take seven towns, and leave nothing in any of them.', at: (s) => [Math.min(7, cruel(s)), 7], then: () => [
    'There are seven places on the road where the caravans do not stop, though the wells are good. Somebody planted trees at one of them. Something is wrong with how they grow, or people say so.',
    'You lived to be old. You slept well. This was brought up against God a number of times, by thoughtful people, in several languages.'] },
];
/** Those that he could stop at, today. */
export const reached = (s: Saga): Fame[] => FAMES.filter((f) => { const [a, b] = f.at(s); return a >= b; });
export function rest(s: Saga, id: string): void { const f = reached(s).find((q) => q.id === id); if (!f || s.stage !== 'town') return; s.end = `road:${id}`; s.stage = 'crowned'; }
export function roadEnding(s: Saga): [string, string[]] {
  const f = FAMES.find((q) => `road:${q.id}` === s.end) ?? FAMES[4], more = reached(s).filter((q) => q !== f).map((q) => q.name.toLowerCase()), n = own(s).length, bad = cruel(s);
  return [f.name, [...f.then(s), n > 1 ? `${n} towns were yours to answer for on the day that you stopped. ${bad ? `In ${bad === 1 ? 'one' : bad} of them they keep the date.` : 'There was not one where people had to be told to come out and wave.'}` : '', more.length ? `It is also said of you: ${more.join('; ')}.` : '',
    `You had set out in ${R(s).start}, from a market, with a spear. In ${year(s)} you put it down. It turned out that you had been holding it the whole time.`].filter(Boolean)];
}
