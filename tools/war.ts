// Fights a battle without pictures. npx tsx tools/war.ts [n per side] [seconds] [seed]
import { World } from '../src/sim/world';
import { Battle } from '../src/sim/battle';
import { KITS } from '../src/game/kits';
import { idleIntent } from '../src/sim/types';
import { makeMind, type BotName } from '../src/sim/bout';
async function main() {
  const n = +(process.argv[2] ?? 60), secs = +(process.argv[3] ?? 60), seed = +(process.argv[4] ?? 1), where = process.argv[5] ?? 'idle';
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', shield: 'shield', armour: KITS.savar.pieces.map((p) => p.id), team: 0, x: 0, z: where === 'idle' ? 40 : 14, yaw: 0 }], 4, 'plain'), me = w.fighters[0]; me.auto = false;
  const b = new Battle(w, { squads: [{ team: 0, kind: 'spearman', n: n * 0.7, x: 0, z: 18, yours: true, chief: { name: 'Farrokh', kit: 'savar', weapon: 'mace', might: 1.3, bot: 'swordsman' } }, { team: 0, kind: 'bowman', n: n * 0.3, x: 0, z: 26 }, { team: 1, kind: 'roman', n: n * 0.7, x: 0, z: -18 }, { team: 1, kind: 'bucellarius', n: Math.round(n * 0.15), x: 22, z: -24, wait: 8 }, { team: 1, kind: 'bowman', n: n * 0.15, x: 0, z: -26 }] }, (k) => KITS[k].pieces.map((p) => p.id), seed);
  const hero = where === 'idle' || where === 'in' ? null : makeMind(where as BotName, seed); let gone2 = 0, worst = 0, done = 0, gone = 0; const t0 = performance.now(), ev: Record<string, number> = {};
  for (let i = 0; i < secs * 60; i++) { const t = performance.now(); b.step(1 / 60); for (let k = 0; k < 4; k++) { b.think(); me.intent = idleIntent(0); if (hero) { const f = me.foe?.able && Math.hypot(me.foe.pos.x - me.pos.x, me.foe.pos.z - me.pos.z) < 4 ? me.foe : null; me.intent = f ? hero.think(me, f, w.weapons, w.here) : b.stray(me); if (!me.able && !gone2) { gone2 = i / 60; console.log('hero down at', gone2.toFixed(0), 'felled', b.felled); } } else if (where !== 'idle') { me.safe = true; me.intent.guard = true; if (i > 300) me.intent.attack = i % 80 < 30; } w.step(); } for (const e of w.drain()) { ev[e.type] = (ev[e.type] ?? 0) + 1; if (hero && e.type === 'hit' && e.victim === 0) console.log('  hero hit', (i / 60).toFixed(1), e.weapon, 'by', e.attacker, b.name(e.attacker) ?? '', e.part, e.severity, 'blood', me.blood.toFixed(2), 'foes near', w.here.filter((q) => q.team === 1 && q.able && Math.hypot(q.pos.x - me.pos.x, q.pos.z - me.pos.z) < 3.5).length); if (hero && e.type === 'hit' && e.attacker === 0) console.log('  he hits', (i / 60).toFixed(1), b.name(e.victim) ?? '', e.part, e.severity); } const d = performance.now() - t; worst = Math.max(worst, d);
    if (b.over && !done) { done = i / 60; console.log('OVER at', done.toFixed(0), 'won', b.won); } if (!b.count(0) && !gone) { gone = i / 60; console.log('our line gone at', gone.toFixed(0)); }
    if (i % 900 === 899) console.log(((i + 1) / 60).toFixed(0) + 's', 'left', b.count(0), b.count(1), 'morale', b.squads.map((q) => q.morale.toFixed(2) + (q.broken ? '!' : '')).join(' '), 'real', w.here.length - 1, 'made', w.fighters.length, 'horses', w.stable.length, 'arrows', w.shafts.list.length, 'felled', b.felled, 'over', b.over ? b.won : '-'); }
  console.log('mean ms per frame', ((performance.now() - t0) / secs / 60).toFixed(2), 'worst', worst.toFixed(1), JSON.stringify(ev)); w.dispose();
}
void main();
