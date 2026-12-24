// How often a guard held in the middle turns a thrust, over distance, lead time and small errors. Usage: tsx tools/thrusts.ts [trace]
import { World, HZ } from '../src/sim/world'; import { idleIntent } from '../src/sim/types';
async function one(aw: string, bw: string, dist: number, lead: number, gx: number, gy: number, side: number, trace = false) {
  const w = await World.create([{ name: 'A', weapon: aw }, { name: 'B', weapon: bw }]), [a, b] = w.fighters; let r = 'miss', went = false;
  for (let n = 0; n < HZ * 3; n++) {
    const t = n / HZ, gap = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z); a.intent = idleIntent(Math.atan2(-(b.pos.x - a.pos.x), -(b.pos.z - a.pos.z))); b.intent = idleIntent(Math.atan2(-(a.pos.x - b.pos.x), -(a.pos.z - b.pos.z)));
    if (t < 1.4) { a.intent.moveZ = Math.max(-1, Math.min(1, (gap - dist) * 5)); a.intent.moveX = side * 0.4; } a.intent.dirX = 0; a.intent.dirY = 1; a.intent.thrust = t > 1.4 && t < 1.55; const due = a.phase === 'windup' || a.phase === 'release'; if (t > 1.4 + lead && due || b.guarding && t < 2.4) { b.intent.guard = true; b.intent.guardX = gx; b.intent.guardY = gy; }
    w.step(); if (trace && t > 1.4 && n % 6 === 0 && a.phase === 'release') { const q = a.weapon!, u = [0, 0, 0]; void u; const tip = q.toWorld({ x: 0, y: q.def.length, z: 0 } as never, a.pos.clone()); console.log(t.toFixed(3), a.phase, a.phaseT.toFixed(2), 'tip', tip.x.toFixed(2), tip.y.toFixed(2), tip.z.toFixed(2), 'guard hand', b.weapon!.p.x.toFixed(2), b.weapon!.p.y.toFixed(2), b.weapon!.p.z.toFixed(2), 'cover', b.cover.toFixed(2), 'b', b.pos.z.toFixed(2)); }
    for (const e of w.drain()) { if (e.type === 'clash') { if (trace) console.log(t.toFixed(3), 'CLASH', e.result); if ((e.result === 'parry' || e.result === 'perfect') && r === 'miss') r = 'parry'; } if (e.type === 'hit' && e.attacker === 0) { if (trace) console.log(t.toFixed(3), 'HIT', e.part, e.severity); if (e.severity !== 'graze') r = r === 'parry' ? 'leak' : 'HIT'; } }
    if (a.phase === 'release') went = true; else if (went && a.phaseT > 0.15) break;
  } w.dispose(); return r;
}
async function main() {
  if (process.argv[2]) { await one('sasanian-sword', 'spathion', 1.3, 0.2, 0, 0, 0, true); return; } const all: Record<string, number> = {}; let N = 0;
  for (const aw of ['spathion', 'sasanian-sword', 'spear', 'dagger']) for (const bw of ['sasanian-sword', 'mace']) { const c: Record<string, number> = {}; let m = 0; for (const d of [1.1, 1.3, 1.5]) for (const lead of [0.05, 0.22]) for (const [gx, gy] of [[0, 0], [0.25, 0.1]]) for (const s of [0, 1]) { const r = await one(aw, bw, d, lead, gx, gy, s); c[r] = (c[r] ?? 0) + 1; all[r] = (all[r] ?? 0) + 1; m++; N++; } console.log(aw.padEnd(15), 'against', bw.padEnd(15), JSON.stringify(c), `of ${m}`); }
  console.log('all', JSON.stringify(all), 'of', N);
}
void main();
