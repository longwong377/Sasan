// Bot-versus-bot results, one process per matchup. Run: npm run arena [bouts] [name filter]
import { fileURLToPath } from 'node:url';
import { jobId, pool } from './pool';
import { playBout, type BotName } from '../src/sim/bout';
import type { FighterSpec } from '../src/sim/world';

const SAVAR = ['trousers', 'boots', 'tunic', 'mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail', 'helm_persian'], ROMAN = ['trousers', 'boots', 'tunic', 'mail', 'cuirass', 'neckmail', 'helm_roman'], CLOTH = ['trousers', 'boots', 'tunic'];
const sword: FighterSpec = { name: 'Persian', weapon: 'sasanian-sword', armour: CLOTH }, spath: FighterSpec = { name: 'Roman', weapon: 'spathion', armour: CLOTH }, mace: FighterSpec = { name: 'Persian', weapon: 'mace', armour: CLOTH };
const clad = (s: FighterSpec, armour: string[]): FighterSpec => ({ ...s, armour });
const pairs: [string, FighterSpec, FighterSpec, BotName, BotName][] = [
  ['armoured swordsmen', clad(sword, SAVAR), clad(spath, ROMAN), 'swordsman', 'swordsman'],
  ['armoured masters', clad(sword, SAVAR), clad(spath, ROMAN), 'master', 'master'],
  ['armoured mace v sword', clad(mace, SAVAR), clad(spath, ROMAN), 'swordsman', 'swordsman'],
  ['armour v cloth', clad(sword, SAVAR), spath, 'swordsman', 'swordsman'],
  ['armoured v masher', clad(sword, SAVAR), clad(spath, ROMAN), 'swordsman', 'masher'],
  ['novice v masher', sword, spath, 'novice', 'masher'],
  ['swordsman v masher', sword, spath, 'swordsman', 'masher'],
  ['master v masher', sword, spath, 'master', 'masher'],
  ['swordsman v novice', sword, spath, 'swordsman', 'novice'],
  ['master v swordsman', sword, spath, 'master', 'swordsman'],
  ['mirror swordsman', sword, spath, 'swordsman', 'swordsman'],
  ['mace v sword', mace, spath, 'swordsman', 'swordsman'],
];
const N = Number(process.argv[2] ?? 30), only = process.argv[3], self = fileURLToPath(import.meta.url);

if (jobId !== null) await run(pairs[jobId]);
else await pool(self, pairs.map((_, i) => i).filter((i) => !only || pairs[i][0].includes(only)), [String(N)]);

async function run([label, a, b, ba, bb]: (typeof pairs)[number]) {
  let win = 0, lose = 0, draw = 0, time = 0, tun = 0, worst = 0;
  const how: Record<string, number> = {}, clash: Record<string, number> = {}, why: Record<string, number>[] = [{}, {}];
  const c = { swings: [0, 0], hits: [0, 0], stray: [0, 0], falls: 0 }, off: Record<string, number> = {}, moves: Record<string, number> = {};
  const add = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1; };
  for (let s = 0; s < N; s++) {
    const flip = s % 2 === 1; // swap ends so neither spot has an advantage
    const r = await playBout(flip ? [b, a] : [a, b], flip ? [bb, ba] : [ba, bb], s + 1);
    const side = (id: number) => (flip ? 1 - id : id);
    if (r.winner < 0) draw++; else if (side(r.winner) === 0) win++; else lose++;
    time += r.time; tun += r.tunnels; worst = Math.max(worst, r.worst); add(how, r.how);
    for (const e of r.events) {
      if (e.type === 'hit') { const k = side(e.attacker); c.hits[k]++; add(why[k], `${e.severity[0]}:${e.why.replace(/guard was.*/, 'guard elsewhere').replace(/guard came.*/, 'guard late')}`); }
      if (e.type === 'clash') add(clash, e.result);
      if (e.type === 'swing') c.swings[side(e.who)]++;
      if (e.type === 'fall' && !e.dead) c.falls++;
      if (e.type === 'sever') add(off, e.name); if (e.type === 'strip') add(off, 'helmet'); if (e.type === 'finish') add(moves, e.kind); if (e.type === 'jump' || e.type === 'hurl' || (e.type === 'grab' && e.on)) add(moves, e.type);
    }
  }
  const top = (o: Record<string, number>) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, 9).map(([k, v]) => `${k} ${v}`).join(', ');
  console.log(`${label.padEnd(20)} ${win}-${lose}-${draw}  avg ${(time / N).toFixed(1)}s  swings ${c.swings.map((x) => (x / N).toFixed(1))} hits ${c.hits.map((x) => (x / N).toFixed(1))} falls ${(c.falls / N).toFixed(1)} tunnels ${tun} worst ${worst.toFixed(1)}\n    ${top(clash)} | ${top(how)}\n    off: ${top(off) || '-'} | moves: ${top(moves) || '-'}\n    first lands: ${top(why[0])}\n    second lands: ${top(why[1])}`);
}
