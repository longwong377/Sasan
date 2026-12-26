import { describe, expect, it } from 'vitest';
import * as G from '../src/game/saga';
import * as D from '../src/game/desert';
import { through } from './roam.test';
const W = G.roam;
const at = (town: string, seed = 5) => { const s = G.newSaga(seed, 'none'); W.setOut(s, 603); const r = s.roam!; r.at = r.from = town; s.silver = 900; r.hosts = []; s.stage = 'town'; return s; };
describe('the peoples of the desert', () => {
  it('every one of the seven can be won, with words and with hands', () => { for (const p of D.PEOPLES) for (const hands of [false, true]) {
    const s = at(p.towns[0]); for (let n = 0; n < 30 && !D.folkOf(s, p.id).sworn; n++) { const { tent } = D.tent(s, p); if (tent) { const k = tent.picks.findIndex((q) => (hands ? q.get.fight : !q.get.fight) && (q.get.tie ?? 1) > 0), i = k < 0 ? tent.picks.findIndex((q) => (q.get.tie ?? 1) > 0) : k; D.answer(s, p.id, i, W.forFolk(s)); if (s.stage === 'meet') { W.fight(s); through(s); } } else D.feast(s, p.id); s.roam!.day += 9; s.roam!.at = p.towns[0]; s.stage = 'town'; s.silver = 900; }
    expect(D.folkOf(s, p.id).sworn, `${p.id} ${hands}`).toBe(true); expect(D.call(s, p.id)).toBe(true); expect(W.armies(s)[0].n).toBeGreaterThan(20); expect(W.wages(s)).toBeLessThan(40); expect(D.call(s, p.id)).toBe(false);
  } });
  it('insulted, they do not receive him', () => { const s = at('Hajar'), p = D.peopleAt('Hajar')!; D.answer(s, 'tamim', 2, W.forFolk(s)); D.folkOf(s, 'tamim').tie = -3; expect(D.tent(s, p).tent).toBe(null); D.feast(s, 'tamim'); expect(D.folkOf(s, 'tamim').tie).toBeGreaterThan(-3); });
  it('friends in the desert mean fewer armies out of it, and so does a king at Hira', () => { const s = at('Hira'), a = D.loose(s); s.roam!.towns.Hira = { own: 'you', men: 20, by: 'x' }; expect(D.mayHouse(s, W.mine(s))).toBe(true); D.restore(s, true); expect(D.loose(s)).toBeLessThan(a); for (const p of D.PEOPLES) D.folkOf(s, p.id).sworn = true; expect(D.loose(s)).toBeLessThan(0.1); expect(D.mayHouse(s, W.mine(s))).toBe(false); });
});
