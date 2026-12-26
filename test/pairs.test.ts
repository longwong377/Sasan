import { describe, expect, it } from 'vitest';
import type { Fighter } from '../src/sim/fighter';
import { learn, newSaga } from '../src/game/saga';
import { lessonOf, LESSONS, PAIRS, pairsOf, pairWith, SCHOOLS } from '../src/sim/schools';
import { World, HZ } from '../src/sim/world';
import { idleIntent, type Intent, type SimEvent } from '../src/sim/types';

type Act = (t: number, me: Fighter, foe: Fighter) => Partial<Intent>;
interface Setup { weapon: string; theirs?: string; shield?: string; mine?: string; gap?: number; a: Act; b?: Act; secs?: number; mount?: boolean; /** A third man, behind the second. */ more?: number; see?: (a: Fighter, b: Fighter, t: number) => void; /** When it is over. */ last?: (a: Fighter, b: Fighter) => void; ready?: (a: Fighter, b: Fighter) => void }
async function bout(o: Setup, way: string[]) {
  const w = await World.create([{ name: 'A', weapon: o.weapon, shield: o.mine, gifts: { way: Object.fromEntries(way.map((k) => [k, 1])) }, mount: o.mount ? { coat: 1, bard: false } : undefined }, { name: 'B', weapon: o.theirs ?? 'spathion', shield: o.shield }, ...(o.more ? [{ name: 'C', weapon: 'mace', team: 1, x: 0, z: o.more }] : [])], o.gap ?? 1.38), [a, b] = w.fighters, ev: (SimEvent & { t: number })[] = []; let low = 1, far = 0; o.ready?.(a, b);
  for (let n = 0; n < HZ * (o.secs ?? 2.6); n++) { const t = n / HZ; a.intent = Object.assign(idleIntent(0), o.a(t, a, b)); b.intent = Object.assign(idleIntent(Math.PI), o.b?.(t, b, a)); w.step(); low = Math.min(low, b.balance); far = Math.max(far, Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)); o.see?.(a, b, t); for (const e of w.drain()) ev.push({ ...e, t }); }
  o.last?.(a, b); const r = { low, far, fell: ev.some((e) => e.type === 'fall' && e.who === 1), others: ev.filter((e) => e.type === 'fall' && e.who === 2).length, boards: b.shield?.boards ?? 0, gave: ev.flatMap((e) => (e.type === 'boon' ? [e.id] : [])), swings: ev.flatMap((e) => (e.type === 'swing' && e.who === 0 ? [e.t] : [])), clash: ev.flatMap((e) => (e.type === 'clash' && e.result !== 'touch' ? [e.result] : [])), kicks: ev.flatMap((e) => (e.type === 'kick' && e.who === 0 ? [e.t] : [])) }; w.dispose(); return r;
}
/** The same thing done by a man who has had both lessons, and by two who have had one each. */
async function three(id: string, o: Setup) { const [x, y] = PAIRS.find((p) => p.id === id)!.of, both = await bout(o, [x, y]), one = [await bout(o, [x]), await bout(o, [y])]; expect(both.gave, id).toContain(id); for (const q of one) expect(q.gave, id).not.toContain(id); return { both, one }; }
const cut = (from: number, to: number, dirX = -1, dirY = 0): Act => (t) => ({ attack: t > from && t < to, dirX, dirY }), guard = (from: number, gy = 0): Act => (t) => (t > from ? { guard: true, guardX: 0, guardY: gy } : {});

