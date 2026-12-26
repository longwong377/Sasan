import { describe, expect, it } from 'vitest';
import { CITIES, cityOf, decide, garrison, held, hold, promote, rankOf, ROME, stubborn, TITLES, tribute, within } from '../src/game/conquest';
import { planFor } from '../src/game/campaign';
import { march } from '../src/game/front';
import { fell, invade, load, newSaga, opponents, save, sceneOf, setOut, take, warOf, won, type Saga } from '../src/game/saga';

const good = { won: true, yielded: false, spared: false, how: 'x', by: -1, wounds: {}, blood: 1, maimed: null, felled: 3, dead: [], sore: [] };
const folk = { mine: 5, men: 7, let: 2, away: 9 };
const war = (seed = 5): Saga => { const s = newSaga(seed); s.oath = 'king'; s.act = 1; s.stage = 'act'; setOut(s); s.silver = 900; return s; };
const storm = (s: Saga, city: string, f: string) => { expect(invade(s, city)).toBe(true); let n = 0; while (s.stage === 'ready') { s = load(save(s))!; expect(s.scene).toBe('storm'); const p = planFor(s, false); expect(p.battle!.squads.some((q) => q.team === 1)).toBe(true); expect(sceneOf(s).text).not.toMatch(/undefined/); expect(warOf(s)!.then).toBeDefined(); won(s, opponents(s), good); n++; } expect(n).toBe(city === ROME ? 3 : 2); expect(s.stage).toBe('spoils'); expect(s.goods.length).toBe(3); take(s, 'f:' + f); expect(s.stage).toBe('told'); expect(s.abroad![city].fate).toBe(f); s.stage = 'map'; s.silver = 900; return s; };
describe('going there', () => {
  it('starts with the border and ends with the city itself', () => {
    let s = war(); expect(within(s).map((c) => c.city)).toEqual(['Dara', 'Dvin']); s.rank = 4;
    for (const c of ['Dara', 'Edessa', 'Antioch', 'Damascus']) { expect(within(s).some((q) => q.city === c)).toBe(true); s = storm(s, c, 'spared'); s.abroad![c].hold = 99; }
    expect(within(s).some((q) => q.city === ROME)).toBe(true); s = storm(s, ROME, 'spared'); expect(s.flags).toContain('rome'); expect(rankOf(s)).toBeGreaterThanOrEqual(4); for (let i = 0; i < 12; i++) march(s); expect(s.front!.armies.some((a) => a.side === 'roman')).toBe(false); expect(tribute(s)).toBeGreaterThan(40);
  });
  it('mercy pays slowly and lasts, and three days pay once', () => {
    const run = (f: 'spared' | 'sacked') => { const s = war(7), was = s.silver; s.siege = { city: 'Antioch', n: 1 }; decide(s, f); let n = 0; const got = s.silver - was, tax = tribute(s); while (held(s).length && n < 60) { s.front!.step++; hold(s); n++; } return { got, tax, n, dread: s.dread, stub: stubborn({ ...s, abroad: { x: { fate: f, hold: 1, by: '' } } }) }; }, a = run('spared'), b = run('sacked');
    expect(b.got).toBeGreaterThan(4 * a.got); expect(a.tax).toBeGreaterThan(3 * b.tax); expect(a.n).toBeGreaterThan(3 * b.n); expect(b.dread).toBeGreaterThan(a.dread); expect(b.stub).toBeGreaterThan(a.stub);
  });
  it('a city can be kept by looking after it, and is lost with a line in the news', () => { const s = war(3); s.siege = { city: 'Dara', n: 1 }; decide(s, 'ransom'); const h = s.abroad!.Dara.hold; expect(garrison(s, 'Dara', 'silver')).toBe(true); expect(s.abroad!.Dara.hold).toBeGreaterThan(h); s.abroad!.Dara.hold = 1; for (let i = 0; i < 9 && held(s).length; i++) { march(s); } expect(held(s).length).toBe(0); });
  it('one can die at the wall, and the house goes on', () => { const s = war(4); invade(s, 'Dara'); fell(s, opponents(s), { ...good, won: false, byKind: 'roman', byName: 'x' }); expect(s.stage).toBe('heir'); expect(held(s).length).toBe(0); expect(load(save(s))!.stage).toBe('heir'); });
  it('he is called something new only once, and the last name has to be earned abroad', () => { const s = war(9); s.fame = 2000; expect(rankOf(s)).toBe(5); expect(promote(s)).toContain('spahbed'); expect(promote(s)).toBe(''); s.abroad = Object.fromEntries(CITIES.slice(0, 5).map((c) => [c.name, { fate: 'spared' as const, hold: 9, by: 'x' }])); expect(promote(s)).toContain('Eran-spahbed'); expect(TITLES.length).toBe(7); expect(cityOf(ROME)).toBeDefined(); });
});
describe('a man with no house', () => { it('has no mail, two friends and a spear, and can still be called something', () => { const s = newSaga(3, 'none'); expect(s.hero.harness).not.toContain('mail'); expect(s.hero.weapon).toBe('spear'); expect(s.men).toEqual({ spearman: 2 }); expect(rankOf(s)).toBe(0); s.fame = 12; expect(promote(s)).toContain('azad'); expect(s.men.spearman).toBe(5); expect(load(save(s))!.hero.harness).not.toContain('mail'); }); });
describe('the sack', () => {
  it('is gone into on foot, and what is done there is written down', () => { const s = war(11); invade(s, 'Dara'); won(s, opponents(s), good); won(s, opponents(s), good); take(s, 'f:sacked'); expect(s.stage).toBe('ready'); expect(load(save(s))!.scene).toBe('storm'); expect(planFor(s, false).battle!.squads.filter((q) => q.kind === 'townsman').length).toBeGreaterThan(2); const was = s.silver; won(s, opponents(s), { ...good, folk }); expect(s.stage).toBe('told'); expect(s.told).toContain('You killed 5'); expect(s.abroad!.Dara.fate).toBe('sacked'); expect(s.silver).toBeGreaterThan(was + 100); });
  it('weighs more on him who did it than on him who only allowed it', () => { const go = (mine: number) => { const s = war(12); s.siege = { city: 'Dara', n: 2, sack: true }; decide(s, 'sacked', { mine, men: 5, let: 1, away: 1 }); return s.dread; }; expect(go(16)).toBeGreaterThan(go(0)); });
});
