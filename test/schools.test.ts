import { describe, expect, it } from 'vitest';
import { PLOTS, VALLEY } from '../src/game/estate';
import { go, learn, LESSON_PRICE, newSaga, onOffer, opponents, open, save, load, setOut, study, won, type Saga } from '../src/game/saga';
import { LESSONS, SCHOOLS } from '../src/sim/schools';
import { World, HZ } from '../src/sim/world';
import { idleIntent, type Intent, type SimEvent } from '../src/sim/types';

type Act = (t: number) => Partial<Intent>;
/** Two men, and what each of them does when. */
async function bout(o: { weapon?: string; theirs?: string; way?: string[]; gap?: number; a: Act; b?: Act; secs?: number}) {
  const w = await World.create([{ name: 'A', weapon: o.weapon ?? 'sasanian-sword', gifts: { way: Object.fromEntries((o.way ?? []).map((k) => [k, 1])) } }, { name: 'B', weapon: o.theirs ?? 'spathion' }], o.gap ?? 1.38), [a, b] = w.fighters, ev: (SimEvent & { t: number })[] = []; let low = 1, breath = 1;
  for (let n = 0; n < HZ * (o.secs ?? 2.6); n++) { const t = n / HZ; a.intent = Object.assign(idleIntent(0), o.a(t)); b.intent = Object.assign(idleIntent(Math.PI), o.b?.(t)); w.step(); low = Math.min(low, b.balance); breath = Math.min(breath, b.stamina); for (const e of w.drain()) ev.push({ ...e, t }); }
  const r = { low, fell: ev.some((e) => e.type === 'fall' && e.who === 1), breath, mine: a.stamina, armed: !!b.weapon, gave: ev.flatMap((e) => (e.type === 'boon' ? [e.id] : [])), swings: ev.flatMap((e) => (e.type === 'swing' && e.who === 0 ? [e.t] : [])), clash: ev.flatMap((e) => (e.type === 'clash' ? [e.result] : [])), hits: ev.filter((e) => e.type === 'hit' && e.attacker === 0).length }; w.dispose(); return r;
}
const cut = (from: number, to: number, dirX = -1, dirY = 0) => (t: number): Partial<Intent> => (t > from && t < to ? { attack: true, dirX, dirY } : { dirX, dirY });
const guard = (from: number): Act => (t) => (t > from ? { guard: true, guardX: 0, guardY: 0 } : {});

