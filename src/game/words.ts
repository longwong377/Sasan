// Turns what physically happened into one plain sentence per exchange.
import { WEAPONS } from '../sim/weapons';
import type { FinishKind, SimEvent } from '../sim/types';
import type { PartName } from '../sim/rig';

export const PART_WORDS: Record<PartName, string> = {
  head: 'head', chest: 'chest', pelvis: 'belly', upperArmR: 'right upper arm', foreArmR: 'right forearm', upperArmL: 'left upper arm', foreArmL: 'left forearm',
  thighR: 'right thigh', shinR: 'right shin', footR: 'right foot', thighL: 'left thigh', shinL: 'left shin', footL: 'left foot',
};
export interface Line { text: string; detail: string; tone: 'good' | 'bad' | 'plain' }
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
export const FINISH_WORDS: Record<FinishKind, string> = { behead: 'take his head', impale: 'run him through', open: 'open his belly', crush: 'break his skull', throat: 'cut his throat', cleave: 'end it where he lies', quarter: 'take the arm, then the head', hew: 'cut the leg from under him', split: 'split his skull', face: 'put it through his face', back: 'run him through from behind', spit: 'spit him, and kick him off', pulp: 'beat his head in', stave: 'break his knee, then his skull' };
/** Why the blow landed, as a sentence about whoever took it. */
function because(why: string, mine: boolean) {
  const his = mine ? 'His' : 'Your', he = mine ? 'He' : 'You', was = mine ? 'He was' : 'You were';
  if (why === 'no guard up') return `${he} had no guard up.`; if (/^(both|the )/.test(why)) return `${cap(why)}.`; if (why.startsWith('right guard')) return `${he} had the ${why}.`; if (why.startsWith('guard')) return `${his} ${why}.`; return `${was} ${why}.`;
}
/** The names of keys and buttons as the player has them; set once by the game. */
export const hands = { key: (k: string) => k.replace(/^Key/, ''), strike: () => 'left button' };
/** who: how to name each fighter, by index. */
export type Names = (i: number) => string;

