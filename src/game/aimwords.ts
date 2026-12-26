// What the new kinds of task are called: on the page before the battle, on the field while it lasts, and when it is done.
import type { Battle, Goal } from '../sim/battle';
import type { Prop } from './dressing';
import type { War } from './scenes';

const N = ['no', 'one', 'two', 'three', 'four', 'five'], few = (n: number) => N[n] ?? String(n), the = (s: string) => s.replace(/^The /, 'the ');
/** On the page: what you must do. */
export function orderOf(g: Goal, chief?: string): string {
  switch (g.kind) {
    case 'break': return 'Break their line.'; case 'hold': return `Hold for ${g.secs} seconds.`; case 'chief': return `Kill ${chief ? the(chief) : 'their leader'}.`; case 'beast': return 'Bring down the elephant.'; case 'reach': return 'Cut your way through to the far side.';
    case 'take': if (g.loot) return `Empty ${few(g.at.length)} houses. Whoever is in the street is in the street: kill them, let them run, or hold your men back.`; return `Take ${few(g.at.length)} standards. The ground is yours when more of yours stand under one than of theirs.`;
    case 'burn': return `Burn ${few(g.at.length)} of their stores. A pot of naphtha does it from a distance; a torch takes a moment, and nobody at your back.`;
    case 'free': return `Cut ${g.who ?? 'the prisoners'} loose, in ${few(g.at.length)} places. They will fight.`;
    case 'escort': return `Bring ${g.what ?? 'the cart'} through. It rolls while you are beside it and nobody stands in its road.`;
    case 'ram': return `Bring the ram to the gate. It moves while you or your men are beside it and nobody stands in its road. It takes ${few(g.blows)} blows.`;
    case 'topple': return `Push ${few(g.at.length)} ladders off the wall. Whoever is on one goes with it.`;
    case 'retire': return 'Go back to the line behind you, and bring your men. Those who are left are lost.';
  }
}
/** On the field, now. */
export function taskOf(b: Battle): string {
  const g = b.goal, a = b.aim, lead = b.squads.find((q) => q.plan.chief && q.team === 1)?.plan.chief?.name; if (g.kind === 'hold') { const n = Math.max(0, Math.ceil(g.secs - b.held)); return `Hold your ground: ${n} ${n === 1 ? 'second' : 'seconds'}`; }
  if (a) {
    const n = a.spots.length, left = a.spots.filter((s) => !s.done).length, s = a.spots.find((q) => q.busy && !q.done);
    if (g.kind === 'take' && g.loot) return s?.shut ? 'They are fighting for it. Clear the door' : s ? 'Stand here. They are carrying it out' : `Empty the houses: ${n - left} of ${n}`;
    if (g.kind === 'take') return s?.shut ? 'Too many of them under it. Clear the ground' : s ? 'Stand here. It is coming down' : `Take their standards: ${n - left} of ${n}`;
    if (g.kind === 'burn') return s?.shut ? 'Not with him at your back' : s ? 'Stand still. It is catching' : `Set fire to their stores: ${n - left} of ${n}`;
    if (g.kind === 'free') return s?.shut ? 'Not with him at your back' : s ? 'Stand still. Cut the ropes' : `Cut them loose: ${n - left} of ${n}`;
    if (g.kind === 'ram') return a.cart!.shut ? 'They are in its road. Clear them' : a.cart!.gone >= a.cart!.all - 0.05 ? (a.cart!.rolls ? `Keep them off it: ${g.blows - a.cart!.blows} more` : 'Get back under the ram') : a.cart!.rolls ? 'Stay with the ram' : 'Go back to the ram. It waits for you';
    if (g.kind === 'topple') return s?.shut ? 'Not with him at your back' : s ? 'Push!' : `Push the ladders off: ${n - left} of ${n}`;
    if (g.kind === 'escort') return a.cart!.shut ? 'They are in the road. Clear it' : a.cart!.rolls ? `Stay with ${g.what ?? 'the cart'}` : `Go back to ${g.what ?? 'the cart'}. It waits for you`;
    return b.me.pos.z > (g as { z: number }).z ? `Wait for them: ${a.saved} are back` : 'Fall back, and keep them together';
  }
  return g.kind === 'break' ? 'Break their line' : g.kind === 'chief' ? `Kill ${lead ? the(lead) : 'their leader'}` : g.kind === 'beast' ? (b.beasts.length > 1 ? 'Bring down the elephants' : 'Bring down the elephant') : b.barred ? 'They bar the way. Break them' : 'The way is open. Get through';
}
/** Beside the second bar. */
export const barOf = (g: Goal) => (g.kind === 'take' && g.loot ? 'The town' : {  break: 'Their men', chief: 'Their men', hold: 'Time left', beast: 'The beast', reach: 'Their wall', take: 'Their ground', burn: 'Their stores', free: 'Still tied', escort: 'The road', retire: 'The way back', ram: 'The gate', topple: 'Their ladders' }[g.kind]);
/** Called out when all of it is done. */
export const doneOf = (g: Goal) => (g.kind === 'take' && g.loot ? 'There is nothing left to take' : { break: 'The field is yours', chief: 'Their leader is down', beast: 'The elephant is down', reach: 'You are through', hold: 'You held', take: 'The ground is yours', burn: 'All of it is burning', free: 'They are all out', escort: 'It is through', retire: 'You brought them back', ram: 'The gate is in', topple: 'The wall is clear' }[g.kind]);
/** And when one part of it is. */
export const partOf = (w: 'take' | 'burn' | 'free' | 'escort' | 'retire' | 'ram' | 'topple', left: number) => (left ? { take: `It is down. ${left === 1 ? 'One' : 'Two'} more`, burn: `It has caught. ${left === 1 ? 'One' : 'Two'} more`, free: `They are loose. ${left === 1 ? 'One' : 'Two'} more`, escort: '', retire: '', ram: '', topple: `Over it goes. ${left === 1 ? 'One' : 'Two'} more` }[w] : '');

