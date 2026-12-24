// Fights a battle without pictures. npx tsx tools/war.ts [n per side] [seconds] [seed]
import { World } from '../src/sim/world';
import { Battle } from '../src/sim/battle';
import { KITS } from '../src/game/kits';
import { idleIntent } from '../src/sim/types';
async function main() {
  const n = +(process.argv[2] ?? 60), secs = +(process.argv[3] ?? 60), seed = +(process.argv[4] ?? 1), where = process.argv[5] ?? 'idle';
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', shield: 'shield', armour: KITS.savar.pieces.map((p) => p.id), team: 0, x: 0, z: where === 'idle' ? 40 : 14, yaw: 0 }], 4, 'plain'), me = w.fighters[0]; me.auto = false;
  const b = new Battle(w, { squads: [{ team: 0, kind: 'spearman', n: n * 0.7, x: 0, z: 18, yours: true, chief: { name: 'Farrokh', kit: 'savar', weapon: 'mace', might: 1.3, bot: 'swordsman' } }, { team: 0, kind: 'bowman', n: n * 0.3, x: 0, z: 26 }, { team: 1, kind: 'roman', n: n * 0.7, x: 0, z: -18 }, { team: 1, kind: 'bucellarius', n: Math.round(n * 0.15), x: 22, z: -24, wait: 8 }, { team: 1, kind: 'bowman', n: n * 0.15, x: 0, z: -26 }] }, (k) => KITS[k].pieces.map((p) => p.id), seed);
  let worst = 0; const t0 = performance.now(), ev: Record<string, number> = {};
  for (let i = 0; i < secs * 60; i++) { const t = performance.now(); b.step(1 / 60); for (let k = 0; k < 4; k++) { b.think(); me.intent = idleIntent(0); if (where !== 'idle') { me.safe = true; me.intent.guard = true; if (i > 300) me.intent.attack = i % 80 < 30; } w.step(); } for (const e of w.drain()) ev[e.type] = (ev[e.type] ?? 0) + 1; const d = performance.now() - t; worst = Math.max(worst, d);
    if (i % 600 === 599) console.log(((i + 1) / 60).toFixed(0) + 's', 'left', b.count(0), b.count(1), 'morale', b.squads.map((q) => q.morale.toFixed(2) + (q.broken ? '!' : '')).join(' '), 'real', w.here.length - 1, 'made', w.fighters.length, 'horses', w.stable.length, 'arrows', w.shafts.list.length, 'over', b.over ? b.won : '-'); }
  console.log('mean ms per frame', ((performance.now() - t0) / secs / 60).toFixed(2), 'worst', worst.toFixed(1), JSON.stringify(ev)); w.dispose();
}
void main();
