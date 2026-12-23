// Turns what physically happened into one plain sentence per exchange.
import type { SimEvent } from '../sim/types';
import type { PartName } from '../sim/rig';

export const PART_WORDS: Record<PartName, string> = {
  head: 'head', chest: 'chest', pelvis: 'belly', upperArmR: 'right upper arm', foreArmR: 'right forearm', upperArmL: 'left upper arm', foreArmL: 'left forearm',
  thighR: 'right thigh', shinR: 'right shin', footR: 'right foot', thighL: 'left thigh', shinL: 'left shin', footL: 'left foot',
};
export interface Line { text: string; detail: string; tone: 'good' | 'bad' | 'plain' }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function describe(e: SimEvent, me: number, foe: string): Line | null {
  if (e.type === 'hit') {
    const mine = e.attacker === me, part = PART_WORDS[e.part];
    const verb = { cut: 'slash', thrust: 'thrust', blunt: 'blow', flat: 'slap with the flat' }[e.kind];
    const whose = mine ? `${foe}'s` : 'your', by = mine ? 'Your' : cap(`${foe}'s`);
    const did = e.kind === 'thrust' ? { cut: 'pierced', deep: 'sank deep into' } : e.kind === 'cut' ? { cut: 'cut', deep: 'cut deep into' } : { cut: 'bruised', deep: 'crushed into' };
    // In practice nobody is hurt, so say what the blow would have done.
    const text = e.safe && e.severity === 'fatal' ? `${by} ${verb} to the ${part} would have killed`
      : e.safe && e.severity === 'ruined' ? `${by} ${verb} would have ruined ${whose} ${part}`
      : e.severity === 'graze' ? `${by} ${verb} only grazed ${whose} ${part}`
      : e.severity === 'ruined' ? `${by} ${verb} ruined ${whose} ${part}`
      : e.severity === 'fatal' ? `${by} ${verb} to the ${part} was fatal`
      : `${by} ${verb} ${did[e.severity]} ${whose} ${part}`;
    const bits = [`${e.speed.toFixed(0)} m/s`, `${e.energy.toFixed(0)} J`];
    if (e.kind === 'cut' && e.edgeAngle > 0.45) bits.push(`edge turned ${Math.round(e.edgeAngle * 57.3)}°`);
    if (e.kind === 'flat') bits.push('edge not aligned');
    if (e.bodyTurn > 1.2) bits.push('body turned into it'); else if (e.bodyTurn < -1.2) bits.push('body turned against it');
    return { text, detail: `${bits.join(', ')}. ${mine ? cap(foe) + ': ' : 'You: '}${e.why}.`, tone: mine ? 'good' : 'bad' };
  }
  if (e.type === 'clash') return null;
  if (e.type === 'kick') return e.landed ? { text: `${e.who === me ? 'You' : cap(foe)} ${e.shove ? 'shoved' : 'kicked'} ${e.who === me ? foe : 'you'} off balance`, detail: 'Guard broken open.', tone: e.who === me ? 'good' : 'bad' } : null;
  if (e.type === 'drop') return { text: e.who === me ? 'Your weapon is on the ground' : `${cap(foe)} dropped the weapon`, detail: e.who === me ? 'Stand near it and hold E.' : 'Press the advantage.', tone: e.who === me ? 'bad' : 'good' };
  return null;
}
export function describeClash(e: Extract<SimEvent, { type: 'clash' }>, me: number, foe: string, defender: number): Line | null {
  const mine = defender === me, who = mine ? 'You' : cap(foe), d = `${e.speed.toFixed(0)} m/s, ${e.energy.toFixed(0)} J.`;
  switch (e.result) {
    case 'perfect': return { text: `${who} parried at the last moment`, detail: `${d} ${mine ? 'Strike now.' : 'You are open.'}`, tone: mine ? 'good' : 'bad' };
    case 'parry': return { text: `${who} parried`, detail: `${d} ${mine ? 'Riposte while it lasts.' : 'Expect a riposte.'}`, tone: mine ? 'good' : 'plain' };
    case 'weak': return { text: `${mine ? 'Your' : `${cap(foe)}'s`} guard was beaten down`, detail: `${d} The blow was too heavy for a tired arm.`, tone: mine ? 'bad' : 'good' };
    case 'counter': return { text: 'Both blows met', detail: `${d} The heavier one carried on.`, tone: 'plain' };
    case 'bind': return { text: 'Blades locked', detail: 'Kick, shove or pull away.', tone: 'plain' };
    default: return null;
  }
}
