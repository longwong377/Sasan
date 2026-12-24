import { describe, expect, it } from 'vitest';
import { planFor, reportOf, single } from '../src/game/campaign';
import { company, fell, load, newSaga, save, sceneOf, won } from '../src/game/saga';
import { SCENES } from '../src/game/scenes';
import { KITS } from '../src/game/kits';
import { Battle } from '../src/sim/battle';
import { makeMind } from '../src/sim/bout';
import { World } from '../src/sim/world';
import { groundOf } from '../src/sim/grounds';
import { ALLIES } from '../src/game/people';

describe('the story put on the ground', () => {
  it('every scene can be stood up, fought for a while and written down', async () => {
    for (const q of SCENES) {
      const { s } = single(q.id, 1, 5, 'sasanian-sword', ''); s.men = { spearman: 6, bowman: 4, savar: 2 }; s.friends = ALLIES.slice(0, 2).map((a) => ({ ...a, sore: 0 })); const plan = planFor(s, false), g = groundOf(q.place), mates = company(s).length;
      expect(plan.men.length, q.id).toBe(1 + (q.men?.length ?? 0) + mates); for (const m of plan.men) { expect(Math.abs(m.x ?? 0), q.id).toBeLessThan(g.x); expect(Math.abs(m.z ?? 0), q.id).toBeLessThan(g.z); }
      const w = await World.create(plan.men.map((m) => ({ name: m.name, weapon: m.weapon, armour: (m.dress ?? KITS[m.kit]).pieces.map((p) => p.id), spare: m.spare, shield: m.shield, gifts: m.gifts, team: m.team, might: m.might, x: m.x, z: m.z, yaw: m.yaw, mount: m.mount })), 4.4, plan.place), b = plan.battle ? new Battle(w, plan.battle, (k) => KITS[k].pieces.map((p) => p.id), 3) : null, minds = plan.men.map((m, i) => makeMind(m.bot ?? 'swordsman', i + 1));
      if (q.men) expect(w.enemies(w.fighters[0]).length, q.id).toBe(q.men.length); if (b) expect(b.men.length).toBeGreaterThan(20);
      for (let k = 0; k < 480; k++) { if (b && k % 4 === 0) b.step(1 / 60); b?.think(); minds.forEach((m, i) => { const f = w.fighters[i]; if (f.foe) f.intent = m.think(f, f.foe, w.weapons, w.here); }); w.step(); w.drain(); }
      for (const f of w.fighters) expect(Number.isFinite(f.pos.x)).toBe(true);
      for (const yes of [true, false]) { const t = load(save(s))!, rep = reportOf(t, plan, w, b, { won: yes, by: 1, how: 'x', yielded: false, spared: false, time: 9 }, { wounds: {}, blood: 1, maimed: null }, (i) => `man ${i}`); const act = t.act; yes ? won(t, [], rep) : fell(t, [], rep); expect(t.stage, q.id).not.toBe('ready'); expect(t.act).toBeGreaterThanOrEqual(act); if (b) expect(rep.left).toHaveLength(3); }
      w.dispose();
    }
  }, 300000);
  it('a new house is always given something to stand in', () => { const s = newSaga(2); s.scene = 'collector'; s.stage = 'ready'; const p = planFor(s, false); expect(p.men[0].dress!.pieces.length).toBeGreaterThan(1); expect(sceneOf(s).title).toBeTruthy(); });
});
