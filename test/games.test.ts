import { describe, expect, it } from 'vitest';
import { enter, gamesOpen, VANDOY } from '../src/game/games';
import { planFor } from '../src/game/campaign';
import { fell, leave, load, newSaga, opponents, save, sceneOf, setOut, take, won, type Saga } from '../src/game/saga';

const good = { won: true, yielded: false, spared: false, how: 'x', by: -1, wounds: {}, blood: 1, maimed: null, felled: 0, dead: [], sore: [] };
const fair = (act = 0, seed = 5): Saga => { const s = newSaga(seed); s.oath = 'king'; s.act = act; s.stage = 'act'; setOut(s); s.map.at = 0; s.silver = 200; if (act % 2) s.hero.horse = { coat: 0, bard: false, name: 'Shabdiz' }; s.stage = 'market'; return s; };
describe('the games', () => {
  it('three bouts, a cup and a prize, and the money back three times', () => {
    for (let act = 0; act < 5; act++) { let s = fair(act, act + 2); expect(gamesOpen(s)).toBe(true); expect(enter(s, true)).toBe(true); expect(s.silver).toBe(145); for (let n = 0; n < 3; n++) { s = load(save(s))!; expect(s.stage).toBe('ready'); const p = planFor(s, false); expect(p.touch).toBe(p.men[0].mount ? 3 : 5); expect(p.men.length).toBe(2); expect(!!p.men[0].mount).toBe(!!p.men[1].mount); expect(sceneOf(s).text).not.toMatch(/undefined/); if (n === 2) expect(opponents(s)[0].name).toBe(VANDOY); won(s, opponents(s), good); } expect(s.stage).toBe('spoils'); expect(s.silver).toBe(265); expect(s.teach.length).toBeGreaterThan(0); expect(gamesOpen({ ...s, stage: 'market' })).toBe(false); take(s, s.goods[0].id); expect(['dream', 'map']).toContain(s.stage); }
  });
  it('nobody dies of losing, and he is back at the market', () => { const s = fair(1), who = s.hero.name; enter(s, false); won(s, opponents(s), good); fell(s, opponents(s), { ...good, won: false }); expect(s.stage).toBe('market'); expect(s.hero.name).toBe(who); expect(s.gone.length).toBe(0); expect(s.gossip).toContain('helps you up'); expect(enter(s, false)).toBe(false); leave(s); expect(s.gossip).toBeUndefined(); });
});
