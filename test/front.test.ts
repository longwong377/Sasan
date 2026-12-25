import { describe, expect, it } from 'vitest';
import { armyOf, type Front, heldTowns, lostTowns, march, muster, relieve, townsOf } from '../src/game/front';
import { fell, load, newSaga, odds, opponents, ride, rise, save, sceneOf, setOut, support, take, warOf, won, type Saga } from '../src/game/saga';
import { KINDS } from '../src/sim/ranks';

const good = { won: true, yielded: false, spared: false, how: 'x', by: -1, wounds: {}, blood: 1, maimed: null, felled: 9, dead: [], sore: [] };
const at = (act: number, seed = 5): Saga => { const s = newSaga(seed); s.oath = 'king'; s.act = act; s.stage = 'act'; setOut(s); return s; }, walk = (s: Saga, n: number) => { for (let i = 0; i < n; i++) march(s); };

describe('the country', () => {
  it('armies come, sit before towns, and take them, and it is all still so after a save', () => {
    for (let act = 0; act < 5; act++) for (let seed = 1; seed < 9; seed++) { const s = at(act, seed), f = s.front as Front; expect(heldTowns(s)).toBe(townsOf(act).length); expect(f.due.length).toBeGreaterThan(1); walk(s, 6); expect(f.armies.length).toBeGreaterThan(0); for (const a of f.armies) expect(f.known).toContain(a.at); walk(s, 12); expect(lostTowns(s).length).toBeGreaterThan(0); expect(heldTowns(s) + lostTowns(s).length).toBe(f.known!.length); expect(load(save(s))!.front).toEqual(f); }
  });
  it('a town that is sent help holds out longer', () => {
    const s = at(3), f = s.front!; while (!f.armies.some((a) => !a.off)) march(s); const a = f.armies.find((q) => !q.off)!, had = f.towns[a.at]; s.men = { spearman: 7 }; s.silver = 40; expect(relieve(s, a.at, 'men')).toBe(true); expect(s.men.spearman).toBe(1); expect(relieve(s, a.at, 'men')).toBe(false); expect(relieve(s, a.at, 'silver')).toBe(true); expect(s.silver).toBe(10); expect(f.towns[a.at]).toBe(had + 5);
  });
  it('and can be ridden down: every kind of day, on every ground, is one that can be won', () => {
    const shapes = new Set<string>(), places = new Set<string>(); for (let act = 0; act < 5; act++) for (let seed = 1; seed < 40; seed++) {
      const s = at(act, seed); walk(s, 1 + (seed % 7)); const a = s.front!.armies[seed % Math.max(1, s.front!.armies.length)]; if (!a) continue; const town = a.at; ride(s, a.id); expect(s.stage).toBe('ready'); const q = sceneOf(s), w = warOf(s)!; expect(q.text.toString()).not.toMatch(/%|undefined/); expect(q.after!.toString()).not.toMatch(/%|undefined/); shapes.add(q.title.replace(town, '').replace(a.captain, '')); places.add(q.place); for (const p of w.squads) { expect(KINDS[p.kind]).toBeTruthy(); expect(p.n).toBeGreaterThan(0); } const o = odds(w); expect(o.danger).toBeLessThan(5); expect(o.danger).toBeGreaterThan(1);
      expect(sceneOf(s)).toMatchObject({ title: q.title, place: q.place }); won(s, opponents(s), good); expect(armyOf(s, 'field:' + a.id)).toBeUndefined(); expect(s.stage).toBe('spoils'); expect(s.front!.towns[town]).toBeGreaterThan(0); take(s, 'r'); expect(['dream', 'map']).toContain(s.stage);
    } expect(shapes.size).toBe(6); expect(places.size).toBeGreaterThan(6);
  });
  it('a lost day does not end the story, and they are fewer', () => {
    const s = at(3); walk(s, 3); const a = s.front!.armies[0], n = a.n; ride(s, a.id); fell(s, opponents(s), { ...good, won: false, byKind: 'arab', byName: 'x' }); expect(s.stage).toBe('heir'); rise(s, [], 'mace'); expect(s.stage).toBe('map'); expect(armyOf(s, 'field:' + a.id)!.n).toBeLessThan(n);
  });
  it('it is remembered on the great days', () => { const s = at(3); s.scene = 'qadisiyya'; expect(support(s).some((q) => q.say.startsWith('Not one town'))).toBe(true); const many = warOf(s)!.squads.filter((q) => q.team === 1).reduce((n, q) => n + q.n, 0); walk(s, 16); expect(lostTowns(s).length).toBeGreaterThan(2); expect(warOf(s)!.squads.filter((q) => q.team === 1).reduce((n, q) => n + q.n, 0)).toBeGreaterThan(many); });
  it('what was lost in one part is still lost in the next', () => { const s = at(2); walk(s, 14); const l = lostTowns(s).filter((n) => townsOf(3).some((q) => q[0] === n)); expect(l.length).toBeGreaterThan(0); s.act = 3; muster(s); for (const n of l) expect(s.front!.towns[n]).toBeUndefined(); });
});
