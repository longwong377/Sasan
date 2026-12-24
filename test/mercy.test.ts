import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { World, HZ } from '../src/sim/world';
import { idleIntent } from '../src/sim/types';
import type { Gifts } from '../src/sim/fighter';

/** You, floored in front of a man who means to finish it. */
async function pinned(tap: boolean, seconds = 5) {
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword' }, { name: 'he', weapon: 'spathion' }], 1.2), [me, he] = w.fighters; me.auto = false; let out = false;
  for (let n = 0; n < HZ * 0.3; n++) { me.intent = idleIntent(0); he.intent = idleIntent(Math.PI); w.step(); }
  me.stun(1.5); for (let n = 0; n < 12; n++) w.step(); he.end(me, 'cleave');
  for (let n = 0; n < HZ * seconds; n++) { me.intent = idleIntent(0); he.intent = idleIntent(Math.PI); me.intent.shove = tap && me.pinned > 0 && n % 34 === 0; w.step(); if (w.drain().some((e) => e.type === 'escape')) out = true; }
  const r = { out, alive: me.alive && !me.dying }; w.dispose(); return r;
}
async function struck(gifts: Partial<Gifts>, times = 1) {
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', gifts }, { name: 'he', weapon: 'spathion' }], 4), me = w.fighters[0]; let lucky = 0;
  for (let k = 0; k < times; k++) { me.vit.brain = 0; me.die('the skull was split'); for (let n = 0; n < HZ * 2; n++) { w.step(); for (const e of w.drain()) if (e.type === 'ward' && e.lucky) lucky++; } }
  const r = { alive: me.alive && !me.dying, able: me.able, lucky }; w.dispose(); return r;
}

describe('second chances', () => {
  it('a player who fights the killing blow throws the man off, and one who does not is killed', async () => {
    expect(await pinned(true)).toEqual({ out: true, alive: true }); expect((await pinned(false)).alive).toBe(false);
  }, 30000);
  it('luck turns one mortal blow and not the next', async () => {
    expect(await struck({ luck: 1 })).toEqual({ alive: true, able: true, lucky: 1 }); expect((await struck({ luck: 1 }, 2)).alive).toBe(false); expect((await struck({})).alive).toBe(false);
  }, 30000);
  it('the dead come to rest and stop costing anything', async () => {
    const w = await World.create([{ name: 'a', weapon: 'sasanian-sword' }, { name: 'b', weapon: 'spathion' }], 3), b = w.fighters[1]; b.die('x'); for (let n = 0; n < HZ * 8; n++) w.step(); expect(b.cold).toBe(true); w.dispose();
  }, 30000);
});

describe('clearing the field', () => {
  it('a sword still gripped by a severed hand survives its owner being taken away', async () => {
    const w = await World.create([{ name: 'a', weapon: 'sasanian-sword' }, { name: 'b', weapon: 'spathion' }], 3), b = w.fighters[1], sword = b.weapon!; for (let n = 0; n < 60; n++) w.step();
    // Off just below the elbow.
    const cut = b.rig.split(b.rig.parts.foreArmR, new Vector3(0, 0.05, 0), new Vector3(0, 1, 0))!; expect(cut.made).toBeTruthy(); sword.regrip(cut); expect(sword.hand).toBeTruthy(); expect(sword.holder).toBe(-1); b.weapon = null;
    b.die('x'); for (let n = 0; n < HZ; n++) w.step(); w.leave(b); expect(sword.hand).toBe(null); for (let n = 0; n < HZ; n++) w.step(); w.dispose();
  }, 30000);
});
