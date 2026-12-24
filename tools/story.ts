// Plays whole campaigns with stand-ins for the player, real fights and all. Usage: tsx tools/story.ts [runs] [bot,bot] ; prints how often each scene is won.
import { fileURLToPath } from 'node:url';
import { jobId, pool } from './pool';
import { World, HZ } from '../src/sim/world';
import { Battle } from '../src/sim/battle';
import { makeMind, type BotName } from '../src/sim/bout';
import { KITS } from '../src/game/kits';
import { planFor, reportOf } from '../src/game/campaign';
import * as G from '../src/game/saga';
import { ACTS, TALES } from '../src/game/scenes';
import { makeRng } from '../src/sim/rng';
import type { PartName } from '../src/sim/rig';

interface Leg { act: number; id: string; row: string; won: boolean; time: number; blood: number; how: string; armour: number; boons: number; end?: string }
async function fight(s: G.Saga, bot: BotName, seed: number) {
  const q = G.sceneOf(s), plan = planFor(s, false), w = await World.create(plan.men.map((m) => ({ name: m.name, weapon: m.weapon, armour: (m.dress ?? KITS[m.kit]).pieces.map((p) => p.id), spare: m.spare, shield: m.shield, gifts: m.gifts, hurt: m.hurt, blood: m.blood, team: m.team, might: m.might, x: m.x, z: m.z, yaw: m.yaw, mount: m.mount })), plan.gap, plan.place);
  const b = plan.battle ? new Battle(w, plan.battle, (k) => KITS[k].pieces.map((p) => p.id), seed) : null, me = plan.men[0].mount ? (plan.men[0].weapon === 'bow' ? 'horsebow' : 'knight') : plan.men[0].weapon === 'bow' ? 'archer' : bot, minds = plan.men.map((m, i) => makeMind(i ? m.bot ?? 'swordsman' : (me as BotName), seed * 7 + i + 1)); w.fighters.forEach((f, i) => { f.linen = i ? 0 : plan.linen ?? 0; });
  let won: boolean | null = null, killer = 1, how = '', yielded = false; const max = (b ? 200 : 120) * HZ;
  for (let n = 0; n < max && won === null; n++) {
    if (b && n % 4 === 0) b.step(1 / 60); b?.think(); minds.forEach((m, i) => { const f = w.fighters[i]; if (f.foe) f.intent = m.think(f, f.foe, w.weapons, w.here); else if (b) f.intent = b.stray(f); }); w.step();
    for (const e of w.drain()) { if (e.type === 'hit' && e.victim === 0 && e.attacker > 0) killer = e.attacker; if (e.type === 'death' || e.type === 'collapse' || e.type === 'yield') { const c = 'cause' in e ? e.cause : 'could fight no more'; if (e.who === 0) { won = false; how = c; } else if (!b && !w.enemies(w.fighters[0]).some((o) => o.able && !o.dying)) { won = true; how = c; yielded = e.type === 'yield'; killer = e.who; } } }
    if (b?.over && won === null) { won = true; how = 'the field'; }
  }
  const f = w.fighters[0], timed = won === null; won ??= false; const lost = (['foreArmR', 'foreArmL', 'shinR', 'shinL'] as const).some((p) => !f.rig.has(p) || (p.startsWith('fore') && !f.rig.hasHand(p.endsWith('R')))), toll = { wounds: Object.fromEntries(Object.entries(f.wounds).filter(([, v]) => (v as number) > 0.05)) as Partial<Record<PartName, number>>, blood: f.blood, maimed: lost ? 'a limb' : null };
  const rep = reportOf(s, plan, w, b, { won, by: killer, how, yielded, spared: true, time: w.time }, toll, (i) => `man ${i}`), time = w.time; w.dispose(); return { rep, time, how: timed ? 'ran out of time' : how, q };
}
async function travel(seed: number, bot: BotName): Promise<Leg[]> {
  const g = makeRng(seed * 13 + 5), any = <T>(a: T[]) => a[Math.floor(g() * a.length)], s = G.newSaga(seed, G.HOUSES[seed % 3].id), legs: Leg[] = [];
  for (let k = 0; k < 400 && s.stage !== 'crowned' && s.stage !== 'ended'; k++) {
    if (s.stage === 'act') G.setOut(s); else if (s.stage === 'map') G.go(s, any(G.open(s))); else if (s.stage === 'tale') { const t = TALES.find((q) => q.id === s.scene)!; G.answer(s, any(t.picks.map((_, i) => i).filter((i) => G.can(s, t.picks[i])))); } else if (s.stage === 'told') G.read(s);
    else if (s.stage === 'ready') { const act = s.act, id = s.scene!, ar = s.hero.harness.length, bo = Object.values(s.hero.boons).reduce((a, c) => a + c, 0), { rep, time, how, q } = await fight(s, bot, seed * 100 + k), foes = G.opponents(s); legs.push({ act, id, row: q.row, won: rep.won, time, blood: rep.blood, how, armour: ar, boons: bo }); if (rep.won) G.won(s, foes, rep); else G.fell(s, foes, rep); }
    else if (s.stage === 'spoils') { const bad = Object.values(s.hero.hurt).some((v) => v! > 0.3) || s.hero.blood < 0.6; G.take(s, bad ? 'r' : (s.goods.find((q) => q.kind === 'armour') ?? any(s.goods)).id); } else if (s.stage === 'dream') G.dream(s, any(s.dreams));
    else if (s.stage === 'market') { for (const q of [...s.goods].sort((a, b) => (a.kind === 'armour' ? -1 : 0) - (b.kind === 'armour' ? -1 : 0))) if (q.kind === 'armour' || q.kind === 'men') G.buy(s, q.id); G.leave(s); } else if (s.stage === 'home') { G.rest(s); for (const w of ['forge', 'infirmary', 'granary', 'books', 'altar', 'stable', 'butts']) G.build(s, w); G.leave(s); }
    else if (s.stage === 'heir') G.rise(s, s.dreams.slice(0, 2)); else if (s.stage === 'choice') G.choose(s, any(G.LAST.filter((i) => !G.barred(s, i))));
  }
  legs.push({ act: s.act, id: s.stage, row: '', won: s.stage === 'crowned', time: 0, blood: 0, how: '', armour: s.gone.length, boons: 0, end: s.end ?? '' }); return legs;
}
async function main() {
  const N = Number(process.argv[2] ?? 6), bots = (process.argv[3] ?? 'swordsman,master').split(',') as BotName[], jobs = bots.flatMap((bot) => Array.from({ length: N }, (_, i) => ({ seed: i + 1, bot })));
  if (jobId !== null) { console.log(JSON.stringify(await travel(jobs[jobId].seed, jobs[jobId].bot))); return; }
  const t0 = Date.now(), out = await pool(fileURLToPath(import.meta.url), jobs.map((_, i) => i), process.argv.slice(2), true);
  bots.forEach((bot, b) => {
    const runs: Leg[][] = [], bad: string[] = []; for (const o of out.slice(b * N, b * N + N)) try { runs.push(JSON.parse(o)); } catch { bad.push(o.slice(0, 300)); }
    const ends = runs.map((r) => r[r.length - 1]), legs = runs.flat().filter((l) => l.time > 0), avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    console.log(`\n${bot}: ${runs.length} houses, ${ends.filter((e) => e.won).length} reached an ending, ended in part ${ends.map((e) => e.act + 1).join(' ')}; ${legs.length} fights, ${Math.round(avg(legs.map((l) => +l.won)) * 100)}% won`);
    for (let a = 0; a < ACTS.length; a++) { const l = legs.filter((x) => x.act === a); if (l.length) console.log(`  part ${a + 1}: ${l.length} fights, ${Math.round(avg(l.map((x) => +x.won)) * 100)}% won, ${avg(l.map((x) => x.time)).toFixed(0)} s, armour ${avg(l.map((x) => x.armour)).toFixed(1)}, dreams ${avg(l.map((x) => x.boons)).toFixed(1)}`); }
    for (const id of [...new Set(legs.map((l) => l.id))].sort()) { const l = legs.filter((x) => x.id === id); console.log(`    ${id.padEnd(13)} ${l[0].row.padEnd(7)} won ${l.filter((x) => x.won).length}/${l.length}  ${avg(l.map((x) => x.time)).toFixed(0)} s   ${[...new Set(l.filter((x) => !x.won).map((x) => x.how))].slice(0, 3).join('; ')}`); }
    if (bad.length) console.log('  failed:', bad.join('\n'));
  }); console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
void main();
