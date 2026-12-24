import { describe, expect, it } from 'vitest';
import { World, HZ } from '../src/sim/world';
import { idleIntent } from '../src/sim/types';
import { playBout } from '../src/sim/bout';
import { Dummy, ATTACK_LINES } from '../src/sim/dummy';
import { Measure } from '../src/sim/measure';
import { makeMind } from '../src/sim/bout';
import { makeRng } from '../src/sim/rng';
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
  it('a guard in the middle stops nearly every thrust, and one held to the side does not', async () => {
    let mid = 0, off = 0; for (const weapon of ['sasanian-sword', 'spathion', 'spear']) for (const dist of [1.25, 1.35, 1.42]) { if (!(await exchange({ thrust: true, weapon, dist, guard: [0, 0] })).wounds) mid++; if (!(await exchange({ thrust: true, weapon, dist, guard: [1, 0] })).wounds) off++; }
    expect(mid).toBeGreaterThanOrEqual(8); expect(off).toBeLessThanOrEqual(5);
  });
  it('an unguarded thrust lands', async () => { expect((await exchange({ thrust: true })).wounds).toBeGreaterThan(0); });
});

describe('practice', () => {
  const yard = async (gap: number) => {
    const w = await World.create([{ name: 'P', weapon: 'sasanian-sword' }, { name: 'D', weapon: 'spathion' }], gap);
    for (const f of w.fighters) f.safe = f.tireless = true;
    return { w, dummy: new Dummy(makeRng(3)), m: new Measure(w), a: w.fighters[0], b: w.fighters[1] };
  };
  it('a struck dummy reports the blow, takes no wound and keeps its spot', async () => {
    const { w, dummy, m, a, b } = await yard(1.36); const home = b.pos.z; let hits = 0;
    for (let n = 0; n < HZ * 6; n++) {
      a.intent = idleIntent(0); a.intent.dirY = -1; a.intent.dirX = 0; a.intent.attack = n % 300 > 100 && n % 300 < 130;
      b.intent = dummy.think(b, a); m.before(); w.step(); const ev = w.drain(); m.after(ev); hits += ev.filter((e) => e.type === 'hit').length;
    }
    expect(hits).toBeGreaterThan(2); expect(m.last[0]!.hits[0].harm).toBeGreaterThan(0.1); expect(m.last[0]!.top).toBeGreaterThan(10);
    expect(Math.max(...Object.values(b.wounds))).toBe(0); expect(b.able).toBe(true); expect(Math.abs(b.pos.z - home)).toBeLessThan(0.3); w.dispose();
  });
  it('it only attacks when you are in reach, and the right guard stops it', async () => {
    const far = await yard(2.6); let swings = 0;
    for (let n = 0; n < HZ * 4; n++) { far.dummy.drill = 'attack'; far.a.intent = idleIntent(0); far.b.intent = far.dummy.think(far.b, far.a); far.w.step(); swings += far.w.drain().filter((e) => e.type === 'swing').length; }
    expect(swings).toBe(0); far.w.dispose();
    for (const line of [0, 1, 2]) {
      const { w, dummy, a, b } = await yard(1.36); dummy.drill = 'attack'; dummy.line = line; let parries = 0, wounds = 0; const [x, y] = ATTACK_LINES[line].dir;
      for (let n = 0; n < HZ * 4; n++) {
        a.intent = { ...idleIntent(0), guard: true, guardX: x, guardY: -y }; b.intent = dummy.think(b, a); w.step();
        for (const e of w.drain()) { if (e.type === 'clash' && (e.result === 'parry' || e.result === 'perfect')) parries++; if (e.type === 'hit' && e.severity !== 'graze') wounds++; }
      }
      expect(parries).toBeGreaterThan(0); expect(wounds).toBe(0); w.dispose();
    }
  });
});

describe('spacing', () => {
  it('walking cannot put two men chest to chest, and opponents keep sword distance', async () => {
    const w = await World.create([{ name: 'P', weapon: 'sasanian-sword' }, { name: 'D', weapon: 'spathion' }], 3), [a, b] = w.fighters;
    const d = () => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
    for (let n = 0; n < HZ * 3; n++) { a.intent = { ...idleIntent(0), moveZ: 1 }; b.intent = idleIntent(Math.PI); w.step(); }
    expect(d()).toBeGreaterThan(0.85); w.dispose();
    const v = await World.create([{ name: 'P', weapon: 'sasanian-sword' }, { name: 'R', weapon: 'spathion' }], 3), [p, r] = v.fighters, mind = makeMind('swordsman', 11); p.safe = true; let near = 0;
    for (let n = 0; n < HZ * 12; n++) {
      p.intent = idleIntent(Math.atan2(-(r.pos.x - p.pos.x), -(r.pos.z - p.pos.z))); r.intent = mind.think(r, p, v.weapons); v.step(); v.drain();
      if (Math.hypot(p.pos.x - r.pos.x, p.pos.z - r.pos.z) < 1.2) near++;
    }
    expect(near / (HZ * 12)).toBeLessThan(0.25); v.dispose();
  });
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
