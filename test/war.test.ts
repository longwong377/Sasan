import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { World } from '../src/sim/world';
import { Battle, type BattlePlan } from '../src/sim/battle';
import { KITS } from '../src/game/kits';

const wear = (k: string) => KITS[k].pieces.map((p) => p.id);
async function field(plan: BattlePlan, seed = 1, z = 14) {
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', shield: 'shield', armour: wear('savar'), team: 0, x: 0, z, yaw: 0 }], 4, 'plain');
  w.fighters[0].auto = false; const b = new Battle(w, plan, wear, seed);
  const run = (secs: number, each?: () => void) => { for (let i = 0; i < 60 * secs; i++) { b.step(1 / 60); for (let k = 0; k < 4; k++) { b.think(); w.step(); } each?.(); } };
  return { w, b, me: w.fighters[0], run };
}
const LINES: BattlePlan['squads'] = [{ team: 0, kind: 'spearman', n: 30, x: 0, z: 16, yours: true }, { team: 1, kind: 'roman', n: 30, x: 0, z: -12 }];

describe('war', () => {
  it('two lines close, fight and lose men without either vanishing at once', async () => {
    const { b, run } = await field({ squads: LINES }); run(40); const a = b.count(0), z = b.count(1);
    expect(a + z).toBeLessThan(60); expect(a).toBeGreaterThan(8); expect(z).toBeGreaterThan(8);
  }, 60000);
  it('soldiers near the player get real bodies, and give them back', async () => {
    const { w, run } = await field({ squads: LINES }, 1, 3); let most = 0; run(16, () => { most = Math.max(most, w.here.length); }); expect(most).toBeGreaterThan(3); expect(most).toBeLessThan(20);
  }, 60000);
  it('an elephant stays on its feet and wades into the enemy', async () => {
    const { b, run } = await field({ squads: LINES, beasts: [{ team: 1, x: 3, z: -6 }] }); const e = b.beasts[0], y = e.p.y, z = e.p.z; run(12); expect(e.dead).toBe(false); expect(Math.abs(e.p.y - y)).toBeLessThan(0.2); expect(e.p.z - z).toBeGreaterThan(5);
  }, 60000);
  it('an elephant goes mad when its trunk is cut away or it sees fire, and dies of enough wounds', async () => {
    const { b, w, run } = await field({ squads: [], beasts: [{ team: 1, x: 3, z: -20 }] }, 1, 30); const e = b.beasts[0]; w.fires.light(e.p.x, e.p.z - 2, 1.2, 6); run(1); expect(e.mad).toBeGreaterThan(0);
    for (let k = 0; k < 60 && !e.dead; k++) { e.hit('body', 400, 1, 0, new Vector3(e.p.x, 1.6, e.p.z)); run(0.2); } expect(e.dead).toBe(true); run(4); expect(e.p.y).toBeLessThan(1.5);
  }, 60000);
  it('a pot of naphtha bursts and burns; standing in it kills, stepping aside does not', async () => {
    const { w, me, run } = await field({ squads: [] }, 1, 0); me.pots = 1; const near = w.fires; me.intent = { ...me.intent, pot: true }; run(2.5); expect(me.pots).toBe(0); expect(near.patches.length).toBe(1); expect(me.burns).toBe(0);
    const q = near.patches[0]; expect(Math.hypot(q.x - me.pos.x, q.z - me.pos.z)).toBeGreaterThan(3);
    near.light(me.pos.x, me.pos.z, 1.2, 30); run(13); expect(me.able).toBe(false);
  }, 60000);
  it('a rider with nobody near him rides toward the enemy, not away', async () => {
    const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', armour: wear('savar'), team: 0, x: 0, z: 24, yaw: 0, mount: { coat: 1, bard: false } }], 4, 'plain'), b = new Battle(w, { squads: [{ team: 1, kind: 'roman', n: 6, x: 10, z: -24 }] }, wear, 1), me = w.fighters[0], far = () => Math.min(...b.men.map((s) => Math.hypot(s.x - me.pos.x, s.z - me.pos.z))), d0 = far();
    for (let i = 0; i < 60 * 3; i++) { b.step(1 / 60); for (let k = 0; k < 4; k++) { b.think(); if (!me.foe) me.intent = b.stray(me); w.step(); } } expect(far()).toBeLessThan(d0 - 14);
  }, 60000);
});
