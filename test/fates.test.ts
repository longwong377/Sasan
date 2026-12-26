import { describe, expect, it } from 'vitest';
import * as G from '../src/game/saga';
import { TOWNS } from '../src/game/realms';
import { ending } from '../src/game/blurbs';
import { FAMES, reached, rest } from '../src/game/fates';
import { PEOPLES } from '../src/game/desert';
import { lowly } from '../src/game/words';

const road = (start: 603 | 632 = 603) => { const s = G.newSaga(9, 'none'); G.roam.setOut(s, start); return s; }, take = (s: G.Saga, n: string, fate: 'spared' | 'sacked' = 'spared', own: 'you' | 'persia' = 'you') => { s.roam!.towns[n] = { own, men: 9, by: s.hero.name, fate }; };
describe('the ends of the free campaign', () => {
  it('begins with none of them, and every one can be reached, stopped at and told', () => {
    for (const start of [603, 632] as const) {
      expect(reached(road(start))).toEqual([]);
      const ways: Record<string, (s: G.Saga) => void> = {
        rome: (s) => take(s, 'Constantinople'), sands: (s) => TOWNS.filter((t) => t.own[start === 603 ? 0 : 1] === 'arab').forEach((t) => take(s, t.name)), crown: (s) => { TOWNS.slice(0, 15).forEach((t) => take(s, t.name)); take(s, 'Ctesiphon'); },
        shield: (s) => { s.roam!.sworn = true; s.roam!.day = 365 * 13; }, purse: (s) => { s.silver = 2100; }, tents: (s) => { s.roam!.desert = { folk: Object.fromEntries(PEOPLES.map((p) => [p.id, { tie: 5, step: 2, next: 0, sworn: true }])) }; }, seen: (s) => { s.roam!.seen = TOWNS.map((t) => t.name); }, dread: (s) => TOWNS.slice(0, 7).forEach((t) => take(s, t.name, 'sacked')) };
      for (const f of FAMES) { const s = road(start); rest(s, f.id); expect(s.stage).toBe('town'); ways[f.id](s); expect(reached(s).map((q) => q.id)).toContain(f.id); rest(s, f.id); expect(s.stage).toBe('crowned'); const [t, l] = ending(G.load(G.save(s))!); expect(t).toBe(f.name); expect(l.length).toBeGreaterThan(2); }
    }
  });
  it('fifteen towns without the capital are not a crown', () => { const s = road(); TOWNS.filter((t) => t.name !== 'Ctesiphon').slice(0, 20).forEach((t) => take(s, t.name)); expect(reached(s).map((f) => f.id)).not.toContain('crown'); });
  it('a nobody has a captain and no father', () => { expect(lowly('Your father owed for the horses.', 0)).toBe('Your captain owed for the horses.'); expect(lowly('your father', 1)).toBe('your father'); });
});
