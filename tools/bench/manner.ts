// How the wrestler and the two brothers fight: grabs, blows struck together, and who wins.
import { World, HZ } from '../../src/sim/world';
import { makeMind } from '../../src/sim/bout';
import { KITS } from '../../src/game/kits';
import { FOES } from '../../src/game/people';
const P = (k: string) => KITS[k].pieces.map((p) => p.id);
async function go(ids: string[], seed: number, pair = true) {
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', shield: 'shield', armour: P('savar'), team: 0, x: 0, z: 2, yaw: 0 }, ...ids.map((id, i) => { const f = FOES[id]; return { name: id, weapon: f.weapon, spare: f.spare, shield: f.shield, armour: P(f.kit), team: 1, might: f.might, gifts: f.gifts, style: { ...f.style, pair: pair && f.style?.pair }, x: (i - (ids.length - 1) / 2) * 2.2, z: -2, yaw: Math.PI }; })], 4, 'yard');
  const minds = [makeMind('swordsman', seed), ...ids.map((id, i) => makeMind(FOES[id].bot, seed * 7 + i))]; let grabs = 0, both = 0, swings = 0, turned = 0, won = null as null | boolean; const last: number[] = [0, -9, -9];
  for (let n = 0; n < 70 * HZ && won === null; n++) { w.fighters.forEach((f, i) => { if (f.foe) f.intent = minds[i].think(f, f.foe, w.weapons, w.here); }); w.step(); for (const e of w.drain() as any[]) { if (e.type === 'grab' && e.on && e.who > 0) grabs++; if (e.type === 'turn') turned++; if (e.type === 'swing' && e.who > 0) { swings++; if (ids.length > 1 && w.time - last[3 - e.who] < 0.45) both++; last[e.who] = w.time; } } if (!w.fighters[0].able) won = false; else if (!w.fighters.slice(1).some((f) => f.able)) won = true; }
  const t = w.time; w.dispose(); return { grabs, both, swings, turned, won, t };
}
for (const [n, ids, p] of [['wrestler', ['pahlavan'], true], ['brothers', ['leftbrother', 'rightbrother'], true], ['strangers', ['leftbrother', 'rightbrother'], false]] as [string, string[], boolean][]) { const r: Awaited<ReturnType<typeof go>>[] = []; for (let s = 1; s <= +(process.argv[2] ?? 8); s++) r.push(await go(ids, s, p)); const a = (k: 'grabs' | 'both' | 'swings' | 'turned' | 't') => (r.reduce((x, y) => x + y[k], 0) / r.length).toFixed(1); console.log(n, 'you win', r.filter((q) => q.won).length + '/' + r.length, 'undecided', r.filter((q) => q.won === null).length, 'grabs', a('grabs'), 'swings', a('swings'), 'together', a('both'), 'turned', a('turned'), 'secs', a('t')); }
