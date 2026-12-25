import { describe, expect, it } from 'vitest';
import { beat, daySeed, linePlan, loadRun, newRun, nth, ORDER, record, take, tell } from '../src/game/ladder';
import { FOES } from '../src/game/people';

const whole = { wounds: {}, blood: 1, maimed: null };
describe('man against man', () => {
  it('sends the same men to everybody on the same day, and never the same sort twice running', () => {
    const a = newRun(daySeed('2026-12-25'), 'mace', ''), b = newRun(daySeed('2026-12-25'), 'axe', 'shield');
    for (let n = 0; n < 40; n++) { expect(nth(a, n)).toEqual(nth(b, n)); expect(FOES[nth(a, n).id]).toBeTruthy(); if (n) expect(nth(a, n).id).not.toBe(nth(a, n - 1).id); }
    expect(nth(a, 9).id).toBe('hazarmard'); expect(daySeed('2026-12-25')).not.toBe(daySeed('2026-12-26'));
  });
  it('runs for thirty men, offers three different things each time, and survives being saved', () => {
    for (let seed = 1; seed < 25; seed++) {
      let r = newRun(seed, 'sasanian-sword', 'shield');
      for (let n = 0; n < 30; n++) {
        const p = linePlan(r); expect(p.men).toHaveLength(2); r = beat(r, { ...whole, wounds: n % 2 ? { chest: 0.7 } : {}, blood: 0.7 }, 1);
        expect(r.offers.length).toBeGreaterThanOrEqual(1); expect(new Set(r.offers.map((o) => o.id)).size).toBe(r.offers.length); for (const o of r.offers) expect(tell(r, o).text.length).toBeGreaterThan(5);
        r = loadRun(JSON.stringify(take(r, n % r.offers.length)))!; expect(r.stage).toBe('ready');
      }
      expect(r.n).toBe(30);
    }
  });
  it('lets wounds heal a little, rest heal most of them, and a lost hand end it', () => {
    let r = beat(newRun(3, 'mace', ''), { wounds: { chest: 0.8, thighL: 0.4 }, blood: 0.6, maimed: null }, 0); expect(r.hurt.chest).toBeCloseTo(0.56); expect(r.offers.some((o) => o.kind === 'rest')).toBe(true);
    r = take(r, r.offers.findIndex((o) => o.kind === 'rest')); expect(r.hurt.chest!).toBeLessThan(0.1); expect(r.blood).toBe(1); expect(r.linen).toBe(1);
    expect(beat(r, { ...whole, maimed: 'his right hand' }, 0)).toMatchObject({ stage: 'over', n: 2 });
  });
  it('counts in words and in figures, keeps the longest lines, and refuses a broken save', () => {
    expect([ORDER(0), ORDER(20), ORDER(21), ORDER(22), ORDER(110), ORDER(111)]).toEqual(['first', '21st', '22nd', '23rd', '111th', '112th']);
    const r = { ...newRun(1, 'axe', ''), n: 4 }; expect(record([{ n: 7, weapon: 'mace' }, { n: 2, weapon: 'bow' }], r).map((b) => b.n)).toEqual([7, 4, 2]); expect(record([], { ...r, n: 0 })).toEqual([]);
    expect(loadRun('{"v":2}')).toBeNull(); expect(loadRun('nonsense')).toBeNull(); expect(loadRun('')).toBeNull();
  });
});
