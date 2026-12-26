// The hunt: what a king did when he was not at war, and what he had himself carved doing. The field is shut in with
// nets, the beasts are driven in, and what counts is how few arrows it took.
import type { Kind } from '../sim/game';
import type { Rng } from '../sim/rng';
import type { PlaceId, Sky } from './place';
import type { Saga } from './saga';
import { townOf } from './realms';

export interface HuntPlan { /** What is let in, and how many of each. */ let: [Kind, number][]; /** How many must fall. */ need: number; /** Seconds of daylight. */ secs: number; hounds: number; task: string }
export interface Hunt extends HuntPlan { id: string; towns: string[]; title: string; place: PlaceId; sky?: Sky; ask: string; note: string; text: string; /** Told when all that was wanted has fallen, and when it has not. */ done: string; short: string; fame: number }
export interface Bag { down: Partial<Record<Kind, number>>; need: number; shots: number; /** The longest shot that killed, in metres. */ far: number }

export const BEASTS: Record<Kind, { one: string; many: string; silver: number; fame: number }> = {
  gur: { one: 'wild ass', many: 'wild asses', silver: 9, fame: 1 }, stag: { one: 'stag', many: 'stags', silver: 10, fame: 1 }, boar: { one: 'boar', many: 'boar', silver: 8, fame: 1.4 }, lion: { one: 'lion', many: 'lions', silver: 35, fame: 5 }, hound: { one: 'hound', many: 'hounds', silver: 0, fame: 0 },
};
export const HUNTS: Hunt[] = [
  { id: 'reeds', towns: ['Hamadan', 'Gurgan', 'Zarang', 'Antioch'], title: 'The boar in the reeds', place: 'valley', sky: 'mist', let: [['boar', 6]], need: 4, secs: 210, hounds: 2, task: 'Four boar', ask: 'Go after the boar', note: 'Elephants drive them out of the marsh, and you wait where the marsh stops. A boar runs away until you hurt him.',
    text: 'They come out of the reeds as if somebody had thrown them. The women with the harps are in a boat, out of the way, and are going to play the whole time. The old huntsman tells you two things. Do not stand in front of one. If you are standing in front of one, do not move the spear.',
    done: 'They lay them out in a row on the grass, big to small, like a family. The harps stop. You had forgotten about the harps.', short: 'The mist has come up, and nobody can see his own horse. Those that are left go home through the reeds, talking.', fame: 3 },
  { id: 'gur', towns: ['Gor', 'Kerman', 'Istakhr', 'Isfahan'], title: 'Bahram’s wild asses', place: 'desert', let: [['gur', 7]], need: 4, secs: 200, hounds: 2, task: 'Four wild asses', ask: 'Ride after the wild asses', note: 'Nothing on four legs runs like them. King Bahram pinned one’s foot to its ear with an arrow, and never heard the end of it.',
    text: 'You can tell where they are by the dust. King Bahram was named after them, and hunted them all his life, and one day rode after one into a cave, and that was the last of King Bahram. The huntsman tells you this while he is doing up your girth. He says that they tire before a horse does, but not by much.',
    done: 'You are a long way from where you started. The horse stands with its legs apart. Somebody rides up with water and says a number, and the others whistle.', short: 'What is left of them goes over the edge of the evening, one behind the other, not even hurrying.', fame: 3 },
  { id: 'stag', towns: ['Ganzak', 'Partaw', 'Dvin', 'Rayy', 'Nishapur', 'Ancyra'], title: 'The deer in the nets', place: 'valley', sky: 'dusk', let: [['stag', 7]], need: 4, secs: 190, hounds: 3, task: 'Four stags', ask: 'Hunt the stags', note: 'They have been driven in between nets. They will jump, and turn, and at the end one of them may turn on you.',
    text: 'They have been two days walking the hills in a line and shouting, four hundred people, and now all the deer there are stand between the nets, looking at each other. It seems a little unfair. Then the first one comes past you, at the height of your face.',
    done: 'The antlers go to the gate of the town and the meat goes to the four hundred people. One of them brings you the piece that is supposed to be the best. It is a kidney.', short: 'The light goes, and they take down one side of the nets. For a while nothing happens. Then there is a sound as if it had begun to rain.', fame: 3 },
  { id: 'lion', towns: ['Shushtar', 'Nineveh', 'Hira', 'Edessa', 'Merv'], title: 'Two lions', place: 'desert', sky: 'dusk', let: [['lion', 2]], need: 2, secs: 240, hounds: 2, task: 'Both lions', ask: 'Go out to the lions', note: 'They have had eleven sheep and a tax collector. Take the shield, if you have one.',
    text: 'There are two of them, brothers, and they lie in the grass with their backs to you, as if you were a play that they had seen. The hounds do not go in front of the horses today. The huntsman says that he will hold your cloak. He says that from here he can hold it very well.',
    done: 'It is much smaller, now, than it was. You put your hand between its ears, which you have wanted to do all day. The hair is coarse, and warm, and full of sand.', short: 'It has got too dark to see them. Everybody stands quite still while the huntsman listens. Then you all ride home, rather fast, in the middle of the road.', fame: 6 },
  { id: 'garden', towns: ['Ctesiphon'], title: 'The King’s garden', place: 'valley', let: [['gur', 3], ['stag', 2], ['boar', 3], ['lion', 1]], need: 6, secs: 280, hounds: 3, task: 'Six of anything', ask: 'Hunt in the King’s garden', note: 'A wall goes all round it, half a day long. Inside is everything that runs, and some things that do not run away.',
    text: 'The Romans have a word for it, paradeisos, which they got from us, and which they use now for the place where the dead go if they have been good. There are lions in ours. A chamberlain reads out a list of what has been let in this morning, and you listen to it more carefully than you have listened to anything in your life.',
    done: 'They write it down. Somebody will draw it, and somebody will cut it into a silver plate, with you turned round in the saddle, and a better nose.', short: 'The horn blows for the gates. The rest of it will still be here tomorrow, eating the King’s grass.', fame: 5 },
];
export const REST = 14;
export const huntAt = (town: string | null) => HUNTS.find((h) => h.towns.includes(town ?? ''));
export const huntOf = (id: string) => HUNTS.find((h) => h.id === id);
/** Why not today; empty if nothing is against it. */
export function mayHunt(s: Saga): string { const r = s.roam!, h = huntAt(r.at), was = r.hunts?.[h?.id ?? '']; return !h || s.stage !== 'town' ? 'not here' : was !== undefined && r.day < was + REST ? 'They are letting the ground rest' : ''; }
export function rideOut(s: Saga) {
  const r = s.roam!, h = huntAt(r.at); if (!h || mayHunt(s)) return; (r.hunts ??= {})[h.id] = r.day;
  r.meet = { kind: 'hunt', side: r.towns[r.at!].own, captain: 'the huntsman', n: h.let.reduce((a, [, n]) => a + n, 0), shape: 'captain', place: h.place, sky: h.sky, title: h.title, text: h.text, aid: 0, pay: 0, hunt: h.id }; s.scene = s.side = 'roam'; s.stage = 'ready';
}
export const hunting = (s: Saga) => (s.scene === 'roam' && s.roam?.meet?.hunt ? huntOf(s.roam.meet.hunt) ?? null : null);
const N = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], num = (n: number) => N[n] ?? `${n}`;
export const listed = (b: Bag) => Object.entries(b.down).map(([k, n]) => `${num(n!)} ${n === 1 ? BEASTS[k as Kind].one : BEASTS[k as Kind].many}`).join(', ').replace(/, ([^,]*)$/, ' and $1');
export const total = (b: Bag) => Object.values(b.down).reduce((a, n) => a + n!, 0);
/** As few arrows as beasts, or nearly. */
export const clean = (b: Bag) => total(b) >= b.need && b.shots > 0 && b.shots <= Math.ceil(b.need * 1.35);
/** Pays it out, and says what is said about it. */
export function comeHome(s: Saga, b: Bag): string {
  const h = hunting(s)!, r = s.roam!, all = total(b) >= b.need, out: string[] = [all ? h.done : h.short]; let silver = 0, fame = 0; for (const [k, n] of Object.entries(b.down)) { silver += BEASTS[k as Kind].silver * n!; fame += BEASTS[k as Kind].fame * n!; }
  if (all) fame += h.fame; const own = r.towns[r.at!]?.own; if (all && own && own !== 'you') r.ties[own] = Math.min(9, (r.ties[own] ?? 0) + (clean(b) ? 1 : 0.5)); if (clean(b)) { fame += 4; out.push(`${b.shots === 1 ? 'One arrow' : `${num(b.shots)[0].toUpperCase()}${num(b.shots).slice(1)} arrows`}. The huntsman goes round and counts the holes, twice, and then takes off his cap. He says that he had an uncle who claimed to have seen that done.`); }
  s.silver += silver; s.fame += Math.round(fame); r.day += 1; if (all) r.news.unshift(`They are talking about the hunt outside ${townOf(r.at!)?.name}. In the story it is bigger.`); const got = listed(b); out.push(got ? `${got[0].toUpperCase()}${got.slice(1)}${b.far > 25 ? `, the farthest at ${Math.round(b.far)} metres` : ''}. ${silver} silver for the skins.` : 'Nothing at all. Nobody mentions it at supper, one after another.'); return out.join('\n');
}
/** Where each of them stands when the horn blows: herds together, lions by themselves, and nobody close. */
export function lay(p: HuntPlan, rng: Rng, start: { x: number; z: number }) {
  const out: { kind: Kind; x: number; z: number; yaw: number }[] = [];
  p.let.forEach(([kind, n], g) => { const a = ((g + 0.5) / p.let.length - 0.5) * 2.2, cx = Math.sin(a) * 26, cz = -18 - 12 * Math.cos(a) * rng(); for (let i = 0; i < n; i++) { const w = kind === 'lion' ? 9 : 5 + n, t = (i / n) * 6.28 + rng(); out.push({ kind, x: Math.max(-46, Math.min(46, cx + Math.sin(t) * w * (0.6 + 0.4 * rng()))), z: Math.max(-46, Math.min(6, cz + Math.cos(t) * w * (0.6 + 0.4 * rng()))), yaw: rng() * 6.28 }); } });
  for (let i = 0; i < p.hounds; i++) out.push({ kind: 'hound', x: start.x + (i % 2 ? 2.6 : -2.6) - (i > 1 ? 1.2 : 0), z: start.z - 1 + i * 0.8, yaw: 0 }); return out;
}
