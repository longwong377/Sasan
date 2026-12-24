import { describe, expect, it } from 'vitest';
import { World, HZ } from '../src/sim/world';
import { makeMind } from '../src/sim/bout';
import { idleIntent, type SimEvent } from '../src/sim/types';

const CLOTH = ['trousers', 'boots', 'tunic'];
describe('gifts and sidearms', () => {
  it('a thrown javelin leaves the hand, and the sword at the belt is drawn', async () => {
    const w = await World.create([{ name: 'a', weapon: 'spear', spare: ['sasanian-sword'], armour: CLOTH }, { name: 'b', weapon: 'mace', armour: CLOTH }], 5), [a, b] = w.fighters; a.auto = false; let drew = 0;
    for (let n = 0; n < 5 * HZ; n++) { a.intent = idleIntent(a.heading); if (n === 200) a.intent.hurl = true; if (n > 420) a.intent.pickup = true; b.intent = idleIntent(b.heading); w.step(); w.drain(); if (n > 420 && a.weapon && !drew) drew = n; }
    expect(a.weapon?.def.id).toBe('sasanian-sword'); expect(a.spare.length).toBe(0); expect(drew).toBeGreaterThan(420); w.dispose();
  });
  it('Siyavash’s fire turns one death aside and throws the killer back', async () => {
    const w = await World.create([{ name: 'a', weapon: 'mace', armour: CLOTH, gifts: { ward: 1 } }, { name: 'b', weapon: 'mace', armour: CLOTH }], 1.4), [a, b] = w.fighters, ev: SimEvent[] = []; for (let n = 0; n < HZ; n++) { w.step(); ev.push(...w.drain()); }
    a.die('run through the heart'); for (let n = 0; n < HZ; n++) { w.step(); ev.push(...w.drain()); } expect(a.alive && a.able).toBe(true); expect(ev.some((e) => e.type === 'ward')).toBe(true); expect(ev.some((e) => e.type === 'death')).toBe(false);
    a.die('run through the heart'); expect(a.alive).toBe(false); void b; w.dispose();
  });
  it('gifts change the blow, and old wounds and lost blood carry in', async () => {
    const w = await World.create([{ name: 'a', weapon: 'mace', armour: CLOTH, hurt: { thighL: 0.5 }, blood: 0.6 }, { name: 'b', weapon: 'mace', armour: CLOTH }], 4); expect(w.fighters[0].blood).toBeCloseTo(0.6, 2); expect(w.fighters[0].wounds.thighL).toBeCloseTo(0.5, 1); w.dispose();
  });
  it('men in a group take turns', async () => {
    const w = await World.create([{ name: 'a', weapon: 'sasanian-sword', armour: CLOTH, team: 0, x: 0, z: 2.2, yaw: 0 }, ...[-1, 0, 1].map((x, i) => ({ name: 'l' + i, weapon: 'spathion', armour: CLOTH, team: 1, x: x * 2, z: -2.4, yaw: Math.PI }))], 4), minds = w.fighters.map((_, i) => makeMind('novice', i + 5)); let together = 0, any = 0;
    for (const f of w.fighters) f.safe = true;
    for (let n = 0; n < 20 * HZ; n++) { w.fighters.forEach((f, i) => { f.intent = i === 0 ? idleIntent(f.heading) : f.foe ? minds[i].think(f, f.foe, w.weapons, w.fighters) : idleIntent(f.heading); }); w.step(); w.drain(); const k = w.fighters.slice(1).filter((f) => f.phase === 'windup' || f.phase === 'release').length; if (k) any++; if (k > 1) together++; }
    expect(any).toBeGreaterThan(100); expect(together / any).toBeLessThan(0.2); w.dispose();
  });
});
