// Plays the whole road many times with stand-ins for the player. Usage: tsx tools/road.ts [runs] [bot,bot] ; prints how each stop goes.
import { fileURLToPath } from 'node:url';
import { jobId, pool } from './pool';
import { World, HZ } from '../src/sim/world';
import { makeMind, type BotName } from '../src/sim/bout';
import { heroKit, KITS } from '../src/game/kits';
import { arms, dream, fell, gifts, meetings, newRun, opponents, rise, take, won, FOES, type Meeting, type Opponent, type Report, type Run } from '../src/game/run';
import { makeRng } from '../src/sim/rng';
import type { PartName } from '../src/sim/rig';

interface Job { seed: number; bot: BotName }
interface Leg { stop: number; id: string; won: boolean; time: number; blood: number; how: string; heir: number }
const worn = (k: { pieces: { id: string }[] }) => k.pieces.map((p) => p.id);
async function fight(r: Run, m: Meeting, foes: Opponent[], bot: BotName, seed: number): Promise<Report & { time: number }> {
  const a = arms(r), h = r.hero, many = foes.length > 1, ally = r.sworn && m.company ? FOES[r.sworn.foe] : null;
  const specs = [{ name: 'you', weapon: a.weapon, spare: a.spare, armour: worn(heroKit(h.harness)), gifts: gifts(r), hurt: h.hurt, blood: h.blood, team: 0, ...(many ? { x: ally ? -0.9 : 0, z: 2.2, yaw: 0 } : {}) },
    ...foes.map((f, i) => ({ name: f.name, weapon: f.weapon, spare: f.spare, gifts: f.gifts, might: f.might, armour: worn(KITS[f.kit]), team: 1, ...(many ? { x: (i - (foes.length - 1) / 2) * 2.3, z: -2.4 - 0.5 * (i % 2), yaw: Math.PI } : {}) })), ...(ally ? [{ name: 'ally', weapon: ally.weapon, spare: ally.spare, might: ally.might, armour: worn(KITS[ally.kit]), team: 0, x: 1.6, z: 2.4, yaw: 0 }] : [])];
  const w = await World.create(specs), minds = [bot, ...foes.map((f) => f.bot), ...(ally ? [ally.bot] : [])].map((b, i) => makeMind(b, seed * 7 + i + 1)); let end: Report | null = null, killer = 1;
  for (let n = 0; n < 150 * HZ && !end; n++) {
    w.fighters.forEach((f, i) => { if (f.foe) f.intent = minds[i].think(f, f.foe, w.weapons, w.fighters); }); w.step();
    for (const e of w.drain()) { if (e.type === 'hit' && e.victim === 0 && e.attacker > 0) killer = e.attacker; if ((e.type === 'death' || e.type === 'collapse' || e.type === 'yield') && !end) { const how = 'cause' in e ? e.cause : 'yielded'; const base = { yielded: e.type === 'yield', spared: true, how, wounds: {}, blood: 1, maimed: null }; if (e.who === 0) end = { ...base, won: false, by: killer }; else if (!w.enemies(w.fighters[0]).some((o) => o.able && !o.dying)) end = { ...base, won: true, by: e.who }; } }
  }
  const f = w.fighters[0]; end ??= { won: false, yielded: false, spared: false, how: 'time', by: 1, wounds: {}, blood: 1, maimed: null }; end.wounds = Object.fromEntries(Object.entries(f.wounds).filter(([, v]) => (v as number) > 0.05)) as Partial<Record<PartName, number>>; end.blood = f.blood;
  if ((['foreArmR', 'foreArmL', 'shinR', 'shinL'] as const).some((p) => !f.rig.has(p) || (p.startsWith('fore') && !f.rig.hasHand(p.endsWith('R'))))) end.maimed = 'a limb'; const time = w.time; w.dispose(); return { ...end, time };
}
async function travel({ seed, bot }: Job): Promise<Leg[]> {
  const g = makeRng(seed * 13 + 5), pick = (n: number) => Math.floor(g() * n), r = newRun(seed, ['sasanian-sword', 'mace', 'axe', 'sasanian-sword'][seed % 4]), legs: Leg[] = [];
  for (let k = 0; k < 40 && r.stage !== 'crowned' && r.stage !== 'ended'; k++) {
    if (r.stage === 'road') { const all = meetings(r), m = all[pick(all.length)], foes = opponents(r, m), rep = await fight(r, m, foes, bot, seed * 100 + k); legs.push({ stop: r.stop, id: m.grudge ? 'grudge' : m.id, won: rep.won, time: rep.time, blood: rep.blood, how: rep.how, heir: r.gone.length }); if (rep.won) won(r, m, foes, rep); else fell(r, foes, rep); }
    else if (r.stage === 'spoils') { const hurt = Object.values(r.hero.hurt).some((v) => v! > 0.3) || r.hero.blood < 0.6; take(r, hurt ? 'r' : (r.spoils.find((s) => s.kind === 'armour') ?? r.spoils[pick(r.spoils.length)]).id); } else if (r.stage === 'dream') dream(r, r.dreams[pick(3)]); else rise(r, r.dreams[0] ?? null);
  } legs.push({ stop: r.stage === 'crowned' ? 99 : r.stop, id: r.stage, won: r.stage === 'crowned', time: 0, blood: 0, how: '', heir: r.gone.length }); return legs;
}
const N = Number(process.argv[2] ?? 12), bots = (process.argv[3] ?? 'swordsman,master').split(',') as BotName[];
const jobs = bots.flatMap((bot) => Array.from({ length: N }, (_, i) => ({ seed: i + 1, bot })));
if (jobId !== null) console.log(JSON.stringify(await travel(jobs[jobId])));
else {
  const t0 = Date.now(), out = await pool(fileURLToPath(import.meta.url), jobs.map((_, i) => i), process.argv.slice(2), true);
  for (const [b, bot] of bots.entries()) {
    const runs: Leg[][] = [], bad: string[] = []; for (const o of out.slice(b * N, b * N + N)) try { runs.push(JSON.parse(o)); } catch { bad.push(o.slice(0, 300)); }
    const legs = runs.flat().filter((l) => l.time > 0), ids = [...new Set(legs.map((l) => l.id))].sort(), avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    console.log(`\n${bot}: reached the throne ${runs.filter((r) => r.at(-1)!.won).length} of ${runs.length}, first man alone ${runs.filter((r) => r.at(-1)!.won && r.at(-1)!.heir === 0).length}${bad.length ? `, ${bad.length} FAILED ${bad[0]}` : ''}`);
    for (const id of ids) { const a = legs.filter((l) => l.id === id), hows: Record<string, number> = {}; for (const l of a) if (!l.won) hows[l.how] = (hows[l.how] ?? 0) + 1; console.log(`  ${id.padEnd(7)} won ${String(a.filter((l) => l.won).length).padStart(2)} of ${String(a.length).padEnd(3)} ${avg(a.map((l) => l.time)).toFixed(0)}s, blood left ${avg(a.filter((l) => l.won).map((l) => l.blood)).toFixed(2)}   ${Object.entries(hows).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => `${k} ${v}`).join(', ')}`); }
  } console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
