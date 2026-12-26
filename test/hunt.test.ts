import { describe, expect, it } from 'vitest';
import * as G from '../src/game/saga';
import * as H from '../src/game/hunt';
import { planFor, reportOf } from '../src/game/campaign';
import { DT, World } from '../src/sim/world';
import { makeRng } from '../src/sim/rng';
import { groundOf } from '../src/sim/grounds';
import { TOWNS } from '../src/game/realms';
import { wrap } from '../src/sim/horse';
import { WEAPONS } from '../src/sim/weapons';
const W = G.roam;
const at = (town: string, seed = 5) => { const s = G.newSaga(seed, 'none'); W.setOut(s, 603); const r = s.roam!; r.at = r.from = town; r.hosts = []; s.stage = 'town'; return s; };
const rep = (won: boolean, bag: H.Bag, more = {}) => ({ hunt: bag, won, yielded: false, spared: false, how: '', by: -1, wounds: {}, blood: 1, maimed: null, felled: 0, dead: [], sore: [], ...more });
describe('the hunt', () => {
  it('every town that is named for one exists, and no town has two', () => { const all = H.HUNTS.flatMap((h) => h.towns); expect(new Set(all).size).toBe(all.length); for (const t of all) expect(TOWNS.some((q) => q.name === t), t).toBe(true); });
  for (const h of H.HUNTS) it(`${h.title}: out, home, and paid, and the story can be kept in the middle`, () => {
    let s = at(h.towns[0]); const silver = s.silver, fame = s.fame; expect(H.mayHunt(s)).toBe(''); H.rideOut(s); expect(s.stage).toBe('ready'); s = G.load(G.save(s))!; expect(s.stage).toBe('ready'); expect(H.hunting(s)?.id).toBe(h.id);
    const p = planFor(s, true); expect(p.hunt?.need).toBe(h.need); expect(p.men.length).toBe(1); expect(p.men[0].weapon).toBe('bow'); expect(p.men[0].mount).toBeTruthy(); for (const w of p.men[0].spare ?? []) expect(WEAPONS[w]).toBeTruthy(); const g = groundOf(h.place); for (const b of H.lay(h, makeRng(3), { x: 0, z: 26 })) { expect(Math.abs(b.x)).toBeLessThan(g.x); expect(Math.abs(b.z)).toBeLessThan(g.z); }
    expect(h.let.reduce((a, [, n]) => a + n, 0)).toBeGreaterThanOrEqual(h.need); G.won(s, [], rep(true, { down: { [h.let[0][0]]: h.need }, need: h.need, shots: h.need, far: 40 })); expect(s.stage).toBe('told'); expect(s.told).toContain('uncle'); expect(s.silver).toBeGreaterThan(silver); expect(s.fame).toBeGreaterThan(fame + 4); G.read(s); expect(s.stage).toBe('town'); expect(s.roam!.at).toBe(h.towns[0]); expect(H.mayHunt(s)).not.toBe('');
  });
  it('one can come home with nothing, or not come home', () => { const s = at('Shushtar'); H.rideOut(s); G.won(s, [], rep(true, { down: {}, need: 2, shots: 9, far: 0 }, { wounds: { thighL: 0.4 } })); expect(s.told).toContain('Nobody mentions it'); expect(s.hero.hurt.thighL).toBeCloseTo(0.4); G.read(s); const t = at('Shushtar'); t.heirs = 2; H.rideOut(t); const n = t.gone.length; G.fell(t, [], rep(false, { down: {}, need: 2, shots: 1, far: 0 }, { how: 'under a lion', blood: 0 })); expect(t.gone.length).toBe(n + 1); expect(t.gone.at(-1)!.how).toContain('lion'); });
  it('leaving in the middle of it costs no name', () => { const s = at('Gor'), f = s.fame; H.rideOut(s); G.flee(s, {}, 1); expect(s.fame).toBe(f); expect(s.stage).toBe('town'); });
  /** Somebody who rides after them and shoots fairly well. */
  for (const h of H.HUNTS) it(`${h.title} can be done from the saddle in the time there is`, async () => {
    const s = at(h.towns[0]); H.rideOut(s); const p = planFor(s, true), w = await World.create(p.men.map((m) => ({ name: m.name, weapon: m.weapon, armour: [], spare: m.spare, team: 0, x: m.x, z: m.z, yaw: m.yaw, mount: m.mount })), 4, h.place), rng = makeRng(9); for (const b of H.lay(h, rng, { x: p.men[0].x!, z: p.men[0].z! })) w.wild(b.kind, b.x, b.z, b.yaw);
    const me = w.fighters[0]; let t = 0, down = 0, shots = 0, bad = 0; const said: string[] = []; for (; t < h.secs && down < h.need && me.able; t += DT) {
      const q = w.beasts.filter((g) => !g.dead && g.kind !== 'hound').map((g) => ({ g, d: Math.hypot(g.p.x - me.pos.x, g.p.z - me.pos.z) })).sort((a, b) => a.d - b.d)[0]; if (!q) break; const T = q.d / 50, tx = q.g.p.x + q.g.body.v.x * T, tz = q.g.p.z + q.g.body.v.z * T, a = Math.atan2(-(tx - me.pos.x), -(tz - me.pos.z)), i = me.intent; i.yaw = a; const hd = me.mount ? me.mount.heading : me.heading, off = wrap(a - hd); i.moveZ = q.d > 14 ? 1 : 0.6; i.moveX = Math.max(-1, Math.min(1, -off * 2)); i.aim = { x: tx, y: q.g.p.y + 0.004 * q.d * q.d * 0.3, z: tz };
      if (Math.floor(t / 1.5) !== Math.floor((t - DT) / 1.5) && q.d < 32) { q.g.hit(rng() < 0.45 ? 'front' : 'body', 47, 1, 0, q.g.p.clone()); shots++; } w.step(); for (const e of w.drain()) { if (e.type === 'beast' && e.dead && (w.horses[e.horse] as never as { kind?: string }).kind !== 'hound') down++; if (e.type === 'wild' && e.what !== 'bite') said.push(e.what); } for (const g of w.beasts) if (!Number.isFinite(g.p.x) || Math.abs(g.p.x) > 57 || Math.abs(g.p.z) > 57) bad++; }
    console.log(h.id, 'secs', t.toFixed(0), 'down', down, 'shots', shots, 'able', me.able, 'blood', me.blood.toFixed(2), 'horse', me.mount?.life?.toFixed(2) ?? 'lost', [...new Set(said)].map((k) => k + said.filter((q) => q === k).length).join(' ')); expect(bad).toBe(0); expect(down).toBeGreaterThan(0); void reportOf; w.dispose();
  });
});
