import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DT, World } from '../src/sim/world';
import { idleIntent, type SimEvent } from '../src/sim/types';
import type { Kind } from '../src/sim/game';

const field = (weapon = 'spear', more = {}) => World.create([{ name: 'you', weapon, armour: [], team: 0, x: 0, z: 0, yaw: 0, ...more }], 4, 'valley');
const run = (w: World, t: number, each?: (w: World) => void) => { const all: SimEvent[] = []; for (let i = 0; i < t / DT; i++) { const f = w.fighters[0]; if (f.able) f.intent = idleIntent(f.heading); each?.(w); w.step(); all.push(...w.drain()); } return all; };
describe('the animals of the hunt', () => {
  for (const k of ['gur', 'stag'] as Kind[]) it(`${k} runs from a man, and stays inside the nets`, async () => {
    const w = await field(), g = w.wild(k, 0, -18, 0); let fast = 0, out = 0; run(w, 14, () => { fast = Math.max(fast, g.speed); if (Math.abs(g.p.x) > 55 || Math.abs(g.p.z) > 55) out++; }); expect(fast).toBeGreaterThan(8); expect(out).toBe(0); expect(g.dead).toBe(false); expect(Number.isFinite(g.p.x)).toBe(true); w.dispose();
  });
  it('a boar that has been shot turns round and opens the man who did it', async () => {
    const w = await field(), g = w.wild('boar', 0, -12, 0); w.step(); g.hit('body', 45, 1, 0, g.p.clone()); const e = run(w, 12); expect(e.some((q) => q.type === 'wild' && q.what === 'come')).toBe(true); expect(e.some((q) => q.type === 'wild' && q.what === 'maul')).toBe(true); expect(e.some((q) => q.type === 'hit' && q.victim === 0)).toBe(true); w.dispose();
  });
  it('a lion thinks about it, and then comes', async () => {
    const w = await field(), g = w.wild('lion', 6, -20, 0), e = run(w, 30); expect(e.some((q) => q.type === 'wild' && q.what === 'roar')).toBe(true); expect(e.some((q) => q.type === 'wild' && q.what === 'maul')).toBe(true); expect(w.fighters[0].blood).toBeLessThan(1); void g; w.dispose();
  });
  it('a spear held still in front of a boar is the end of the boar', async () => {
    let killed = 0; for (let n = 0; n < 4; n++) { const w = await field('spear', { x: n * 0.1 }), g = w.wild('boar', 0, -14, Math.PI); w.step(); g.hit('body', 30, 1, 0, g.p.clone()); const e = run(w, 9, () => { const f = w.fighters[0]; f.intent.guard = true; f.intent.guardX = 0; f.intent.guardY = -0.6; const a = Math.atan2(-(g.p.x - f.pos.x), -(g.p.z - f.pos.z)); f.intent.yaw = a; }); if (e.some((q) => q.type === 'wild' && q.what === 'set')) killed++; w.dispose(); } expect(killed).toBeGreaterThan(1);
  });
  it('arrows bring down a wild ass, and the heart does it sooner', async () => {
    const w = await field('bow'), g = w.wild('gur', 0, -20, Math.PI / 2); w.step(); const at = g.body.toWorld(new Vector3(0, 0, -0.35), new Vector3()); let n = 0; while (!g.dead && n < 9) { g.hit('front', 47, 1, 0, at.clone()); n++; } expect(n).toBeLessThan(5); expect(g.lastBy).toBe(0); run(w, 2); expect(g.p.y).toBeLessThan(0.75); w.dispose();
  });
  it('hounds find it, stay with it, and slow it down', async () => {
    const w = await field(), g = w.wild('gur', 4, -22, 0), H = [w.wild('hound', -2, 3, 0), w.wild('hound', 2, 3, 0)]; let held = 0, lost = 0; run(w, 25, () => { held = Math.max(held, g.held); if (H.every((h) => !Number.isFinite(h.p.x))) lost++; }); expect(held).toBeGreaterThan(0); expect(lost).toBe(0); expect(g.life).toBeLessThan(1); w.dispose();
  });
});
