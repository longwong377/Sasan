// Plays whole campaigns with stand-ins for the player, real fights and all. Usage: tsx tools/story.ts [runs] [bot,bot] [scene,scene ...], the last to play only those scenes; prints how often each scene is won.
import { fileURLToPath } from 'node:url';
import { jobId, pool } from './pool';
import { World, HZ } from '../src/sim/world';
import { Battle } from '../src/sim/battle';
import { makeMind, type BotName } from '../src/sim/bout';
import { KITS, mixed, variant } from '../src/game/kits';
import { seasoned, planFor, reportOf } from '../src/game/campaign';
import { BOONS } from '../src/game/legends';
import * as G from '../src/game/saga';
import { march } from '../src/game/front';
import { ACTS, SCENES, tale } from '../src/game/scenes';
import type { Fighter } from '../src/sim/fighter';
import type { Intent } from '../src/sim/types';
import { makeRng } from '../src/sim/rng';
import type { PartName } from '../src/sim/rig';

interface Leg { act: number; id: string; row: string; won: boolean; time: number; blood: number; how: string; armour: number; boons: number; end?: string }
/** What any player does without being told: give ground to a second man, and stay near his own line. */
function wary(f: Fighter, i: Intent, w: World, b: Battle | null) {
  const near: { x: number; z: number; d: number; up: boolean }[] = [], see = (x: number, z: number, up: boolean) => { const dx = x - f.pos.x, dz = z - f.pos.z, d = Math.hypot(dx, dz); if (d < 6 && d > 0.05) near.push({ x: dx / d, z: dz / d, d, up }); }; let own = 0;
  for (const o of w.here) if (o !== f && o.able) { if (o.team === f.team) { if (Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 5) own++; } else if (o !== f.foe) see(o.pos.x, o.pos.z, o.phase === 'windup'); }
  if (b) for (const s of b.men) if (!s.f && s.st !== 'gone' && s.st !== 'down' && s.st !== 'flee') { if (s.team !== f.team) see(s.x, s.z, false); else if (Math.hypot(s.x - f.pos.x, s.z - f.pos.z) < 5) own++; }
  if (b) {
    // With the line, not ahead of it; shield side up when somebody is close; and off the edge of the bridge.
    let front = 1e9, held = 0; for (const s of b.men) if (s.team === 0 && b.men.length && s.st !== 'down' && s.st !== 'gone' && s.st !== 'flee' && !s.k.mount && s.k.way !== 'bow') { held++; front = Math.min(front, s.z); }
    const foeD = f.foe ? Math.hypot(f.foe.pos.x - f.pos.x, f.foe.pos.z - f.pos.z) : 99, c = Math.cos(f.heading), q = Math.sin(f.heading), push = (x: number, z: number) => { i.moveX = x * c - z * q; i.moveZ = -x * q - z * c; };
    const danger = b.men.some((s) => s.team === 1 && s.st !== 'down' && s.st !== 'gone' && s.st !== 'flee' && Math.hypot(s.x - f.pos.x, s.z - f.pos.z) < 14);
    // Out of the way of horses and of fire.
    for (const h of w.horses) if (!h.dead && h.rider > 0 && w.fighters[h.rider]?.team === 1 && h.speed > 3.5) { const dx = f.pos.x - h.p.x, dz = f.pos.z - h.p.z, d = Math.hypot(dx, dz), hx = -Math.sin(h.heading), hz = -Math.cos(h.heading), side = dx * -hz + dz * hx || 0.1; if (d < 6.5 && (dx * hx + dz * hz) / d > 0.8) { push(-hz * Math.sign(side), hx * Math.sign(side)); i.dodge = d < 4.2; i.attack = i.thrust = false; return i; } }
    if (w.fires.at(f.pos.x, f.pos.z, 2.4)) { push(Math.sign(f.pos.x) || 1, 1); i.run = true; return i; }
    if (danger && foeD > 2.6 && held > 2 && f.pos.z < front - 0.3 && b.goal.kind !== 'chief') { push(0, foeD < 5 ? 0.8 : 0.2); i.run = false; }
    else if (b.goal.kind === 'reach' && foeD > 3.5) { push(0, -1); }
    if (b.aim?.at && (foeD > 3.2 || b.goal.kind === 'retire')) { const t = b.aim.at, dx = t.x + (b.aim.cart ? (b.goal.kind === 'ram' && b.aim.cart.gone > b.aim.cart.all - 2 ? 1.8 : 2.6) : 0) - f.pos.x, dz = t.z + (b.goal.kind === 'retire' ? 2 : 0) - f.pos.z, d = Math.hypot(dx, dz), k = d < 0.9 ? 0 : Math.min(1, d) / d; push(dx * k, dz * k); i.run = d > 7 && foeD > 8; if (b.goal.kind === 'retire') { i.attack = i.thrust = false; } }
    if (foeD < 4.5 && !i.attack && !i.thrust && !i.guard && f.phase === 'ready') { i.guard = true; i.guardX = 0; i.guardY = 0; }
    i.tend = f.linen > 0 && f.vit.leaks.reduce((a, l) => a + l.rate, 0) > 0.004 && f.blood < 0.93; if (i.tend) { i.guard = i.attack = i.thrust = false; if (foeD < 3) { push(0, 1); i.guard = true; i.tend = false; } }
    if (w.bound.drop && Math.abs(f.pos.x) > w.bound.x - 1.3) push(-Math.sign(f.pos.x), 0);
  }
  const close = near.filter((n) => n.d < 2.7), many = near.length + 1 > own + 2; if (!close.length && !many) return i; if (f.phase === 'release') return i;
  let x = 0, z = 0; for (const n of many ? near : close) { const k = 1 / n.d; x -= n.x * k; z -= n.z * k; } if (b && many) { const v = b.me; void v; z += 0.6; } const h = Math.hypot(x, z); if (h < 0.05) return i; x /= h; z /= h; const c = Math.cos(i.yaw), q = Math.sin(i.yaw), t = b && many ? 0.9 : 0.55;
  i.moveX = i.moveX * (1 - t) + (x * c - z * q) * t; i.moveZ = i.moveZ * (1 - t) + (-x * q - z * c) * t; return i;
}
/** PRESS=1: how often bodies stand inside one another. Horses are measured nose to tail. */
const tally = { horses: 0, inside: 0, deep: 0, men: 0, close: 0 };
function press(b: Battle) {
  const up = b.men.filter((x) => x.st !== 'down' && x.st !== 'gone'), at = (m: (typeof up)[0], k: number) => [m.x - Math.sin(m.yaw) * k, m.z - Math.cos(m.yaw) * k], spots = [1.25, 0.45, -0.25, -0.8];
  for (let i = 0; i < up.length; i++) { const p = up[i]; if (p.k.mount) tally.horses++; else tally.men++; let worst = 9; for (let j = 0; j < up.length; j++) { const q = up[j]; if (i === j || !!p.k.mount !== !!q.k.mount || Math.hypot(p.x - q.x, p.z - q.z) > 3.2) continue; if (!p.k.mount) worst = Math.min(worst, Math.hypot(p.x - q.x, p.z - q.z)); else for (const m of spots) for (const n of spots) { const [x, z] = at(p, m), [u, v] = at(q, n); worst = Math.min(worst, Math.hypot(x - u, z - v) / (m > 1 && n > 1 ? 0.55 : m > 1 || n > 1 ? 0.7 : 0.9)); } }
    if (p.k.mount) { if (worst < 0.8) tally.inside++; if (worst < 0.4) tally.deep++; } else if (worst < 0.45) tally.close++; }
}
async function fight(s: G.Saga, bot: BotName, seed: number) {
  const q = G.sceneOf(s), plan = seasoned(planFor(s, false), 1), w = await World.create(plan.men.map((m) => ({ name: m.name, weapon: m.weapon, armour: (m.dress ?? KITS[m.kit]).pieces.map((p) => p.id), spare: m.spare, shield: m.shield, gifts: m.gifts, hurt: m.hurt, blood: m.blood, team: m.team, might: m.might, style: m.style, x: m.x, z: m.z, yaw: m.yaw, mount: m.mount })), plan.gap, plan.place);
  const b = plan.battle ? new Battle(w, plan.battle, (k, kind, own) => mixed(KITS[k], kind, variant(kind, own)).pieces.map((p) => p.id), seed) : null, me = plan.men[0].mount ? (plan.men[0].weapon === 'bow' ? 'horsebow' : 'knight') : plan.men[0].weapon === 'bow' ? 'archer' : bot, minds = plan.men.map((m, i) => makeMind(i ? m.bot ?? 'swordsman' : (me as BotName), seed * 7 + i + 1)); w.fighters.forEach((f, i) => { f.linen = i ? 0 : plan.linen ?? 0; });
  let won: boolean | null = null, killer = 1, how = '', yielded = false; const max = (b ? 200 : 120) * HZ;
  for (let n = 0; n < max && won === null; n++) {
    if (b && n % 4 === 0) b.step(1 / 60); if (process.env.PRESS && b && n % HZ === 0 && w.time > 2) press(b); b?.think(); minds.forEach((m, i) => { const f = w.fighters[i]; if (!i && bot === "idle") { f.auto = false; f.intent = m.think(f, f, [], []); return; } if (!i) { f.intent.shove = false; look(f, w); if (f.pinned > 0) return; } if (f.foe) { f.intent = m.think(f, f.foe, w.weapons, w.here); if (!i && !f.mount && bot !== ("idle" as BotName) && !process.env.BOLD) wary(f, f.intent, w, b); } else if (b) { f.intent = b.stray(f); if (!i && !f.mount && bot !== ("idle" as BotName) && !process.env.BOLD) wary(f, f.intent, w, b); } if (!i && b && !f.mount && w.steed(f)) f.intent.ride = true; }); w.step();
    if (process.env.RIDE && b) { const m = w.fighters[0], st = m as unknown as { rode?: number }; if (m.mount) st.rode = w.time; if (n % (2 * HZ) === 0) { const pal = b.men.filter((x) => x.team === 0 && x.st !== 'down' && x.st !== 'gone' && x.st !== 'flee' && Math.hypot(x.x - m.pos.x, x.z - m.pos.z) < 12).length, foe = b.men.filter((x) => x.team === 1 && x.st !== 'down' && x.st !== 'gone' && x.st !== 'flee' && Math.hypot(x.x - m.pos.x, x.z - m.pos.z) < 12).length; console.log(`${w.time.toFixed(0)}s z ${m.pos.z.toFixed(0)} ${m.mount ? 'riding ' + m.mount.speed.toFixed(1) : 'on foot'} friends ${pal} foes ${foe}  ${b.count(0)} v ${b.count(1)} blood ${m.blood.toFixed(2)}`); } }
    for (const e of w.drain()) { if (process.env.RIDE && ((e as any).who === 0 || (e as any).victim === 0 || (e as any).horse === w.fighters[0].mount?.id) && e.type !== 'hoof') console.log('   ', w.time.toFixed(1), JSON.stringify(e).slice(0, 220)); if (process.env.TRACE && e.type === 'hit' && e.victim === 0) console.log(`   ${w.time.toFixed(1)} hit by ${e.attacker} ${w.fighters[e.attacker]?.weapon?.def.id ?? ''} ${e.kind} ${e.part} ${e.energy.toFixed(0)} J  ${e.why ?? ''}`); if (e.type === 'hit' && e.victim === 0 && e.attacker > 0) killer = e.attacker; if (e.type === 'death' || e.type === 'collapse' || e.type === 'yield') { const c = 'cause' in e ? e.cause : 'could fight no more'; if (e.who === 0) { won = false; how = c; } else if (!b && !w.enemies(w.fighters[0]).some((o) => o.able && !o.dying)) { won = true; how = c; yielded = e.type === 'yield'; killer = e.who; } } }
    if (process.env.TRACE && b && n % (3 * HZ) === 0) { const m = w.fighters[0], near = (t: number) => w.here.filter((o) => o.team === t && o.able && o !== m && Math.hypot(o.pos.x - m.pos.x, o.pos.z - m.pos.z) < 4).length; console.log(`${w.time.toFixed(0)} s  at ${m.pos.x.toFixed(1)},${m.pos.z.toFixed(1)}  near: ${near(0)} friends ${near(1)} foes  up: ${b.count(0)} v ${b.count(1)}  blood ${m.blood.toFixed(2)} stamina ${m.stamina.toFixed(2)} ${m.phase}  felled ${b.felled}`); }
    if (b?.over && won === null) { won = true; how = 'the field'; }
  }
  const f = w.fighters[0], timed = won === null; won ??= false; const lost = (['foreArmR', 'foreArmL', 'shinR', 'shinL'] as const).some((p) => !f.rig.has(p) || (p.startsWith('fore') && !f.rig.hasHand(p.endsWith('R')))), toll = { wounds: Object.fromEntries(Object.entries(f.wounds).filter(([, v]) => (v as number) > 0.05)) as Partial<Record<PartName, number>>, blood: f.blood, maimed: lost ? 'a limb' : null };
  const rep = reportOf(s, plan, w, b, { won, by: killer, how, yielded, spared: true, time: w.time }, toll, (i) => `man ${i}`), time = w.time; w.dispose(); return { rep, time, how: timed ? 'ran out of time' : how, q };
}
/** One scene on its own, met by a hero as well found as most are by then. */
async function alone(id: string, seed: number, bot: BotName): Promise<Leg[]> {
  /* 'field3': an army met in the field in the fourth part, a different one for each seed */
  /* 'storm:Antioch:1': the wall of a foreign city, and then its streets */ const st = id.startsWith('storm:') ? id.split(':') : null;
  const act = /^field\d$/.test(id) ? +id[5] : -1, s = G.newSaga(seed, 'burzen'), g = makeRng(seed * 7 + 1); /* 'roam:band:7:2' seven robbers against him and two spearmen; 'roam:army:30:20:roman'; 'roam:storm:Tayma:0:20' */ const ro = id.startsWith('roam:') ? id.split(':') : null; if (ro) { Object.assign(s, G.newSaga(seed, 'none')); G.roam.setOut(s, 603); const n = +ro[ro[1] === 'storm' ? 4 : 3]; s.men = n > 9 ? { spearman: Math.round(n * 0.6), bowman: Math.round(n * 0.25), savar: Math.round(n * 0.15) } : n ? { spearman: n } : {}; if (n > 9) { s.fame = 60; s.hero.harness = [...G.FIRST_HARNESS, 'cuirass']; } const r = s.roam!; if (ro[1] === 'storm') { r.at = r.from = ro[2]; s.siege = { city: ro[2], n: +ro[3], sack: ro[3] === '2' }; if (ro[3] === '2') s.siege.n = 1; s.scene = s.side = 'storm'; } else { const shapes = ['meeting', 'captain', ro[1] === 'army' ? 'rear' : 'camp'] as const, side = (ro[4] ?? 'bandits') as 'roman'; r.meet = { kind: ro[1] as 'band', side, captain: 'Someone', n: +ro[2], shape: ro[1] === 'guard' ? 'carts' : shapes[seed % 3], place: (['plain', 'valley', 'passage', 'desert', 'bridge'] as const)[seed % 5], title: 'Someone', text: '', aid: ro[1] === 'guard' ? 7 : 0, pay: 10 }; s.scene = s.side = 'roam'; } if (ro[1] === 'wall') { r.at = r.from = 'Nisibis'; r.hosts.push({ id: 999, kind: 'army', side: (ro[4] ?? 'roman') as 'roman', captain: 'Someone', n: +ro[2], at: 'Nisibis', to: null, k: 0, goal: 'Nisibis', sat: 2 }); r.meet = null; s.stage = 'town'; G.roam.defend(s); } s.stage = 'ready'; for (let i = 0; i < (n > 9 ? 3 : 0); i++) { const b = BOONS[Math.floor(g() * BOONS.length)].id; s.hero.boons[b] = 1; } const { rep, time, how } = await fight(s, bot, seed * 31); return [{ act: 1, id, row: 'battle', won: rep.won, time, blood: rep.blood, how, armour: 0, boons: 0 }, { act: 1, id: '', row: '', won: rep.won, time: 0, blood: 0, how: '', armour: 0, boons: 0 }]; } if (st) { s.oath = 'king'; s.act = 1; s.stage = 'act'; G.setOut(s); s.men = { spearman: 14, bowman: 6, savar: 4 }; s.hero.harness = [...G.FIRST_HARNESS, 'cuirass', 'aventail']; s.hero.horse = { name: 'x', coat: 0, bard: false }; s.siege = { city: st[1], n: +st[2], sack: st[3] === 'sack', way: st[3] === 'ram' ? 'ram' : 'ladders' }; s.scene = s.side = 'storm'; s.stage = 'ready'; } if (act >= 0) { s.oath = 'king'; s.act = act; s.stage = 'act'; G.setOut(s); for (let k = 0; k < 2 + (seed % 5) || !s.front!.armies.length; k++) march(s); if (process.env.PEOPLE) s.front!.armies[0].side = process.env.PEOPLE as never; G.ride(s, s.front!.armies[0].id); id += ' ' + G.sceneOf(s).title + ', ' + G.sceneOf(s).place; }
  const q = G.sceneOf(act >= 0 || st ? s : { ...s, scene: id }); if (act < 0 && !st) { const k = ACTS.findIndex((a) => Object.values(a.fixed ?? {}).flat().includes(id) || JSON.stringify(a).includes(`"${id}"`)); s.act = q.acts[0] ?? (k >= 0 ? k : id.startsWith('end_') ? ACTS.length - 1 : G.fought(q) < 602 ? 0 : G.fought(q) < 629 ? 1 : G.fought(q) < 633 ? 2 : 3); } s.oath = q.when && !q.when({ ...s, oath: 'king' }) ? 'rebel' : 'king'; if (act < 0 && !st) s.scene = id; s.stage = 'ready'; if (!st) s.hero.harness = [...G.FIRST_HARNESS, ...['cuirass', 'vambraces', 'greaves', 'shoulders', 'aventail'].slice(0, 1 + s.act * 2)];
  for (let i = 0; i < 1 + s.act * 3; i++) { const b = BOONS[Math.floor(g() * BOONS.length)].id; s.hero.boons[b] = (s.hero.boons[b] ?? 0) + 1; }
  const { rep, time, how } = await fight(s, bot, seed * 31); if (rep.folk) console.log(JSON.stringify(rep.folk)); return [{ act: s.act, id, row: q.row, won: rep.won, time, blood: rep.blood, how, armour: s.hero.harness.length, boons: 0 }, { act: s.act, id: '', row: '', won: rep.won, time: 0, blood: 0, how: '', armour: 0, boons: 0 }];
}
async function travel(seed: number, bot: BotName): Promise<Leg[]> {
  const g = makeRng(seed * 13 + 5), any = <T>(a: T[]) => a[Math.floor(g() * a.length)], s = G.newSaga(seed, process.env.HOUSE ?? G.HOUSES[seed % 3].id), legs: Leg[] = [];
  for (let k = 0; k < 400 && s.stage !== 'crowned' && s.stage !== 'ended'; k++) {
    if (s.stage === 'act') G.setOut(s); else if (s.stage === 'close') G.close(s); else if (s.stage === 'map') G.go(s, any(G.open(s))); else if (s.stage === 'tale') { const t = tale(s.scene!); G.answer(s, any(t.picks.map((_, i) => i).filter((i) => G.can(s, t.picks[i])))); } else if (s.stage === 'told') G.read(s);
    else if (s.stage === 'ready') { const act = s.act, id = s.scene!, ar = s.hero.harness.length, bo = Object.values(s.hero.boons).reduce((a, c) => a + c, 0), { rep, time, how, q } = await fight(s, bot, seed * 100 + k), foes = G.opponents(s); legs.push({ act, id, row: q.row, won: rep.won, time, blood: rep.blood, how, armour: ar, boons: bo }); if (rep.won) G.won(s, foes, rep); else G.fell(s, foes, rep); }
    else if (s.stage === 'spoils') { const bad = Object.values(s.hero.hurt).some((v) => v! > 0.3) || s.hero.blood < 0.6; G.take(s, bad ? 'r' : (s.goods.find((q) => q.kind === 'armour') ?? any(s.goods)).id); } else if (s.stage === 'dream') G.dream(s, any(s.dreams));
    else if (s.stage === 'market') { for (const q of [...s.goods].sort((a, b) => (a.kind === 'armour' ? -1 : 0) - (b.kind === 'armour' ? -1 : 0))) if (q.kind === 'armour' || q.kind === 'men') G.buy(s, q.id); G.leave(s); } else if (s.stage === 'home') { G.rest(s); for (const w of ['forge', 'infirmary', 'granary', 'books', 'altar', 'stable', 'butts']) G.build(s, w); G.leave(s); }
    else if (s.stage === 'heir') G.rise(s, s.dreams.slice(0, 2)); else if (s.stage === 'choice') G.choose(s, any(G.LAST.filter((i) => !G.barred(s, i))));
  }
  legs.push({ act: s.act, id: s.stage, row: '', won: s.stage === 'crowned', time: 0, blood: 0, how: '', armour: s.gone.length, boons: 0, end: s.end ?? '' }); return legs;
}
/** Eyes for more than one man: turn to whoever is swinging, else to the nearest. */
const look = (f: any, w: any) => { if (f.pinned > 0 && f.slayer?.fin?.slow) { if (Math.floor(f.time * 6.5) !== Math.floor((f.time - 1 / 240) * 6.5)) f.intent.shove = true; return; } let best = f.foe, bs = -1e9; if (f.phase === 'windup' || f.phase === 'release') return; for (const o of w.here) { if (o.team === f.team || !o.able) continue; const d = Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z); if (d > 7) continue; const v = (o.phase === 'windup' && d < 2.7 ? 3 : o.phase === 'release' && d < 2.7 ? 1 : 0) - d + (o === f.foe ? 0.7 : 0); if (v > bs) { bs = v; best = o; } } f.auto = false; f.foe = best; };
async function main() {
  const N = Number(process.argv[2] ?? 6), bots = (process.argv[3] ?? 'swordsman,master').split(',') as BotName[], only = process.argv[4] === 'all' ? SCENES.map((q) => q.id) : process.argv[4]?.split(','), jobs = bots.flatMap((bot) => (only ?? ['']).flatMap((id) => Array.from({ length: N }, (_, i) => ({ seed: i + 1, bot, id }))));
  if (jobId !== null) { console.log(JSON.stringify(jobs[jobId].id ? await alone(jobs[jobId].id, jobs[jobId].seed, jobs[jobId].bot) : await travel(jobs[jobId].seed, jobs[jobId].bot))); return; }
  const t0 = Date.now(), out = await pool(fileURLToPath(import.meta.url), jobs.map((_, i) => i), process.argv.slice(2), true);
  bots.forEach((bot, b) => {
    const runs: Leg[][] = [], bad: string[] = []; for (const o of out.filter((_, i) => jobs[i].bot === bots[b])) try { runs.push(JSON.parse(o)); } catch { bad.push(o.slice(0, 300)); }
    const ends = runs.map((r) => r[r.length - 1]), legs = runs.flat().filter((l) => l.time > 0), avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    console.log(`\n${bot}: ${runs.length} houses, ${ends.filter((e) => e.won).length} reached an ending, ended in part ${ends.map((e) => e.act + 1).join(' ')}; ${legs.length} fights, ${Math.round(avg(legs.map((l) => +l.won)) * 100)}% won`);
    for (let a = 0; a < ACTS.length; a++) { const l = legs.filter((x) => x.act === a); if (l.length) console.log(`  part ${a + 1}: ${l.length} fights, ${Math.round(avg(l.map((x) => +x.won)) * 100)}% won, ${avg(l.map((x) => x.time)).toFixed(0)} s, armour ${avg(l.map((x) => x.armour)).toFixed(1)}, dreams ${avg(l.map((x) => x.boons)).toFixed(1)}`); }
    for (const id of [...new Set(legs.map((l) => l.id))].sort()) { const l = legs.filter((x) => x.id === id); console.log(`    ${id.padEnd(13)} ${l[0].row.padEnd(7)} won ${l.filter((x) => x.won).length}/${l.length}  ${avg(l.map((x) => x.time)).toFixed(0)} s   ${[...new Set(l.filter((x) => !x.won).map((x) => x.how))].slice(0, 3).join('; ')}`); }
    if (bad.length) console.log('  failed:', bad.join('\n'));
  }); console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
void main();

if (process.env.PRESS) process.on('exit', () => console.error('horses', tally.horses, 'inside another', (100 * tally.inside / Math.max(1, tally.horses)).toFixed(1) + '%', 'deep', (100 * tally.deep / Math.max(1, tally.horses)).toFixed(1) + '%', '| men', tally.men, 'inside another', (100 * tally.close / Math.max(1, tally.men)).toFixed(1) + '%'));
