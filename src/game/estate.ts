// The valley outlives the people in it. Every time the story of a house has been told to its end, whatever that end was, there is a harvest, and something can be made of the land before it is told again.
// What is built is not a percentage: each thing opens something that was shut before, a meeting, a choice, a kind of man, another way to set out.
import type { Rival } from './rivals';
import type { Saga } from './saga';
import type { Scene, Tale } from './scenes';

export interface Land { /** Harvests in the barn, not yet spent. */ barn: number; built: string[]; /** Somebody who killed one of them, and was never paid back. */ owed?: Rival }
export interface Plot { id: string; name: string; text: string; cost: number; /** What a house begins with because of it. */ give?: (s: Saga) => void; /** And what comes with every new part of the story. */ each?: (s: Saga) => void }
export interface Field { id: string; name: string; about: string; plots: Plot[] }
const men = (s: Saga, k: string, n: number) => { if (s.vow !== 'alone') s.men[k] = (s.men[k] ?? 0) + n; }, wear = (s: Saga, ...p: string[]) => { s.hero.harness = [...new Set([...s.hero.harness, ...p])]; }, work = (s: Saga, id: string) => { if (!s.works.includes(id)) s.works.push(id); };
export const tilled = (s: Saga, id: string): boolean => !!s.land?.includes(id);

