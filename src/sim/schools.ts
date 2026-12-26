// Six schools of fighting. What is learned in them is not strength: each lesson makes something happen in one situation, and a man who does not bring that situation about has no use for it.
// No fighting book of the Sasanians has come down to us. The lessons are made up, from what the weapons do and from what later Persian and European teachers wrote.
import type { WeaponDef } from './weapons';

export type School = 'sword' | 'mace' | 'axe' | 'spear' | 'hands' | 'saddle';
/** How a blow was begun: what went before it, and what his feet were doing. */
export type Moment = 'answer' | 'feint' | 'slip' | 'back' | 'run' | 'low' | 'air' | 'turn' | 'third' | 'hit' | 'stopped' | 'drawn' | 'over' | 'rise' | 'riding' | 'gallop';
/** What the other man was doing when it reached him, and where it did. */
export type State = 'leg' | 'arm' | 'head' | 'striking' | 'spent' | 'running' | 'guarding' | 'rider' | 'held';
/** When a lesson counts: a blow is begun; it is about to bite; it has landed; it was stopped; it met nothing; you stopped his; you feinted; a kick, a shove, a hand on him, a fist, a step aside. */
export type At = 'start' | 'bite' | 'land' | 'stopped' | 'miss' | 'parry' | 'feint' | 'kick' | 'shove' | 'grab' | 'punch' | 'dodge' | 'struggle';
export interface Lesson {
  id: string; school: School; name: string; /** What to do. */ how: string; /** What comes of it. */ gives: string;
  at: At; cut?: boolean; when?: Moment[]; foe?: State[];
  /** The gathering is this much of what it was. */ quick?: number; /** No guard holds it. */ heavy?: boolean; /** A blow that armour stopped does not spoil it. */ rooted?: boolean; /** How much more it bites, or crushes. */ bite?: number;
  /** What it does to his footing, how long he is dazed, how long his guard is flung open, what breath it costs him. */ shake?: number; stun?: number; open?: number; sap?: number; /** What he holds falls. */ drop?: boolean;
  /** What it gives back. */ breath?: number; /** How soon you are ready again. */ short?: number; pull?: number;
}
export const LESSONS: Lesson[] = [
  { id: 'sword_slide', school: 'sword', name: 'Down the blade', how: 'Stop a blow, then thrust.', gives: 'The point goes in along his own blade, much sooner than a cut would.', at: 'start', cut: false, when: ['answer'], quick: 0.72 },
  { id: 'sword_lie', school: 'sword', name: 'The honest face', how: 'Feint, then cut or thrust in earnest.', gives: 'The real one comes at once.', at: 'start', when: ['feint'], quick: 0.7 },
  { id: 'sword_slip', school: 'sword', name: 'Out by the side door', how: 'Step aside, and strike as your foot comes down.', gives: 'The blow is already half way there.', at: 'start', when: ['slip'], quick: 0.66 },
  { id: 'sword_leave', school: 'sword', name: 'Cut and leave', how: 'Land a cut while you are stepping back.', gives: 'You are ready again before he has looked down.', at: 'land', cut: true, when: ['back'], short: 0.35, breath: 0.05 },
  { id: 'sword_third', school: 'sword', name: 'The third wave', how: 'Cut from side to side without a stop.', gives: 'The third goes through a guard.', at: 'start', cut: true, when: ['third'], heavy: true },
  { id: 'sword_first', school: 'sword', name: 'The shorter road', how: 'Hit a man while he is gathering his own blow.', gives: 'It dies in his arm, and you get your breath.', at: 'land', foe: ['striking'], stun: 0.32, breath: 0.12 },
  { id: 'sword_hand', school: 'sword', name: 'The hand that holds', how: 'Draw a cut right back, and land it on an arm.', gives: 'He lets go of what he has in it.', at: 'land', cut: true, when: ['drawn'], foe: ['arm'], drop: true, sap: 0.15 },
  { id: 'sword_half', school: 'sword', name: 'Half the sword', how: 'Draw a thrust right back.', gives: 'Your other hand goes to the blade. It gets through mail that would have turned it.', at: 'bite', cut: false, when: ['drawn'], bite: 1.5 },

  { id: 'mace_on', school: 'mace', name: 'Let it go round', how: 'Miss.', gives: 'The weight takes it round again. You are ready far sooner, and it cost you nothing.', at: 'miss', short: 0.3, breath: 0.07 },
  { id: 'mace_bell', school: 'mace', name: 'The bell', how: 'Hit his guard. Then hit it again.', gives: 'What he stops goes up his arms, and takes his breath with it.', at: 'stopped', sap: 0.17, shake: 0.12 },
  { id: 'mace_helm', school: 'mace', name: 'A ringing helmet', how: 'Hit him on the head.', gives: 'The helmet may hold. He will still not know, for a moment, which way he was facing.', at: 'land', foe: ['head'], stun: 0.65 },
  { id: 'mace_knee', school: 'mace', name: 'The knee first', how: 'Crouch, and hit a leg.', gives: 'He comes down to where you are.', at: 'land', when: ['low'], foe: ['leg'], shake: 0.6 },
  { id: 'mace_cart', school: 'mace', name: 'As a cart comes', how: 'Begin a blow, and mean it.', gives: 'While it gathers, nothing that your armour stops will make you let go of it.', at: 'start', rooted: true },
  { id: 'mace_again', school: 'mace', name: 'And again', how: 'Land a blow, and strike again straight after.', gives: 'The second one comes much sooner than anybody expects of a mace.', at: 'start', when: ['hit'], quick: 0.68 },
  { id: 'mace_roof', school: 'mace', name: 'Off the roof', how: 'Bring it straight down on his guard.', gives: 'The guard holds. He goes down under it all the same.', at: 'stopped', when: ['over'], shake: 0.6 },
  { id: 'mace_boards', school: 'mace', name: 'Boards are only wood', how: 'Draw a blow right back, and hit his guard with it.', gives: 'It holds, and swings open like a gate.', at: 'stopped', when: ['drawn'], open: 0.8, stun: 0.2 },

  { id: 'axe_beard', school: 'axe', name: 'The beard of the axe', how: 'Cut upwards into his guard.', gives: 'The hook catches the rim or the wrist, and pulls it aside.', at: 'stopped', when: ['rise'], open: 0.75, pull: 60 },
  { id: 'axe_wood', school: 'axe', name: 'Firewood', how: 'Cut at a leg.', gives: 'It goes a good deal deeper there.', at: 'bite', cut: true, foe: ['leg'], bite: 1.5 },
  { id: 'axe_run', school: 'axe', name: 'Out of the trees', how: 'Strike at a run.', gives: 'No guard stops it.', at: 'start', when: ['run'], heavy: true },
  { id: 'axe_haft', school: 'axe', name: 'The other end', how: 'Shove a man who is guarding.', gives: 'The haft goes in under his guard and lifts it.', at: 'shove', foe: ['guarding'], open: 0.7, stun: 0.25 },
  { id: 'axe_round', school: 'axe', name: 'Round the head', how: 'When a blow is stopped, strike again from anywhere.', gives: 'It bounces off, goes round your head, and is back.', at: 'start', when: ['stopped'], quick: 0.62 },
  { id: 'axe_sky', school: 'axe', name: 'Down from above', how: 'Strike down out of a jump.', gives: 'All of you is behind it.', at: 'bite', when: ['air'], bite: 1.6 },
  { id: 'axe_stay', school: 'axe', name: 'While he is busy', how: 'Let him miss, and then cut.', gives: 'It bites deeper into a man who is still following his own blow.', at: 'bite', cut: true, foe: ['spent'], bite: 1.4 },
  { id: 'axe_rim', school: 'axe', name: 'Under the rim', how: 'Strike from a crouch.', gives: 'It comes up from below sooner than he can look down.', at: 'start', when: ['low'], quick: 0.72 },

  { id: 'spear_come', school: 'spear', name: 'Let him come', how: 'Thrust at a man who is running at you.', gives: 'He stops. All of him stops, starting with the part on the point.', at: 'land', cut: false, foe: ['running'], shake: 1, stun: 0.5 },
  { id: 'spear_two', school: 'spear', name: 'Twice through one hole', how: 'Land a thrust, and thrust again.', gives: 'It has hardly come out before it goes back.', at: 'start', cut: false, when: ['hit'], quick: 0.6 },
  { id: 'spear_road', school: 'spear', name: 'The long goodbye', how: 'Thrust while you walk backwards.', gives: 'The point goes out quicker than your feet go back.', at: 'start', cut: false, when: ['back'], quick: 0.7 },
  { id: 'spear_reap', school: 'spear', name: 'The reaper', how: 'Swing the shaft at his shins.', gives: 'It does not cut much. It takes his feet away.', at: 'land', cut: true, foe: ['leg'], shake: 0.8 },
  { id: 'spear_butt', school: 'spear', name: 'The end he forgot', how: 'Stop a blow, then swing.', gives: 'The butt is round before his weapon is home.', at: 'start', cut: true, when: ['answer'], quick: 0.62 },
  { id: 'spear_eyes', school: 'spear', name: 'At the eyes', how: 'Feint at a man who is guarding.', gives: 'He throws his guard up against a point that never came, and stands there open.', at: 'feint', foe: ['guarding'], open: 0.55 },
  { id: 'spear_gate', school: 'spear', name: 'Through the gate', how: 'Thrust at a run.', gives: 'No guard holds it.', at: 'start', cut: false, when: ['run'], heavy: true },
  { id: 'spear_keep', school: 'spear', name: 'Keep him there', how: 'Thrust into his guard.', gives: 'It pushes him back on his heels, and you have it back at once.', at: 'stopped', cut: false, shake: 0.14, short: 0.45, pull: -70 },

  { id: 'hand_arm', school: 'hands', name: 'I will take that', how: 'Seize a man while he gathers a blow.', gives: 'You have him by the wrist, and he has nothing in his hand.', at: 'grab', foe: ['striking'], drop: true },
  { id: 'hand_heel', school: 'hands', name: 'The standing leg', how: 'Kick a man in the middle of his own blow.', gives: 'He had only the one foot on the ground.', at: 'kick', foe: ['striking'], shake: 0.7 },
  { id: 'hand_brow', school: 'hands', name: 'The ridge of the helmet', how: 'Strike a man whom you are holding.', gives: 'You do not use your fist. He sees stars, and you keep hold.', at: 'punch', foe: ['held'], stun: 0.45, shake: 0.2 },
  { id: 'hand_door', school: 'hands', name: 'Into the opening', how: 'Stop a blow, then shove.', gives: 'You are inside his arms, and he goes over backwards.', at: 'shove', when: ['answer'], shake: 0.75 },
  { id: 'hand_boot', school: 'hands', name: 'The boot on the boss', how: 'Kick a man who is guarding.', gives: 'It takes the wind out of him as well as the guard.', at: 'kick', foe: ['guarding'], sap: 0.22, open: 1.15 },
  { id: 'hand_eel', school: 'hands', name: 'The eel', how: 'Shove when somebody holds you.', gives: 'You are out in half the time.', at: 'struggle', bite: 1.9 },
  { id: 'hand_step', school: 'hands', name: 'A light foot', how: 'Step aside.', gives: 'It costs you next to nothing.', at: 'dodge', breath: 0.075 },
  { id: 'hand_back', school: 'hands', name: 'After you', how: 'Shove a man who has just missed.', gives: 'You only help him along. He goes the rest of the way by himself.', at: 'shove', foe: ['spent'], shake: 0.6 },

  { id: 'saddle_pass', school: 'saddle', name: 'As you go by', how: 'Cut from a horse at full stretch.', gives: 'You hold the edge out and let the horse do the cutting.', at: 'bite', cut: true, when: ['gallop'], bite: 1.45 },
  { id: 'saddle_lance', school: 'saddle', name: 'The knee against the horn', how: 'Thrust or couch the lance from the saddle, drawn right back.', gives: 'It goes in as if there were a wall behind you.', at: 'bite', cut: false, when: ['riding', 'drawn'], bite: 1.35 },
  { id: 'saddle_both', school: 'saddle', name: 'Both sides of the neck', how: 'From the saddle, cut on one side and then on the other.', gives: 'The second comes across at once.', at: 'start', cut: true, when: ['riding', 'turn'], quick: 0.62 },
  { id: 'saddle_reins', school: 'saddle', name: 'Down you come', how: 'On your own feet, hit a man on a horse.', gives: 'He has a long way to fall, and starts at once.', at: 'land', foe: ['rider'], shake: 0.8 },
  { id: 'saddle_rest', school: 'saddle', name: 'The horse is not tired', how: 'Stop a blow in the saddle.', gives: 'You get your breath back while he turns.', at: 'parry', when: ['riding'], breath: 0.16 },
  { id: 'saddle_round', school: 'saddle', name: 'Past him already', how: 'Miss, in the saddle.', gives: 'You are ready again before you have turned.', at: 'miss', when: ['riding'], short: 0.25, breath: 0.05 },
  { id: 'saddle_crown', school: 'saddle', name: 'At the crown', how: 'From a horse, hit a man on the head.', gives: 'He sits down where he is.', at: 'land', when: ['riding'], foe: ['head'], shake: 0.9 },
  { id: 'saddle_answer', school: 'saddle', name: 'Over the pommel', how: 'Stop a blow in the saddle, and strike.', gives: 'The answer is there while he is still level with you.', at: 'start', when: ['riding', 'answer'], quick: 0.66 },
];
const BY = new Map(LESSONS.map((l) => [l.id, l]));
export const lessonOf = (id: string): Lesson | undefined => BY.get(id);
export const SCHOOLS: Record<School, { name: string; about: string }> = {
  sword: { name: 'The sword', about: 'Time, and the point.' }, mace: { name: 'The mace', about: 'Weight, and patience with it.' }, axe: { name: 'The axe', about: 'The hook, and the way it comes back.' },
  spear: { name: 'The spear', about: 'Distance, and keeping it.' }, hands: { name: 'The hands', about: 'What is left when he is too near.' }, saddle: { name: 'The saddle', about: 'Two animals doing one thing.' },
};
/** Which school teaches this weapon. */
export const schoolOf = (d?: Pick<WeaponDef, 'id' | 'sharp' | 'couch' | 'bow'> | null): School | null => (!d || d.bow ? null : d.id === 'axe' ? 'axe' : d.couch || d.id === 'spear' ? 'spear' : d.sharp ? 'sword' : 'mace');
/** Two lessons that know each other: a man who has had both can do something that neither of them taught him. */
export interface Pair { id: string; of: [string, string]; name: string; way: string }
const pair = (a: string, b: string, name: string, way: string): Pair => ({ id: `${a}+${b}`, of: [a, b], name, way });
export const PAIRS: Pair[] = [
  pair('sword_slide', 'sword_slip', 'Leaving by the window', 'Stop a blow, then step aside. The step takes you round to his flank, not away from him, and your answer waits until you are there.'),
  pair('sword_leave', 'sword_third', 'Back for his hat', 'Land a cut while you step back. The next cut, from any side, goes through a guard.'),
  pair('mace_on', 'mace_again', 'Water on the mill', 'Miss, and swing again at once. It is already on its way round: it comes sooner, and as hard as if you had drawn it right back.'),
  pair('mace_bell', 'mace_boards', 'The same plank twice', 'Hit his guard, then hit it again straight after. A shield splits in half the time. A weapon is knocked aside.'),
  pair('axe_beard', 'axe_haft', 'Pull, then push', 'Cut upwards into his guard, and shove while the hook still has him. You need not get the axe back first, and he goes over.'),
  pair('axe_run', 'axe_sky', 'The tree comes too', 'Jump from a run. You go half as far again, and the blow you land out of it takes his balance.'),
  pair('spear_keep', 'spear_road', 'The ferryman', 'Thrust into his guard while you walk back. You push off from him as from a bank, and the next thrust carries you all the way over again.'),
  pair('spear_eyes', 'spear_reap', 'Look, a heron', 'Feint at a man who is guarding, then swing at his shins. He is still looking up, and it comes in half the time.'),
  pair('hand_brow', 'hand_door', 'He was just leaving', 'Seize a man, strike him at once, then shove. He forgets to struggle, flies twice as far, and takes with him whoever stands behind.'),
  pair('hand_step', 'hand_back', 'Do not let me keep you', 'Step aside while he strikes, then shove. The step takes you round him, and he goes the way he was going, and down.'),
  pair('saddle_rest', 'saddle_answer', 'The horse has an opinion', 'Stop a blow in the saddle while you ride on. The horse puts its shoulder into him.'),
  pair('saddle_lance', 'saddle_round', 'And out the other side', 'Land a lance or a thrust from the saddle, drawn right back. The horse does not slow for it, and you are ready again at once.'),
];
export const pairOf = (id: string) => PAIRS.find((p) => p.id === id);
export const pairsOf = (have: string[]) => PAIRS.filter((p) => p.of.every((k) => have.includes(k)));
/** What this lesson would make with those he has had already. */
export const pairWith = (have: string[], id: string) => (have.includes(id) ? [] : PAIRS.filter((p) => p.of.includes(id) && p.of.some((k) => have.includes(k))));
/** Whether a lesson has anything to do with the weapon in his hand. */
export const suits = (l: Lesson, weapon: School | null) => l.school === 'hands' || l.school === 'saddle' || l.school === weapon;
