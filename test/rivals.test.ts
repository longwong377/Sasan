import { describe, expect, it } from 'vitest';
import { settle } from '../src/game/estate';
import { heal, rank, scar } from '../src/game/rivals';
import { fell, newSaga, opponents, rise, type Saga, sceneOf, setOut, won, warOf } from '../src/game/saga';

const good = { won: true, yielded: false, spared: false, how: 'x', by: 0, wounds: {}, blood: 1, maimed: null, felled: 1, dead: [], sore: [] };
const start = (seed = 4): Saga => { const s = newSaga(seed); s.oath = 'king'; setOut(s); return s; }, meet = (s: Saga) => { s.scene = 'rival'; s.stage = 'ready'; return opponents(s); };

describe('people who have something to settle', () => {
  it('keep what was done to them', () => { expect(scar({ thighL: 0.5, chest: 0.2 })).toBe('thighL'); expect(scar({ chest: 0.01 })).toBeNull(); const h = heal({ thighL: 0.8, footL: 0.05 }); expect(h.thighL).toBeCloseTo(0.336); expect(h.footL).toBeUndefined(); });
  it('rise by what they have done, and wear it', () => {
    const s = start(); s.scene = 'gate'; s.stage = 'ready'; const first = s.hero.name; s.hero.weapon = 'mace'; fell(s, opponents(s), { ...good, won: false, theirs: { shinR: 0.6 } }); const r = s.rivals[0]; expect(r.why).toBe('killer'); expect(r.hurt?.shinR).toBeGreaterThan(0.1); rise(s, [], 'mace');
    let f = meet(s); expect(f[0].hurt?.shinR).toBeGreaterThan(0.1); expect(sceneOf(s).text).toContain('limps'); const second = s.hero.name; s.hero.weapon = 'mace'; fell(s, f, { ...good, won: false, theirs: {} }); expect(s.rivals).toHaveLength(1); expect(s.rivals[0].slain).toEqual([first, second]); expect(rank(s.rivals[0])).toBe(1); rise(s, [], 'mace');
    f = meet(s); expect(sceneOf(s).text).toContain(`${first} and ${second}`); const heirs = s.heirs; won(s, f, { ...good, yielded: true, spared: true }); expect(s.rivals).toHaveLength(0); expect(s.hero.heirloom).toBe(second); expect(s.heirs).toBe(heirs + 1);
  });
  it('and if they are let go three times they stop', () => {
    /* a man who begged: dead he is worth his purse and his coat, alive he keeps them and teaches */ { const a = start(), b = start(); const duel = (q: Saga) => { q.scene = 'wrestler'; q.stage = 'ready'; return opponents(q); }, fa = duel(a), fb = duel(b), sa = a.silver, sb = b.silver, da = a.dread; won(a, fa, { ...good, yielded: true, spared: false }); won(b, fb, { ...good, yielded: true, spared: true }); const coat = (q: typeof a) => q.goods.filter((x) => x.kind === 'armour').length; expect(a.silver - sa).toBeGreaterThan(b.silver - sb); expect(coat(a)).toBeGreaterThan(coat(b)); expect(a.dread).toBe(da + 1); expect(a.teach.length).toBeLessThanOrEqual(b.teach.length); }
    const s = start(); s.rivals = [{ foe: 'karin', name: 'Bahram', weapon: 'axe', from: '', why: 'spared' }]; won(s, meet(s), { ...good, yielded: true, spared: true, theirs: { chest: 0.6 } }); expect(s.rivals[0]).toMatchObject({ name: 'Bahram', let: 2 }); const had = s.friends.length; won(s, meet(s), { ...good, yielded: true, spared: true }); expect(s.rivals).toHaveLength(0); expect(s.friends).toHaveLength(had + 1); expect(s.friends.at(-1)!.name).toBe('Bahram');
  });
  it('lead men on a great day, and can be paid back there', () => {
    const s = start(); s.act = 3; s.scene = 'reedtown'; s.stage = 'ready'; s.rivals = [{ foe: 'mubariz', name: 'Hanzala', weapon: 'axe', from: 'Narseh', why: 'killer' }]; expect(warOf(s)!.squads.find((p) => p.chief)!.chief).toMatchObject({ name: 'Hanzala', weapon: 'axe' }); s.rivals[0].foe = 'karin'; expect(warOf(s)!.squads.find((p) => p.chief)!.chief!.name).not.toBe('Hanzala'); s.rivals[0].foe = 'arab'; won(s, opponents(s), good); expect(s.rivals).toHaveLength(0); expect(s.hero).toMatchObject({ weapon: 'axe', heirloom: 'Narseh' }); expect(s.told).toContain('Hanzala');
  });
  it('and wait for the next telling', () => { const s = start(); settle(s, { barn: 0, built: [], owed: { foe: 'arab', name: 'Hanzala', weapon: 'axe', from: 'Narseh', why: 'killer', slain: ['Narseh'], old: true } }); meet(s); expect(sceneOf(s).text).toContain('Narseh'); expect(sceneOf(s).says).toContain('late'); });
});
