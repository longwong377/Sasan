// How far a stand-in for the player gets in "man against man". Usage: tsx tools/line.ts [runs] [bot,bot] [weapon] [shield]
import { World, HZ } from '../src/sim/world';
import { makeMind, type BotName } from '../src/sim/bout';
import { KITS } from '../src/game/kits';
import { seasoned } from '../src/game/campaign';
import { beat, linePlan, newRun, nth, take } from '../src/game/ladder';
import type { PartName } from '../src/sim/rig';

const [N, bots, weapon, shield] = [Number(process.argv[2] ?? 4), (process.argv[3] ?? 'swordsman,master').split(',') as BotName[], process.argv[4] ?? 'sasanian-sword', process.argv[5] ?? ''];
async function run(seed: number, bot: BotName) {
  let r = newRun(seed * 977, weapon, shield); const met: string[] = [];
  for (let k = 0; k < 40; k++) {
    const p = seasoned(linePlan(r), 1), w = await World.create(p.men.map((m) => ({ name: m.name, weapon: m.weapon, armour: (m.dress ?? KITS[m.kit]).pieces.map((q) => q.id), spare: m.spare, shield: m.shield, gifts: m.gifts, hurt: m.hurt, blood: m.blood, team: m.team, might: m.might, style: m.style })), 4.4, p.place), [a, b] = w.fighters;
    a.linen = r.linen; b.linen = 1; const minds = p.men.map((m, i) => makeMind(i ? m.bot ?? 'swordsman' : m.weapon === 'bow' ? 'archer' : bot, seed * 7 + k * 31 + i)); let won: boolean | null = null, how = '';
    for (let n = 0; n < 150 * HZ && won === null; n++) { a.intent = minds[0].think(a, b, w.weapons, w.here); b.intent = minds[1].think(b, a, w.weapons, w.here); w.step(); for (const e of w.drain()) if (won === null && (e.type === 'death' || e.type === 'yield')) { won = e.who === 1; how = e.type; } }
    const lost = (['foreArmR', 'foreArmL', 'shinR', 'shinL'] as const).some((q) => !a.rig.has(q)), toll = { wounds: Object.fromEntries(Object.entries(a.wounds).filter(([, v]) => (v as number) > 0.05)) as Partial<Record<PartName, number>>, blood: a.blood, maimed: lost ? 'a limb' : null }, time = w.time, left = a.linen; w.dispose();
    met.push(`${nth(r).id}${won ? '' : `(${how || 'time'})`} ${time.toFixed(0)}s`); if (!won) break; r = beat(r, toll, left); if (r.stage === 'over') { met.push('maimed'); break; } const rest = r.offers.findIndex((o) => o.kind === 'rest'); r = take(r, rest >= 0 && Object.values(r.hurt).reduce<number>((x, y) => x + (y ?? 0), 0) > 0.9 ? rest : k % r.offers.length);
  }
  console.log(`${bot} ${r.n}: ${met.join(', ')}`); return r.n;
}
for (const bot of bots) { const l: number[] = []; for (let s = 1; s <= N; s++) l.push(await run(s, bot)); console.log(`== ${bot}, ${weapon} ${shield}: ${l.join(' ')}, mean ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)}`); }
