// Shields measured: bot fights with and without boards. npx tsx tools/shields.ts [n]
import { World, HZ } from '../src/sim/world';
import { makeMind } from '../src/sim/bout';
import { idleIntent } from '../src/sim/types';
async function main() {
  const N = +(process.argv[2] ?? 12), only = process.argv[3]; let row = -1; // tsx tools/shields.ts n row: one row by itself
  for (const [wa, sa, wb, sb] of [['sasanian-sword', undefined, 'sasanian-sword', undefined], ['spathion', 'scutum', 'sasanian-sword', undefined], ['axe', 'shield', 'axe', undefined], ['spathion', 'scutum', 'axe', undefined], ['spathion', 'scutum', 'spathion', 'scutum']] as const) {
    row++; if (only !== undefined && +only !== row) continue;
    const c = { a: 0, b: 0, none: 0, t: 0, hit: 0, block: 0, weak: 0, split: 0, parry: 0, gapSum: 0, gapN: 0 };
    for (let k = 0; k < N; k++) {
      const mail = ['quilted', 'mail', 'helm_persian'], w = await World.create([{ name: 'a', weapon: wa, shield: sa, armour: mail }, { name: 'b', weapon: wb, shield: sb, armour: mail }], 3), m = [makeMind('swordsman', k * 2 + 1), makeMind('swordsman', k * 2 + 2)]; let i = 0;
      for (; i < 60 * HZ; i++) { w.fighters.forEach((f, q) => { f.intent = f.foe ? m[q].think(f, f.foe, w.weapons, w.fighters) : idleIntent(f.heading); }); w.step(); const [a, b] = w.fighters;
        if (i % 24 === 0 && a.phase === 'release') { c.gapSum += Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z); c.gapN++; }
        for (const e of w.drain()) { if (e.type === 'hit') c.hit++; if (e.type === 'clash') { if (e.wood) c.block++; if (e.result === 'weak') c.weak++; if (!e.wood && (e.result === 'parry' || e.result === 'perfect')) c.parry++; } if (e.type === 'split') c.split++; }
        if (!a.able || !b.able) break; }
      const [a, b] = w.fighters; if (a.able && !b.able) c.a++; else if (b.able && !a.able) c.b++; else c.none++; c.t += i / HZ; w.dispose();
    }
    console.log(wa, sa ?? '-', 'v', wb, sb ?? '-', JSON.stringify({ ...c, t: +(c.t / N).toFixed(1), gap: +(c.gapSum / c.gapN).toFixed(2), gapSum: undefined, gapN: undefined }));
  }
}
void main();
