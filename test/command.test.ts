import { afterEach, describe, expect, it } from 'vitest';
import { World } from '../src/sim/world';
import { Battle, type BattlePlan } from '../src/sim/battle';
import { KITS } from '../src/game/kits';
import { heldBack, KEEPS, LEADS, newSaga, roam as W, setOut, warOf } from '../src/game/saga';
import { planFor } from '../src/game/campaign';
import { Pad } from '../src/game/pad';

const wear = (k: string) => KITS[k].pieces.map((p) => p.id), open: World[] = []; afterEach(() => { for (const w of open.splice(0)) w.dispose(); });
const FOE = { team: 1 as const, kind: 'roman', n: 6, x: 0, z: -40, order: 'hold' as const, wait: 999 };
async function field(plan: BattlePlan) { const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', armour: wear('savar'), team: 0, x: 0, z: 20, yaw: 0 }], 4, 'plain'), b = new Battle(w, plan, wear, 1); w.fighters[0].safe = true; w.fighters[0].auto = false; open.push(w); return { b, run: (s: number) => { for (let i = 0; i < 60 * s; i++) { b.step(1 / 60); for (let k = 0; k < 4; k++) { b.think(); w.step(); } } } }; }
const SQ = [{ team: 0 as const, kind: 'spearman', n: 12, x: 0, z: 24, yours: true }, { team: 0 as const, kind: 'bowman', n: 6, x: -8, z: 28 }, { team: 0 as const, kind: 'savar', n: 5, x: 16, z: 26 }, FOE];
describe('giving orders', () => {
  it('only his own listen to a small man; the whole line listens to a great one', async () => {
    const a = (await field({ squads: SQ })).b; a.command('hold'); expect(a.squads.map((q) => q.order).slice(0, 3)).toEqual(['hold', 'advance', 'advance']);
    const c = (await field({ squads: SQ, leads: true })).b; expect(c.arms()).toEqual(['foot', 'bows', 'horse']); c.command('charge', 'horse'); expect(c.squads.map((q) => q.order).slice(0, 3)).toEqual(['advance', 'advance', 'charge']);
  }, 60000);
  it('they go and stand where he points', async () => { const { b, run } = await field({ squads: SQ, leads: true }); expect(b.command('there', 'foot', { x: 14, z: 8 })).toBe(true); run(9); const m = b.squads[0].men, x = m.reduce((a, s) => a + s.x, 0) / m.length, z = m.reduce((a, s) => a + s.z, 0) / m.length; expect(Math.hypot(x - 14, z - 8)).toBeLessThan(3.5); }, 60000);
  it('shields are locked by those who have them, and opened by a charge', async () => { const { b, run } = await field({ squads: SQ, leads: true }); expect(b.command('lock')).toBe(true); run(2); expect(b.locked(b.squads[0])).toBe(true); expect(b.squads[1].plan.wall).toBeFalsy(); b.command('charge'); expect(b.locked(b.squads[0])).toBe(false); expect(b.command('lock', 'bows')).toBe(false); }, 60000);
  it('the reserve waits until it is called, and is not counted before', async () => { const { b, run } = await field({ squads: [...SQ, { team: 0, kind: 'savar', n: 6, x: 0, z: 40, call: true }] }); run(3); expect(b.reserve).toBe(true); expect(b.strength(0)).toBe(1); expect(b.count(0)).toBe(23); expect(b.command('reserve')).toBe(true); expect(b.count(0)).toBe(29); expect(b.reserve).toBe(false); expect(b.command('reserve')).toBe(false); }, 60000);
  it('rank decides who listens, and who is kept back', () => {
    const s = newSaga(5); s.oath = 'king'; s.act = 1; s.stage = 'act'; setOut(s); s.scene = 'dara'; s.stage = 'ready'; const at = (r: number) => { s.rank = r; return planFor(s, false).battle!; };
    expect(at(LEADS - 1).leads).toBeUndefined(); expect(at(LEADS).leads).toBe(true); expect(at(LEADS).squads.some((q) => q.call)).toBe(false); expect(at(KEEPS).squads.filter((q) => q.call).length).toBe(1); s.rank = 6; const n = heldBack(s)!.n; s.men.spearman = 60; expect(heldBack(s)!.n).toBeGreaterThan(n); expect(warOf(s)!.own.every((o) => !warOf(s)!.squads[o.i].call)).toBe(true);
  });
  it('a pad can say all of it with the order button held', () => { const p = new Pad(), press = (...n: number[]) => { const l = Array.from({ length: 17 }, (_, i) => ({ pressed: n.includes(i), value: n.includes(i) ? 1 : 0 })); Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [{ connected: true, mapping: 'standard', id: 'x', buttons: l, axes: [0, 0, 0, 0] }] } }); p.poll(); return [...p.fresh]; }; press(8); expect(press(8, 0)).toEqual(['Digit5']); press(8); expect(press(8, 2)).toEqual(['Digit6']); press(8); expect(press(8, 15)).toEqual(['Digit7']); press(8); expect(press(8, 14)).toEqual(['Digit8']); press(); expect(press(0)).toEqual(['Space']); });
});
describe('armies by letter', () => {
  const lord = (rank: number, sworn = false) => { const s = newSaga(11, 'none'); W.setOut(s, 603); s.rank = rank; s.silver = 900; const r = s.roam!; r.towns[r.at!] = { own: 'you', men: 20, by: 'x' }; if (sworn) { r.towns[r.at!].own = 'persia'; r.sworn = true; } r.hosts = []; return s; };
  it('a marzban raises one, in a town of his own, and pays for it', () => { const p = lord(3); expect(W.raiseHost(p)).toBe(false); const s = lord(4), before = W.wages(s); expect(W.raiseHost(s)).toBe(true); expect(s.silver).toBe(900 - W.muster(s).cost); expect(W.wages(s)).toBeGreaterThan(before); expect(W.raiseHost(s)).toBe(false); expect(W.armies(lord(6)).length).toBe(0); });
  it('it goes where it is sent, sits down in front of the place, and takes it for him', () => {
    const s = lord(4), r = s.roam!; W.raiseHost(s); const h = W.armies(s)[0], home = r.at!, to = W.next(home).find((n) => r.towns[n].own !== 'you')!; h.n = 90; r.towns[to].men = 4; expect(W.send(s, h.id, to)).toBe(true); const day = () => { s.stage = 'roam'; r.at = null; r.from = home; r.to = W.next(home)[0]; r.k = 0; r.calm = 1e9; r.meet = null; W.day(s); r.at = home; r.to = null; };
    for (let i = 0; i < 90 && r.towns[to].own !== 'you'; i++) { r.hosts = r.hosts.filter((q) => q.yours); day(); r.towns[to].men = Math.min(r.towns[to].men, 4); } expect(r.towns[to].own).toBe('you'); expect(W.mine(s)).toContain(to); expect(W.armies(s).length).toBe(1);
  });
  it('the King’s armies listen to a general who has sworn, and to nobody else', () => { const mk = (rank: number, sworn: boolean) => { const s = lord(rank, sworn); s.roam!.hosts.push({ id: 700, kind: 'army', side: 'persia', captain: 'Shahran', n: 40, at: s.roam!.at!, to: null, k: 0, goal: null, sat: 0 }); return W.mayLead(s, s.roam!.hosts[0]); }; expect(mk(4, true)).toBe(false); expect(mk(5, true)).toBe(true); expect(mk(5, false)).toBe(false); });
  it('and can be put on a wall', () => { const s = lord(4); W.raiseHost(s); const n = W.armies(s)[0].n, at = s.roam!.at!; W.station_(s, W.armies(s)[0].id); expect(W.armies(s).length).toBe(0); expect(s.roam!.towns[at].men).toBe(20 + n); });
});
