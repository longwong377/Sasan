import { afterEach, describe, expect, it } from 'vitest';
import { World } from '../src/sim/world';
import { Battle } from '../src/sim/battle';
import { idleIntent } from '../src/sim/types';
import { KITS } from '../src/game/kits';

const wear = (k: string) => KITS[k].pieces.map((p) => p.id), open: World[] = []; afterEach(() => { for (const w of open.splice(0)) w.dispose(); });
/** A block of Romans facing south (towards +z) and the player somewhere about them; a few of ours, if wanted, walk straight at it. */
async function field(x: number, z: number, wall: boolean, ours = 0) {
  const w = await World.create([{ name: 'you', weapon: 'sasanian-sword', armour: wear('savar'), team: 0, x, z, yaw: 0 }], 4, 'plain'), b = new Battle(w, { goal: { kind: 'break' }, near: 4, squads: [{ team: 1, kind: 'roman', n: 18, x: 0, z: -6, order: 'hold', wall }, ...(ours ? [{ team: 0 as const, kind: 'spearman', n: ours, x: 0, z: 6, order: 'charge' as const }] : [])] }, wear, 1), me = w.fighters[0]; open.push(w); me.auto = false; me.safe = true; const said: string[] = [];
  for (let i = 0; i < 60 * 14 && !b.over; i++) { b.step(1 / 60); for (const c of b.cries.splice(0)) said.push(c.type); for (let k = 0; k < 4; k++) { b.think(); me.intent = idleIntent(0); w.step(); } } return { b, said, q: b.squads[0] };
}
describe('the wall of shields', () => {
  it('stands while you are in front of it and opens when you are behind it', async () => {
    const f = await field(0, 4, true); expect(f.said).toContain('wall'); expect(f.said).not.toContain('opened'); expect(f.b.locked(f.q)).toBe(true);
    const r = await field(0, -10.5, true); expect(r.said).toContain('opened'); expect(r.q.morale).toBeLessThan(0.95);
  }, 60000);
  it('loses fewer men to a charge from in front than loose ranks do', async () => {
    const lost = async (wall: boolean) => { const f = await field(30, 20, wall, 18); return f.q.men.filter((m) => m.st === 'down').length; }; expect(await lost(true)).toBeLessThanOrEqual(await lost(false));
  }, 60000);
});