/** What stands at the places a battle is about. Their goods, their pens; a standard is drawn by the standards. */
const STORE: Prop[][] = [[['leanto', 0, -0.4], ['sacks', 1.5, 0.7, 0.6], ['basket2', -1.2, 0.9], ['jar', -1.8, 0.2]], [['cart', 0, -0.3, 0.7], ['strawheap', 1.5, 0.8], ['sack', -1.5, 0.9]], [['leanto', 0.2, 0, 2.6], ['logs', -1.8, 0.5, 0.9], ['basket', 1.7, 0.8]]];
const PEN: Prop[][] = [[['stakes', 0, -1.5], ['stakes', -1.7, 0, 1.57], ['stakes', 1.7, 0, 1.57], ['bucket', 0.6, -0.4]], [['cart', 0.2, -1.6, 0.2], ['stakes', -1.8, 0, 1.4], ['stakes', 1.8, 0.2, 1.7], ['coil', 0.4, 0.5]]];
const BARE: Prop[][] = [[['coil', 1.5, 0.6]]];
export function standsFor(w: Pick<War, 'goal' | 'then'>): Prop[] | undefined {
  const out: Prop[] = []; for (const g of [w.goal, ...(w.then ?? []).map((t) => t.goal)]) if (g.kind === 'burn' || g.kind === 'free' || (g.kind === 'take' && g.loot)) g.at.forEach(([x, z], i) => { const l = g.kind !== 'free' ? STORE : g.bare ? BARE : PEN, turn = Math.sin(x * 3.1 + z) * 0.7, c = Math.cos(turn), s = Math.sin(turn); for (const [n, u, v, yaw = 0, k = 1] of l[i % l.length]) out.push([n, x + u * c + v * s, z - u * s + v * c, yaw + turn, k]); });
  return out.length ? out : undefined;
}
