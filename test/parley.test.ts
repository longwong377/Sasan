import { describe, expect, it } from 'vitest';
import { armyOf, march, muster, type Side } from '../src/game/front';
import { FRIENDS, offers, parley, tie } from '../src/game/parley';
import { load, newSaga, opponents, ride, save, sceneOf, setOut, support, warOf, won, type Saga } from '../src/game/saga';
import { KINDS } from '../src/sim/ranks';

const SIDES: Side[] = ['rebel', 'roman', 'turk', 'arab', 'hills', 'armenia', 'huns', 'khazar'], good = { won: true, yielded: false, spared: false, how: 'x', by: -1, wounds: {}, blood: 1, maimed: null, felled: 9, dead: [], sore: [] };
/** One army of this people before a town, and another somewhere else. */
const met = (side: Side, act = 2): Saga => { const s = newSaga(5); s.oath = 'king'; s.act = act; s.stage = 'act'; setOut(s); s.silver = 500; s.fame = 90; s.hero.horse = { name: 'x', coat: 0 } as never; const f = s.front!; f.due = []; f.armies = [{ id: 1, side, captain: 'One', n: 34, at: 'Hamadan', off: 0 }, { id: 2, side: side === 'rebel' ? 'turk' : 'rebel', captain: 'Two', n: 40, at: 'Rayy', off: 0 }]; return s; };

describe('talking to them', () => {
  it('everybody can be spoken to, once, and it does what it says', () => {
    for (const side of SIDES) for (const k of [0, 1]) { const s = met(side), a = s.front!.armies[0], l = offers(s, a); expect(l.length).toBe(2); expect(l[k].bar, side + k).toBeFalsy(); const was = JSON.stringify([s.front!.armies, s.front!.towns, s.men]), silver = s.silver, t = parley(s, 1, k)!; expect(t.length).toBeGreaterThan(60); expect(t).not.toMatch(/undefined|%/); expect(s.silver).toBe(silver - (l[k].cost ?? 0)); expect(JSON.stringify([s.front!.armies.map(({ asked: _, ...q }) => q), s.front!.towns, s.men])).not.toBe(was); expect(tie(s, side)).toBeGreaterThan(0); expect(parley(s, 1, k)).toBeNull(); expect(load(save(s))!.front).toEqual(s.front); march(s); }
  });
  it('not without the silver, nor with a man who has blood on his hands', () => { const s = met('huns'); s.silver = 3; expect(offers(s, s.front!.armies[0]).every((o) => o.bar)).toBe(true); expect(parley(s, 1, 0)).toBeNull(); s.silver = 500; s.front!.armies[0].foe = true; expect(offers(s, s.front!.armies[0])).toEqual([]); });
  it('beating them is remembered, and so is a bargain kept, into the next part', () => { const s = met('hills'); ride(s, 1); won(s, opponents(s), good); expect(armyOf(s, 'field:1')).toBeUndefined(); expect(tie(s, 'hills')).toBe(-1); s.act = 3; muster(s); expect(tie(s, 'hills')).toBe(-1); });
  it('friends come to a great day', () => { for (const k of Object.keys(FRIENDS) as Side[]) { const s = met(k, 3); s.front!.ties = { [k]: 2 }; s.scene = 'qadisiyya'; expect(support(s).some((h) => h.say === FRIENDS[k]!.say)).toBe(true); expect(warOf(s)!.squads.some((q) => q.team === 0 && q.kind === FRIENDS[k]!.kind)).toBe(true); } });
  it('each people comes in its own way', () => { for (const side of SIDES) for (let id = 1; id < 12; id++) { const s = met(side); s.front!.armies[0].id = id * 7; s.scene = 'field:' + id * 7; s.side = s.scene; const w = warOf(s)!; expect(sceneOf(s).text.toString()).not.toMatch(/undefined|%/); for (const q of w.squads) expect(KINDS[q.kind], q.kind).toBeTruthy(); if (side === 'khazar') expect(w.squads.filter((q) => q.team === 1).some((q) => q.kind.startsWith('khazar'))).toBe(true); } });
});
