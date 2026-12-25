import { afterEach, describe, expect, it } from 'vitest';
import { World } from '../src/sim/world';
import { Battle, type BattlePlan } from '../src/sim/battle';
import { idleIntent } from '../src/sim/types';
import { KITS } from '../src/game/kits';
import { orderOf, standsFor, taskOf } from '../src/game/aimwords';

const wear = (k: string) => KITS[k].pieces.map((p) => p.id);
/** A field with a hero who goes where he is told and fights nobody. */
async function field(plan: BattlePlan, x = 0, z = 14) {
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', armour: wear('savar'), team: 0, x, z, yaw: 0 }], 4, 'plain'), b = new Battle(w, plan, wear, 1), me = w.fighters[0]; me.auto = false; me.safe = me.tireless = true;
  const to = (tx: number, tz: number) => { const dx = tx - me.pos.x, dz = tz - me.pos.z, d = Math.hypot(dx, dz), i = idleIntent(Math.atan2(-dx, -dz)); if (d < 0.8) i.yaw = me.heading; i.moveZ = d > 0.8 ? 1 : 0; i.run = d > 4; me.intent = i; };
  const run = (secs: number, each?: () => void) => { for (let i = 0; i < 60 * secs && !b.over; i++) { b.step(1 / 60); each?.(); for (let k = 0; k < 4; k++) { b.think(); w.step(); } } };
  open.push(w); return { w, b, me, run, to, go: () => { const a = b.aim?.at; if (a) to(a.x + (b.aim!.cart ? 2.4 : 0), a.z + (b.goal.kind === 'retire' ? 3 : 0)); } };
}
const open: World[] = []; afterEach(() => { for (const w of open.splice(0)) w.dispose(); });
/** Somebody a long way off, so that the day is not already won. */
const FAR = { team: 1 as const, kind: 'roman', n: 4, x: 38, z: -38, order: 'hold' as const, wait: 999 };

describe('what a battle is about', () => {
  it('ground is taken by standing on it, one place after another', async () => {
    const { b, run, go } = await field({ goal: { kind: 'take', at: [[0, 6], [-8, -2]], secs: 4 }, squads: [FAR] }); run(3, go); expect(b.won).toBe(false); run(32, go); expect(b.won).toBe(true); expect(b.aim!.spots.every((s) => s.done)).toBe(true);
  }, 60000);
  it('no standard falls while more of theirs than of yours stand under it', async () => {
    const { b, run } = await field({ goal: { kind: 'take', at: [[0, -10]], secs: 3 }, squads: [{ team: 1, kind: 'roman', n: 14, x: 0, z: -10, order: 'hold', wide: 5 }] }, 0, 20); run(6); expect(b.aim!.spots[0].k).toBe(0);
  }, 60000);
  it('stores burn when a torch is held to them, and there is a fire afterwards', async () => {
    const { b, w, run, go } = await field({ goal: { kind: 'burn', at: [[0, 8], [5, 4]] }, squads: [FAR] }); run(24, go); expect(b.won).toBe(true); expect(w.fires.patches.length).toBe(2);
  }, 60000);
  it('men who are cut loose get up and fight; until then they are not there', async () => {
    const { b, run, go } = await field({ goal: { kind: 'free', at: [[0, 8]] }, then: [{ goal: { kind: 'break' }, say: 'x' }], squads: [FAR, { team: 0, kind: 'spearman', n: 9, x: 0, z: 0, freed: 0 }] }); expect(b.count(0)).toBe(0); expect(b.strength(0)).toBe(0); run(14, go); expect(b.stage).toBe(1); expect(b.count(0)).toBe(9);
  }, 60000);
  it('a cart goes along its road beside its guard, waits without him, and arrives', async () => {
    const { w, b, run, go, to } = await field({ goal: { kind: 'escort', path: [[0, 12], [0, 0], [6, -8]] }, squads: [FAR] }, 2, 13); run(8, go); const c = b.aim!.cart!, a = c.gone; expect(a).toBeGreaterThan(3); expect(Math.hypot(c.horse!.p.x - c.x, c.horse!.p.z - c.z)).toBeLessThan(4.2); /* and nobody rides off on the horse between the shafts */ expect(w.steed({ pos: c.horse!.p } as never)).toBeNull();
    run(9, () => to(20, 26)); const h = c.gone; run(3, () => to(20, 26)); expect(c.gone - h).toBeLessThan(0.3); run(50, go); expect(b.won).toBe(true);
  }, 90000);
  it('a retreat is over when the men are back, not when their captain is', async () => {
    const { b, run, go } = await field({ goal: { kind: 'retire', z: 16 }, squads: [FAR, { team: 0, kind: 'spearman', n: 16, x: 0, z: -8, yours: true }] }, 0, -10); run(6, go); expect(b.won).toBe(false); run(30, go); expect(b.won).toBe(true); expect(b.aim!.saved).toBeGreaterThan(12);
  }, 90000);
  it('every task has words for the page and for the field, and its goods stand where it says', async () => {
    const g: BattlePlan['goal'][] = [{ kind: 'take', at: [[0, 0]] }, { kind: 'burn', at: [[0, 0], [4, 4]] }, { kind: 'free', at: [[2, 0]] }, { kind: 'escort', path: [[0, 9], [0, 0]] }, { kind: 'retire', z: 9 }];
    for (const q of g) { for (const o of open.splice(0)) o.dispose(); const { b } = await field({ goal: q, squads: [FAR] }); b.step(1 / 60); expect(orderOf(q!).length).toBeGreaterThan(10); expect(taskOf(b)).toBeTruthy(); expect(taskOf(b)).not.toContain('undefined'); } expect(standsFor({ goal: g[1]! })!.length).toBeGreaterThan(5);
  }, 60000);
});