/** Five sides of a valley. In each of them one thing has to stand before the next can. */
export const VALLEY: Field[] = [
  { id: 'village', name: 'The village', about: 'Forty roofs, and a man who remembers when there were sixty.', plots: [
    { id: 'well', name: 'A second well', text: 'There is somebody on the road who dug it, and she will want a word with you.', cost: 2 },
    { id: 'mill', name: 'A water-mill', text: 'You ride out with bread, and with linen: two more dressings in the bag at the start of each part.', cost: 3, each: (s) => { s.linen += 2; } },
    { id: 'market', name: 'A market of your own', text: 'Whenever the road brings you home, there are stalls in the lower field.', cost: 5 },
    { id: 'inn', name: 'An inn on the crossroads', text: 'Carters talk. You know of more ways round: most places on the map lead on to more than one other.', cost: 6 },
    { id: 'school', name: 'A schoolroom', text: 'More than one of the children can ride and read. When somebody has to follow, you may choose between two.', cost: 8 }] },
  { id: 'stable', name: 'The horses', about: 'Greys, with a bad temper. People ask after them in three countries.', plots: [
    { id: 'paddock', name: 'The long paddock', text: 'Whoever sets out, sets out on a horse.', cost: 3, give: (s) => { s.hero.horse ??= { coat: 1, bard: false, name: 'Simin' }; } },
    { id: 'race', name: 'A straight mile', text: 'It draws people. One of them will stop you on the road with a lance and a wager.', cost: 3 },
    { id: 'foals', name: 'The foaling barn', text: 'A horse that is killed under you is not the last one. There is another by morning.', cost: 5 },
    { id: 'scales', name: 'A shop for barding', text: 'The horse that you set out on wears scales.', cost: 5, give: (s) => { if (s.hero.horse) s.hero.horse.bard = true; } },
    { id: 'lancers', name: 'Land for riders', text: 'Three armoured horsemen hold their farms from you, and come at the start of each part.', cost: 9, give: (s) => men(s, 'savar', 3), each: (s) => men(s, 'savar', 3) }] },
  { id: 'hall', name: 'The hall', about: 'A long room with hooks in the wall. Most of the hooks are empty.', plots: [
    { id: 'rack', name: 'A rack by the door', text: 'You choose what you ride out with: any weapon that hangs there.', cost: 3 },
    { id: 'mailer', name: 'A man who makes mail', text: 'Whoever sets out has a mail coat, and so has whoever follows him.', cost: 5, give: (s) => wear(s, 'mail') },
    { id: 'forge', name: 'The old forge, lit again', text: 'You need not build one.', cost: 5, give: (s) => work(s, 'forge') },
    { id: 'plates', name: 'The great harness', text: 'Greaves and splint vambraces, that were your grandfather’s, taken in a little.', cost: 6, give: (s) => wear(s, 'greaves', 'vambraces') },
    { id: 'naphtha', name: 'A cellar nobody may smoke in', text: 'Two pots of naphtha at the start of each part.', cost: 6, give: (s) => { s.pots += 2; }, each: (s) => { s.pots += 2; } }] },
  { id: 'yard', name: 'The yard', about: 'Swept every morning by whoever lost the evening before.', plots: [
    { id: 'ground', name: 'Level ground', text: 'Whoever sets out has learned one lesson from the family’s book by heart. You choose it.', cost: 3 },
    { id: 'shouter', name: 'An old master who shouts', text: 'When the road brings you home he will teach you something, for silver.', cost: 4 },
    { id: 'posts', name: 'Twelve oak posts', text: 'Two lessons, not one.', cost: 6 },
    { id: 'blind', name: 'A bench for guests', text: 'Those who teach for a living hear of it. One of them, who is blind, will want to know who you are.', cost: 4 },
    { id: 'gallery', name: 'A roof over the yard', text: 'Three lessons, not two, and a winter to learn them in.', cost: 8 }] },
  { id: 'fire', name: 'The fire on the hill', about: 'It has been burning since before there was a house. Somebody has to carry the wood up.', plots: [
    { id: 'path', name: 'Steps up to it', text: 'An old man who was carried up there will have left something with the priest for you.', cost: 2 },
    { id: 'altar', name: 'A new altar', text: 'You need not build one: four figures come to every dream.', cost: 5, give: (s) => work(s, 'altar') },
    { id: 'books', name: 'A dry room for the books', text: 'You need not build one: whoever follows keeps two dreams.', cost: 5, give: (s) => work(s, 'books') },
    { id: 'dreamer', name: 'A bed beside the fire', text: 'The first night has already been slept. A dream comes with you.', cost: 7, give: (s) => { const all = ['mihr', 'tahmuras', 'fereydun', 'arash', 'rostam'].filter((b) => !s.hero.boons[b]), b = all[s.seed % all.length]; if (b) s.hero.boons[b] = 1; } },
    { id: 'cradle', name: 'Lamps for the unborn', text: 'One more of the family can follow.', cost: 9, give: (s) => { if (s.vow !== 'last') s.heirs++; } }] },
  { id: 'kin', name: 'The kin', about: 'Weddings, mostly. A few of them were good ideas.', plots: [
    { id: 'frontier', name: 'A cousin on the frontier', text: 'He writes. One letter of his will need an answer.', cost: 2 },
    { id: 'hillbride', name: 'A bride from the hills', text: 'Four Daylamites come at the start of each part, to see that she is well.', cost: 5, give: (s) => men(s, 'daylamite', 4), each: (s) => men(s, 'daylamite', 4) },
    { id: 'feud', name: 'The feud with Karin, ended', text: 'There is a man of that house who has been told to like you. He will come and try.', cost: 4 },
    { id: 'court', name: 'A daughter at court', text: 'She hears things. You begin with thirty renown, and people answer your letters.', cost: 6, give: (s) => { s.fame += 30; } },
    { id: 'guards', name: 'Three sons in the guard', text: 'Two of the King’s own guard come home to you at the start of each part.', cost: 8, give: (s) => men(s, 'guard', 2), each: (s) => men(s, 'guard', 2) }] },
];
export const plot = (id: string): Plot | undefined => VALLEY.flatMap((f) => f.plots).find((p) => p.id === id);
export const PLOTS = VALLEY.reduce((a, f) => a + f.plots.length, 0);
/** What may be built next: the first thing on each side that does not stand yet. */
export const ready = (l: Land): Plot[] => VALLEY.flatMap((f) => f.plots.find((p) => !l.built.includes(p.id)) ?? []);
export function raise(l: Land, id: string): boolean { const p = ready(l).find((q) => q.id === id); if (!p || p.cost > l.barn) return false; l.barn -= p.cost; l.built.push(id); return true; }
/** What a story that has been told to its end leaves in the barn. */
export function harvest(s: Saga): number { return 2 + s.act + s.flags.filter((f) => f.startsWith('won:')).length + Math.min(4, Math.floor(s.fame / 60)) + (s.end ? 2 : 0) + (s.flags.includes('tide') ? 2 : 0) + (s.vow && s.end ? 2 : 0); }
/** How many lessons from the family’s book someone who sets out may know by heart. */
export const byHeart = (built: string[]) => ['ground', 'posts', 'gallery'].filter((p) => built.includes(p)).length;
/** The house rides out from what has been built. */
export function settle(s: Saga, l: Land | undefined, weapon?: string, lessons: string[] = []) { s.lessons = [...new Set(lessons)].slice(0, byHeart(l?.built ?? [])); s.land = [...(l?.built ?? [])]; if (l?.owed) s.rivals.push({ ...l.owed }); for (const id of s.land) plot(id)?.give?.(s); if (weapon && tilled(s, 'rack')) s.hero.weapon = weapon; }
export function season(s: Saga) { for (const id of s.land ?? []) plot(id)?.each?.(s); }

