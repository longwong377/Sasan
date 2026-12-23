// Bench measurements for the combat model. Run: npx tsx tools/probe.ts
import { World, HZ } from '../src/sim/world';
import { idleIntent } from '../src/sim/types';

const DIRS: Record<string, [number, number]> = { left: [-1, 0], right: [1, 0], down: [0, -1], 'down-left': [-0.7, -0.7], 'down-right': [0.7, -0.7], 'up-left': [-0.8, 0.5] };

async function swing(weapon: string, d: [number, number] | 'thrust', o: { dist?: number; guard?: [number, number] | null; turn?: number; charge?: number; late?: boolean } = {}) {
  const w = await World.create([{ name: 'A', weapon }, { name: 'B', weapon: 'spathion' }]);
  const [a, b] = w.fighters;
  const thrust = d === 'thrust';
  const out: string[] = []; let hitGap = 0; let relAt = 0, peak = 0, endAt = 0; const ev: any[] = [];
  const near = o.dist ?? 1.5;
  for (let i = 0; i < HZ * 2.6; i++) {
    const t = i / HZ;
    const gap = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
    a.intent = idleIntent(0); b.intent = idleIntent(Math.PI);
    if (t < 1) a.intent.moveZ = Math.max(-1, Math.min(1, (gap - near) * 4));
    if (!thrust) { a.intent.dirX = d[0]; a.intent.dirY = d[1]; }
    const hold = t > 1 && t < 1 + (o.charge ?? 0.1);
    if (thrust) a.intent.thrust = hold; else a.intent.attack = hold;
    if (a.phase === 'release' && o.turn) a.intent.yaw = a.heading + o.turn;
    if (o.guard && (o.late ? a.phase === 'release' && a.phaseT > 0.05 : t > 0.7)) { b.intent.guard = true; b.intent.guardX = o.guard[0]; b.intent.guardY = o.guard[1]; }
    w.step();
    if (a.phase === 'release') { if (!relAt) { relAt = t; hitGap = gap; } peak = Math.max(peak, a.peakTip); }
    if (relAt && !endAt && a.phase !== 'release') endAt = t;
    ev.push(...w.drain());
  }
  const r = { windup: +(relAt - 1).toFixed(2), rel: +(endAt - relAt).toFixed(2), peak: +peak.toFixed(1), gap: +hitGap.toFixed(2), tunnels: w.tunnels,
    ev: ev.filter((e) => e.type === 'hit' || e.type === 'clash' || e.type === 'death' || e.type === 'fall' || e.type === 'whiff').map((e) => e.type === 'hit' ? `${e.attacker}>${e.kind}:${e.part}:${e.severity} ${e.speed.toFixed(1)}m/s ${e.energy.toFixed(0)}J e${(e.edgeAngle * 57.3).toFixed(0)}` : e.type === 'clash' ? `clash:${e.result} ${e.speed.toFixed(1)} ${e.energy.toFixed(0)}J` : e.type + (e.who)).join(' | '),
    stam: +a.stamina.toFixed(2), py: +b.pos.y.toFixed(2), ay: +a.pos.y.toFixed(2) };
  w.dispose(); void out;
  return r;
}

const mode = process.argv[2] ?? 'all';
if (mode === 'all' || mode === 'speed') {
  console.log('--- free swings (nobody in reach)');
  for (const wpn of ['sasanian-sword', 'spathion', 'mace']) for (const [n, d] of Object.entries(DIRS)) console.log(wpn.padEnd(15), n.padEnd(11), JSON.stringify(await swing(wpn, d, { dist: 4 })));
  for (const wpn of ['sasanian-sword', 'spathion']) console.log(wpn, 'thrust', JSON.stringify(await swing(wpn, 'thrust', { dist: 4 })));
  console.log('--- body turn, cut to the left');
  for (const turn of [-1, 0, 1]) console.log('turn', turn, JSON.stringify(await swing('sasanian-sword', [-1, 0], { dist: 4, turn })));
}
if (mode === 'all' || mode === 'hit') {
  console.log('--- no guard');
  for (const wpn of ['sasanian-sword', 'mace']) for (const [n, d] of Object.entries(DIRS)) console.log(wpn.padEnd(15), n.padEnd(11), JSON.stringify(await swing(wpn, d, { dist: wpn === 'mace' ? 1.3 : 1.5 })));
  console.log('thrust', JSON.stringify(await swing('sasanian-sword', 'thrust')));
}
if (mode === 'all' || mode === 'guard') {
  console.log('--- guard matched to the blow');
  for (const wpn of ['sasanian-sword', 'mace']) for (const [n, d] of Object.entries(DIRS)) console.log(wpn.padEnd(15), n.padEnd(11), JSON.stringify(await swing(wpn, d, { dist: wpn === 'mace' ? 1.3 : 1.5, guard: [d[0], -d[1]] })));
  console.log('--- guard on the wrong side');
  for (const [n, d] of Object.entries(DIRS)) console.log(n.padEnd(11), JSON.stringify(await swing('sasanian-sword', d, { guard: [-d[0] || 0.8, d[1]] })));
}
