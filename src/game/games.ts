// The games outside the walls: three bouts with the edges bound in felt, before a crowd, and nobody is meant to die of it. One set of games in each part of the story.
// Contests of arms before the King are well attested (the inscription of Shapur at Hajjiabad boasts of an arrow shot; the art is full of men fighting two and two). These rules, the judges and everybody in it are made up.
import { makeRng } from '../sim/rng';
import { FOES } from './people';
import type { Saga } from './saga';
import type { Scene } from './scenes';

export interface Games { act: number; /** Which bout: 0, 1, 2. */ n: number; men: [string, string][]; /** What he has put on himself. */ bet: number; /** What came of the last one. */ last: string }
export const TOUCHES = 5, ENTRY = 15, STAKE = 40;
/** Who wins it when you do not. He is there every time, and gets older with you. */
export const VANDOY = 'Vandoy';
const FIRST = ['roman', 'daylamite', 'arab', 'rebel'], THEN = ['karin', 'nakharar', 'khazar', 'hephthalite', 'guard'];
export const FIELDS: Scene['place'][] = ['desert', 'shore', 'desert', 'shore', 'desert'];
const met = (s: Saga) => s.flags.filter((f) => f.startsWith('games:won')).length, lost = (s: Saga) => s.flags.filter((f) => f.startsWith('games:lost')).length;
export const gamesOpen = (s: Saga) => s.stage === 'market' && !s.flags.includes('games:' + s.act);
export function enter(s: Saga, bet: boolean): boolean {
  const cost = ENTRY + (bet ? STAKE : 0); if (!gamesOpen(s) || s.silver < cost) return false; const g = makeRng(s.seed * 41 + s.act * 977 + 5), one = (l: string[]) => l[Math.floor(g() * l.length)], a = one(FIRST), b = one(THEN);
  s.silver -= cost; s.flags.push('games:' + s.act); s.games = { act: s.act, n: 0, men: [[a, one(FOES[a].names)], [b, one(FOES[b].names)], ['mihran', VANDOY]], bet: bet ? STAKE : 0, last: '' }; s.scene = 'games'; s.stage = 'ready'; return true;
}
const OPEN = [
  'There is a rope round a piece of grass, and a crowd round the rope, and a man selling chickpeas round the crowd. They bind your edges in felt with a red thread. A blow that lands is one touch. A blow that would have killed is two. Five touches, says the judge, and if anybody dies he will be very cross.',
  'The rope has been let out. There are twice as many of them now, and the chickpeas have gone up. The judge has asked for a chair.',
];
const CHAMPION = (s: Saga) => (met(s) ? `Vandoy, of the House of Mihran. ${met(s) > 1 ? 'He has stopped asking who is in the other tent.' : 'He has not been beaten here since he was nineteen, except once.'} He has a new thread on his sword, the same red as yours. “I have been thinking about your left foot,” he says. “For years, I am sorry to say.”`
  : lost(s) ? 'Vandoy again. He has won it so often that they no longer give him a cup, but simply point at where the cup would be. “You were better than you thought last time,” he says. “I did not like to tell you while you were lying down.”'
  : 'The last one is Vandoy, of the House of Mihran. He has won this every year since he was nineteen. He is eating a pear. He finishes it, and looks for somewhere to put the core, and gives it to the judge.');
const LAND: [string, string] = ['He takes his helmet off, shakes your hand, and tells the crowd that the sun had been in his eyes. It is a cloudy day. They love him for it.', 'He sits down on the grass and laughs until somebody brings him water. “What was that?” he asks. “Do that again, slowly.”'];
export function gamesScene(s: Saga): Scene {
  const G = s.games!, [id, name] = G.men[G.n], ride = G.n === 1 && !!s.hero.horse;
  return { id: 'games', acts: [], row: 'duel', title: ['The games: the first bout', ride ? 'The games: on horseback' : 'The games: the second bout', 'The games: the last bout'][G.n], place: ride ? 'desert' : FIELDS[s.act] ?? 'desert', sky: G.n === 2 ? 'dusk' : undefined, men: [id], names: [name], ride, touch: ride ? 3 : TOUCHES,
    text: `${G.last ? G.last + ' ' : ''}${G.n === 2 ? CHAMPION(s) : OPEN[G.n]}${ride ? ' The second bout is ridden, because it always has been, and it goes to three touches, because the horses get bored.' : ''}`, says: ['Mind the chickpeas.', 'Shall we give them something to look at?', 'After you.'][G.n], pay: 0, fame: [2, 4, 12][G.n], settled: true,
    after: `${met(s) ? 'They give you the cup, and it is the same cup. Your own name is on it already, spelt a different way.' : 'They give you the cup. It has a pheasant on it, and nineteen names, and seventeen of them are Vandoy.'} He comes over and looks at it with you. “I will tell you what it is good for,” he says. “It holds exactly enough pears.”` };
}
/** One bout is over. True if there is another. */
export function boutWon(s: Saga): boolean { const G = s.games!; G.last = LAND[G.n] ?? ''; if (G.n < 2) { G.n++; return true; } s.flags.push('games:won:' + s.act); s.silver += G.bet * 3; s.games = null; return false; }
export function boutLost(s: Saga): string { const G = s.games!, name = G.men[G.n][1]; if (G.n === 2) s.flags.push('games:lost:' + s.act); s.games = null; return `${name} helps you up. ${G.n === 2 ? 'He gives you half a pear. The crowd shouts for both of you, but not equally.' : 'You watch the rest of it from behind the rope, with chickpeas.'}${G.bet ? ' The man who held your silver has gone to see about a horse.' : ''}`; }
