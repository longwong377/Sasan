import { afterEach, describe, expect, it } from 'vitest';
import { World } from '../src/sim/world';
import { Battle, type BattlePlan } from '../src/sim/battle';
import { idleIntent } from '../src/sim/types';
import { KITS } from '../src/game/kits';

const wear = (k: string) => KITS[k].pieces.map((p) => p.id), open: World[] = []; afterEach(() => { for (const w of open.splice(0)) w.dispose(); });
async function field(plan: BattlePlan, z = 14) { const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', armour: wear('savar'), team: 0, x: 0, z, yaw: 0 }], 4, 'plain'), b = new Battle(w, plan, wear, 1), me = w.fighters[0]; open.push(w); me.auto = false; me.safe = me.tireless = true; me.intent = idleIntent(0); const said: string[] = []; return { b, said, run: (secs: number) => { for (let i = 0; i < 60 * secs && !b.over; i++) { b.step(1 / 60); for (const c of b.cries.splice(0)) said.push(c.type); for (let k = 0; k < 4; k++) { b.think(); w.step(); } } } }; }

describe('the man on the other side', () => {
  it('sends the nearest men who are waiting when somebody sets fire to his stores, and once only', async () => {
    const { b, said, run } = await field({ goal: { kind: 'burn', at: [[0, 14], [30, 30]] }, squads: [{ team: 1, kind: 'roman', n: 8, x: 0, z: -14, order: 'hold', wait: 99 }, { team: 1, kind: 'roman', n: 8, x: 0, z: -44, order: 'hold', wait: 99 }] }); run(2.2);
    expect(said.filter((s) => s === 'sent').length).toBe(1); expect(b.squads[0].order).toBe('charge'); expect(b.squads[1].order).toBe('hold');
  }, 60000);
  it('spends his reserve when the line shakes, and steadies it himself while he stands', async () => {
    const { b, said, run } = await field({ goal: { kind: 'break' }, squads: [{ team: 1, kind: 'roman', n: 8, x: 0, z: -14, order: 'hold' }, { team: 1, kind: 'roman', n: 9, x: 5, z: -20, order: 'hold', wait: 99, chief: { name: 'Leo' } }, { team: 0, kind: 'spearman', n: 9, x: 0, z: 30, order: 'hold' }] }, 28); b.squads[0].order = 'advance'; run(7); expect(said).not.toContain('rally'); b.squads[0].morale = 0.4; run(1.5); expect(said).toContain('reserve'); expect(said).toContain('rally'); expect(b.squads[0].morale).toBeGreaterThan(0.5);
  }, 60000);
});
