import { describe, expect, it } from 'vitest';
import { arms, BOONS, dream, fell, gifts, KIT_PIECES, load, meetings, newRun, opponents, rise, ROAD, save, take, won, FOES, type Report } from '../src/game/run';
import { heroKit, KITS } from '../src/game/kits';
import { ARMOUR } from '../src/sim/armor';
import { WEAPONS } from '../src/sim/weapons';

const good: Report = { won: true, yielded: false, spared: false, how: 'x', by: 1, wounds: { chest: 0.4 }, blood: 0.7, maimed: null }, bad: Report = { ...good, won: false };
describe('the run', () => {
  it('can be won from the yard to the throne, whatever is chosen', () => {
    for (let seed = 0; seed < 60; seed++) {
      let r = newRun(seed, 'sasanian-sword'), steps = 0;
      while (r.stage !== 'crowned' && steps++ < 200) {
        if (r.stage === 'road') { const all = meetings(r), m = all[seed % all.length]; won(r, m, opponents(r, m), good); }
        else if (r.stage === 'spoils') take(r, r.spoils[(seed + steps) % r.spoils.length].id);
        else if (r.stage === 'dream') { expect(new Set(r.dreams).size).toBe(3); dream(r, r.dreams[steps % 3]); }
        r = load(save(r))!; expect(r).toBeTruthy();
      }
      expect(r.stage).toBe('crowned'); expect(Object.values(r.hero.boons).reduce((a, b) => a + b, 0)).toBe(ROAD.length - 1); for (const v of Object.values(gifts(r))) expect(v).toBeGreaterThanOrEqual(0);
    }
  });
  it('passes the sword to an heir, whose first task is the killer', () => {
    const r = newRun(5, 'mace'); r.stop = 3; r.hero.boons.rostam = 2; r.hero.harness.push('mail', 'cuirass', 'greaves'); const name = r.hero.name, m = meetings(r)[1], foes = opponents(r, m);
    fell(r, foes, bad); expect(r.stage).toBe('heir'); expect(r.grudge?.weapon).toBe('mace'); rise(r, 'rostam');
    expect(r.hero.name).not.toBe(name); expect(r.stop).toBe(2); expect(r.hero.boons).toEqual({ rostam: 1 }); expect(r.hero.harness.length).toBe(4);
    const g = meetings(r)[0]; expect(g.grudge).toBe(true); expect(opponents(r, g)[0].weapon).toBe('mace'); won(r, g, opponents(r, g), good); expect(r.hero.weapon).toBe('mace'); expect(r.hero.heirloom).toBe(name); expect(r.grudge).toBeNull();
  });
  it('ends when nobody is left', () => { const r = newRun(1, 'axe'); for (let k = 0; k < 3; k++) { const m = meetings(r)[0]; fell(r, opponents(r, m), bad); if (k < 2) rise(r, null); } expect(r.stage).toBe('ended'); expect(r.gone.length).toBe(3); });
  it('a hand lost in a won fight passes the road on, further along', () => { const r = newRun(2, 'axe'); r.hero.boons.mihr = 2; won(r, meetings(r)[0], opponents(r, meetings(r)[0]), { ...good, maimed: 'his right hand' }); expect(r.stage).toBe('heir'); rise(r, 'mihr'); expect(r.stop).toBe(1); expect(r.hero.weapon).toBe('axe'); expect(r.hero.boons.mihr).toBe(2); });
  it('only names things that exist', () => {
    for (const f of Object.values(FOES)) { expect(KITS[f.kit]).toBeTruthy(); for (const w of [f.weapon, ...(f.spare ?? [])]) expect(WEAPONS[w]).toBeTruthy(); const worn = KITS[f.kit].pieces.map((p) => p.id); for (const p of KIT_PIECES[f.kit]) { expect(worn).toContain(p); expect(ARMOUR[p]).toBeTruthy(); } }
    for (const s of ROAD) for (const o of s.offers) for (const m of o.men) expect(FOES[m]).toBeTruthy();
    expect(new Set(BOONS.map((b) => b.id)).size).toBe(BOONS.length); expect(heroKit(['quilted', 'helm_persian']).pieces.map((p) => p.id)).toContain('quilted'); expect(heroKit(['quilted', 'helm_persian', 'mail']).pieces.map((p) => p.id)).not.toContain('quilted');
  });
  it('Arash puts a javelin in the hand and the rest at the belt', () => { const r = newRun(3, 'mace'); r.hero.boons.arash = 1; expect(arms(r)).toEqual({ weapon: 'spear', spare: ['mace'] }); });
});