/** What people say of a man's forefathers, said of a man who has none. */
export const lowly = (t: string, act: number) => { const f = (k: string) => (_: string, a: string) => `${a} ${k}`; let v = t.replace(/\b(your|Your|my|My) grandfather\b/g, f('old captain')); if (act < 1) v = v.replace(/\b(your|Your|My) father\b/g, f('captain')); return v; };
/** What is said of a man, said of a woman. */
export const hers = (t: string) => t.replace(/\b(his|him|he|himself|His|Him|He|Himself)\b/g, (w) => ({ his: 'her', him: 'her', he: 'she', himself: 'herself', His: 'Her', Him: 'Her', He: 'She', Himself: 'Herself' })[w]!);
export function describe(e: SimEvent, me: number, name: Names, rider = -1): Line | null {
  const l = tell(e, me, name, rider), q = e as { victim?: number; who?: number }, of = q.victim ?? q.who ?? -1; return l && of !== me && of >= 0 && name(of).startsWith('a woman') ? { ...l, text: hers(l.text), detail: hers(l.detail) } : l;
}
function tell(e: SimEvent, me: number, name: Names, rider: number): Line | null {
  if (e.type === 'beast') {
    if (rider !== me && e.by !== me) return null; const mine = rider === me, whose = mine ? 'your' : rider >= 0 ? `${name(rider)}'s` : 'the', by = e.by >= 0 && !mine; if (e.dead) return { text: `${cap(whose)} horse is down`, detail: mine ? 'Get clear and get up.' : 'He is on his feet like you now, if he can stand.', tone: mine ? 'bad' : 'good' };
    return e.stopped ? { text: `${cap(whose)} horse's armour turned it`, detail: by ? 'Strike behind the saddle, or at the legs.' : '', tone: mine ? 'good' : 'plain' } : e.harm > 0.04 ? { text: `${mine ? 'Your' : cap(whose)} horse is hurt`, detail: mine ? 'It will slow and it may throw you.' : '', tone: mine ? 'bad' : 'good' } : null;
  }
  if (e.type === 'reel') return { text: e.who === me ? 'You lose a stirrup, and hang on by the mane' : `${cap(name(e.who))} reels in the saddle`, detail: e.who === me ? 'Another like that and you are on the ground.' : 'One more will have him out of it.', tone: e.who === me ? 'bad' : 'good' };
  if (e.type === 'mount') return e.thrown ? { text: e.who === me ? 'You are thrown from the saddle' : `${cap(name(e.who))} is out of the saddle`, detail: e.who === me ? 'Up, before he comes round again.' : 'Now, while he is down.', tone: e.who === me ? 'bad' : 'good' } : null;
  if (e.type === 'trample') return e.by === me ? { text: `You rode ${name(e.who)} down`, detail: '', tone: 'good' } : e.who === me ? { text: 'You were ridden down', detail: 'Step aside late, and cut as he passes.', tone: 'bad' } : null;
  if (e.type === 'hit') {
    const mine = e.attacker === me; if (!mine && e.victim !== me) return null; const foe = !mine && e.attacker < 0 ? ({ Elephant: 'the elephant', Trunk: 'the elephant', Hoof: 'the elephant', Arrow: 'an archer', Fire: 'the fire' } as Record<string, string>)[e.weapon] ?? 'someone' : name(mine ? e.victim : e.attacker), part = PART_WORDS[e.part];
    const shot = e.weapon === 'Arrow', bare = ({ Fist: 'fist', Pommel: 'hilt', Boot: 'boot', Kick: 'boot', Shield: 'shield', Hoof: 'foot', Horse: 'horse', Trunk: 'trunk', Elephant: 'weight', Fire: 'heat' } as Record<string, string>)[e.weapon], tool = shot ? 'arrow' : bare ?? { cut: 'edge', thrust: 'point', blunt: /mace/i.test(e.weapon) ? 'mace' : 'blow', flat: 'flat of the blade' }[e.kind], whose = mine ? `${foe}'s` : 'your', by = mine ? (tool.startsWith('flat') ? 'The flat of your blade' : `Your ${tool}`) : cap(tool.startsWith('flat') ? `the flat of ${foe}'s blade` : `${foe}'s ${tool}`);
    const did = e.kind === 'thrust' ? { cut: 'went into', deep: 'sank deep into' } : e.kind === 'cut' ? { cut: 'opened', deep: 'went deep into' } : { cut: 'bruised', deep: 'smashed into' };
    const held = [...e.met].reverse().find((m) => !m.through && !['cloth', 'leather'].includes(m.word)), torn = e.met.filter((m) => m.through && !['cloth', 'leather'].includes(m.word)).map((m) => m.word);
    // What the blow did inside him, unless that says no more than the part it struck.
    const notes = e.notes.filter((n) => !/^(cut deep|cut the flesh|left a bruise)$/.test(n)).slice(0, 2), told = list(notes).replace(/\b(his|him)\b/g, (w) => (mine ? w : w === 'his' ? 'your' : 'you'));
    // In practice nobody is hurt, so say what the blow would have done.
    const owned = told.replace(/\b(broke|crushed|cut|cut into|cut through|split|opened|pierced|cracked|bit into|stove in|laid|glanced off) the (?!flesh|great)/, (_, v) => `${v} ${mine ? 'his' : 'your'} `).replace(/\b(rang|knocked) (his|the) /, (_, v) => `${v} ${mine ? 'his' : 'your'} `);
    const text = e.safe && e.severity === 'fatal' ? `${by} to the ${part} would have killed` : e.safe && e.severity === 'ruined' ? `${by} would have ruined ${whose} ${part}`
      : notes.length && e.severity !== 'graze' ? `${by} ${owned}`
      : e.severity === 'graze' ? (held ? `${cap(whose)} ${held.word} stopped the ${tool.startsWith('flat') ? 'blow' : tool}` : `${by} only grazed ${whose} ${part}`)
      : e.severity === 'ruined' ? `${by} ruined ${whose} ${part}` : e.severity === 'fatal' ? `${by} struck ${whose} ${part}, and that was the end` : `${by} ${did[e.severity]} ${whose} ${part}`;
    const bits: string[] = []; if (torn.length) bits.push(`through the ${list([...new Set(torn)])}`);
    if (e.kind === 'cut' && e.edgeAngle > 0.45) bits.push(`edge turned ${Math.round(e.edgeAngle * 57.3)}\u00b0`); if (e.kind === 'flat') bits.push('edge not aligned');
    if (e.bodyTurn > 1.2) bits.push('body turned into it'); else if (e.bodyTurn < -1.2) bits.push('body turned against it');
    return { text, detail: `${bits.length ? cap(bits.join(', ')) + '. ' : ''}${shot ? (mine ? '' : 'Shield up, or close in.') : because(e.why, mine)}`, tone: mine === (e.severity !== 'graze' || !held) ? 'good' : 'bad' };
  }
  if (e.type === 'sever') { if (e.who !== me && e.by !== me) return null; return { text: e.who === me ? `You lost your ${e.name.replace(/^the /, '')}` : `You took ${name(e.who)}'s ${e.name.replace(/^the /, '')}`, detail: '', tone: e.who === me ? 'bad' : 'good' }; }
  if (e.type === 'splinter') return e.who === me ? { text: 'Your lance flies to pieces', detail: 'Draw something else: wheel or Z.', tone: 'plain' } : { text: `${cap(name(e.who))}'s lance flies to pieces`, detail: '', tone: 'plain' };
  if (e.type === 'split') return e.who === me ? { text: 'Your shield is in pieces', detail: 'Parry with the blade now.', tone: 'bad' } : { text: `${cap(name(e.who))}'s shield is in pieces`, detail: 'Nothing covers that side.', tone: 'good' };
  if (e.type === 'strip') return e.who === me ? { text: 'Your helmet is gone', detail: 'Guard your head.', tone: 'bad' } : { text: `${cap(name(e.who))} lost his helmet`, detail: 'His head is bare.', tone: 'good' };
  if (e.type === 'grab') return e.on ? { text: e.who === me ? `You have hold of ${name(e.foe)}` : e.foe === me ? `${cap(name(e.who))} has hold of you` : '', detail: e.who === me ? `${hands.key('KeyE')} throws him, ${hands.strike()} strikes with the hilt.` : `${hands.key('KeyF')} or ${hands.key('KeyE')}, again and again, to break free.`, tone: e.who === me ? 'good' : 'bad' } : null;
  if (e.type === 'kick') {
    if (!e.landed || (e.who !== me && e.foe !== me)) return null; const mine = e.who === me, foe = cap(name(mine ? e.foe ?? 1 : e.who));
    if (e.braced) return mine ? { text: `${foe} was ready for it`, detail: 'You ran onto a man with his feet set. Go for one who is busy.', tone: 'bad' } : { text: `${foe} ran onto your guard`, detail: 'He is off his feet for a moment. Strike.', tone: 'good' };
    if (e.tackle) return mine ? { text: `You ran into ${foe.replace(/^The /, 'the ')}`, detail: 'Finish it before he has his feet back.', tone: 'good' } : { text: `${foe} ran into you`, detail: 'Hold your guard up and stand, or step aside.', tone: 'bad' };
    return mine ? { text: `You ${e.shove ? 'shoved' : 'kicked'} ${foe.replace(/^The /, 'the ')} off balance`, detail: 'His guard is open.', tone: 'good' } : { text: `${foe} ${e.shove ? 'shoved' : 'kicked'} you off balance`, detail: e.shove ? '' : 'A guard does not cover the knees. Do not stand so close.', tone: 'bad' };
  }
  if (e.type === 'drop') return e.who === me ? { text: 'Your weapon is on the ground', detail: `Stand near one and hold ${hands.key('KeyE')}.`, tone: 'bad' } : { text: `${cap(name(e.who))} dropped his weapon`, detail: 'Press the advantage.', tone: 'good' };
  return null;
}
export function describeClash(e: Extract<SimEvent, { type: 'clash' }>, me: number, name: Names): Line | null {
  if (e.a !== me && e.b !== me) return null; const mine = e.defender === me, foe = name(e.a === me ? e.b : e.a), who = mine ? 'You' : cap(foe);
  switch (e.result) {
    case 'perfect': return { text: `${who} parried at the last moment`, detail: mine ? 'Strike now.' : 'You are open.', tone: mine ? 'good' : 'bad' };
    case 'shield': return { text: `${mine ? 'Your' : `${cap(foe)}'s`} shield took it`, detail: mine ? 'Answer over the rim.' : 'Go low, go round, or break the boards.', tone: mine ? 'good' : 'plain' };
    case 'parry': return { text: `${who} parried`, detail: mine ? 'Riposte while it lasts.' : 'Expect a riposte.', tone: mine ? 'good' : 'plain' };
    case 'weak': return { text: `${mine ? 'Your' : `${cap(foe)}'s`} guard was beaten down`, detail: 'The blow was too heavy for a tired arm.', tone: mine ? 'bad' : 'good' };
    case 'counter': return { text: 'Both blows met', detail: 'The heavier one carried on.', tone: 'plain' };
    case 'bind': return { text: 'Blades locked', detail: 'Kick, shove or pull away.', tone: 'plain' };
    default: return null;
  }
}
/** What changes in the hand when one weapon takes the place of another, so that nobody has to choose by its name. */
export function versus(now: string, next: string): string {
  const a = WEAPONS[now], b = WEAPONS[next]; if (!b) return ''; const kg = (d: typeof a) => d.pieces.reduce((n, p) => n + p.mass, 0);
  const way = { mace: 'Breaks bones through mail and plates. No edge, no point.', oxmace: 'Slow, and nothing stops it: it breaks bones through any armour.', axe: 'Bites deeper than a sword and splits shields. Hits with one side only.', spear: 'Keeps a man at arm\u2019s length, and flies well. Cuts nothing off.', dagger: 'For the gaps, when you are close enough to smell him.', bow: 'Kills from across the field, and parries nothing.', lance: 'For the saddle.', spathion: 'Cuts and thrusts. A little quicker than a long sword.', 'sasanian-sword': 'Cuts and thrusts at the longest reach a sword has.' }[next] ?? '';
  if (!a || a.bow || b.bow || next === 'shield' || next === 'scutum') return way; const l = Math.round((b.length - a.length) * 100), m = Math.round((kg(b) - kg(a)) * 20) * 50, bits = [Math.abs(l) > 2 && `${Math.abs(l)} cm ${l > 0 ? 'longer' : 'shorter'}`, Math.abs(m) >= 50 && `${Math.abs(m)} g ${m > 0 ? 'heavier' : 'lighter'}`].filter(Boolean);
  return `${way}${bits.length ? ` ${cap(bits.join(' and '))} than yours.` : ''}`;
}
/** What a man is about to do that he is known for, and what to do about it. Said the first few times only. A lie is not announced. */
export const ART_WORDS: Record<string, [string, string] | null> = {
  smash: ['Both hands', 'Too heavy to stop. Get out from under it'], flurry: ['He is coming with several', 'Keep the guard up until the last'], rush: ['He is going to run at you', 'Stand fast with your guard up, or step aside'],
  stone: ['He has planted his feet', 'He wants you to strike first. Kick, or go round him'], cast: ['He is going to throw it', 'Step aside'], lie: null,
};
