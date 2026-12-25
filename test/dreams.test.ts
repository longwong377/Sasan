import { describe, expect, it } from 'vitest';
import { BOONS, DUOS, duosOf, duoWith } from '../src/game/legends';
import { World, HZ } from '../src/sim/world';
import { idleIntent, type SimEvent } from '../src/sim/types';

/** One blow, held `hold` seconds, against a man who guards from `guard` seconds on, or not at all. */
async function blow(o: { weapon?: string; way?: Record<string, number>; theirs?: Record<string, number>; hold?: number; guard?: number; dir?: [number, number]; second?: boolean; tired?: number }) {
  const w = await World.create([{ name: 'A', weapon: o.weapon ?? 'sasanian-sword', gifts: { way: o.way } }, { name: 'B', weapon: 'spathion', gifts: { way: o.theirs } }], 1.38), [a, b] = w.fighters, ev: SimEvent[] = [], dir = o.dir ?? [-1, 0]; let low = 1;
  if (o.tired) b.stamina = o.tired;
  for (let n = 0; n < HZ * 2.6; n++) {
    const t = n / HZ; a.intent = idleIntent(0); b.intent = idleIntent(Math.PI); a.intent.dirX = dir[0]; a.intent.dirY = dir[1]; a.intent.attack = t > 0.2 && t < 0.2 + (o.hold ?? 0.1);
    if (o.guard && t > o.guard) { b.intent.guard = true; b.intent.guardX = 0; b.intent.guardY = 0; }
    w.step(); low = Math.min(low, b.balance); const got = w.drain(); ev.push(...got);
  }
  const r = { low, breath: b.stamina, ev, gave: ev.flatMap((e) => (e.type === 'boon' ? [e.id] : [])), clash: ev.flatMap((e) => (e.type === 'clash' && e.result !== 'touch' ? [e.result] : [])), hits: ev.filter((e) => e.type === 'hit' && e.attacker === 0).length }; w.dispose(); return r;
}

describe('what the dreams change', () => {
  it('Rostam: a blow drawn right back throws a man off balance, a quick one does not', async () => {
    const plain = await blow({ hold: 1.4 }), arm = await blow({ hold: 1.4, way: { rostam: 2 } }), quick = await blow({ way: { rostam: 2 } });
    expect(plain.hits).toBeGreaterThan(0); expect(arm.gave).toContain('rostam'); expect(arm.low).toBeLessThan(plain.low - 0.2); expect(quick.gave).not.toContain('rostam');
  });
  it('Kaveh and the coat of beast-skin: one goes through a guard, the other holds it', async () => {
    const o = { weapon: 'mace', hold: 1.4, guard: 0.6 }, smith = await blow({ ...o, way: { kaveh: 1 } }), coat = await blow({ ...o, way: { kaveh: 1 }, theirs: { babr: 1 } });
    expect(smith.clash).toContain('weak'); expect(coat.clash).not.toContain('weak'); expect(coat.gave).toContain('babr');
  });
  it('a fallen foe pays: breath, wounds, fury', async () => {
    const w = await World.create([{ name: 'A', weapon: 'mace', gifts: { way: { rakhsh: 1, simurgh: 1, zahhak: 1 } } }, { name: 'B', weapon: 'spathion' }], 2), [a, b] = w.fighters; a.stamina = 0.2; a.vit.leak({ part: 'chest', rate: 0.01, clot: 400, chunk: 0 } as never); b.lastBy = 0; b.collapse('a blow');
    for (let n = 0; n < 30; n++) { a.intent = idleIntent(0); w.step(); } expect(a.stamina).toBeGreaterThan(0.6); expect(a.vit.leaks[0].rate).toBeLessThan(0.006); expect(a.rage).toBeCloseTo(1.3); expect(w.drain().filter((e) => e.type === 'boon')).toHaveLength(4); w.dispose();
  });
  it('two dreams in one man meet: the ox and the apron sends a sword through a guard, and the coat costs less', async () => {
    const o = { hold: 1.4, guard: 0.6, dir: [-1, -0.6] as [number, number] }, one = await blow({ ...o, way: { rostam: 1 } }), two = await blow({ ...o, way: { rostam: 1, kaveh: 1 } }); expect(one.clash).not.toContain('weak'); expect(two.clash).toContain('weak');
    const hard = { weapon: 'mace', hold: 1.4, guard: 0.6, way: { kaveh: 1 } }, coat = await blow({ ...hard, theirs: { babr: 1 } }), bath = await blow({ ...hard, theirs: { babr: 1, esfandiyar: 1 } }); expect(bath.gave).toContain('babr+esfandiyar'); expect(bath.breath).toBeGreaterThan(coat.breath);
  });
  it('and the book says so before you choose', () => { for (const d of DUOS) for (const k of d.of) expect(BOONS.some((b) => b.id === k)).toBe(true); expect(duoWith({ mihr: 1 }, 'fereydun').now.map((d) => d.id)).toEqual(['mihr+fereydun']); expect(duoWith({}, 'fereydun').now).toEqual([]); expect(duosOf({ mihr: 1, fereydun: 2 })).toHaveLength(1); });
});
