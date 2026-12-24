// Gifts seen in dreams: figures out of the old book, and what each lends to a man who fights.
import type { Gifts } from '../sim/fighter';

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

