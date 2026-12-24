// Are the two sides of a fight really equal? Same men, same gear, who wins. Usage: tsx tools/fair.ts n shield|none [swap]
import { World, HZ } from '../src/sim/world'; import { makeMind } from '../src/sim/bout'; import { idleIntent } from '../src/sim/types';
async function main() { const N = +(process.argv[2] ?? 12), sh = process.argv[3] === 'none' ? undefined : process.argv[3] ?? 'shield', swap = process.argv[4] === 'swap', from = +(process.argv[5] ?? 0); let a = 0, b = 0, none = 0;
  for (let k = from; k < from + N; k++) { const armour = ['quilted', 'mail', 'helm_persian'], w = await World.create([{ name: 'a', weapon: 'spathion', shield: sh, armour }, { name: 'b', weapon: 'spathion', shield: sh, armour }], 3), m = [makeMind('swordsman', k * 2 + (swap ? 2 : 1)), makeMind('swordsman', k * 2 + (swap ? 1 : 2))]; let i = 0;
    for (; i < 45 * HZ && w.fighters.every((f) => f.able); i++) { w.fighters.forEach((f, q) => { f.intent = f.foe ? m[q].think(f, f.foe, w.weapons, w.fighters) : idleIntent(f.heading); }); w.step(); w.drain(); } const [x, y] = w.fighters; if (x.able === y.able) none++; else if (x.able) a++; else b++; w.dispose(); }
  console.log(sh ?? 'no shield', swap ? 'minds swapped' : '', `first ${a}, second ${b}, neither ${none}`); }
void main();
