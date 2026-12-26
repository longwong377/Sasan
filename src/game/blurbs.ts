// Short passages that change with what the house has done: home, markets, nights, and how it all came out.
import { houseEnding } from './houses';
import { link } from './cast';
import type { Saga } from './saga';
import { newEnding, STANDS } from './turn';

const has = (s: Saga, ...f: string[]) => f.some((q) => s.flags.includes(q));
const deal = (s: Saga, lots: (string | false)[], salt = 0) => { const a = lots.filter((q): q is string => !!q); return a[(s.seed + s.act * 5 + s.draw * 3 + salt) % a.length]; };
const dead = (s: Saga) => s.gone.filter((g) => !g.alive);

/** What he finds when he rides in at his own gate: the news first, and then how the place looks. */
export function atHome(s: Saga): string {
  const w = s.works, g = dead(s), last = g[g.length - 1];
  const news = [
    has(s, 'dog', 'doghome') && 'The yellow dog with the four eyes meets you a mile out. He looks at each of you in turn, and seems satisfied, and runs ahead to tell them.',
    has(s, 'ni:room') && 'Half of the beds are empty. They have gone up into the hills with the old man, and left the doors on the latch.', has(s, 'holyfire') && 'There is a new hearth in the hall. The fire in it was lit from a very old one, and people lower their voices when they pass it without knowing that they do.',
    has(s, 'aza:child') && 'A boy with a remarkable nose takes your horse. He knows its name, and its mother’s name.', has(s, 'den:school') && 'There are nine girls on the wall by the lower field, and every one of them has a stone in her hand. They let you pass.',
    has(s, 'sha:home') && '“In,” says Shahrak from his chair by the gate, and writes it down, and then, after some thought, adds the time.', has(s, 'carpet') && 'They have hung the strip of carpet on the north wall, where nobody can walk on it. In the evening the silver catches the lamp.',
    last && last.act === s.act && `${last.name}’s boots are still by the door. Nobody has said anything about them. Nobody has moved them.`,
  ].filter(Boolean) as string[];
  const look = [
    s.act === 0 && deal(s, ['There is a hole in the roof, and a hen in the hall. Azadeh has made a list of everything that is broken, with prices.', 'It is smaller than you had been telling people. Someone has scrubbed the step.', 'They have eaten the plough-ox. They tell you so at once, all together, to get it over with.']),
    s.act === 1 && deal(s, ['The young men are in the west. The fields have been ploughed by their mothers, in long crooked lines, and it is a good year for barley.', 'Somebody has painted the gate. It has been done by a person who was not tall enough for the job, and who stopped where he could not reach.', 'There are eleven babies whom you have not met. They are held up to you, one by one, and you do your best.', 'They have had your letters read aloud in the hall so often that people finish your sentences.']),
    s.act === 2 && deal(s, ['There was plague at the mill, and it stopped at the mill. Nobody will say why. There is bread on the wall of the lane there every morning, and every evening it has gone.', 'The tax was collected four times this year, for four different kings. Your people have it down to a sort of dance.', 'The almond trees are out. Your aunt says that they have no sense of occasion.']),
    s.act === 3 && deal(s, ['There are strangers asleep in the barns, and in the hall, and along the wall. They have come from Isfahan, from Rayy, from places that you had thought of as too far away to come from.', 'The bell for supper is rung quietly now, with a cloth round it. They ring it all the same.', 'It has all been mended: the roof, the gate, the sheepfold, the well. When people do not know what is coming, it appears, they mend things.', 'A child asks whether you are the old one or the new one. You ask which would be better. She thinks you had better come in.']),
    s.act === 4 && deal(s, ['They are pulling the wall down at the back, to make room for another barn. It is the wall with the names on it. They are being very careful with the stones.', 'The bell for supper is rung with both hands. They can hear it in the next valley, and they come.', 'There are children asleep in the barns where the strangers used to be. They belong to the strangers, who stayed.']),
  ].filter(Boolean) as string[];
  const built = w.length ? { forge: 'The forge can be heard from the ridge.', stable: 'The stables smell of new wood and old horse.', butts: 'The orchard has arrows in it at about the height of a man.', granary: 'The granary is full, and the cats are in good spirits.', altar: 'The priest has swept round the new altar twice already today.', books: 'The book chest stands open to the sun, to air the leather.', infirmary: 'There is linen drying from one end of the yard to the other.' }[w[(s.draw + s.act) % w.length]] ?? '' : '';
  return [news.length ? news[(s.draw + s.seed) % news.length] : '', look[0], built].filter(Boolean).join(' ');
}
/** The market, by the times. */
export function atMarket(s: Saga): string {
  return [
    ['Everything is the last one, and they are robbing themselves.', 'Prices are given in the money of whichever king you look as if you prefer.', 'A man is selling the same helmet to three people. When it comes to blows he will sell them two more.', 'The fortune-teller has shut up her stall until things are clearer.'],
    ['Half of what is on the tables was in a Roman kitchen last month. There is a very good price on spoons.', 'It is mostly women, buying, and mostly old men, selling. A boy with one leg is looking after the horses.', 'You can have a prisoner, a pearl, or a bag of onions. The onions cost most.', 'An auctioneer is going through the goods of the fallen, piece by piece, reading the names out.'],
    ['Nobody will take coin until they have looked to see whose face is on it, and then most of them will not take it.', 'There are four stalls in a square meant for ninety. The sellers stand well back, with cloths over their mouths, and you put the money in a bowl of vinegar.', 'A man is selling crowns. They are tin. He says that they are going very well.'],
    ['There are two languages on the price-boards now. The sums come to the same.', 'Someone is singing out the call to prayer at one end of the street while the smiths are still hammering at the other. Both of them are trying to keep time.', 'Everybody is selling, and packing while they sell. You could buy a palace here for a good mule.', 'The new men pay what they are asked, at once, without haggling. The stall-keepers are deeply hurt.'],
    ['Somebody is selling back to people the furniture that he bought from them in the spring. He is not popular, but he is very cheap.', 'There is new money, with the same face on it as last year. People keep turning it over to make sure.', 'Silk is coming in from the east again, and glass from the west, and the two merchants are shouting at each other in a third language.'],
  ][s.act][(s.seed + s.draw) % (s.act === 2 || s.act === 4 ? 3 : 4)];
}
/** Night. In a house that is not anybody’s first, something in the dream has been here before. */
export function asleep(s: Saga): string {
  const l = s.lore; if (l && (s.draw + s.seed) % 3 === 0) return [
    `Someone is sitting in the dream before you. He has ${l.end === 'stand' ? 'flour on his robe' : l.end === 'east' ? 'the dust of a very long road on him' : l.end === 'terms' ? 'ink on his fingers, and grass on his knees' : l.end === 'crown' ? 'a smith’s apron on, and burns on his hands' : l.end === 'throne' ? 'a mark on his forehead, where something heavy has been' : l.end === 'gate' ? 'somebody else’s lamp in his hand' : l.end === 'wall' ? 'soot on his face, and no eyebrows' : 'no face that you can keep hold of'}. “It was the House of ${l.house} the last time,” he says, and moves up.`,
    `“You have a different name,” says the old king. He turns a page back, and there is a picture there of ${l.hero}. “But it is the same hand on the sword. We are used to it.”`,
    `In the margin of the dream somebody has written: ${l.hero}, of the House of ${l.house}, ${l.end === 'stand' ? 'stood here' : l.end === 'east' ? 'went by here, going east' : l.end === 'terms' ? 'put it down here' : l.end === 'crown' ? 'held it up' : l.end === 'throne' ? 'took it' : l.end === 'gate' ? 'thought it over here' : l.end === 'wall' ? 'kept it lit' : 'fell here'}. There is a space left underneath.`,
  ][(s.draw + s.act) % 3];
  return '';
}
/** Whether the house did what it swore. */
export const kept = (s: Saga): string => ({ mercy: 'Not one man who begged was ever killed by this house. It was sworn at the gate, and it was true at the end.', last: 'There were never any heirs. There was one life, and it went all the way.', sword: 'It is still the same weapon. The grip has been bound nine times.', bare: 'Helmet and mail, and nothing else. The armourers at the market never understood it.', alone: 'You rode by yourself from the first gate to the last. The horses you met on the way were good company.' } as Record<string, string>)[s.vow ?? ''] ?? (has(s, 'vow:broken') ? 'Something was sworn at the gate, once. It was not kept.' : '');
/** How it ends, and what it was made of. */
import { roadEnding } from './fates';
export function ending(s: Saga): [string, string[]] {
  if (s.end?.startsWith('road:')) return roadEnding(s);
  const h = s.hero.name, end = s.end ?? 'stand', L = (...t: (string | false | undefined)[]) => t.filter((q): q is string => !!q);
  const hard = s.dread >= 6, away = s.flags.filter((f) => f.startsWith('away:')).length, lost = s.flags.filter((f) => f.startsWith('lost:')).length - away;
  /** What the house was like goes with it, wherever it goes. */
  const name = hard ? 'People tell their children about your house. It is a story with a well in it, and a rope, and it is told so that they will be home before dark.' : s.dread >= 3 ? 'There are two or three villages where they will not say the name of your house, and they do not explain it to strangers.' : s.dread <= 0 && s.fame > 60 ? 'There are a good many people alive who had been on their knees in front of one of you, and were told to get up. Some of them named children for it.' : '';
  const days = lost > 2 ? `Your house was there on ${lost === 3 ? 'three' : lost === 4 ? 'four' : 'five'} of the great days, and lost every one of them, and went on to the next. The new people have a word for it, which they use admiringly. It means roughly: like a door that has been kicked.` : '';
  const shy = away ? `${away === 1 ? 'There was one great day' : `There were ${away === 2 ? 'two' : 'three'} great days`} that your house stayed away from. Nobody brings it up. At weddings, when the old men begin to go through them in order, somebody always gets up at that point and sees to the lamps.` : '';
  const boar = has(s, 'day:boarguard') && 'Every year, on the ninth of June, somebody leaves a lump of salt on a certain doorstep in Ctesiphon. It has gone on so long that the people who live there think it is a custom of the house.';
  if (STANDS.includes(end)) return newEnding(s, name);
  { const own = houseEnding(s, h, [boar, name, days, shy]); if (own) return [own[0], L(...own[1].map((q) => q || false))]; }
  if (end === 'hills') return ['Above the rain', L(
    `The last of them is over by dark. ${h} comes up behind with the bell. It is raining on the far side, as it always is, and the grandmother in the wheelbarrow remarks that she was told there would be a view.`,
    'They are not followed. There are lords in those hills who call themselves spahbeds, which is to say the King’s generals, and there has not been a king for a hundred years. They strike coins with his face on them. They go on counting the years from the day when Yazdgerd was crowned: the year ninety, the year a hundred and ten. A visitor asks whom they are keeping the count for. They think about it. They say that somebody has to.',
    has(s, 'ni:named', 'ni:room') && 'Vardan, who used to be the ninth cousin, has shown everyone where the good slopes are. He says that there are nine families up here now.', boar, days, shy, name,
    'Your grandchildren cannot imagine flat ground. When they are told about the lower field, the barley, the almond trees, they listen politely, as one listens to the old about heaven.')];
  if (end === 'sell') return ['Paid in advance', L(
    `It is quite easy. He wakes up while ${h} is standing over him, and says, “Is it morning?”`,
    has(s, 'den:king') ? 'You had been told by somebody how she wished to be buried. You find that you do not remember who told you, and then that you do. You leave the mask on her. You take the stones away from the step yourself, one at a time, so that people will not fall over them.' : 'The miller finds a robe floating in the canal, and hangs it up to dry. When someone tells him whose it was he takes it down again, and does not know where to put it.',
    has(s, 'yazdgerd') ? '“I said it every night,” he told you, long ago. “Your name.” He had said it again, just then. He had thought that you were the relief.' : has(s, 'sold') && 'That is twice, now, for the same man. The second time was worth less.',
    'The lord of Merv pays what he said. He is a man of his word. Two years later a Turkish prince comes over the river, who had liked the King, and goes about it slowly, and thoroughly, with a list. He starts with Mahoe’s hands. Your name is on the list. It is quite far down. You have time to hear about each of the others.', name,
    'The fire on your hill is let go out by the people who used to keep it. It was not an accident. They had talked it over.')];
  if (end === 'stand') return ['The miller’s guest', L(
    `${h} holds the door until morning. When it is over the lord of Merv is dead on the step, and the last King of Kings walks out over him, with flour on his robe.${has(s, 'sha:mill') ? ' The door is where Shahrak drew it, and the canal, and the one lamp. He had even put in the step.' : ''}`,
    has(s, 'yazdgerd') ? '“You had no bread that time either,” says the King. He lives another nine years, on roads, in other people’s houses, with you beside him. Nobody ever calls him anything but King.' : has(s, 'sold') ? `On the second night, by the fire, you tell him about a road, and a boy who was chased along it, and the price. He says nothing until the wood has burned through. “I have been wondering for twenty years,” says the King, “who would come.” He is killed within the month, somewhere else, by somebody else, for his jewels. You were with him.` : 'He is killed a month later, somewhere else, by somebody else, for his jewels. But not there, and not that night, and not in front of you.', boar, name, days, shy,
    has(s, 'letter') && 'He has a letter with him that was meant for another man: “When the pulpit stands beside the throne.” Rostam’s brother gave it to him at Rayy. He knows it by heart. He asks you to keep it, since you have had it once before.',
    'The songs say he died in the mill. The songs like a mill. Your family knows better, and tells it once a year.')];
  if (end === 'east') return ['The road to China', L(
    `It takes three years. The Emperor of the Tang gives the prince a title, a house, and command of an army that does not exist. ${h} is given a horse, and a rank with nine syllables.`,
    has(s, 'aza:east') && 'There is a sack of dried apricots in the house, which nobody is allowed to eat. When the prince’s children are old enough you empty it out on the floor, and read to them.',
    has(s, 'kingslept') && 'The prince asks you once what his father was like. You tell him that he could not sleep, and that he asked how one makes people stay, and that there had been a goose in it.', boar, name, days, shy,
    'In Chang’an there is a street with a house of fire in it, which the Emperor has allowed, as one allows a guest his slippers. The prince goes there every evening. He never stops looking west after dinner. Your grandchildren think it is something that the old do.')];
  return ['The terms', L(
    `The commander sits down on the grass, holding his side, and laughs. “Good,” he says. “I was worried you would be nobody.” ${has(s, 'sal:gate') ? 'He takes Salim’s paper, and puts his own seal under it, and does not strike out the filly.' : 'The terms are written on the spot, and they are kept.'}`,
    boar, name, days, shy, has(s, 'as:done', 'as:lit') && link(s, 'aspa:') ? 'On the north hill somebody still lights a fire at dusk. The new governor asks what it is for. He is told, and has a load of wood sent up.' : false,
    has(s, 'aza:book') ? 'The fire on your hill is still burning two hundred years later. The tax is annoying. The water is yours. Then one spring they dig up the floor to mend the altar, and find lead, and inside the lead eleven volumes, quite dry. A grandson of your grandson, with a long Arabic name, reads for nine days without stopping, and sits down to write to a man at Tus, who is said to be making a poem.' : 'The fire on your hill is still burning two hundred years later. The tax is annoying. The water is yours. A grandson of your grandson, with a long Arabic name, writes down everything he can remember of the old kings, so that somebody can make a poem of it.')];
}
