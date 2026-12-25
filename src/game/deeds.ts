// Deeds: things done once, in any fight that counts, that every later house begins with a share of.
import type { SimEvent } from '../sim/types';
import type { Fighter } from '../sim/fighter';
import { WORKS, type Saga } from './saga';

/** Running totals over every house, and the best of single fights. */
export type Tally = Record<string, number>;
export interface Deed { id: string; name: string; /** What has to be done. */ text: string; key: string; need: number; /** What a new house may begin with, once it is done. */ gift: string; give: (s: Saga) => void }
const dream = (id: string) => (s: Saga) => { s.hero.boons[id] = 1; }, wear = (...p: string[]) => (s: Saga) => { s.hero.harness = [...new Set([...s.hero.harness, ...p])]; };
export const DEEDS: Deed[] = [
  { id: 'first', name: 'First blood', text: 'Win a fight.', key: 'wins', need: 1, gift: 'A purse of forty silver', give: (s) => { s.silver += 40; } },
  { id: 'steel', name: 'Steel on steel', text: 'Parry at the last instant twenty times.', key: 'perfect', need: 20, gift: 'Mihr’s sun, dreamed as a boy', give: dream('mihr') },
  { id: 'answer', name: 'The answer', text: 'Hurt a man with the blow that follows a parry, twenty-five times.', key: 'answers', need: 25, gift: 'Fereydun’s oath, sworn early', give: dream('fereydun') },
  { id: 'untouched', name: 'Not a scratch', text: 'Win a fight without being wounded.', key: 'clean', need: 1, gift: 'A lamellar cuirass from the chest', give: wear('cuirass') },
  { id: 'heads', name: 'A head shorter', text: 'Take ten heads.', key: 'heads', need: 10, gift: 'Zahhak’s bargain, with its price', give: dream('zahhak') },
  { id: 'hands', name: 'Unarmed', text: 'Throw or tackle twenty men to the ground.', key: 'thrown', need: 20, gift: 'Tahmuras’s bridle', give: dream('tahmuras') },
  { id: 'cast', name: 'Out of the hand', text: 'Bring down five men with a thrown weapon.', key: 'cast', need: 5, gift: 'Arash’s cast, and his javelin', give: dream('arash') },
  { id: 'mercy', name: 'Enough', text: 'Let five beaten men live.', key: 'spared', need: 5, gift: 'Four hillmen who owe you their lives', give: (s) => { s.men.daylamite = (s.men.daylamite ?? 0) + 4; } },
  { id: 'saddle', name: 'Empty saddles', text: 'Put five riders on the ground.', key: 'unhorsed', need: 5, gift: 'A horse in the stable', give: (s) => { s.hero.horse ??= { coat: 3, bard: false, name: 'Tundar' }; } },
  { id: 'elephant', name: 'The grey wall', text: 'Win a battle with an elephant against you.', key: 'elephants', need: 1, gift: 'Three pots of naphtha', give: (s) => { s.pots += 3; } },
  { id: 'line', name: 'The line held', text: 'Win five battles.', key: 'battles', need: 5, gift: 'Six more spearmen', give: (s) => { s.men.spearman = (s.men.spearman ?? 0) + 6; } },
  { id: 'part', name: 'Another king', text: 'See the second part of the story.', key: 'part', need: 1, gift: `${WORKS.forge.name} in the yard`, give: (s) => { s.works.push('forge'); } },
  { id: 'throne', name: 'The empty throne', text: 'See the third part of the story.', key: 'part', need: 2, gift: 'One more heir', give: (s) => { s.heirs++; } },
  { id: 'crown', name: 'Someone lived', text: 'Reach any ending.', key: 'crowns', need: 1, gift: 'The old man’s weapon, which bites deeper', give: (s) => { s.hero.heirloom = 'his forefather'; } },
  { id: 'saved', name: 'The year it did not end', text: 'Save the empire.', key: 'saved', need: 1, gift: 'An elephant, for one battle, and sixty renown', give: (s) => { s.flags.push('elephant'); s.fame += 60; } },
  { id: 'vow', name: 'As it was sworn', text: 'Swear something at the gate, and keep it to the end.', key: 'vows', need: 1, gift: 'Two dreams, and forty silver', give: (s) => { s.hero.boons.mihr = 1; s.hero.boons.tahmuras = 1; s.silver += 40; } },
];
export const deed = (id: string) => DEEDS.find((d) => d.id === id);
/** Adds a fight to the totals and names the deeds it finished. */
export function reckon(all: Tally, done: string[], more: Tally): Deed[] {
  for (const [k, n] of Object.entries(more)) all[k] = k === 'part' ? Math.max(all[k] ?? 0, n) : (all[k] ?? 0) + n;
  const fresh = DEEDS.filter((d) => !done.includes(d.id) && (all[d.key] ?? 0) >= d.need); done.push(...fresh.map((d) => d.id)); return fresh;
}
/** Watches one fight for whatever the player (fighter 0) does that is worth counting. */
export class Watch {
  readonly tally: Tally = {}; private bled = false; private down = new Set<number>(); private hit = new Map<number, boolean>(); private pushed = new Map<number, number>();
  constructor(private men: Fighter[]) {}
  private add(k: string, n = 1) { this.tally[k] = (this.tally[k] ?? 0) + n; }
  see(e: SimEvent, time: number) {
    const me = this.men[0], foe = (id: number) => this.men[id] && this.men[id].team !== me.team;
    if (e.type === 'hit') {
      if (e.victim === 0 && e.severity !== 'graze') this.bled = true;
      if (e.attacker === 0 && foe(e.victim) && e.chunk === 0) { this.hit.set(e.victim, e.thrown); if (!e.thrown && e.severity !== 'graze' && me.answering && me.phase === 'release') this.add('answers'); }
    } else if (e.type === 'clash') { if (e.result === 'perfect' && e.defender === 0) this.add('perfect'); }
    else if (e.type === 'sever') { if (e.by === 0 && e.part === 'head' && foe(e.who)) this.add('heads'); }
    else if (e.type === 'mount') { if (!e.up && e.thrown && foe(e.who) && this.men[e.who].lastBy === 0) this.add('unhorsed'); }
    else if (e.type === 'kick') { if (e.who === 0 && e.landed && e.shove && !e.braced && e.foe !== undefined && foe(e.foe)) this.pushed.set(e.foe, time); }
    else if (e.type === 'fall') { if (!e.dead && time - (this.pushed.get(e.who) ?? -9) < 0.7) { this.pushed.delete(e.who); this.add('thrown'); } }
    else if (e.type === 'death' || e.type === 'yield') { if (foe(e.who) && !this.down.has(e.who)) { this.down.add(e.who); if (this.men[e.who].lastBy === 0 && this.hit.get(e.who)) this.add('cast'); } }
  }
  /** The fight is over. */
  close(o: { won: boolean; spared: boolean }, battle: boolean, elephant: boolean): Tally { if (o.won) { this.add('wins'); if (!this.bled) this.add('clean'); if (battle) this.add('battles'); if (elephant) this.add('elephants'); if (o.spared) this.add('spared'); } return this.tally; }
}
