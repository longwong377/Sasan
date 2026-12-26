// A man rides over with his hands open. Every people on the march wants something else, and can be spoken to about it once.
// All of these talks are made up. That such bargains were struck (tribute, hired hillmen, captives bought back, towns let in on terms) is not: see docs/SOURCES.md.
import type { Saga } from './saga';
import { type Army, onwards, type Side } from './front';

export interface Offer { say: string; /** What it takes. */ cost?: number; note: string; /** Why it cannot be said, if it cannot. */ bar?: string | false; /** Does it, and says what came of it. */ do: (s: Saga, a: Army) => string }
/** How a people thinks of the house: up for bargains kept and help given, down for armies broken. */
export const tie = (s: Saga, k: Side): number => s.front?.ties?.[k] ?? 0;
export const bind = (s: Saga, k: Side, by: number) => { const f = s.front; if (f) (f.ties ??= {})[k] = Math.max(-4, Math.min(4, tie(s, k) + by)); };
const leave = (s: Saga, a: Army) => { const f = s.front!; f.armies = f.armies.filter((q) => q !== a); }, gain = (s: Saga, kind: string, n: number) => { s.men[kind] = (s.men[kind] ?? 0) + n; };
const ease = (s: Saga, a: Army, by: number) => { const f = s.front!; if (f.towns[a.at] !== undefined) f.towns[a.at] += by; };
/** The biggest of the others: somebody to set him on. */
const other = (s: Saga, a: Army) => s.front!.armies.filter((q) => q !== a && q.side !== a.side && !q.hunts).sort((p, q) => q.n - p.n)[0];
/** What it would cost, by how well you are known there. */
const dear = (s: Saga, k: Side, n: number) => Math.max(5, Math.round((n * (1 - 0.12 * tie(s, k))) / 5) * 5);
const strike = (s: Saga, a: Army, by: number): string => { const o = other(s, a)!; o.n = Math.max(12, o.n - by); return o.captain; };

