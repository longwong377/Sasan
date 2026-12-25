import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { World, HZ } from '../src/sim/world';
import { handOf, type Fighter } from '../src/sim/fighter';
import { idleIntent } from '../src/sim/types';

const spread = (a: number[]) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
/** How far the left fist is from the shaft its owner is swinging. */
const off = (f: Fighter) => { const w = f.weapon!, y = new Vector3(0, 1, 0).applyQuaternion(w.q), h = handOf(f.rig.parts.foreArmL).sub(w.p), s = Math.max(-0.13, Math.min(0.45, h.dot(y))); return h.addScaledVector(y, -s).length(); };
describe('how men move', () => {
  it.each(['mace', 'axe'])('a smash with a %s is struck with both hands on the shaft', async (weapon) => {
    const w = await World.create([{ name: 'a', weapon }, { name: 'b', weapon: 'spathion' }], 3), [a, b] = w.fighters, d: number[] = [], back: number[] = [];
    for (let n = 0; n < HZ * 2; n++) { const t = n / HZ; a.intent = idleIntent(0); b.intent = idleIntent(Math.PI); Object.assign(a.intent, { dirX: 0, dirY: -1, attack: t > 0.5 && t < 0.6, heavy: true }); w.step(); w.drain(); if ((a.phase === 'windup' && a.phaseT > 0.25) || a.phase === 'release') d.push(off(a)); else if (a.phase === 'recover') back.push(off(a)); }
    expect(d.length).toBeGreaterThan(60); expect(d.reduce((x, y) => x + y, 0) / d.length).toBeLessThan(0.08); expect(Math.max(...d)).toBeLessThan(0.18); expect(back.reduce((x, y) => x + y, 0) / back.length).toBeLessThan(0.18); /* one-handed, these were 0.4 to 0.8 */ w.dispose();
  }, 60000);
  it('men who wait do not all stand alike', async () => {
    const w = await World.create(Array.from({ length: 8 }, (_, i) => ({ name: `m${i}`, weapon: 'sasanian-sword', x: (i >> 1) * 5, z: i % 2 ? 0 : 6, yaw: i % 2 ? Math.PI : 0, team: i % 2 })), 6), rows: number[][] = [];
    for (let n = 0; n < HZ * 4; n++) { w.fighters.forEach((f, i) => { f.intent = idleIntent(i % 2 ? Math.PI : 0); }); w.step(); w.drain(); }
    for (const f of w.fighters) { const c = Math.cos(f.heading), s = Math.sin(f.heading), dx = f.feet[0].pos.x - f.feet[1].pos.x, dz = f.feet[0].pos.z - f.feet[1].pos.z, mx = (f.feet[0].pos.x + f.feet[1].pos.x) / 2 - f.pos.x, mz = (f.feet[0].pos.z + f.feet[1].pos.z) / 2 - f.pos.z; rows.push([-(dx * s + dz * c), mx * c - mz * s]); expect(f.pos.y).toBeGreaterThan(0.8); }
    expect(spread(rows.map((r) => r[0]))).toBeGreaterThan(0.06); expect(rows.some((r) => r[0] > 0.03) && rows.some((r) => r[0] < -0.03)).toBe(true); expect(spread(rows.map((r) => r[1]))).toBeGreaterThan(0.02); w.dispose();
  }, 60000);
});
