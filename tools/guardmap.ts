// How often a correctly placed guard stops each blow, by direction, range and weapon; and a wrong one.
import { World, HZ } from '../src/sim/world';
import { idleIntent } from '../src/sim/types';
import { fileURLToPath } from 'node:url';
import { jobId, pool } from './pool';

const DIRS: [string, number, number][] = [['left', -1, 0], ['right', 1, 0], ['down', 0, -1], ['dn-left', -0.75, -0.65], ['dn-right', 0.75, -0.65], ['up-left', -0.8, 0.5], ['up-right', 0.8, 0.5]];
async function trial(weapon: string, dx: number, dy: number, dist: number, gx: number, gy: number, slop = 0, thrust = false) {
  const w = await World.create([{ name: 'A', weapon }, { name: 'B', weapon: 'spathion' }]);
  const [a, b] = w.fighters; let res = 'miss', went = false;
  for (let n = 0; n < HZ * 2.9; n++) {
    const t = n / HZ, gap = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
    a.intent = idleIntent(0); b.intent = idleIntent(Math.PI);
    if (t < 1.4) a.intent.moveZ = Math.max(-1, Math.min(1, (gap - dist) * 5));
    a.intent.dirX = dx; a.intent.dirY = dy;
    if (thrust) a.intent.thrust = t > 1.4 && t < 1.5; else a.intent.attack = t > 1.4 && t < 1.5;
    if (t > 1.6) { b.intent.guard = true; b.intent.guardX = gx + slop; b.intent.guardY = gy + slop; }
    w.step();
    if (a.phase === 'release') went = true; else if (went && a.phaseT > 0.1) break;
    for (const e of w.drain()) {
      if (e.type === 'clash' && (e.result === 'parry' || e.result === 'perfect') && res === 'miss') res = 'parry';
      if (e.type === 'hit' && e.attacker === 0 && e.severity !== 'graze') res = res === 'parry' ? 'leak:' + e.part : 'HIT:' + e.part;
    }
  }
  w.dispose(); return res;
}
const D = [1.05, 1.2, 1.35, 1.5];
const JOBS: [string, boolean][] = [['sasanian-sword', true], ['sasanian-sword', false], ['mace', true], ['mace', false]];
if (jobId === null) await pool(fileURLToPath(import.meta.url), [0, 1, 2, 3]);
else {
  const [wpn, good] = JOBS[jobId];
  let ok = 0, all = 0;
  console.log(`--- ${wpn}, guard ${good ? 'matched' : 'opposite'}`);
  for (const [n, dx, dy] of DIRS) {
    const row: string[] = [];
    for (const d of D) { const r = await trial(wpn, dx, dy, d, good ? dx : -dx || 0.7, good ? -dy : dy); row.push(r.padEnd(16)); all++; if (!/HIT|leak/.test(r)) ok++; }
    console.log(n.padEnd(9), row.join(' '));
  }
  console.log(`safe ${ok}/${all}`);
  if (jobId === 0) { const row = []; for (const d of D) row.push(await trial(wpn, -1, 0, d, 0.1, -0.1, 0, true)); console.log('thrust, centre guard', row.join(' ')); }
}