describe('lessons that go together', () => {
  it('each is made of two that exist, and every school has one', () => {
    expect(PAIRS.length).toBeGreaterThanOrEqual(9); expect(new Set(PAIRS.map((p) => p.id)).size).toBe(PAIRS.length); expect(new Set([...PAIRS, ...LESSONS].map((p) => p.name)).size).toBe(PAIRS.length + LESSONS.length);
    for (const p of PAIRS) { expect(p.of[0]).not.toBe(p.of[1]); for (const k of p.of) expect(lessonOf(k), k).toBeTruthy(); expect(p.way).toMatch(/\.$/); } for (const k of Object.keys(SCHOOLS)) expect(PAIRS.some((p) => p.of.some((q) => lessonOf(q)!.school === k)), k).toBe(true);
  });
  it('and the book says so before you choose', () => {
    expect(pairWith(['mace_on'], 'mace_again').map((p) => p.id)).toEqual(['mace_on+mace_again']); expect(pairWith([], 'mace_again')).toEqual([]); expect(pairWith(['mace_on', 'mace_again'], 'mace_again')).toEqual([]); expect(pairsOf(['mace_on', 'mace_again', 'axe_sky'])).toHaveLength(1);
    const s = newSaga(3); s.teach = ['hand_door']; s.lessons = ['hand_brow']; learn(s, 'hand_door'); expect(pairsOf(s.lessons).map((p) => p.name)).toEqual(['He was just leaving']);
  });
  it('a lesson of another weapon makes no pair', async () => { const r = await bout({ weapon: 'sasanian-sword', a: (t) => ({ attack: (t > 0.2 && t < 0.3) || (t > 0.9 && t < 1.2), dirX: -1, dirY: 0 }), gap: 3 }, ['mace_on', 'mace_again']); expect(r.gave).toHaveLength(0); });

  it('sword: the answer waits while he steps aside', async () => {
    let from = 0; const steps: number[] = []; let t0 = 1;
    const o: Setup = { weapon: 'sasanian-sword', secs: 3, b: cut(0.2, 0.35), a: (t, me) => { if (t < 0.02) from = 0; if (me.riposteT > 0 && !from) from = t; return !from ? { guard: true, guardX: 0, guardY: 0 } : t < from + 0.05 ? { dodge: true, moveX: 1 } : t > from + 0.85 && t < from + 0.95 ? { attack: true, dirX: -1, dirY: 0 } : {}; }, see: (a, b, t) => { if (from && t > from + 0.6 && steps.length < t0) steps.push(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)); }, last: () => void t0++ };
    const { both, one } = await three('sword_slide+sword_slip', o); for (const q of one) expect(both.swings[0]).toBeLessThan(q.swings[0] - 0.08); expect(steps).toHaveLength(3); expect(steps[0]).toBeLessThan(Math.min(steps[1], steps[2]) - 0.3);
  });
  it('sword: he comes back, and no guard holds it', async () => {
    const { both, one } = await three('sword_leave+sword_third', { weapon: 'sasanian-sword', gap: 1.05, secs: 3, ready: (_a, b) => void (b.safe = true), a: (t, me, foe) => (t < 0.8 ? { attack: t > 0.1 && t < 0.12, dirX: -1, dirY: 0, moveZ: t < 0.12 ? -0.4 : 0 } : { yaw: Math.atan2(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z), attack: t > 1.9 && t < 1.92, dirX: -1, dirY: 0, moveZ: Math.hypot(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z) > 1.3 ? 1 : 0 }), b: (t, me, foe) => ({ yaw: Math.atan2(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z), guard: t > 1.5, guardX: -0.6, guardY: 0 }) }); expect(both.clash).toContain('weak'); for (const q of one) expect(q.clash).not.toContain('weak');
  });
  it('mace: a miss is half of the next blow', async () => {
    let c: number[] = []; const o: Setup = { weapon: 'mace', gap: 4, a: (t, me) => ({ attack: (t > 0.1 && t < 0.2) || (t > 1 && t < 1.05) || (t > 1.05 && me.phase === 'ready' && me.swingId < 2), dirX: -1, dirY: 0 }), see: (a) => { if (a.phase === 'release' && a.swingId === 2) c.push(a.charge); } };
    const { both, one } = await three('mace_on+mace_again', o), n = c.filter((v) => v > 0.8).length; expect(n).toBeGreaterThan(5); expect(n).toBeLessThan(c.length * 0.6); for (const q of one) expect(both.swings[1]).toBeLessThan(q.swings[1] - 0.06); c = [];
  });
  it('mace: the second knock splits the boards', async () => {
    const { both, one } = await three('mace_bell+mace_boards', { weapon: 'mace', shield: 'shield', secs: 2.4, a: (t, me) => ({ attack: t > 0.3 && (me.phase === 'ready' || (me.phase === 'windup' && me.phaseT < me.windupTime * 0.9)), dirX: 1, dirY: -0.2 }), b: guard(0) }); for (const q of one) expect(both.boards).toBeLessThan(q.boards - 40);
  });
  it('axe: pulled by the hook, and pushed before the axe is back', async () => {
    const { both, one } = await three('axe_beard+axe_haft', { weapon: 'axe', shield: 'shield', gap: 1.3, a: (t, me) => ({ attack: t > 0.2 && t < 0.35, dirX: 0.8, dirY: 0.5, shove: t > 0.5 && me.phase === 'recover', moveZ: 0.3 }), b: guard(0) }); expect(both.fell).toBe(true); expect(both.kicks).toHaveLength(1); for (const q of one) { expect(q.fell).toBe(false); expect(q.kicks).toHaveLength(0); }
  });
  it('axe: a leap out of a run goes further', async () => {
    const end: number[] = [], { both } = await three('axe_run+axe_sky', { weapon: 'axe', gap: 9, secs: 1.7, a: (t) => ({ moveZ: 1, run: true, jump: t > 0.8 && t < 0.84 }), last: (a) => end.push(a.pos.z) }); void both; expect(end).toHaveLength(3); expect(end[0]).toBeLessThan(Math.min(end[1], end[2]) - 0.5);
  });
  it('spear: he pushes off, and the next thrust brings him back', async () => {
    const out: number[] = []; let d = 0; const { both, one } = await three('spear_keep+spear_road', { weapon: 'spear', shield: 'shield', gap: 1.5, secs: 2.4, a: (t) => ({ thrust: (t > 0.2 && t < 0.35) || (t > 1.2 && t < 1.3), moveZ: t > 0.1 && t < 0.4 ? -0.4 : 0 }), b: guard(0), see: (a, _b, t) => { if (t < 0.01) d = 0; if (a.swingId === 2 && a.phase === 'release') d = Math.max(d, Math.hypot(a.rig.parts.pelvis.v.x, a.rig.parts.pelvis.v.z)); }, last: () => out.push(d) });
    for (const q of one) expect(both.far).toBeGreaterThan(q.far + 0.25); expect(out[0]).toBeGreaterThan(Math.max(out[1], out[2]) + 0.6);
  });
  it('spear: he looks up, and the shaft is at his shins', async () => {
    const { both, one } = await three('spear_eyes+spear_reap', { weapon: 'spear', gap: 1.7, b: guard(0), a: (t) => (t < 0.35 ? { attack: t > 0.2, dirX: -1, dirY: 0 } : t < 0.36 ? { feint: true } : { attack: t < 0.45, dirX: 1, dirY: 0.1, pitch: -0.6 }) }); for (const q of one) expect(both.swings[0]).toBeLessThan(q.swings[0] - 0.1);
  });
  it('hands: and the man behind him goes too', async () => {
    const last: number[] = [], hold = { weapon: 'sasanian-sword', gap: 0.95, secs: 2, a: (t: number) => ({ grab: t > 0.2 && t < 0.24, attack: t > 0.7 && t < 0.74, shove: t > 1.25 && t < 1.3 }), last: (_a: Fighter, b: Fighter) => void last.push(b.pos.z) }, _ = await three('hand_brow+hand_door', hold), crowd = [...last], two = await three('hand_brow+hand_door', { ...hold, more: -1.9 });
    expect(crowd[0]).toBeLessThan(Math.min(crowd[1], crowd[2]) - 0.3); expect(two.both.others).toBe(1); for (const q of two.one) expect(q.others).toBe(0); void _;
  });
  it('hands: helped along in the middle of his own blow', async () => {
    const { both, one } = await three('hand_step+hand_back', { weapon: 'sasanian-sword', gap: 1.0, secs: 1.6, a: (t, me, foe) => ({ yaw: Math.atan2(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z), dodge: t > 0.3 && t < 0.34, moveX: t < 0.4 ? 1 : 0, shove: t > 0.55 && t < 0.6 }), b: cut(0.2, 1.4) }); expect(both.fell).toBe(true); for (const q of one) expect(q.fell).toBe(false);
  });
  const rides = (a: Act, b?: Act): Setup => ({ weapon: 'sasanian-sword', mine: 'shield', mount: true, gap: 1.9, secs: 1.4, a, b });
  it('saddle: a stopped blow, and then the horse', async () => { const o = rides(() => ({ guard: true, guardX: 0, guardY: 0, reins: { go: 0.4, turn: 0 } }), (t) => ({ attack: t > 0.05 && t < 0.15, dirX: -0.3, dirY: -1, pitch: 0.2 })), { both, one } = await three('saddle_rest+saddle_answer', o); for (const q of one) expect(both.low).toBeLessThan(q.low - 0.2); });
  it('saddle: the lance goes home and the horse goes on', async () => {
    const speed: number[] = []; let hit = 0; const { both } = await three('saddle_lance+saddle_round', { weapon: 'lance', mount: true, gap: 16, secs: 4.5, a: (t, me, foe) => { const c = foe.rig.parts.chest.p, s = me.rig.parts.chest.p, x = c.x - s.x, z = c.z - s.z; return { yaw: Math.atan2(-x, -z) + 0.05, pitch: Math.atan2(c.y - s.y, Math.hypot(x, z)), attack: t > 0.3, reins: { go: 0.9, turn: 0 } }; }, see: (a, b, t) => { if (t < 0.01) hit = 0; if (!hit && b.lastBy === 0) hit = t; if (hit && t > hit + 0.1 && hit > 0) { speed.push(a.mount!.speed); hit = -1; } } }); void both; expect(speed).toHaveLength(3); expect(speed[0]).toBeGreaterThan(Math.max(speed[1], speed[2]) + 0.5);
  });
});
