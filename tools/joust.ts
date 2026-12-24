// Rides jousts with two stand-ins and says what became of each pass. Usage: npx tsx tools/joust.ts [scene] [rides] [bot]
import { World, HZ } from '../src/sim/world';
import { makeMind } from '../src/sim/bout';
import { KITS } from '../src/game/kits';
import { seasoned, planFor } from '../src/game/campaign';
import * as G from '../src/game/saga';
async function main() {
  const id = process.argv[2] ?? 'joust', N = +(process.argv[3] ?? 8), bot = process.argv[4] ?? 'knight', gaps: number[] = []; let passes = 0, met = 0, wins = 0, times = 0, unseated = 0; const parts: Record<string, number> = {};
  for (let seed = 1; seed <= N; seed++) {
    const q = G.sceneById(id), s = G.newSaga(seed, 'burzen'); s.act = q.acts[0]; s.oath = q.when && !q.when({ ...s, oath: 'king' }) ? 'rebel' : 'king'; G.draw(s); s.map.at = 0; s.scene = id; s.stage = 'ready'; if (!s.hero.horse) s.hero.horse = { coat: 0, bard: false, name: 'x' };
    const p = seasoned(planFor(s, false), 1), w = await World.create(p.men.map((m) => ({ name: m.name, weapon: m.weapon, armour: (m.dress ?? KITS[m.kit]).pieces.map((x) => x.id), spare: m.spare, shield: m.shield, gifts: m.gifts, hurt: m.hurt, blood: m.blood, mount: m.mount, team: m.team, x: m.x, z: m.z, yaw: m.yaw })) as never, p.gap, G.sceneOf(s).place as never);
    const minds = p.men.map((m, i) => makeMind((i ? m.bot : bot) as never, seed * 31 + i)); let best: any = { e: 99 }, last = 99, going = 0, hit = '', over = false, low = 99;
    for (let n = 0; n < 90 * HZ && !over; n++) {
      w.fighters.forEach((f, i) => { if (f.foe) f.intent = minds[i].think(f, f.foe, w.weapons, w.here); }); w.step(); const [a, b] = w.fighters, d = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
      if (process.env.T && a.mount && b.mount && d < 4 && a.weapon?.def.couch) { const tip = a.weapon.p.clone().set(0, 1, 0).applyQuaternion(a.weapon.q), base = a.weapon.p, c = b.rig.parts.chest.p; for (let L = 1.5; L < 2.4; L += 0.4) { const q = base.clone().addScaledVector(tip, L - 0.4), e = q.distanceTo(c); if (e < best.e) best = { e, dx: (q.x - c.x) * Math.cos(a.mount.heading) - (q.z - c.z) * Math.sin(a.mount.heading), dy: q.y - c.y, ph: a.phase, l: +a.lancing, pt: a.phaseT, d }; } }
      if (a.mount && b.mount) { low = Math.min(low, d); if (d < 6 && last >= 6) { going = 1; low = d; hit = ''; } if (going && d >= 6) { going = 0; passes++; gaps.push(low); if (hit) met++; if (process.env.T) { console.log('miss by', best.e.toFixed(2), 'side', best.dx?.toFixed(2), 'up', best.dy?.toFixed(2), best.ph, best.l, best.pt?.toFixed(2), 'gap', low.toFixed(2), hit); best = { e: 99 }; } if (process.env.V) console.log(seed, w.time.toFixed(1), 'gap', low.toFixed(2), hit || '-'); } last = d; }
      for (const e of w.drain()) { if (process.env.E && ['reel','mount','hit','clash','beast','ward','collapse','death','fall'].includes(e.type) && a.mount !== undefined && w.time < 12) console.log(seed, w.time.toFixed(2), 'd', d.toFixed(1), JSON.stringify({ ...e, pos: 0, dir: 0, local: 0, met: 0, gash: 0, holes: 0 }).slice(0, 190)); if (e.type === 'hit') { hit += `${e.attacker}>${e.victim}:${e.part}:${e.energy.toFixed(0)}J `; parts[e.part] = (parts[e.part] ?? 0) + 1; } if (e.type === 'clash') hit += 'clash:' + e.result + ' '; if ((e as { type: string }).type === 'unhorse' || (e as { type: string }).type === 'unseat') unseated++; if (e.type === 'death' || e.type === 'collapse' || e.type === 'yield') { over = true; if (e.who) wins++; } }
    }
    times += w.time; w.dispose();
  }
  gaps.sort((a, b) => a - b); console.log(id, bot, `${N} rides, won ${wins}, ${(times / N).toFixed(0)} s each; ${passes} passes, ${met} with steel met (${Math.round((100 * met) / Math.max(1, passes))}%), gap median ${gaps[gaps.length >> 1]?.toFixed(2)}`, JSON.stringify(parts));
}
void main();
