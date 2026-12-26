import { expect, it } from 'vitest';
import { World } from '../src/sim/world';
import { Battle } from '../src/sim/battle';
import { KITS } from '../src/game/kits';
import { idleIntent } from '../src/sim/types';

/** One man with a sword in a street full of people who have none. */
async function street(attack: boolean) {
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', armour: KITS.savar.pieces.map((p) => p.id), team: 0, x: 0, z: 10, yaw: 0 }], 4, 'town'), b = new Battle(w, { goal: { kind: 'take', at: [[0, -19]], secs: 999, loot: true }, near: 9, squads: [{ team: 1, kind: 'townsman', n: 16, x: 0, z: 0, wide: 6 }] }, (k) => KITS[k].pieces.map((p) => p.id), 3), f = w.fighters[0]; f.auto = false; const HZ = 240;
  let armed = 0; for (let n = 0; n < 30 * HZ; n++) { if (n % 4 === 0) b.step(1 / 60); b.think(); const all = w.here.filter((o) => o !== f && o.alive), near = all.sort((p, q) => Math.hypot(p.pos.x - f.pos.x, p.pos.z - f.pos.z) - Math.hypot(q.pos.x - f.pos.x, q.pos.z - f.pos.z))[0], line = b.men.find((s) => !s.f && s.st !== 'gone' && s.st !== 'down'), t = near ? near.pos : line; armed += all.filter((o) => o.weapon).length; const i = idleIntent(f.heading); if (t) { const d = Math.hypot(t.x - f.pos.x, t.z - f.pos.z); i.yaw = Math.atan2(-(t.x - f.pos.x), -(t.z - f.pos.z)); i.moveZ = d > 1.1 ? 1 : 0; i.run = d > 2; if (attack && d < 1.9) { i.attack = n % 130 < 60; i.dirX = n % 260 < 130 ? 0.9 : -0.9; i.dirY = -0.2; if (f.prey) { i.attack = false; i.finish = n % 60 < 20; } } } f.foe = near ?? null; f.intent = i; w.step(); w.drain(); }
  const r = { ...b.folk, armed, over: b.over, blood: f.blood, felled: b.felled }; w.dispose(); return r;
}
it('the people of a town run, or kneel, and do not fight, and what is done to them is counted', async () => {
  const a = await street(true), c = await street(false); console.log(a, c); expect(a.mine).toBeGreaterThan(2); expect(c.mine).toBe(0); expect(a.mine + a.men + a.let + a.away).toBe(16); expect(a.armed).toBe(0); expect(a.blood).toBeGreaterThan(0.98); expect(a.felled).toBe(0); expect(a.over).toBe(0);
}, 60000);
