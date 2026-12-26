import { afterEach, describe, expect, it } from 'vitest';
import { World } from '../src/sim/world';
import { Battle, type BattlePlan } from '../src/sim/battle';
import { idleIntent } from '../src/sim/types';
import { KITS } from '../src/game/kits';
import { orderOf, partOf, taskOf } from '../src/game/aimwords';
import { LADDERS } from '../src/sim/grounds';
import { atWall, stormScene, WAYS } from '../src/game/conquest';
import { fell, invade, newSaga, roam as W, sceneOf, setOut, warOf, won } from '../src/game/saga';

const wear = (k: string) => KITS[k].pieces.map((p) => p.id), open: World[] = []; afterEach(() => { for (const w of open.splice(0)) w.dispose(); });
async function on(place: string, plan: BattlePlan, x: number, z: number) {
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', armour: wear('savar'), team: 0, x, z, yaw: 0 }], 4, place), b = new Battle(w, plan, wear, 1), me = w.fighters[0]; me.auto = false; me.safe = me.tireless = true; open.push(w); const cries: string[] = [];
  const to = (tx: number, tz: number) => { const dx = tx - me.pos.x, dz = tz - me.pos.z, d = Math.hypot(dx, dz), i = idleIntent(Math.atan2(-dx, -dz)); if (d < 0.6) i.yaw = me.heading; i.moveZ = d > 0.6 ? 1 : 0; me.intent = i; };
  return { w, b, me, to, cries, run: (secs: number, each?: () => void) => { for (let i = 0; i < 60 * secs && !b.over; i++) { b.step(1 / 60); cries.push(...b.cries.splice(0).map((c) => c.type)); each?.(); for (let k = 0; k < 4; k++) { b.think(); w.step(); } } } };
}
const FAR = { team: 1 as const, kind: 'roman', n: 3, x: 0, z: -22, order: 'hold' as const, wait: 999 };
describe('getting in', () => {
  it('the ram goes where it is pushed, strikes as often as it must, and is dragged away', async () => {
    const { b, me, to, run, cries } = await on('gate', { goal: { kind: 'ram', path: [[0, -20], [0, -30]], blows: 3 }, then: [{ goal: { kind: 'reach', z: -32 }, say: '' }], squads: [{ ...FAR, x: 40, z: 40 }] }, 2.4, -18);
    run(30, () => { const c = b.aim?.cart; if (c) to(c.x + 2, Math.max(-27.4, c.z)); }); expect(cries.filter((c) => c === 'blow').length).toBe(3); expect(cries).toContain('gate'); expect(b.stage).toBe(1); run(8, () => to(-1.5, -24)); expect(b.ram!.z).toBeGreaterThan(-23); void me;
  }, 60000);
  it('it does not move by itself', async () => { const { b, run } = await on('gate', { goal: { kind: 'ram', path: [[0, 0], [0, -30]], blows: 3 }, squads: [{ ...FAR, x: 40, z: 40 }] }, 30, 40); run(6); expect(b.aim!.cart!.gone).toBe(0); }, 60000);
  it('men come up a ladder one at a time, and nobody can touch them until they are over', async () => {
    const { b, run } = await on('rampart', { squads: [{ team: 0, kind: 'spearman', n: 5, x: 0, z: 12, wide: 3, climb: LADDERS[0] }, FAR] }, 0, 20), up = () => b.squads[0].men.filter((m) => !(m.rise > 0)).length; run(0.3); expect(up()).toBe(0); run(2); expect(up()).toBeGreaterThan(0); expect(up()).toBeLessThan(5); run(5); expect(up()).toBe(5); expect(b.squads[0].men.every((m) => m.lift === 0)).toBe(true);
  }, 60000);
  it('a ladder that is pushed over takes everybody who was on it', async () => {
    const { b, to, run, cries } = await on('rampart', { goal: { kind: 'topple', at: [LADDERS[0]] }, squads: [{ team: 1, kind: 'roman', n: 12, x: 0, z: 13, climb: LADDERS[0], enter: 8 }, FAR] }, 2, 15);
    run(7, () => to(2.2, 13)); expect(cries).toContain('topple'); expect(b.over).toBeGreaterThan(0); expect(b.squads[0].men.every((m) => m.st === 'gone')).toBe(true);
  }, 60000);
  it('whoever goes over the edge does not come back', async () => { const { w, me, run } = await on('rampart', { squads: [FAR] }, -1.6, 6.8); me.safe = false; run(0.5); me.fall(); for (const r of me.rig.main) { r.v.set(-8, 1.5, 0); r.writeVel(); } let how = ''; run(4, () => { for (const e of w.drain()) if (e.type === 'splash') how = e.hard ? 'stones' : 'water'; }); expect(how).toBe('stones'); expect(me.alive).toBe(false); }, 60000);
  it('bowmen on the wall shoot, and are not counted', async () => { const { b, w, run } = await on('gate', { squads: [{ ...FAR, x: 40, z: 40 }, { team: 0, kind: 'spearman', n: 8, x: 0, z: -14 }], perches: [{ team: 1, kind: 'bowman', n: 6, x0: 10, x1: 20, z: -32, y: 9 }] }, 0, -10); let n = 0; run(12, () => { n += w.drain().filter((e) => e.type === 'loose').length; }); expect(n).toBeGreaterThan(2); expect(b.count(1)).toBe(3); }, 60000);
  it('the choice is his, at every wall but one, and both are written down', () => {
    const s = newSaga(5); s.oath = 'king'; s.act = 1; s.stage = 'act'; setOut(s); s.silver = 900; invade(s, 'Dara'); expect(atWall(s.siege)).toBe(true); expect(stormScene(s).place).toBe('rampart'); expect(warOf(s)!.goal.kind).toBe('take'); s.siege!.way = 'ram'; expect(stormScene(s).place).toBe('gate'); const w = warOf(s)!; expect(w.goal.kind).toBe('ram'); expect(orderOf(w.goal)).toMatch(/six|6/); expect(partOf('topple', 1)).toMatch(/One/); expect(Object.keys(WAYS).length).toBe(2); s.siege!.n = 1; expect(atWall(s.siege)).toBe(false); expect(atWall({ city: 'Damascus', n: 0 })).toBe(false); void taskOf;
  });
  it('an army outside can be met on the wall, and it matters how that ends', () => {
    const besieged = () => { const s = newSaga(9, 'none'); W.setOut(s, 603); const r = s.roam!, own = r.towns[r.at!].own; r.hosts.push({ id: 900, kind: 'army', side: own === 'roman' ? 'persia' : 'roman', captain: 'Leontios', n: 30, at: r.at!, to: null, k: 0, goal: r.at!, sat: 3 }); return s; }, rep = (ok: boolean) => ({ won: ok, yielded: false, spared: false, how: 'x', by: 0, wounds: {}, blood: ok ? 0.9 : 0, maimed: null, felled: 4, dead: [], sore: [] }) as unknown as Parameters<typeof won>[2];
    const s = besieged(), at = s.roam!.at!, own = s.roam!.towns[at].own; expect(W.outside(s)?.id).toBe(900); W.defend(s); expect(s.stage).toBe('ready'); expect(sceneOf(s).place).toBe('rampart'); const w = warOf(s)!; expect(w.goal.kind).toBe('topple'); expect(w.then?.[0].goal.kind).toBe('chief'); expect(w.squads.filter((q) => q.chief).length).toBe(1); won(s, [], rep(true)); expect(s.roam!.hosts.some((h) => h.id === 900)).toBe(false); expect(s.roam!.towns[at].own).toBe(own);
    const l = besieged(); W.defend(l); fell(l, [], rep(false)); expect(l.roam!.towns[at].own).not.toBe(own);
  });
});
