import { describe, expect, it } from 'vitest';
import { World, HZ } from '../src/sim/world';
import { idleIntent } from '../src/sim/types';
import { playBout } from '../src/sim/bout';
import { MACE, SASANIAN_SWORD, weaponStats } from '../src/sim/weapons';

type D = [number, number];
async function exchange(o: { weapon?: string; dir?: D; thrust?: boolean; guard?: D; dist?: number; turn?: number; stamina?: number }) {
  const w = await World.create([{ name: 'A', weapon: o.weapon ?? 'sasanian-sword' }, { name: 'B', weapon: 'spathion' }], o.dist ?? 1.38);
  const [a, b] = w.fighters; const ev = []; let peak = 0, start = 0, end = 0;
  if (o.stamina !== undefined) a.stamina = o.stamina;
  for (let n = 0; n < HZ * 1.6; n++) {
    const t = n / HZ; a.intent = idleIntent(0); b.intent = idleIntent(Math.PI);
    if (o.stamina !== undefined) a.stamina = o.stamina;
    if (o.dir) { a.intent.dirX = o.dir[0]; a.intent.dirY = o.dir[1]; }
    const hold = t > 0.2 && t < 0.3; if (o.thrust) a.intent.thrust = hold; else a.intent.attack = hold;
    if (o.turn && a.phase === 'release') a.intent.yaw = a.heading + o.turn;
    if (o.guard && t > 0.35) { b.intent.guard = true; b.intent.guardX = o.guard[0]; b.intent.guardY = o.guard[1]; }
    w.step(); peak = Math.max(peak, a.peakTip);
    if (a.phase === 'release') { start ||= t; end = t; }
    ev.push(...w.drain());
  }
  const res = { ev, peak, swing: end - start, windup: start - 0.2, standing: b.pos.y, wounds: ev.filter((e) => e.type === 'hit' && e.attacker === 0 && e.severity !== 'graze').length, parried: ev.some((e) => e.type === 'clash' && (e.result === 'parry' || e.result === 'perfect')) };
  w.dispose(); return res;
}

describe('weapons', () => {
  it('derive weight and balance from their pieces', () => {
    const s = weaponStats(SASANIAN_SWORD), m = weaponStats(MACE);
    expect(s.mass).toBeCloseTo(1.03, 2); expect(m.mass).toBeGreaterThan(s.mass); expect(m.swingInertia).toBeGreaterThan(s.swingInertia * 2);
  });
  it('a mace swings slower than a sword, purely from its mass', async () => {
    const [s, m] = [await exchange({ dist: 5, dir: [-1, 0] }), await exchange({ dist: 5, dir: [-1, 0], weapon: 'mace' })];
    expect(m.peak).toBeLessThan(s.peak * 0.85); expect(m.windup).toBeGreaterThan(s.windup);
  });
});

describe('body', () => {
  it('turning into a cut speeds it up and turning away slows it', async () => {
    const [into, still, away] = [await exchange({ dist: 5, dir: [-1, 0], turn: 1 }), await exchange({ dist: 5, dir: [-1, 0] }), await exchange({ dist: 5, dir: [-1, 0], turn: -1 })];
    expect(into.peak).toBeGreaterThan(still.peak * 1.1); expect(away.peak).toBeLessThan(still.peak * 0.8); expect(away.swing).toBeGreaterThan(into.swing);
  });
  it('a tired arm is slower', async () => {
    const [fresh, spent] = [await exchange({ dist: 5, dir: [-1, 0] }), await exchange({ dist: 5, dir: [-1, 0], stamina: 0 })];
    expect(spent.peak).toBeLessThan(fresh.peak * 0.9); expect(spent.windup).toBeGreaterThan(fresh.windup);
  });
  it('stands without drifting, wobbling or sinking', async () => {
    const w = await World.create([{ name: 'A', weapon: 'mace' }, { name: 'B', weapon: 'spathion' }], 4);
    for (let n = 0; n < HZ * 4; n++) { w.fighters[0].intent = idleIntent(0); w.fighters[1].intent = idleIntent(Math.PI); w.step(); }
    const p = w.fighters[0].pos; expect(p.y).toBeGreaterThan(0.84); expect(p.y).toBeLessThan(0.95); expect(Math.abs(p.x) + Math.abs(p.z - 2)).toBeLessThan(0.06); w.dispose();
  });
  it('death drops the body and the weapon to the ground', async () => {
    const w = await World.create([{ name: 'A', weapon: 'mace' }, { name: 'B', weapon: 'spathion' }], 3); w.fighters[1].die('test');
    for (let n = 0; n < HZ * 3; n++) w.step();
    expect(w.fighters[1].rig.parts.chest.p.y).toBeLessThan(0.45); expect(w.weapons[1].com.y).toBeLessThan(0.25); expect(w.weapons[1].holder).toBe(-1); w.dispose();
  });
});

describe('defence', () => {
  const dirs: D[] = [[-1, 0], [1, 0], [0, -1], [-0.75, -0.65], [0.75, -0.65], [-0.8, 0.5], [0.8, 0.5]];
  it('the right guard stops nearly every cut and the wrong one usually fails', async () => {
    let right = 0, wrong = 0;
    for (const d of dirs) for (const dist of [1.3, 1.42]) {
      if (!(await exchange({ dir: d, dist, guard: [d[0], -d[1]] })).wounds) right++;
      if (!(await exchange({ dir: d, dist, guard: [-d[0] || 0.7, d[1]] })).wounds) wrong++;
    }
    expect(right).toBeGreaterThanOrEqual(12); expect(wrong).toBeLessThanOrEqual(7);
  });
  it('an unguarded thrust lands', async () => { expect((await exchange({ thrust: true })).wounds).toBeGreaterThan(0); });
});

describe('whole fights', () => {
  it('the same seed gives exactly the same fight', async () => {
    const s = [{ name: 'A', weapon: 'sasanian-sword' }, { name: 'B', weapon: 'spathion' }] as [never, never] as any;
    const [x, y] = [await playBout(s, ['swordsman', 'master'], 7), await playBout(s, ['swordsman', 'master'], 7)];
    expect(y.time).toBe(x.time); expect(JSON.stringify(y.events)).toBe(JSON.stringify(x.events));
  });
  it('fights end, stay inside the yard, and blades do not pass through each other', async () => {
    const s = [{ name: 'A', weapon: 'sasanian-sword' }, { name: 'B', weapon: 'spathion' }] as any; let tunnels = 0, clashes = 0;
    for (let k = 1; k <= 6; k++) { const r = await playBout(s, ['swordsman', 'swordsman'], k * 31); expect(r.winner).toBeGreaterThanOrEqual(0); expect(r.worst).toBeLessThan(10); tunnels += r.tunnels; clashes += r.events.filter((e) => e.type === 'clash').length; }
    expect(tunnels).toBeLessThan(clashes * 0.03);
  });
});
