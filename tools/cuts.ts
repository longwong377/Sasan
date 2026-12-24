// What it takes to cut, stab or break each part of a man, bare and armoured. Run: npx tsx tools/cuts.ts
import { Vector3 } from 'three';
import { ANATOMY, loadAnatomy } from '../src/sim/anatomy';
import { Armour } from '../src/sim/armor';
import { crush, drive } from '../src/sim/strike';
import type { PartName } from '../src/sim/rig';

await loadAnatomy();
const v = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize();
/** Walk out along -d until clear of the skin, then step back to touch it. */
function touch(part: PartName, c: Vector3, d: Vector3) { const p = c.clone(); for (let i = 0; i < 80 && ANATOMY.probe(part, p).depth > 0; i++) p.addScaledVector(d, -0.004); return p; }
const X = v(1, 0, 0), Z = v(0, 0, 1);
const spots: [string, PartName, Vector3, Vector3, Vector3][] = [
  // name, part, aim point, blade line, travel
  ['wrist, side', 'foreArmR', new Vector3(0, -0.09, 0), Z, v(-1, 0, 0)], ['forearm, side', 'foreArmR', new Vector3(0, 0, 0), Z, v(-1, 0, 0)], ['elbow, side', 'foreArmR', new Vector3(0, 0.14, 0), Z, v(-1, 0, 0)],
  ['upper arm, side', 'upperArmR', new Vector3(0, 0, 0), Z, v(-1, 0, 0)], ['upper arm, down', 'upperArmL', new Vector3(0, 0.02, 0), Z, v(0.8, -0.6, 0)],
  ['neck, side', 'head', new Vector3(0, -0.1, 0.01), Z, v(-1, 0, 0)], ['neck, slant', 'head', new Vector3(0, -0.1, 0.01), Z, v(-0.85, -0.5, 0)], ['face, side', 'head', new Vector3(0, -0.02, -0.04), Z, v(-1, 0, 0)], ['skull, down', 'head', new Vector3(0, 0.05, 0), Z, v(0, -1, 0)],
  ['shoulder, down', 'chest', new Vector3(0.12, 0.1, 0), Z, v(-0.4, -0.9, 0)], ['chest, across', 'chest', new Vector3(0, 0.03, 0), X, v(0, 0, 1)], ['belly, across', 'pelvis', new Vector3(0, 0.1, 0), X, v(0, 0, 1)], ['waist, side', 'pelvis', new Vector3(0, 0.11, 0), Z, v(-1, 0, 0)],
  ['thigh, side', 'thighR', new Vector3(0, 0, 0), Z, v(-1, 0, 0)], ['knee, side', 'shinR', new Vector3(0, 0.18, 0), Z, v(-1, 0, 0)], ['shin, side', 'shinR', new Vector3(0, -0.05, 0), Z, v(-1, 0, 0)],
];
const all = (E: number, part: PartName, aim: Vector3, u: Vector3, d: Vector3, kit: string[] | null) => { const c = touch(part, aim, d); return drive({ part, keep: [], armour: kit && new Armour(kit), c, u, d, lo: -0.3, hi: 0.3, joules: E }); };
const cm = (x: number) => (x * 100).toFixed(1);
const savar = ['trousers', 'boots', 'tunic', 'mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail', 'helm_persian'], rom = ['trousers', 'boots', 'tunic', 'mail', 'cuirass', 'neckmail', 'helm_roman'];
console.log('EDGE: joules to pass right through, then depth in cm at 45 J and 90 J (bare | Persian heavy | Roman)');
for (const [n, part, aim, u, d] of spots) {
  const full = all(1e5, part, aim, u, d, null), row = [45, 90].map((E) => [null, savar, rom].map((k) => { const s = all(E, part, aim, u, d, k); return (s.severs ? 'OFF' : cm(s.depth)) + (s.under > 1 ? `(+${s.under.toFixed(0)}J)` : ''); }).join(' | '));
  const o = Object.entries(all(90, part, aim, u, d, null).organs).map(([k, a]) => `${k} ${(a! * 1e4).toFixed(1)}`).join(', ');
  console.log(n.padEnd(17), String(full.spent.toFixed(0)).padStart(5), 'J  bone', (full.boneAll * 1e4).toFixed(1).padStart(5), 'cm2 flesh', (full.fleshAll * 1e4).toFixed(0).padStart(4), ' 45J:', row[0].padEnd(34), '90J:', row[1], ' ', o);
}
console.log('POINT at 70 J: depth in cm');
const stabs: [string, PartName, Vector3, Vector3][] = [['heart', 'chest', new Vector3(-0.03, 0.05, 0), Z], ['belly', 'pelvis', new Vector3(0.02, 0.12, 0), Z], ['throat', 'head', new Vector3(0, -0.12, 0), Z], ['face', 'head', new Vector3(0.03, 0.02, 0), Z], ['thigh', 'thighR', new Vector3(0, 0.05, 0), Z], ['armpit', 'chest', new Vector3(0.1, 0.1, 0), v(-1, 0, 0)]];
for (const [n, part, aim, d] of stabs) {
  const c = touch(part, aim, d), r = [null, savar, rom].map((k) => { const s = drive({ part, keep: [], armour: k && new Armour(k), c, u: X, d, lo: -0.02, hi: 0.02, joules: 70, point: true }); return `${cm(s.depth)}${s.through ? ' out' : ''} ${Object.keys(s.organs)} ${s.met.map((m) => m.word + (m.through ? '!' : '')).join('+')}`; });
  console.log(n.padEnd(8), r.join('  |  '));
}
console.log('BLUNT at 75 J: share of what breaks the bone');
for (const [n, part, aim, , d] of spots) { const c = touch(part, aim, d); console.log(n.padEnd(17), [null, savar, rom].map((k) => { const s = crush(part, k && new Armour(k), c, d, 75); return `${s.bone} ${(s.frac * 100).toFixed(0)}% ${s.met.map((m) => m.word).join('+')}`; }).join('  |  ')); }
const t0 = performance.now(); for (let i = 0; i < 200; i++) all(90, 'chest', new Vector3(0, 0.03, 0), X, v(0, 0, 1), savar); console.log('one evaluation', ((performance.now() - t0) / 200).toFixed(2), 'ms');
