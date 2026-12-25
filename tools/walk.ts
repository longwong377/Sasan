/** Plays whole campaigns by the rules alone and reports what a player would and would not meet. Usage: npx tsx tools/walk.ts [houses] [chance of winning a fight] */
import * as G from '../src/game/saga';
import { ACTS, SCENES, TALES, tale } from '../src/game/scenes';
import { THREADS } from '../src/game/cast';
import { makeRng } from '../src/sim/rng';
import { mayStay } from '../src/game/away';
/** With AWAY=1 he never goes to a day that he may stay away from. */ const AWAY = !!process.env.AWAY;
const N = +(process.argv[2] ?? 300), luck = +(process.argv[3] ?? 1), good = { won: true, yielded: false, spared: false, how: 'x', by: 0, wounds: {}, blood: 0.9, maimed: null, felled: 2, dead: [], sore: [] } as any;
const c: Record<string, number> = {}, met: Record<string, number> = {}, first: Record<string, number> = {}, add = (k: string, n = 1) => { c[k] = (c[k] ?? 0) + n; };
export function walk(seed: number, house: string, old: string[] = [], lore: any = null, doomed = false) {
  let s = G.newSaga(seed, house, 0, undefined as any, undefined as any, old, lore); const g = makeRng(seed + 99), any = <T>(a: T[]) => a[Math.floor(g() * a.length)], log: { id: string; act: number; year: number }[] = [];
  for (let k = 0; k < 900 && s.stage !== 'crowned' && s.stage !== 'ended'; k++) {
    if (s.stage === 'act') G.setOut(s); else if (s.stage === 'close') G.close(s); else if (s.stage === 'map') G.go(s, any(G.open(s)));
    else if (s.stage === 'tale') { log.push({ id: s.scene!, act: s.act, year: G.yearOf(s) }); const t = tale(s.scene!); G.answer(s, any(t.picks.map((_, i) => i).filter((i) => G.can(s, t.picks[i])))); }
    else if (s.stage === 'told') G.read(s);
    else if (s.stage === 'ready' && AWAY && mayStay(s)) G.stay(s);
    else if (s.stage === 'ready') { log.push({ id: s.scene!, act: s.act, year: G.yearOf(s) }); const foes = G.opponents(s), yes = g() < luck, r = { ...good, won: yes, yielded: g() < 0.4, spared: g() < 0.6 }; yes ? G.won(s, foes, r) : G.fell(s, foes, r); }
    else if (s.stage === 'spoils') G.take(s, any(s.goods).id); else if (s.stage === 'dream') G.dream(s, any(s.dreams)); else if (s.stage === 'market' || s.stage === 'home') { if (s.stage === 'home') G.rest(s); G.leave(s); }
    else if (s.stage === 'heir') G.rise(s, s.dreams.slice(0, 1)); else if (s.stage === 'choice' && (G.LAST.forEach((i) => !G.barred(s, i) && add('open ' + i)), true)) G.choose(s, any(G.LAST.filter((i) => !G.barred(s, i)))); if (doomed) s.flags = s.flags.filter((f) => !f.startsWith('won:')); s = G.load(G.save(s))!;
  }
  return { s, log };
}
if (process.argv[1]?.endsWith('walk.ts')) {
  for (let k = 0; k < N; k++) {
    const { s, log } = walk(k + 1, G.HOUSES[k % 3].id); add(s.stage); add('end ' + s.end); add('fights', s.fights); add('stops', log.length); const ids = log.map((l) => l.id).filter((i) => i !== 'rival'); if (luck === 1) add('met twice in one life', ids.length - new Set(ids).size);
    for (const i of new Set(ids)) met[i] = (met[i] ?? 0) + 1; for (let i = 1; i < log.length; i++) if (log[i].year < log[i - 1].year) add('back in time ' + log[i - 1].id + ' > ' + log[i].id);
    const at = (i: string) => ids.indexOf(i); for (const [a, b] of [['qadisiyya', 'madain'], ['madain', 'nihavand'], ['constantinople', 'nineveh'], ['twobridges', 'nineveh'], ['twodoors', 'hazarmard'], ['rostam', 'qadisiyya'], ['boar', 'hazarmard']]) if (at(b) >= 0 && (at(a) < 0 || at(a) > at(b))) add(`${b} without ${a} before it`);
  }
  // Three houses one after another: how much of the third has been seen before?
  let same = 0, all = 0; for (let k = 0; k < N / 5; k++) { let old: string[] = []; for (let h = 0; h < 3; h++) { const { s, log } = walk(1000 + k * 7 + h, G.HOUSES[h].id, old), ids = [...new Set(log.map((l) => l.id))].filter((i) => TALES.some((t) => t.id === i) || THREADS.some((t) => t.id === i)); if (h === 2) { all += ids.length; same += ids.filter((i) => old.includes(i)).length; } old = [...new Set([...old, ...ids, ...((s as any).seen ?? [])])]; } }
  for (const [k, v] of Object.entries(c).sort()) console.log(k.padEnd(52), (v / N).toFixed(2)); console.log('meetings in a third house already met in the first two', (same / all).toFixed(2));
  const fixed = ACTS.flatMap((a) => [...Object.values(a.fixed ?? {}).flat(), ...(a.hinge ?? []).map((h) => h[0])]) as string[]; console.log('\nmust happen:', fixed.map((f) => `${f} ${((f.includes(':') ? Object.entries(met).filter(([k]) => k.startsWith(f)).reduce((a, [, v]) => a + v, 0) : met[f] ?? 0) / N).toFixed(2)}`).join(', '));
  console.log('\nnever met:', [...SCENES, ...TALES, ...THREADS].filter((q) => !met[q.id]).map((q) => q.id).join(', ')); console.log('\nseldom:', Object.entries(met).filter(([, v]) => v / N < 0.06).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(', ')); console.log('\nfights:', SCENES.filter((q) => met[q.id]).map((q) => `${q.id} ${(met[q.id] / N).toFixed(2)}`).join(', '));
}
void first;
