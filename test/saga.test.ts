import { AWAY } from '../src/game/away';
import { stay } from '../src/game/saga';
import { describe, expect, it } from 'vitest';
import { answer, arms, build, buy, can, choose, close, company, sceneById, said, evening, draw, dream, fell, FIRST_HARNESS, gifts, go, hold, HOUSES, KIT_PIECES, LAST, barred, leave, load, newSaga, onward, open, opponents, read, rest, rise, save, sceneOf, SCOUT, setOut, take, warOf, won, WORKS, type Report, type Saga } from '../src/game/saga';
import { ACTS, LOST, SCENES, tale, TALES, word } from '../src/game/scenes';
import { NEED, realm, TURNED } from '../src/game/turn';
import { FALLEN, INSTEAD, LASTWAR, sweep } from '../src/game/held';
import { CAST, fateOf, THREADS, verse } from '../src/game/cast';
import { ALLIES, FOES } from '../src/game/people';
import { BOONS } from '../src/game/legends';
import { heroKit, KITS } from '../src/game/kits';
import { ARMOUR } from '../src/sim/armor';
import { KINDS } from '../src/sim/ranks';
import { WEAPONS } from '../src/sim/weapons';
import { GROUNDS } from '../src/sim/grounds';
import { walk } from '../tools/walk';
import { makeRng } from '../src/sim/rng';

