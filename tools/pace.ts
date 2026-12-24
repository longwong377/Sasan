// How much of a second the simulation takes per second of battle. Usage: tsx tools/pace.ts scene [seconds]
import { World, HZ } from '../src/sim/world';
import { Battle } from '../src/sim/battle';
import { makeMind } from '../src/sim/bout';
import { KITS } from '../src/game/kits';
import { single, planFor } from '../src/game/campaign';
async function main() {
  const plan = planFor(single(process.argv[2], 1, 5, 'sasanian-sword', '').s, false);
  const w = await World.create(plan.men.map((m) => ({ name: m.name, weapon: m.weapon, armour: (m.dress ?? KITS[m.kit]).pieces.map((p) => p.id), spare: m.spare, shield: m.shield, gifts: m.gifts, team: m.team, might: m.might, style: m.style, x: m.x, z: m.z, yaw: m.yaw, mount: m.mount })), plan.gap, plan.place);
  const b = plan.battle ? new Battle(w, plan.battle, (k) => KITS[k].pieces.map((p) => p.id), 5) : null, minds = plan.men.map((m, i) => makeMind(i ? m.bot ?? 'swordsman' : 'swordsman', i + 1)); w.fighters[0].safe = true;
  let tw = 0, tb = 0, tm = 0; const N = Number(process.argv[3] ?? 40) * HZ;
  for (let n = 1; n <= N; n++) {
    let a = performance.now(); if (b && n % 4 === 0) b.step(1 / 60); let c = performance.now(); tb += c - a; b?.think(); minds.forEach((m, i) => { const f = w.fighters[i]; if (f.foe) f.intent = m.think(f, f.foe, w.weapons, w.here); }); a = performance.now(); tm += a - c; w.step(); w.drain(); tw += performance.now() - a;
    if (n % (4 * HZ) === 0) { console.log(process.argv[2], (n / HZ).toFixed(0), 's  ms per second: world', (tw / 4).toFixed(0), 'battle', (tb / 4).toFixed(0), 'minds', (tm / 4).toFixed(0), ' here', w.here.length, 'fighters', w.fighters.length, 'weapons', w.weapons.length, 'bites', (w as any).bites.length, 'men', b?.men.length, 'able', w.here.filter((f) => f.able).length, 'alive', w.here.filter((f) => f.alive).length, 'cold', w.here.filter((f) => f.cold).length, 'loose', w.weapons.filter((q) => q.holder < 0).length, 'moving', w.weapons.filter((q) => q.holder < 0 && !q.still).length, 'stuck', w.weapons.filter((q) => q.stuckIn).length, 'max v', w.here.filter((f) => !f.alive).map((f) => Math.max(...f.rig.list.map((r) => r.v.length())).toFixed(2)).join(' ')); tw = tb = tm = 0; if (b?.over) break; }
  }
}
void main();