export const LAND_SCENES: Scene[] = [
  { id: 'land_race', acts: [0, 1, 2], when: (s) => tilled(s, 'race'), row: 'duel', title: 'A wager on the straight mile', place: 'valley', ride: true, men: ['karin'], names: ['Burzin the horse-breaker'], text: 'He has heard that your greys are the fastest in the north, and that you have said so. He has a black one. He has ridden nine days to have it out with you, and has brought his own barrels to run between. He would also like to try it with lances, since you are both here, and it is such a fine morning.', says: 'Three passes. If I am still sitting on him at the end of it, I choose a foal.', after: 'The black horse goes round the field with an empty saddle and comes to a stop beside your mare. They stand there with their heads together. In the spring there is a foal, and nobody can say that he did not choose it.', mercy: 'He is winded, and laughing, and has grass in his beard. He stays for a month. By the time he leaves there is not a horse in the valley that will not come to a whistle.', pay: 40, fame: 6 },
  { id: 'land_karin', acts: [1, 2, 3], when: (s) => tilled(s, 'feud'), row: 'duel', title: 'A man who has been told to like you', place: 'garden', men: ['karin'], names: ['Ardavan of Karin'], text: 'The feud is over. It says so on a paper with seven seals. Ardavan of Karin has come with a present and a speech, and he gets as far as the middle of it. “I am sorry,” he says. “It was my brother.” He puts down the present, carefully, on the edge of the pool.', says: 'We can sign it again afterwards, whichever of us is there.', after: 'You send him home with the paper on his breast. His father writes back. It is a short letter. He says that it had been a mistake to send the boy, and that it still holds.', mercy: 'You sit on the edge of the pool, a little way apart. He asks how his brother died. You tell him, all of it. Then he finishes the speech. He has a good memory for that kind of thing.', pay: 50, fame: 6 },
  { id: 'land_blind', acts: [1, 2, 3], when: (s) => tilled(s, 'blind'), row: 'duel', title: 'The guest on the bench', place: 'yard', men: ['mihran'], names: ['Mah-Adur'], who: { title: 'teacher of the sword', about: 'Has not seen anything for thirty years. Says that it was a great help.' }, text: 'He has been sitting on the bench since before it was light, with his face to the sun. He asks a boy to walk across the yard, and then to walk back, and tells him which knee he fell on when he was small. Then he asks for you. “I go round,” he says, “and find out who can do it. There are fewer every year. Would you mind?” He has already stood up.', says: 'Do not be quiet for my sake. It only makes me sad.', after: 'You had thought until the end that he would stop you. The boy comes and stands beside you. “He said that I would be good,” he says. You bury the old man by the wall, where one can hear the yard.', mercy: '“Ah,” he says, on one knee, and turns his face up to where your voice was. “That was well done, up to the elbow.” He stays for a month, and shows you what he means about the elbow.', pay: 30, fame: 9 },
];
export const LAND_TALES: Tale[] = [
  { id: 'land_well', acts: [0, 1, 2], when: (s) => tilled(s, 'well'), title: 'The woman who dug the well', art: 'well', text: 'She dug it with her father, and then her father died of the damp in it, and she finished it. Since then she has dug fourteen more in other people’s valleys. She is sitting on the edge of this one with her feet hanging down, and has a stone in her hand. She lets it fall, and counts under her breath. “It is going to run dry,” she says. “In about nine years. I thought that I should tell you myself.”', picks: [
    { say: 'Ask her what can be done', need: { silver: 40 }, get: { silver: -40, fame: 6, men: { spearman: 6 } }, then: 'There is water in the hill. She has always known it. It takes her and thirty others the whole of the winter to dig a way in to it, and when it comes out in the lower field it is brown, and then grey, and then clear. The thirty have got used to being told what to do by somebody who knows. They ask if they may go on with it.' },
    { say: 'Ask her to stay', get: { fame: 3, heal: 1 }, then: 'She has not slept in the same place for two months together since she was fourteen. She looks at the roofs, and the poplars. She says that she will stay until it runs dry.' },
    { say: 'Tell nobody', note: 'Nine years is a long time.', get: { silver: 60, dread: 1 }, then: 'It is good land with a well in it, and you sell the upper part of it that same month. She goes past you on the road with her bag of tools, and does not look up. She had counted out loud the second time, so that you could hear.' }] },
  { id: 'land_dead', acts: [1, 2, 3], when: (s) => tilled(s, 'path'), title: 'What was left with the priest', art: 'grave', text: 'There are two hundred and twelve steps now, and the old men who used to be carried up to the fire can climb it by themselves, a few at a time. One of them did it every day for a year. He is dead. He never told anybody his name. He has left a bundle with the priest, for “whoever had the steps put in”. There is a sword in it, wrapped in a soldier’s cloak, and the cloak is one of the Emperor’s.', picks: [
    { say: 'Keep the sword, and find out who he was', get: { heirloom: 'the man on the steps', fame: 3 }, then: 'It takes you a year of asking. He had deserted, both ways, first from them and then from you, in the same week, because each of them had ordered him to burn a village. You have the name cut on the top step.' },
    { say: 'Lay it with him', get: { heal: 1, fame: 5 }, then: 'You carry it up yourself. It is a long way with something heavy. Half way there is a flat stone where he must have sat down every day, since it has been worn smooth, and from there one can see the whole of the valley.' },
    { say: 'Send it to the Emperor’s people', get: { silver: 30, fame: 4, flag: 'landsword' }, then: 'It goes with a merchant. What comes back is thirty silver and a page from a regimental book, with a name on it, and beside the name, struck out, a word that your clerk says means coward. Somebody has struck it out quite recently. The ink is a different colour.' }] },
  { id: 'land_letter', acts: [1, 2, 3], when: (s) => tilled(s, 'frontier'), title: 'A letter from the frontier', art: 'letters', text: 'Your cousin holds a tower by a ford. There are nine of them in it. On the other bank there is another tower, and nine of the others. They have been there for six years. They have a goat in common. Now each side has been ordered to take the other’s tower before the month is out, and he has talked it over with the man across the water, and neither of them can see how it is to be done without somebody getting hurt. He would be glad of your advice.', picks: [
    { say: '“Change towers.”', get: { fame: 7 }, then: 'They do it at night, with the furniture. In the morning each of them reports, quite truthfully, that he has taken the enemy’s position without loss. You did not laugh until you were home. For one night nobody was in either tower, and nobody on that whole frontier had known it.' },
    { say: '“Do as you are ordered.”', get: { fame: 2, silver: 50, dread: 1 }, then: 'He did as he was ordered. He writes to say so. It is four lines long, and he does not say how many of the nine there are now. You had not known that his handwriting could be so small.' },
    { say: 'Bring them all home', need: { silver: 50 }, get: { silver: -50, men: { bowman: 5 }, fame: 3 }, then: 'It costs you fifty in bribes to have a tower forgotten. Five of the nine come to live in the valley, and one of the other nine, who had nowhere in particular to go. You never do find out who has got the goat.' }] },
];
