import { describe, expect, it } from 'vitest';
import { harvest, type Land, LAND_SCENES, LAND_TALES, PLOTS, raise, ready, season, settle, VALLEY } from '../src/game/estate';
import { born, fell, HOUSES, leave, load, newSaga, rise, save, setOut } from '../src/game/saga';
import { WEAPONS } from '../src/sim/weapons';

describe('the valley', () => {
  it('is built one thing after another, for harvests, until there is nothing left to build', () => {
    const l: Land = { barn: 1, built: [] }; expect(raise(l, 'well')).toBe(false); l.barn = 2; expect(raise(l, 'mill')).toBe(false); expect(raise(l, 'well')).toBe(true); expect(l).toEqual({ barn: 0, built: ['well'] });
    l.barn = 999; for (let i = 0; ready(l).length; i++) { expect(i).toBeLessThan(60); expect(raise(l, ready(l)[0].id)).toBe(true); } expect(l.built).toHaveLength(PLOTS); expect(new Set(l.built).size).toBe(PLOTS); expect(PLOTS).toBe(30);
  });
  it('takes many tellings to finish, and gives something after the first', () => {
    const cost = VALLEY.flatMap((f) => f.plots).reduce((a, p) => a + p.cost, 0), poor = newSaga(1), rich = newSaga(1); rich.act = 4; rich.fame = 400; rich.end = 'crown'; rich.flags = ['tide', 'won:a', 'won:b', 'won:c', 'won:d', 'won:e', 'won:f', 'won:g', 'won:h'];
    expect(harvest(poor)).toBeGreaterThanOrEqual(2); expect(cost / harvest(rich)).toBeGreaterThan(5); expect(cost / harvest(rich)).toBeLessThan(15);
  });
  it('everyone who sets out has the good of it, and it is still there after a save', () => {
    const built = VALLEY.flatMap((f) => f.plots.map((p) => p.id)); for (const H of HOUSES) { let s = newSaga(7, H.id); const heirs = s.heirs; settle(s, { barn: 0, built }, 'axe'); expect(s.hero.weapon).toBe('axe'); expect(WEAPONS[s.hero.weapon]).toBeTruthy(); expect(s.hero.horse?.bard).toBe(true); expect(s.hero.harness).toContain('mail'); expect(s.heirs).toBe(heirs + 1); expect(s.men.savar).toBeGreaterThanOrEqual(3); const had = s.men.savar; season(s); expect(s.men.savar).toBe(had + 3); s = load(save(s))!; expect(s.land).toEqual(built); expect(new Set(s.works).size).toBe(s.works.length); }
    const t = newSaga(3, 'burzen', 0, undefined, undefined, [], null, 'alone'); settle(t, { barn: 0, built }); expect(t.men).toEqual({});
  });
  it('opens what was shut', () => {
    const s = newSaga(4), all = [...LAND_SCENES, ...LAND_TALES]; for (const q of all) expect(q.when!(s), q.id).toBe(false); s.land = VALLEY.flatMap((f) => f.plots.map((p) => p.id)); for (const q of all) expect(q.when!(s), q.id).toBe(true);
    s.oath = 'king'; setOut(s); s.stage = 'home'; leave(s); expect(s.stage).toBe('market'); expect(s.goods.length).toBeGreaterThan(0); leave(s); expect(s.stage).not.toBe('home');
  });
  it('and two of the children can ride', () => {
    const s = newSaga(4); s.oath = 'king'; setOut(s); s.scene = 'gate'; s.stage = 'ready'; fell(s, [], { won: false, yielded: false, spared: false, how: 'x', by: 0, wounds: {}, blood: 0.5, maimed: null, felled: 0, dead: [], sore: [] }); const a = born(s, 'mace'); s.second = true; const b = born(s, 'mace'); expect(a.name).not.toBe(b.name); expect(a.trait).not.toBe(b.trait); rise(s, [], 'mace'); expect(s.hero.name).toBe(b.name); expect(s.second).toBe(false);
  });
});
