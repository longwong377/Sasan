import { describe, expect, it } from 'vitest';
import { DEEDS, reckon, Watch } from '../src/game/deeds';
import { newSaga, ARMOUR_NAMES, gifts } from '../src/game/saga';
import { BOONS } from '../src/game/legends';

describe('deeds', () => {
  it('are won once, from totals over many fights', () => { const all = {}, done: string[] = []; expect(reckon(all, done, { wins: 1, heads: 6 }).map((d) => d.id)).toEqual(['first']); expect(reckon(all, done, { wins: 1, heads: 4 }).map((d) => d.id)).toEqual(['heads']); expect(reckon(all, done, { part: 2 }).map((d) => d.id)).toEqual(['part', 'throne']); expect(reckon(all, done, {})).toEqual([]); });
  it('each gives a new house something that exists', () => { for (const d of DEEDS) { const s = newSaga(4), was = JSON.stringify(s); d.give(s); expect(JSON.stringify(s), d.id).not.toBe(was); for (const p of s.hero.harness.slice(3)) expect(ARMOUR_NAMES[p]).toBeTruthy(); for (const b of Object.keys(s.hero.boons)) expect(BOONS.some((q) => q.id === b)).toBe(true); expect(gifts(s).wind).toBeGreaterThan(0); } });
  it('counts only what you did to the other side', () => {
    const men = [{ team: 0, answering: true, phase: 'release' }, { team: 1, lastBy: 0 }, { team: 0, lastBy: 0 }] as never[], w = new Watch(men), e = (x: object) => w.see(x as never, 1);
    e({ type: 'sever', who: 1, part: 'head', by: 0 }); e({ type: 'sever', who: 2, part: 'head', by: 0 }); e({ type: 'clash', result: 'perfect', defender: 1 }); e({ type: 'clash', result: 'perfect', defender: 0 }); e({ type: 'kick', who: 0, foe: 1, landed: true, shove: true }); e({ type: 'fall', who: 1, dead: false }); e({ type: 'hit', attacker: 0, victim: 1, chunk: 0, thrown: true, severity: 'fatal' }); e({ type: 'death', who: 1 });
    expect(w.close({ won: true, spared: false }, false, false)).toEqual({ heads: 1, perfect: 1, thrown: 1, cast: 1, wins: 1, clean: 1 });
  });
});
