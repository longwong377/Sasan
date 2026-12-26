// What knowing two lessons that go together is worth, against the same man with the same two lessons who never put them side by side.
// npx tsx tools/pairs.ts [bouts per pair] [part of an id,…] [first seed] [foot: a rider against a man on foot, once with the pair and once without]
import { World, HZ, type FighterSpec } from '../src/sim/world';
import { makeMind, type BotName } from '../src/sim/bout';
import { PAIRS, lessonOf, type Pair } from '../src/sim/schools';
import { idleIntent } from '../src/sim/types';
const N = +(process.argv[2] ?? 20), only = (process.argv[3] ?? '').split(','), from = +(process.argv[4] ?? 0), foot = process.argv[5] === 'foot', ARM: Record<string, string> = { sword: 'sasanian-sword', mace: 'mace', axe: 'axe', spear: 'spear', hands: 'sasanian-sword', saddle: 'lance' };
async function row(p: Pair, on: boolean) {
  const school = lessonOf(p.of[0])!.school, rides = school === 'saddle', weapon = p.id.startsWith('saddle_rest') ? 'mace' : ARM[school], way = Object.fromEntries(p.of.map((k) => [k, 1])); let won = 0, lost = 0, times = 0, time = 0;
  for (let k = from; k < from + N; k++) {
    const me = foot ? 0 : k % 2, seed = 700 + (foot ? k : k >> 1), up = (i: number) => rides && (!foot || i === me), man = (i: number): FighterSpec => ({ name: 'AB'[i], weapon: rides && !up(i) ? 'spathion' : weapon, shield: k & 2 || foot ? 'shield' : undefined, spare: ['mace'], armour: rides ? ['quilted'] : ['quilted', 'mail', 'helm_persian'], gifts: { way }, style: school === 'hands' ? { manner: 'wrestler' } : undefined, mount: up(i) ? { coat: i, bard: false } : undefined, ...(rides ? { x: 0.8 * (i ? -1 : 1), z: i ? -14 : 14, yaw: i ? Math.PI : 0 } : {}) });
    const w = await World.create([man(0), man(1)], school === 'axe' ? 4.4 : 3, rides ? 'plain' : undefined), minds = [0, 1].map((i) => makeMind((up(i) ? 'knight' : 'master') as BotName, seed * 2 + 1 + i)); w.fighters[1 - me].pair = () => false; if (!on) w.fighters[me].pair = () => false;
    for (let n = 0; n < 90 * HZ && w.fighters.every((f) => f.able || (f.phase === 'down' && !f.dying)); n++) { w.fighters.forEach((f, i) => { f.intent = f.foe ? minds[i].think(f, f.foe, w.weapons, w.fighters) : idleIntent(f.heading); }); w.step(); for (const e of w.drain()) if (e.type === 'boon' && e.id === p.id) times++; }
    const well = w.fighters.map((f) => f.alive && !f.dying && f.phase !== 'yield'); if (well[me] && !well[1 - me]) won++; else if (well[1 - me] && !well[me]) lost++; time += w.time; w.dispose();
  }
  console.log(`${p.id.padEnd(28)} ${(on ? p.name : 'without it').padEnd(26)} wins ${won}, loses ${lost}, neither ${N - won - lost}: ${Math.round((100 * won) / Math.max(1, won + lost))}%; comes up ${(times / N).toFixed(1)} times a bout of ${(time / N).toFixed(0)} s`);
}
async function main() { for (const p of PAIRS.filter((q) => only.some((o) => q.id.includes(o)))) { await row(p, true); if (foot) await row(p, false); } }
void main();
