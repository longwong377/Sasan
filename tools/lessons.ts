// How often each lesson comes up when masters who know them all fight, and what knowing them is worth.
// npx tsx tools/lessons.ts [bouts per weapon] [weapon,…]
import { playBout } from '../src/sim/bout';
import { LESSONS, schoolOf } from '../src/sim/schools';
import { WEAPONS } from '../src/sim/weapons';
const N = +(process.argv[2] ?? 8), only = (process.argv[3] ?? 'sasanian-sword,mace,axe,spear').split(',');
for (const w of only) {
  const all = Object.fromEntries(LESSONS.map((l) => [l.id, 1])), n: Record<string, number> = {}; let won = 0, base = 0, time = 0;
  for (let k = 0; k < N; k++) {
    const flip = k % 2, knows = { name: 'A', weapon: w, spare: ['dagger'], gifts: { way: all } }, not = { name: 'B', weapon: w, spare: ['dagger'] };
    const r = await playBout(flip ? [not, knows] : [knows, not], ['master', 'master'], 900 + (k >> 1)); won += r.winner === (flip ? 1 : 0) ? 1 : 0; time += r.time; base++; for (const e of r.events) if (e.type === 'boon') n[e.id] = (n[e.id] ?? 0) + 1;
  }
  console.log(`${w} (${schoolOf(WEAPONS[w])}): knowing wins ${won}/${base}, ${(time / base).toFixed(0)} s a bout; per bout: ${Object.entries(n).sort((a, b) => b[1] - a[1]).map(([i, c]) => `${i} ${(c / base).toFixed(1)}`).join(', ')}`);
}
