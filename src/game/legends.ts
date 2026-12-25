// Gifts seen in dreams: figures out of the old book, and what each lends to a man who fights.
import type { Gifts } from '../sim/fighter';

export interface Boon { id: string; name: string; tale: string; effect: (n: number) => string; give: (g: Gifts, n: number) => void; max: number; /** What it changes in the way you fight. */ way?: string; /** Strong, with a price. */ dark?: boolean }
const pc = (v: number) => `${Math.round(v * 100)}%`;
export const BOONS: Boon[] = [
  { id: 'rostam', name: 'Rostam’s arm', tale: 'He pulled a tree from the ground, put an ox on it, and called it a spit.', way: 'Draw a blow right back, and if it lands the man is thrown off balance.', effect: (n) => `Every blow lands ${pc(0.1 * n)} harder.`, give: (g, n) => { g.edge *= 1 + 0.1 * n; g.crush *= 1 + 0.1 * n; }, max: 3 },
  { id: 'rakhsh', name: 'Rakhsh’s wind', tale: 'The dappled horse that killed a lion while his master slept, and was scolded for it.', way: 'A man who falls to you gives you your breath back.', effect: (n) => `Effort costs you ${pc(1 - 1 / (1 + 0.3 * n))} less breath.`, give: (g, n) => { g.wind *= 1 + 0.3 * n; }, max: 3 },
  { id: 'simurgh', name: 'The Simurgh’s feather', tale: 'She raised Zal in her nest and gave him a feather to burn when he had need of her.', way: 'When a man falls to you, your own wounds close.', effect: (n) => `Your bleeding stops ${['', 'twice', 'three times', 'four times'][n]} as fast.`, give: (g, n) => { g.clot *= 1 + n; }, max: 3 },
  { id: 'babr', name: 'Babr-e Bayan', tale: 'Rostam’s coat of beast-skin, which neither fire, water nor steel would enter.', way: 'A great blow no longer beats down your guard. It costs you breath instead.', effect: (n) => `Your armour turns ${pc(0.3 * n)} more.`, give: (g, n) => { g.coat *= 1 + 0.3 * n; }, max: 3 },
  { id: 'esfandiyar', name: 'Esfandiyar’s skin', tale: 'Bathed so that no blade could bite him. He closed his eyes in the water.', way: 'Behind a raised guard, whatever still reaches you bites less.', effect: (n) => `Your flesh and bone resist ${pc(0.2 * n)} more.`, give: (g, n) => { g.skin *= 1 + 0.2 * n; }, max: 3 },
  { id: 'kaveh', name: 'Kaveh’s hammer', tale: 'The smith who had lost his sons tied his apron to a spear, and a people walked behind it.', way: 'A mace drawn right back goes through any guard or shield.', effect: (n) => `Maces, fists, boots and pommels hit ${pc(0.22 * n)} harder.`, give: (g, n) => { g.crush *= 1 + 0.22 * n; }, max: 3 },
  { id: 'arash', name: 'Arash’s cast', tale: 'He put his life into one arrow. It flew from dawn to noon, and where it fell was the border.', way: 'Whatever you throw and hit with, knocks him off balance.', effect: (n) => `A javelin in your hand at the start of every fight, thrown ${pc(0.35 * n)} harder.`, give: (g, n) => { g.cast *= 1 + 0.35 * n; }, max: 2 },
  { id: 'siyavash', name: 'Siyavash’s fire', tale: 'To prove himself he rode in white through a mountain of flame, and came out unburnt.', effect: (n) => (n > 1 ? `${['', '', 'Twice', 'Three times'][n]} in each fight, a mortal wound leaves you standing.` : 'Once in each fight, a mortal wound leaves you standing.'), give: (g, n) => { g.ward += n; }, max: 2 },
  { id: 'bahram', name: 'The boar of Bahram', tale: 'The god of victory came running as a boar, sharp in tusk, that kills at a blow.', way: 'Nobody can brace against your charge.', effect: (n) => `You are ${pc(0.3 * n)} harder to stagger.`, give: (g, n) => { g.poise *= 1 + 0.3 * n; }, max: 3 },
  { id: 'tahmuras', name: 'Tahmuras’s bridle', tale: 'He caught the Evil Spirit, saddled him, and rode him around the earth for thirty years.', way: 'Any man you hold, you can throw, however fresh he is.', effect: (n) => `Your holds last ${pc(0.35 * n)} longer. Shoves and throws hit as much harder.`, give: (g, n) => { g.grip *= 1 + 0.35 * n; }, max: 2 },
  { id: 'fereydun', name: 'Fereydun’s oath', tale: 'Three hundred years he had waited, and the cow that nursed him was on his mace.', way: 'The blow that answers a parry falls far harder.', effect: (n) => `Edges and points bite ${pc(0.16 * n)} deeper.`, give: (g, n) => { g.edge *= 1 + 0.16 * n; }, max: 3 },
  { id: 'jamshid', name: 'Jamshid’s cup', tale: 'All seven climes of the world could be seen turning in the wine.', effect: (n) => `When a foe strikes at you, time slows${n > 1 ? ' further' : ''}.`, give: () => {}, max: 2 },
  { id: 'sohrab', name: 'Sohrab’s youth', tale: 'At ten there was no man in his land who would wrestle him.', way: 'A cut that follows from the other side comes quicker still.', effect: (n) => `Your blows gather ${pc(1 - 1 / (1 + 0.1 * n))} faster.`, give: (g, n) => { g.quick *= 1 + 0.1 * n; }, max: 3 },
  { id: 'mihr', name: 'Mihr’s sun', tale: 'He crosses the mountain before the sun does, and sees every promise broken and kept.', way: 'Guard at the last instant, and your breath comes back.', effect: (n) => `Your breath returns ${pc(0.4 * n)} faster.`, give: (g, n) => { g.breath *= 1 + 0.4 * n; }, max: 3 },
  { id: 'zahhak', name: 'Zahhak’s bargain', tale: 'The cook asked one thing: to kiss the king on both shoulders. Two black snakes grew there.', way: 'When a man falls to you the snakes are fed, and for nine seconds your blows fall a third harder.', effect: () => 'Every blow lands a quarter harder and foes lose heart sooner. Your own wounds bleed half as fast again.', give: (g, n) => { g.edge *= 1 + 0.25 * n; g.crush *= 1 + 0.25 * n; g.dread *= 1.35; g.clot *= 0.55; }, max: 1, dark: true },
];
export const boon = (id: string) => BOONS.find((b) => b.id === id)!;
/** Two of them in one man do something that neither does alone. */
export interface Duo { id: string; of: [string, string]; name: string; way: string }
export const DUOS: Duo[] = [
  { id: 'rostam+kaveh', of: ['rostam', 'kaveh'], name: 'The ox and the apron', way: 'Any weapon drawn right back goes through a guard, not only a mace.' },
  { id: 'rakhsh+simurgh', of: ['rakhsh', 'simurgh'], name: 'The nest on the saddle', way: 'Every man who falls to you gives you back a little of the blood you have lost.' },
  { id: 'babr+esfandiyar', of: ['babr', 'esfandiyar'], name: 'Nothing enters', way: 'Great blows on your guard cost you hardly any breath.' },
  { id: 'mihr+fereydun', of: ['mihr', 'fereydun'], name: 'The oath at sunrise', way: 'Guard at the last instant, and the answer falls half as hard again.' },
  { id: 'sohrab+rakhsh', of: ['sohrab', 'rakhsh'], name: 'The colt that was born that night', way: 'Cuts that follow from side to side give you breath.' },
  { id: 'tahmuras+bahram', of: ['tahmuras', 'bahram'], name: 'The saddled boar', way: 'Your charge, your shove and your throw send a man a third further.' },
  { id: 'zahhak+siyavash', of: ['zahhak', 'siyavash'], name: 'Snakes in the fire', way: 'When the snakes are fed they stay awake twice as long, and you are not tired at all.' },
];
export const duosOf = (have: Record<string, number>) => DUOS.filter((d) => d.of.every((k) => (have[k] ?? 0) > 0));
/** What would wake if he dreamt of this one as well, and what might one day. */
export const duoWith = (have: Record<string, number>, id: string) => ({ now: DUOS.filter((d) => d.of.includes(id) && !(have[id] > 0) && d.of.every((k) => k === id || (have[k] ?? 0) > 0)), later: DUOS.filter((d) => d.of.includes(id) && !d.of.some((k) => (have[k] ?? 0) > 0)) });

