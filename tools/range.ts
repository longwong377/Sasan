// The archery range: how often arrows hit, what they do, and whether an archer beats a swordsman. npx tsx tools/range.ts
import { World, HZ } from '../src/sim/world';
import { makeMind } from '../src/sim/bout';
import { idleIntent } from '../src/sim/types';
async function main() {
  const suits: Record<string, string[]> = { bare: [], mail: ['quilted', 'mail', 'helm_persian'], heavy: ['quilted', 'longcoat', 'cuirass', 'helm_persian', 'aventail'] };
  for (const [name, armour] of Object.entries(suits)) for (const gap of [8, 15]) {
    const c: Record<string, number> = {}; let shots = 0, down = 0, t = 0; const N = 4;
    for (let k = 0; k < N; k++) {
      const w = await World.create([{ name: 'a', weapon: 'bow', armour: ['quilted'] }, { name: 'b', weapon: 'spathion', armour }], gap), m = makeMind('archer', k + 1); let i = 0; w.fighters[1].auto = false;
      for (; i < 25 * HZ; i++) { const [a, b] = w.fighters; a.intent = m.think(a, b, w.weapons, w.fighters); b.intent = idleIntent(b.heading); w.step(); for (const e of w.drain()) { if (e.type === 'loose') shots++; if (e.type === 'hit') { const key = `${e.severity}`; c[key] = (c[key] ?? 0) + 1; } } if (!b.able) { down++; break; } }
      t += i / HZ; w.dispose();
    }
    console.log(name.padEnd(6), gap + 'm', 'shots', shots, JSON.stringify(c), 'down', down + '/' + N, 'after', (t / N).toFixed(1) + 's');
  }
  for (const sh of [undefined, 'scutum']) { const c = { archer: 0, sword: 0, none: 0, blocks: 0, t: 0 }; for (let k = 0; k < 6; k++) {
    const w = await World.create([{ name: 'a', weapon: 'bow', spare: ['sasanian-sword'], armour: ['quilted', 'helm_persian'] }, { name: 'b', weapon: 'spathion', shield: sh, armour: suits.mail }], 14), m = [makeMind('archer', k + 1), makeMind('soldier', k + 50)]; let i = 0;
    for (; i < 50 * HZ; i++) { w.fighters.forEach((f, q) => { f.intent = f.foe ? m[q].think(f, f.foe, w.weapons, w.fighters) : idleIntent(f.heading); }); w.step(); for (const e of w.drain()) if (e.type === 'clash' && e.wood && e.defender === 1) c.blocks++; const [a, b] = w.fighters; if (!a.able || !b.able) { if (a.able) c.archer++; else c.sword++; break; } } if (i >= 50 * HZ) c.none++; c.t += i / HZ / 6; w.dispose(); }
    console.log('archer v soldier', sh ?? 'no shield', JSON.stringify(c)); }
}
void main();
