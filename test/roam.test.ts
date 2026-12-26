import { describe, expect, it } from 'vitest';
import * as G from '../src/game/saga';
import { roam as W } from '../src/game/saga';
import type { Report } from '../src/game/saga';
import { tale } from '../src/game/scenes';
import { ROADS, TOWNS, far, next, spot, way } from '../src/game/realms';

const LONG = +(process.env.LONG ?? 40);
const good: Report = { won: true, yielded: false, spared: false, how: 'cut down', by: 0, wounds: {}, blood: 0.9, maimed: null, felled: 4, dead: [], sore: [] };
const nobody = (seed: number, start: 603 | 632 = 603) => W.setOut(G.newSaga(seed, 'none'), start);
/** Turns every page as they come, and wins whatever has to be won. */
export function through(s: G.Saga, win: () => boolean = () => true) {
  for (let n = 0; n < 40 && !['roam', 'town', 'ended'].includes(s.stage); n++) {
    if (s.stage === 'meet') { if (W.hates(s, s.roam!.meet!.side) || s.roam!.meet!.kind === 'guard') W.fight(s); else W.talk(s, 'pass'); }
    else if (s.stage === 'ready') { const foes = G.opponents(s); G.warOf(s); if (win()) G.won(s, foes, { ...good, yielded: foes.length > 0 && n % 2 === 0, spared: true }); else G.fell(s, foes, { ...good, won: false }); }
    else if (s.stage === 'spoils') G.take(s, s.goods[s.goods.length - 1].id); else if (s.stage === 'dream') G.dream(s, s.dreams[0]); else if (s.stage === 'told') G.read(s); else if (s.stage === 'heir') G.rise(s, s.dreams.slice(0, 1)); else if (s.stage === 'tale') { const k = tale(s.scene!).picks.findIndex((p) => G.can(s, p)); G.answer(s, k); } else throw new Error(`stuck at ${s.stage}`);
  }
}
const go = (s: G.Saga, to: string, win?: () => boolean) => { for (let n = 0; n < 400 && s.roam!.at !== to && s.stage !== 'ended'; n++) { if (s.stage === 'town') { if (!W.ride(s, to)) throw new Error(`no road from ${s.roam!.at} to ${to}`); } W.day(s); through(s, win); if (s.stage === 'roam' && !s.roam!.to) throw new Error('nowhere'); } };

describe('the open country', () => {
  it('has a place on the map, a road and something to see for every town', () => {
    for (const t of TOWNS) { expect(next(t.name).length, t.name).toBeGreaterThan(0); expect(t.text.length).toBeGreaterThan(80); expect(spot(t.name), t.name).not.toEqual([0.5, 0.5]); expect(way('Ctesiphon', t.name).length || t.name === 'Ctesiphon', t.name).toBeTruthy(); }
    expect(new Set(TOWNS.map((t) => t.name)).size).toBe(TOWNS.length); for (const [a, b] of ROADS) expect(TOWNS.some((t) => t.name === a) && TOWNS.some((t) => t.name === b), `${a}-${b}`).toBe(true); expect(far('Ctesiphon', 'Hamadan')).toBeGreaterThan(300); expect(far('Ctesiphon', 'Hamadan')).toBeLessThan(700); expect(W.LOTS[0] + W.LOTS[1]).toBeGreaterThan(30);
  });
  it('can be lived in for years, and saved on any day of them', () => {
    for (const seed of [1, 2, 3]) for (const start of [603, 632] as const) { let s = nobody(seed, start); const g = (n: number) => TOWNS[(seed * 13 + n * 29) % TOWNS.length].name;
      for (let k = 0; k < LONG && s.stage !== 'ended'; k++) { s.silver += 40; const o = W.offers(s).filter((j) => j.kind !== 'champion')[0]; if (o) W.accept(s, o.id); for (const h of W.forHire(s)) W.hire(s, h.kind); W.look(s); W.deal(s, 'silk', 1); const to = o?.kind === 'letter' ? o.to : g(k); if (to !== s.roam!.at) go(s, to); through(s); const t = G.load(G.save(s))!; expect(t.stage).toBe(s.stage); expect(t.roam!.day).toBe(s.roam!.day); s = t; }
      expect(s.stage).toBe('town'); expect(s.roam!.day).toBeGreaterThan(300); expect(s.fame).toBeGreaterThan(20); expect(s.roam!.hosts.length).toBeLessThan(45); expect(G.yearOf(s)).toBeGreaterThanOrEqual(start); const own = Object.fromEntries((['persia', 'roman', 'turk', 'huns', 'khazar', 'arab'] as const).map((p) => [p, W.ownedBy(s, p)])); console.log(seed, start, W.dateOf(s), JSON.stringify(own), 'fame', s.fame, 'silver', s.silver, 'men', G.headcount(s)); }
  });
  it('goes on when he is killed on the road, with the next one, from the last town', () => { const s = nobody(5); let n = 0; go(s, 'Ctesiphon', () => n++ > 0); go(s, 'Rayy', () => n++ > 4); expect(['town', 'ended']).toContain(s.stage); expect(s.gone.length).toBeGreaterThan(0); });
  it('lets a town be stormed by anybody with enough men, with what is really there', () => {
    const s = nobody(7); s.roam!.at = s.roam!.from = 'Tayma'; expect(W.wall(s, 'Tayma')).not.toBe(''); s.men = { spearman: 20 }; s.fame = 80; W.assault(s); expect(s.stage).toBe('ready'); expect(s.scene).toBe('storm'); const w = G.warOf(s)!; expect(w.squads.filter((q) => q.team === 0).every((q) => q.yours)).toBe(true); expect(w.squads.filter((q) => q.team === 1).every((q) => /arab/.test(q.kind))).toBe(true); expect(w.squads.filter((q) => q.team === 1).reduce((a, q) => a + q.n, 0)).toBeLessThan(18);
    G.won(s, [], good); expect(s.stage).toBe('ready'); G.won(s, [], good); expect(s.goods.map((q) => q.id)).toContain('f:spared'); G.take(s, 'f:spared'); expect(s.roam!.towns.Tayma.own).toBe('you'); G.read(s); expect(s.stage).toBe('town'); expect(W.taxes(s)).toBeGreaterThan(0);
  });
  it('takes his oath once he is somebody, and his towns with it', () => { const s = nobody(8); expect(W.swear(s)).toBe('nobody'); s.fame = 20; G.roam.kneel(s); expect(s.roam!.sworn).toBe(true); expect(W.hates(s, 'roman')).toBe(true); });
});
