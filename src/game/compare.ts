// What buying or taking a thing would change, as figures: what he has now, and what he would have.
import { ANATOMY, loadAnatomy } from '../sim/anatomy';
import { Armour, STUFF } from '../sim/armor';
import type { PartName } from '../sim/rig';
import { layersAt } from '../sim/strike';
import { WEAPONS, weaponStats } from '../sim/weapons';
import { Vector3 } from 'three';
import { heroKit } from './kits';
import type { Good, Livery, Saga } from './saga';
import { dressings } from './saga';

/** One line of the table. `up` says whether the change helps him: 1 better, -1 worse, 0 a matter of taste. */
export interface Change { what: string; now: string; next: string; up: -1 | 0 | 1 }
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Where a blow lands on each piece of armour a market sells: the place in words, and the point and direction the sim would test. */
const AT: Record<string, [string, PartName, Vector3, Vector3]> = {
  mail: ['Chest', 'chest', V(0, 0, -0.13), V(0, 0, 1)], cuirass: ['Chest', 'chest', V(0, 0, -0.13), V(0, 0, 1)], shoulders: ['Shoulder', 'upperArmR', V(0.05, 0.05, 0), V(-1, 0, 0)],
  vambraces: ['Forearm', 'foreArmR', V(0.04, 0, 0), V(-1, 0, 0)], greaves: ['Shin', 'shinR', V(0.04, 0.12, -0.04), V(-0.8, 0, 0.6)], aventail: ['Face and throat', 'head', V(0, -0.09, -0.09), V(0, 0, 1)],
};
/** The bodies the figures are measured on may still be on their way when a saved story opens at a market. Nothing when they are here. */
export const waiting = () => (ANATOMY ? null : loadAnatomy());
/** How well the clothes he stands in stop a cut and a point at one place, by the same layers a real blow meets. 0 is bare skin; mail over a padded coat is about 43. */
export function guards(harness: string[], piece: string, livery: Livery): { cut: number; stab: number; weight: number } {
  const a = new Armour(heroKit(harness, livery).pieces.map((p) => p.id)), [, part, at, d] = AT[piece], L = ANATOMY ? layersAt(part, a, at, d.clone().normalize()) : [];
  return { cut: Math.round(L.reduce((n, p) => n + STUFF[p.stuff].cut, 0) / 60), stab: Math.round(L.reduce((n, p) => n + STUFF[p.stuff].stab, 0) / 1.6), weight: a.weight };
}
const kg = (n: number) => `${n.toFixed(1)} kg`, cm = (m: number) => `${Math.round(m * 100)} cm`, sense = (d: number): Change['up'] => (d > 0 ? 1 : d < 0 ? -1 : 0);
export function changes(s: Saga, q: Good): Change[] {
  const h = s.hero, out: Change[] = [];
  if (q.kind === 'armour' && q.what && AT[q.what]) {
    const a = guards(h.harness, q.what, s.livery), b = guards([...h.harness, q.what], q.what, s.livery), where = AT[q.what][0];
    if (ANATOMY) out.push({ what: `${where}, against a cut`, now: String(a.cut), next: String(b.cut), up: sense(b.cut - a.cut) }, { what: `${where}, against a point`, now: String(a.stab), next: String(b.stab), up: sense(b.stab - a.stab) }); out.push({ what: 'Weight you wear', now: kg(a.weight), next: kg(b.weight), up: sense(a.weight - b.weight) });
  } else if (q.kind === 'weapon' && q.what && WEAPONS[q.what] && WEAPONS[h.weapon]) {
    const a = WEAPONS[h.weapon], b = WEAPONS[q.what], A = weaponStats(a), B = weaponStats(b), yes = (k: boolean) => (k ? 'yes' : 'no');
    if (!a.bow && !b.bow) out.push({ what: 'Length', now: cm(a.length), next: cm(b.length), up: Math.abs(a.length - b.length) < 0.01 ? 0 : sense(b.length - a.length) }, { what: 'How heavy it swings', now: '100%', next: `${Math.round((100 * B.swingInertia) / A.swingInertia)}%`, up: sense(Math.round(100 - (100 * B.swingInertia) / A.swingInertia)) });
    out.push({ what: 'Weight', now: kg(A.mass), next: kg(B.mass), up: 0 }); if (a.sharp !== b.sharp) out.push({ what: 'Has an edge', now: yes(a.sharp), next: yes(b.sharp), up: 0 }); if (a.canThrust !== b.canThrust) out.push({ what: 'Can thrust', now: yes(a.canThrust), next: yes(b.canThrust), up: b.canThrust ? 1 : -1 });
  } else if (q.kind === 'shield' && q.what && WEAPONS[q.what]?.shield) {
    const a = h.shield ? WEAPONS[h.shield] : null, b = WEAPONS[q.what];
    out.push({ what: 'Width of the shield', now: a?.shield ? cm(2 * a.shield.r) : 'none', next: cm(2 * b.shield!.r), up: sense(b.shield!.r - (a?.shield?.r ?? 0)) }, { what: 'Weight on that arm', now: kg(a ? weaponStats(a).mass : 0), next: kg(weaponStats(b).mass), up: sense((a ? weaponStats(a).mass : 0) - weaponStats(b).mass) });
  } else if (q.kind === 'men' && q.what) out.push({ what: 'Of these you have', now: String(s.men[q.what] ?? 0), next: String((s.men[q.what] ?? 0) + (q.n ?? 1)), up: 1 });
  else if (q.kind === 'linen') out.push({ what: 'Dressings', now: String(dressings(s)), next: String(dressings(s) + (q.n ?? 1)), up: 1 });
  else if (q.kind === 'pots') out.push({ what: 'Fire pots', now: String(s.pots), next: String(s.pots + (q.n ?? 1)), up: 1 });
  return out;
}