const SAY: Record<Side, (s: Saga, a: Army) => Offer[]> = {
  rebel: (s, a) => [
    { say: 'Ask him what he was promised', cost: dear(s, 'rebel', 45), note: 'Five of his men stay with you.', do: () => { leave(s, a); gain(s, 'spearman', 5); return `Land, says ${a.captain}, and his back pay. The land was going to be somebody else’s. You give him the back pay. He counts it twice and goes home to his wife, and five of his men, who have no wives, stay.`; } },
    { say: 'Let him see whose banner it is', note: 'They have to have heard of you.', bar: s.fame < 45 && 'You are not well enough known. Renown 45.', do: () => { leave(s, a); return `${a.captain} rides out alone, and looks at the banner for some time, and at you. “I was at a wedding in that house,” he says. In the morning there is nobody there, and the fires are still warm.`; } },
  ],
  roman: (s, a) => [
    { say: 'Offer him a truce, in writing', cost: dear(s, 'roman', 35), note: 'He will not fight until it runs out: four more steps for the town.', bar: s.front!.towns[a.at] === undefined && 'The town is already his. He has nothing to wait for.', do: () => { ease(s, a, 4); return `It takes nine hours, and three languages, and there is a clause about firewood. ${a.captain} shakes your hand at the end of it. He says that it was the best day he has had since they landed.`; } },
    { say: 'Buy back the men he has taken', cost: dear(s, 'roman', 40), note: 'Seven spearmen, more or less fed.', do: () => { gain(s, 'spearman', 7); return 'They come across one at a time, and a clerk crosses each of them off. The last one had been teaching the clerk backgammon. They had not finished the game.'; } },
  ],
  turk: (s, a) => [
    { say: 'Give him your horse', note: 'He will go home for it.', bar: !s.hero.horse && 'You have no horse to give.', do: () => { s.hero.horse = null; leave(s, a); return `${a.captain} walks round her twice and looks at her feet. Then he gets off his own, and up on yours, and turns her, and his whole army gets up out of the grass and goes with him. It was never about the town.`; } },
    { say: 'Tell him of a richer town', note: 'He moves on to it. They will know who sent him.', bar: !onwards(s.front!, s.act, a.at, s.front!.armies.map((q) => q.at)) && 'There is no other town left.', do: () => { const was = a.at, to = onwards(s.front!, s.act, a.at, s.front!.armies.map((q) => q.at))!; a.at = to; a.off = 2; s.dread++; return `You say the word ${to}. ${a.captain} repeats it, to be sure that he has it right. ${was} rings its bells for you all night. You do not hear what they do in ${to}.`; } },
  ],
  arab: (s, a) => [
    { say: 'Ask what terms the town would get', note: 'The town is given up, unhurt, and its garrison comes to you: eight spearmen.', bar: s.front!.towns[a.at] === undefined && 'The town has had its terms already.', do: () => { delete s.front!.towns[a.at]; leave(s, a); gain(s, 'spearman', 8); return `A tax, he says, and the walls stay up, and nobody goes into anybody’s house. You read it out from the gate yourself. ${a.at} opens in the morning. The garrison marches out past you with its spears. Nobody in either army looks at anybody.`; } },
    { say: 'Eat with him, and ask for time', cost: dear(s, 'arab', 15), note: 'Two more steps for the town. He will remember that you came.', bar: s.dread >= 5 && 'He has heard what your house does to people, and he does not eat with it.', do: () => { ease(s, a, 2); bind(s, 'arab', 1); return `There are dates, and one bowl, and everyone puts his hand in it, the captain and the cook. ${a.captain} asks how your king eats. You tell him. He thinks about that. “Until the new moon, then,” he says.`; } },
  ],
  hills: (s, a) => [
    { say: 'Ask what they are being paid', cost: dear(s, 'hills', s.house === 'Lashkar' ? 30 : 55), note: 'Whatever it is, you pay more. Eight Daylamites.', do: () => { leave(s, a); gain(s, 'daylamite', 8); return `They are being paid in promises. You put a bag on a stone. ${a.captain} looks at the bag, and shouts something up the hill, and the hill gets up. Eight of them come with you. The others are going to go home and tell everyone the price.`; } },
    { say: 'Drink with them', note: s.house === 'Lashkar' ? 'It turns out that you are related.' : 'It takes a head, and some renown.', bar: s.house !== 'Lashkar' && s.fame < 30 && 'They do not drink with nobodies. Renown 30.', do: () => { leave(s, a); s.hero.blood = Math.max(0.7, s.hero.blood - 0.12); return `You remember the first song. You are told that there were eleven, and that you led the ninth. When you can stand up again they have gone, and somebody has put your boots on you, on the wrong feet, and a sheepskin over the top.`; } },
  ],
  armenia: (s, a) => [
    { say: 'Remind him whose fathers rode together', note: other(s, a) ? 'He will turn on the others in the field.' : 'He will take his horsemen home.', bar: s.dread >= 4 ? 'He has heard what your house does to people. He crosses himself.' : s.fame < 50 && tie(s, 'armenia') < 1 && 'He asks who your father was, and has not heard of him. Renown 50.', do: () => { const him = other(s, a) ? strike(s, a, 14) : ''; leave(s, a); return `“At Avarayr,” says ${a.captain}, “they were on opposite sides.” You say that they had been together, then, in a manner of speaking. He has to turn away. ${him ? `The next that anybody hears of him, he has ridden through the camp of ${him} from one end to the other, in the rain, and gone home.` : 'He goes home in the morning, by the road past his church.'}`; } },
    { say: 'Give him a letter for his bishop', cost: dear(s, 'armenia', 30), note: 'No taxes on the church this year. He stands still for it: three steps for the town.', bar: s.front!.towns[a.at] === undefined && 'It is too late for letters.', do: () => { ease(s, a, 3); bind(s, 'armenia', 1); return `${a.captain} cannot read Persian and says so. His priest reads it out. There is a silence, and then the priest reads one line of it again, by himself, not aloud.`; } },
  ],
  huns: (s, a) => [
    { say: 'Pay him what his grandfather was paid', cost: dear(s, 'huns', 25), note: 'He goes. There will be more of them in the next part.', do: () => { leave(s, a); s.front!.paid = (s.front!.paid ?? 0) + 1; return `There was a king of kings once who paid this every year, and ${a.captain} knows the sum to the last coin. He bites one of them, for the form of it. “My cousins will be so pleased,” he says.`; } },
    { say: 'Hire his swords for a month', cost: dear(s, 'huns', 60), note: other(s, a) ? 'He falls on the biggest of the others.' : 'There is nobody else to set him on.', bar: !other(s, a) && 'There is no other army in the country.', do: () => { const him = strike(s, a, 18); a.n = Math.max(16, a.n - 10); return `He sends the first head back in a melon basket, with the receipt. It has cost ${him} half of what he had. It has not cost ${a.captain} nothing, either. You are not sure which of the two you were hoping for.`; } },
  ],
  khazar: (s, a) => [
    { say: 'Buy the people on the rope', cost: dear(s, 'khazar', 35), note: 'Six who can hold a spear, and the rest can go home.', do: () => { gain(s, 'spearman', 6); s.fame += 3; return `The price is by the head, and children are half. You pay for all of it. There is an old woman on the end of the rope whom nobody had thought to charge for. ${a.captain} throws her in. Six of them ask you for something to hold.`; } },
    { say: 'Ask what the Emperor gave his khagan', cost: dear(s, 'khazar', 50), note: 'A crown and a promise. Offer more.', do: () => { leave(s, a); return `He was given a gold crown off the Emperor’s own head, a banquet, and all of the plates. ${a.captain} got one of the plates. He shows it to you. You have a great many plates sent over from the house. By noon the plain is empty, except for some straw that they were packed in.`; } },
  ],
};
/** What can be said to him, if he is a man who can be spoken to. */
export const offers = (s: Saga, a: Army): Offer[] => (a.foe || a.asked || a.hunts ? [] : SAY[a.side](s, a).map((o) => ({ ...o, bar: o.bar || ((o.cost ?? 0) > s.silver && 'You have not got the silver.') })));
/** It is said once. */
export function parley(s: Saga, id: number, k: number): string | null {
  const a = s.front?.armies.find((q) => q.id === id), o = a && offers(s, a)[k]; if (!a || !o || o.bar || s.stage !== 'map') return null; a.asked = true; s.silver -= o.cost ?? 0; const t = o.do(s, a); bind(s, a.side, 1); s.front!.news = [t]; return t;
}
/** Two bargains kept, and they send somebody to a great day. */
export const FRIENDS: Partial<Record<Side, { say: string; kind: string; n: number }>> = {
  hills: { say: 'The hill people have heard that you pay. They have come down with their axes, singing.', kind: 'daylamite', n: 8 }, armenia: { say: 'There is a cross on a lance behind your left. The Armenians have come, and will not say who asked them.', kind: 'nakharar', n: 6 },
  huns: { say: 'Some Hephthalites have ridden four hundred miles to see how it ends. They have a bet on you.', kind: 'hunlancer', n: 6 }, khazar: { say: 'There are horsemen on the ridge with plaits down their backs. One of them is waving a silver plate.', kind: 'khazar', n: 6 }, turk: { say: 'Turks, on small horses. The one in front is riding a mare that you know.', kind: 'turk', n: 6 },
};