describe('six schools', () => {
  it('eight lessons each, all of them different, all of them explained', () => {
    for (const k of Object.keys(SCHOOLS)) expect(LESSONS.filter((l) => l.school === k)).toHaveLength(8); expect(new Set(LESSONS.map((l) => l.id)).size).toBe(48); expect(new Set(LESSONS.map((l) => l.name)).size).toBe(48);
    for (const l of LESSONS) { expect(l.how.length).toBeGreaterThan(4); expect(l.gives).toMatch(/\.$/); const { id, school, name, how, gives, at, cut: c, when, foe, ...does } = l; void [id, school, name, how, gives, at, c, when, foe]; expect(Object.keys(does).length, l.id).toBeGreaterThan(0); }
  });
  it('a feint makes the real one quick', async () => {
    const a: Act = (t) => (t < 0.2 ? {} : t < 0.35 ? { attack: true, dirX: -1, dirY: 0 } : t < 0.38 ? { feint: true, attack: true } : t < 0.5 ? { attack: true, dirX: 1, dirY: 0 } : { dirX: 1, dirY: 0 }); const plain = await bout({ a }), sly = await bout({ a, way: ['sword_lie'] });
    expect(sly.gave).toContain('sword_lie'); expect(sly.swings[0]).toBeLessThan(plain.swings[0] - 0.05);
  });
  it('a mace on a guard costs him breath, and one drawn right back swings it open', async () => {
    const o = { weapon: 'mace', a: cut(0.2, 0.35), b: guard(0.3) }, plain = await bout(o), bell = await bout({ ...o, way: ['mace_bell'] }); expect(plain.clash.some((c) => c === 'parry' || c === 'perfect')).toBe(true); expect(bell.gave).toContain('mace_bell'); expect(bell.breath).toBeLessThan(plain.breath - 0.1);
  });
  it('off the roof: a guard that held, and his balance gone', async () => { const o = { weapon: 'mace', a: cut(0.2, 0.35, 0, -1), b: ((t) => (t > 0.3 ? { guard: true, guardX: 0, guardY: 1 } : {})) as Act }, plain = await bout(o), roof = await bout({ ...o, way: ['mace_roof'] }); expect(roof.gave).toContain('mace_roof'); expect(roof.low).toBeLessThan(plain.low - 0.3); });
  it('a kick in the middle of his blow takes his feet away', async () => { const o = { gap: 1.1, a: (t: number) => ({ kick: t > 0.2 && t < 0.24 }), b: cut(0.2, 1.5) }, plain = await bout(o), heel = await bout({ ...o, way: ['hand_heel'] }); expect(heel.gave).toContain('hand_heel'); expect(plain.fell).toBe(false); expect(heel.fell).toBe(true); });
  it('seizing the wrist takes the weapon', async () => { const o = { gap: 0.95, a: (t: number) => ({ grab: t > 0.2 && t < 0.24 }), b: cut(0.15, 1.5) }, plain = await bout({ ...o, secs: 0.8 }), took = await bout({ ...o, secs: 0.8, way: ['hand_arm'] }); expect(plain.armed).toBe(true); expect(took.gave).toContain('hand_arm'); expect(took.armed).toBe(false); });
  it('a lesson of one school is no use with another man’s weapon', async () => { const r = await bout({ weapon: 'sasanian-sword', a: cut(0.2, 0.35), b: guard(0.3), way: ['mace_bell', 'mace_cart'] }); expect(r.gave).toHaveLength(0); });
});
describe('learning', () => {
  const good = { won: true, yielded: false, spared: false, how: 'x', by: 0, wounds: {}, blood: 1, maimed: null, felled: 1, dead: [], sore: [] };
  const duel = (seed: number, spared: boolean): Saga => { const s = newSaga(seed); s.oath = 'king'; setOut(s); go(s, open(s)[0]); s.scene = 'gate'; s.stage = 'ready'; won(s, opponents(s), { ...good, yielded: spared, spared }); return s; };
  it('a man who is spared shows you more than a dead one', () => {
    const live = duel(4, true), dead = duel(4, false); expect(live.teach).toHaveLength(3); expect(dead.teach).toHaveLength(1); learn(live, 'nothing'); expect(live.lessons).toHaveLength(0); const id = live.teach[1]; learn(live, id); expect(live.lessons).toEqual([id]); expect(live.teach).toHaveLength(0); expect(load(save(live))!.lessons).toEqual([id]);
  });
  it('an old master at home teaches for silver, and masters on the road know their trade', () => {
    const s = newSaga(4); s.oath = 'king'; setOut(s); s.stage = 'home'; s.silver = 200; expect(onOffer(s)).toHaveLength(0); s.land = VALLEY.flatMap((f) => f.plots.map((p) => p.id)); expect(PLOTS).toBe(30); const o = onOffer(s); expect(o).toHaveLength(3); study(s, o[0]); expect(s.lessons).toEqual([o[0]]); expect(s.silver).toBe(200 - LESSON_PRICE); expect(onOffer(s)).not.toContain(o[0]);
    s.act = 3; s.scene = 'gatesinger'; s.stage = 'ready'; const f = opponents(s)[0], n = Object.keys(f.gifts?.way ?? {}).filter((k) => LESSONS.some((l) => l.id === k)).length; if (f.bot === 'master') expect(n).toBeGreaterThanOrEqual(3);
  });
});