const good: Report = { won: true, yielded: false, spared: false, how: 'x', by: 0, wounds: { chest: 0.3 }, blood: 0.8, maimed: null, felled: 2, dead: [], sore: [] };
/** Plays a whole campaign by the rules alone. `luck` is the chance of winning each fight. */
function play(seed: number, house: string, luck: number, stop?: (s: Saga) => boolean, doomed = false) {
  let s = newSaga(seed, house); const g = makeRng(seed + 99), any = <T>(a: T[]) => a[Math.floor(g() * a.length)]; const trail: string[] = [];
  for (let k = 0; k < 600; k++) {
    trail.push(s.stage); if (s.stage === 'crowned' || s.stage === 'ended' || stop?.(s)) break; const was = save(s);
    if (s.stage === 'act') setOut(s); else if (s.stage === 'close') { expect(word(sceneById(s.boss!).closing, s).length).toBeGreaterThan(40); expect(verse(s, s.act).every((l) => l.length > 5)).toBe(true); close(s); } else if (s.stage === 'map') { const o = open(s); expect(o.length).toBeGreaterThan(0); for (const i of o) SCOUT(s.map.nodes[i], s); go(s, any(o)); }
    else if (s.stage === 'tale') { const t = tale(s.scene!), ok = t.picks.map((_, i) => i).filter((i) => can(s, t.picks[i])); expect(ok.length).toBeGreaterThan(0); answer(s, any(ok)); }
    else if (s.stage === 'told') read(s);
    else if (s.stage === 'ready') { const foes = opponents(s), w = warOf(s); said(s, 'before'); evening(s); const yes = g() < luck, q = sceneOf(s); expect(foes.length > 0 || !!w).toBe(true); expect(GROUNDS[q.place]).toBeTruthy(); const rep: Report = { ...good, won: yes, yielded: g() < 0.4, spared: g() < 0.6, maimed: yes && g() < 0.05 ? 'his right hand' : null, dead: company(s).filter(() => g() < 0.2).map((f) => f.id), left: w?.own.map((o) => Math.floor(w.squads[o.i].n * g())) }; if (yes) won(s, foes, rep); else fell(s, foes, rep); }
    else if (s.stage === 'spoils') take(s, any(s.goods).id); else if (s.stage === 'dream') dream(s, any(s.dreams));
    else if (s.stage === 'market') { for (const q of [...s.goods]) if (g() < 0.5) buy(s, q.id); leave(s); } else if (s.stage === 'home') { rest(s); for (const w of Object.keys(WORKS)) build(s, w); leave(s); }
    else if (s.stage === 'heir') rise(s, s.dreams.slice(0, 1)); else if (s.stage === 'choice') { const o = LAST.filter((i) => !barred(s, i)); expect(o).toContain(s.act === 4 ? 'end_crown' : 'end_stand'); choose(s, any(o)); }
    expect(save(s)).not.toBe(was); expect(s.silver).toBeGreaterThanOrEqual(0); for (const n of Object.values(s.men)) expect(n).toBeGreaterThan(0); expect(s.friends.length).toBeLessThan(5); s = load(save(s))!; expect(s).toBeTruthy(); if (doomed) s.flags = s.flags.filter((f) => !f.startsWith('won:'));
  }
  return { s, trail };
}
describe('the people in it', () => {
  it('come back in every part, and every life has an ending', () => {
    let met = 0, runs = 0; for (let k = 0; k < 60; k++) { const { s } = play(k, 'burzen', 1); if (s.stage !== 'crowned') continue; runs++; met += s.seen.filter((q) => THREADS.some((t) => t.id === q)).length; for (const c of CAST) expect(fateOf(s, c.id).length).toBeGreaterThan(40); expect(new Set(s.seen.filter((q) => THREADS.some((t) => t.id === q))).size).toBe(s.seen.filter((q) => THREADS.some((t) => t.id === q)).length); }
    expect(met / runs).toBeGreaterThan(8);
    for (const oath of ['king', 'rebel'] as const) for (const t of THREADS) { const s = newSaga(5); s.oath = oath; s.act = t.part; expect(word(t.text, s).length).toBeGreaterThan(80); for (const p of t.picks) { expect(word(p.say, s).length).toBeGreaterThan(2); expect(word(p.then, s).length).toBeGreaterThan(10); } }
  });
  it('do not forgive everything', () => { const s = newSaga(3); s.oath = 'king'; s.stage = 'tale'; s.scene = 'deserters'; s.friends = [{ id: 'sergios', foe: 'roman', name: 'Sergios', line: '', sore: 0, hard: 2 }]; draw(s); s.map.at = 0; answer(s, 2); expect(s.friends).toHaveLength(0); expect(s.told).toContain('saint'); });
});
describe('the long game', () => {
  it('always reaches an end, whatever is chosen, for a winner', () => { const ends = new Set<string>(); let fights = 0; for (let k = 0; k < 120; k++) { const { s } = play(k, HOUSES[k % 3].id, 1); expect(s.stage === 'crowned' || s.stage === 'ended').toBe(true); if (s.end) ends.add(s.end); fights += s.fights; } expect([...ends].sort()).toEqual(['crown', 'throne']); expect(fights / 120).toBeGreaterThan(12); expect(fights / 120).toBeLessThan(30); });
  it('the empire stands for a house that wins its great days, and falls for one that does not, in every way it can', () => {
    const ends: Record<string, number> = {}; for (let k = 0; k < 400; k++) { const { s } = play(k, HOUSES[k % 3].id, 0.82); if (s.end) ends[s.end] = (ends[s.end] ?? 0) + 1; if (s.stage === 'crowned') { expect(['crown', 'throne'].includes(s.end!)).toBe(s.flags.includes('tide')); if (s.flags.includes('tide')) expect(realm(s) >= NEED || sweep(s)).toBe(true); } }
    const lost = new Set<string>(); for (let k = 0; k < 120; k++) { const { s } = play(k, HOUSES[k % 3].id, 1, undefined, true); if (s.end) lost.add(s.end); } expect([...lost].sort()).toEqual(['east', 'gate', 'hills', 'sell', 'stand', 'terms', 'wall']); const saved = ends.crown + ends.throne, all = Object.values(ends).reduce((a, b) => a + b, 0); expect(saved / all).toBeGreaterThan(0.1); expect(saved / all).toBeLessThan(0.9);
  }, 60000);
  it('it can turn on the last great day, wherever that is fought, and the last battle may be tried again by an heir', () => {
    for (const id of Object.keys(TURNED)) { const s = newSaga(9); s.oath = 'king'; s.act = 3; s.flags = ['won:a', 'won:b', 'won:c', 'won:d', 'won:e', 'won:f', 'won:g']; draw(s); const n = s.map.nodes.find((q) => ACTS[3].fixed![q.row]?.includes('nihavand'))!; n.ref = id; s.map.at = n.id; s.map.path = [n.id]; s.scene = id; s.stage = 'ready'; won(s, opponents(s), good); expect(s.told).toContain(TURNED[id][0].slice(0, 30)); take(s, 'r'); if ((s.stage as string) === 'dream') dream(s, s.dreams[0]); expect(s.stage, id).toBe('close'); expect(word(sceneById(s.boss!).closing, s)).toBe(TURNED[id][1]); close(s); expect(s.act).toBe(4); setOut(s); expect(s.map.nodes.some((q) => q.ref === 'wells')).toBe(true); expect(s.men.guard).toBe(5); }
    const { s } = play(2, 'burzen', 1, (q) => q.stage === 'choice'); choose(s, 'end_crown'); s.heirs = 1; fell(s, [], { ...good, won: false, byKind: 'arab' }); rise(s, []); expect(s.stage).toBe('choice'); choose(s, 'end_crown'); won(s, [], good); expect(s.end).toBe('crown');
  });
  it('winning a great day sends the last war another way, and never past anything', () => {
    for (const first of LASTWAR[0]) { const s = newSaga(5); s.oath = 'king'; s.act = 3; draw(s); const n = s.map.nodes.find((q) => LASTWAR[0].includes(q.ref))!; n.ref = first; s.map.at = n.id; s.map.path = [n.id]; s.scene = first; s.stage = 'ready'; won(s, opponents(s), good); const ahead = s.map.nodes.filter((q) => q.row > n.row); expect(ahead.some((q) => INSTEAD[1].includes(q.ref)), first).toBe(true); expect(ahead.filter((q) => FALLEN.has(q.ref))).toEqual([]);
      const m = ahead.find((q) => INSTEAD[1].includes(q.ref))!; s.map.at = m.id; s.map.path = [n.id, m.id]; s.scene = m.ref; s.stage = 'ready'; expect(warOf(s)!.squads.length).toBeGreaterThan(4); won(s, opponents(s), good); const last = s.map.nodes.find((q) => INSTEAD[2].includes(q.ref))!; expect(last).toBeTruthy(); expect(s.flags).not.toContain('tide'); s.map.at = last.id; s.scene = last.ref; s.stage = 'ready'; won(s, opponents(s), good); expect(s.flags).toContain('tide'); }
  });
  it('and for someone who loses a good deal', () => { let won = 0; for (let k = 0; k < 120; k++) { const { s } = play(k, 'burzen', 0.8); expect(s.stage === 'crowned' || s.stage === 'ended').toBe(true); if (s.stage === 'crowned') won++; else expect(s.gone.length).toBeGreaterThan(0); } expect(won).toBeGreaterThan(5); expect(won).toBeLessThan(115); });
  it('every place on the map can be reached, and paths do not cross', () => {
    for (let seed = 0; seed < 80; seed++) for (let act = 0; act < ACTS.length; act++) { const s = newSaga(seed); s.oath = seed % 2 ? 'king' : 'rebel'; s.act = act; draw(s); const N = s.map.nodes; for (const n of N) { if (n.row < ACTS[act].rows.length) expect(n.to.length).toBeGreaterThan(0); if (n.row) expect(N.some((m) => m.to.includes(n.id))).toBe(true); }
      for (const a of N) for (const b of N) if (a.row === b.row && a.id < b.id) expect(Math.max(...a.to, -1)).toBeLessThanOrEqual(Math.min(...b.to, 99)); }
  });
  it('a killer waits on the road with the sword he took, and beating him brings it home', () => {
    const { s } = play(4, 'burzen', 1, (q) => q.stage === 'ready' && !!sceneOf(q).men && sceneOf(q).row !== 'boss'); s.hero.weapon = 'mace'; s.hero.boons.rostam = 2; const dead = s.hero.name; fell(s, opponents(s), { ...good, won: false }); expect(s.stage).toBe('heir'); expect(s.rivals[0].weapon).toBe('mace'); rise(s, ['rostam'], 'axe'); expect(s.hero.name).not.toBe(dead); expect(s.hero.boons).toEqual({ rostam: 1 }); expect(s.stage).toBe('map');
    const n = s.map.nodes.find((q) => q.ref === 'rival')!; expect(open(s)).toContain(n.id); go(s, n.id); expect(opponents(s)[0].weapon).toBe('mace'); won(s, opponents(s), good); expect(s.hero.weapon).toBe('mace'); expect(s.hero.heirloom).toBe(dead);
  });
  it('ends when nobody is left', () => { const { s } = play(1, 'burzen', 0); expect(s.stage).toBe('ended'); expect(s.gone.length).toBeGreaterThanOrEqual(3); });
  it('only names things that exist', () => {
    for (const f of Object.values(FOES)) { expect(KITS[f.kit]).toBeTruthy(); for (const w of [f.weapon, ...(f.spare ?? []), ...(f.shield ? [f.shield] : [])]) expect(WEAPONS[w]).toBeTruthy(); } for (const a of ALLIES) expect(FOES[a.foe]).toBeTruthy();
    for (const [k, ps] of Object.entries(KIT_PIECES)) { const worn = KITS[k].pieces.map((p) => p.id); for (const p of ps) expect(worn).toContain(p); }
    for (const oath of ['king', 'rebel'] as const) for (const q of SCENES) { const s = newSaga(3); s.oath = oath; s.men = { spearman: 6, savar: 3, bowman: 5 }; s.scene = q.id; for (const m of q.men ?? []) expect(FOES[m], m).toBeTruthy(); const w = warOf(s); if (w) { const G = GROUNDS[q.place]; for (const p of w.squads) { expect(KINDS[p.kind], p.kind).toBeTruthy(); expect(Math.abs(p.x)).toBeLessThan(G.x); expect(Math.abs(p.z)).toBeLessThan(G.z); if (p.chief?.kit) expect(KITS[p.chief.kit]).toBeTruthy(); } expect(w.squads.reduce((a, p) => a + p.n, 0)).toBeLessThan(140); } }
    for (const t of [...TALES, ...THREADS]) for (const p of t.picks) for (const d of [p.get, p.bad]) { if (d?.boon) expect(BOONS.some((b) => b.id === d.boon)).toBe(true); if (d?.weapon) expect(WEAPONS[d.weapon]).toBeTruthy(); if (d?.friend) expect(ALLIES.some((a) => a.id === d.friend)).toBe(true); if (d?.work) expect(WORKS[d.work]).toBeTruthy(); if (d?.fight) expect(SCENES.some((q) => q.id === d.fight)).toBe(true); if (d?.foe) expect(FOES[d.foe]).toBeTruthy(); for (const m of Object.keys(d?.men ?? {})) expect(KINDS[m]).toBeTruthy(); }
    expect(heroKit(FIRST_HARNESS).pieces.map((p) => p.id)).toContain('quilted'); for (const p of heroKit(Object.keys(ARMOUR)).pieces) expect(p.id).toBeTruthy();
  });
  it('Arash puts a javelin in the hand and the rest at the belt', () => { const s = newSaga(3, 'burzen', 0, undefined, 'mace'); s.hero.boons.arash = 1; expect(arms(s)).toEqual({ weapon: 'spear', spare: ['mace'] }); hold(s, 'nothing'); expect(s.hero.weapon).toBe('mace'); expect(Object.values(gifts(s)).every((v) => typeof v !== 'number' || v >= 0)).toBe(true); });
});
describe('the calendar', () => {
  it('keeps its order, its fixed days and its people, and never deals the same thing twice', () => {
    const days = ACTS.flatMap((a) => (a.hinge ?? []).map((h) => h[0])) as string[], great = ACTS.flatMap((a) => Object.values(a.fixed ?? {}));
    for (let k = 0; k < 90; k++) {
      const doomed = k % 3 !== 1, { s, log } = walk(k + 1, HOUSES[k % 3].id, [], null, doomed), ids = log.map((l) => l.id).filter((i) => i !== 'rival'); expect(s.stage).toBe('crowned');
      expect(ids.filter((i, n) => ids.indexOf(i) !== n)).toEqual([]); for (let i = 1; i < log.length; i++) expect(log[i].year, log[i].id).toBeGreaterThanOrEqual(log[i - 1].year);
      for (const g of doomed ? great.filter((q) => !q.includes('wells') && !q.includes('lords')) : great) expect(ids.filter((i) => (LASTWAR.find((l) => l.includes(g[0])) ?? g).includes(i) || (g.includes('boar') && i === 'boarguard'))).toHaveLength(1); for (const d of days) if (!['shahrak:4', 'kingpasses'].includes(d)) expect(ids.some((i) => i === d || (d.includes(':') && i.startsWith(d))), d).toBe(true);
      for (const [a, b] of [['constantinople', 'nineveh'], ['rostam', 'qadisiyya'], ['qadisiyya', 'madain'], ['madain', 'nihavand']]) if (ids.includes(b)) { expect(ids).toContain(a); expect(ids.indexOf(a)).toBeLessThan(ids.indexOf(b)); }
    }
  }, 30000);
  it('the capital itself is fought for in the first telling, and the bridge below it in the next', () => {
    for (const [old, want] of [[[], 'madain'], [['madain'], 'bahurasir']] as [string[], string][]) {
      const s: Saga = newSaga(9, undefined, 0, undefined, undefined, old); s.oath = 'king'; s.act = 3; draw(s); const n = s.map.nodes.find((q) => ['qadisiyya', 'armath'].includes(q.ref))!; s.map.at = n.id; s.map.path = [n.id]; s.scene = n.ref; s.stage = 'ready';
      fell(s, opponents(s), { ...good, won: false, dead: [], left: undefined }); expect(s.map.nodes.filter((q) => q.row === n.row + 2).map((q) => q.ref)).toEqual([want]);
    }
  });
  it('a great day that is lost is told, is not fought again, and sends the road another way', () => {
    for (const [id, L] of Object.entries(LOST)) {
      const act = ACTS.findIndex((a) => Object.values(a.fixed ?? {}).flat().includes(id)), a = act >= 0 ? act : id.startsWith('blarathon') ? 0 : LASTWAR.flat().includes(id) ? 3 : id.startsWith('n') ? 1 : 2, s: Saga = newSaga(9); s.oath = id === 'blarathonr' ? 'rebel' : 'king'; s.act = a; draw(s); const row = Object.entries(ACTS[a].fixed ?? {}).find(([, v]) => v.includes(id) || LASTWAR.some((l) => l.includes(id) && v.some((q) => l.includes(q))))?.[0], n = s.map.nodes.find((q) => (row !== undefined ? q.row === +row : id === 'boarguard' ? q.row === 3 : q.kind === 'boss'))!;
      n.ref = id; s.map.at = n.id; s.map.path = [n.id]; s.scene = id; s.stage = 'ready'; s.silver = 100; s.men = { spearman: 10 }; const dead = s.hero.name; fell(s, opponents(s), { ...good, won: false, byKind: 'spearman', dead: [], left: undefined }); expect(s.stage).toBe('heir'); rise(s, []); expect(s.hero.name).not.toBe(dead); expect(s.stage, id).toBe('told'); expect(s.told.length).toBeGreaterThan(200); expect(s.flags).toContain('lost:' + id); expect(s.men.spearman).toBeLessThan(10);
      for (const [r, ref] of L.roads ?? []) expect(s.map.nodes.some((q) => q.row === r && [ref].flat().includes(q.ref)), String(ref)).toBe(true); read(s); if (n.kind === 'boss') { expect(s.stage).toBe('close'); expect(word(sceneById(s.boss!).closing, s).length).toBeGreaterThan(40); } else expect(['map', 'tale']).toContain(s.stage);
    }
  });
  it('what a house has been decides how it can end', () => { const s = newSaga(3); s.act = 3; s.flags = ['terms', 'east']; expect(LAST.filter((i) => !barred(s, i))).toEqual(['end_stand', 'end_terms', 'end_east', 'end_gate']); s.dread = 8; expect(LAST.filter((i) => !barred(s, i))).toEqual(['end_stand', 'end_east', 'end_gate', 'end_sell']); s.flags.push('sold'); expect(barred(s, 'end_east')).toBeTruthy(); });
  it('keeps what was sworn', () => { const s = newSaga(3, 'burzen', 0, undefined, undefined, [], null, 'alone'); expect(s.men).toEqual({}); const t = newSaga(3, 'burzen', 0, undefined, undefined, [], null, 'last'); expect(t.heirs).toBe(0); });
  it('a healthy story comes back exactly as it was, and a damaged one can still be played', () => {
    for (let k = 0; k < 12; k++) { const { s } = play(k, HOUSES[k % 3].id, 0.9); expect(JSON.parse(save(load(save(s))!))).toEqual(JSON.parse(save(s))); }
    const base = newSaga(5); base.oath = 'king'; base.stage = 'act'; draw(base); base.stage = 'map';
    for (const key of Object.keys(base)) if (!['v', 'hero', 'act'].includes(key)) for (const junk of [undefined, null, 'x', 7]) { const t = JSON.parse(save(base)); if (junk === undefined) delete t[key]; else t[key] = junk; const s = load(JSON.stringify(t)); if (!s) continue; expect(() => { open(s); save(s); }, `${key}=${junk}`).not.toThrow(); }
    const lost = JSON.parse(save(base)); lost.scene = 'a_scene_that_was_cut'; lost.stage = 'ready'; lost.map.nodes[0].ref = 'gone'; const s = load(JSON.stringify(lost))!; expect(s.stage).toBe('map'); expect(open(s).length).toBeGreaterThan(0);
  });
  it('conversations lead somewhere', () => { for (const t of [...TALES, ...THREADS]) for (const p of t.picks) if (p.on) expect(tale(p.on), p.on).toBeTruthy(); });
  it('tells a later house what the last one did not hear', () => {
    const turns = new Set(['oath', ...ACTS.flatMap((a) => (a.hinge ?? []).map((h) => h[0] as string))]); // the turning points come to every house
    let same = 0, all = 0; /* sixty pairs, for the true share is about one in twenty-five and twenty pairs told only forty tales */ for (let k = 0; k < 60; k++) { let old: string[] = []; for (let h = 0; h < 2; h++) { const ids = [...new Set(walk(500 + k * 3 + h, 'burzen', old).log.map((l) => l.id))].filter((i) => !turns.has(i.replace(/_?[a-z]$/, '')) && !turns.has(i) && TALES.some((t) => t.id === i)); if (h) { all += ids.length; same += ids.filter((i) => old.includes(i)).length; } old = [...old, ...ids]; } } expect(same / all).toBeLessThan(0.1);
  }, 30000);
  it('at the mill, the lord of Merv stands alone if Shahrak has done his part', () => { const s = newSaga(3); s.scene = 'end_stand'; s.stage = 'ready'; expect(sceneOf(s).men).toContain('levy'); s.flags.push('sha:mill'); expect(sceneOf(s).men).toEqual(['mahoe']); });
  it('a day of the last war can be stayed away from: nobody dies, it is lost, and the road goes the other way', () => {
    for (const id of Object.keys(AWAY)) { const s = newSaga(9); s.oath = 'king'; s.act = 3; s.stage = 'act'; setOut(s); s.fame = 40; s.men = { spearman: 9 }; const n = s.map.nodes.find((q) => q.kind === 'battle') ?? s.map.nodes[0]; s.map.at = n.id; s.scene = id; s.stage = 'ready'; const hero = s.hero.name, heirs = s.heirs;
      stay(s); expect(s.stage).toBe('told'); expect(s.told).toBe(AWAY[id]); expect(s.flags).toContain('lost:' + id); expect(s.hero.name).toBe(hero); expect(s.heirs).toBe(heirs); expect(s.men.spearman).toBe(9); expect(s.fame).toBe(26); read(s); expect(s.stage).toBe('map'); }
    const s = newSaga(9); s.act = 3; s.scene = 'uniform'; s.stage = 'ready'; stay(s); expect(s.stage).toBe('ready');
  });
});
void onward;
