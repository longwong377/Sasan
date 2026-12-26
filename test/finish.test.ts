import { describe, expect, it } from 'vitest';
import { World, HZ } from '../src/sim/world';
import { idleIntent, type FinishKind } from '../src/sim/types';
import { BEATS, FINISH_TIME } from '../src/sim/fighter';

/** One man ends another in a given way; what is left of him. */
async function done(kind: FinishKind, weapon: string, armour: string[] = []) {
  const w = await World.create([{ name: 'he', weapon }, { name: 'you', weapon: 'spathion', armour }], 1.4), [he, me] = w.fighters, hits: string[] = [], lost: string[] = [];
  const back = kind === 'back';
  for (let n = 0; n < HZ * 0.4; n++) { he.intent = idleIntent(0); me.intent = idleIntent(back ? 0 : Math.PI); w.step(); }
  w.drain(); me.stun(1.5); he.end(me, kind, false);
  for (let n = 0; n < HZ * (FINISH_TIME[kind] + 1.5); n++) { he.intent = idleIntent(0); me.intent = idleIntent(back ? 0 : Math.PI); w.step(); for (const e of w.drain()) { if (e.type === 'hit' && e.victim === 1) hits.push(e.part); if (e.type === 'sever') lost.push(e.part); } }
  const r = { dead: !me.alive || me.dying, hits, lost, cause: me.cause, free: he.phase === 'ready' || he.phase === 'recover' }; w.dispose(); return r;
}
const WITH: Partial<Record<FinishKind, string[]>> = { quarter: ['sasanian-sword', 'axe'], hew: ['sasanian-sword', 'axe'], split: ['axe', 'sasanian-sword'], face: ['spear', 'dagger', 'sasanian-sword'], back: ['spathion', 'spear'], spit: ['spear', 'sasanian-sword'], pulp: ['mace'], stave: ['oxmace'] };

describe('the ways to finish a man', () => {
  for (const k of Object.keys(BEATS) as FinishKind[]) for (const weapon of WITH[k]!) it(`${k} with ${weapon}`, async () => {
    const r = await done(k, weapon); expect(r.dead).toBe(true); expect(r.free).toBe(true); expect(r.hits.length).toBeGreaterThan(0);
    if (k === 'quarter') expect(r.lost.some((p) => /Arm/.test(p))).toBe(true); if (k === 'hew') expect(r.lost.some((p) => /shin/.test(p))).toBe(true);
  }, 30000);
});
