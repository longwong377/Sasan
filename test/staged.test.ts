import { describe, expect, it } from 'vitest';
import { breaths, stageOf, stagePlan, STAGES } from '../src/game/staged';
import { SCENES, TALES } from '../src/game/scenes';
import { answer, newSaga } from '../src/game/saga';
import { word } from '../src/game/scenes';
import { groundOf } from '../src/sim/grounds';
import { World } from '../src/sim/world';
import { idleIntent } from '../src/sim/types';
import models from '../public/assets/p_kit.json';

describe('scenes that are walked through', () => {
  it('stand on ground that is there, with somebody to give every answer to', () => {
    for (const [id, q] of Object.entries(STAGES)) for (const page of [id, ...(q.also ?? [])]) {
      const t = TALES.find((k) => k.id === page)!; expect(t, page).toBeTruthy(); expect(stageOf(page)).toBe(id); const g = groundOf(q.ground ?? q.place); expect(Math.abs(q.at[0])).toBeLessThan(g.x); expect(Math.abs(q.at[1])).toBeLessThan(g.z);
      for (const p of q.cast) { expect(Math.abs(p.x), page).toBeLessThan(g.x); /* a king sits above the floor, where nobody walks, and is spoken to from below */ if (p.up) expect(Math.abs(p.z) - (p.from ?? 0), page).toBeLessThan(g.z); else expect(Math.abs(p.z), page).toBeLessThan(g.z); }
      t.picks.forEach((_, k) => { const a = q.give?.[page]?.[k] ?? q.voice ?? 0; if (typeof a === 'number') expect(q.cast[a], page).toBeTruthy(); else { expect(Math.abs(a[0])).toBeLessThan(g.x); expect(Math.abs(a[1])).toBeLessThan(g.z); } });
      for (const p of q.props ?? []) expect((models as any).meta.models[p[0]], p[0]).toBeTruthy(); expect(SCENES.some((k) => k.id === page)).toBe(false);
    }
  });
  it('say everything that the page says, a breath at a time', () => {
    const s = newSaga(4); s.oath = 'king'; for (const t of TALES.filter((q) => typeof q.text === 'string' || stageOf(q.id))) { const all = word(t.text, s), l = breaths(all); expect(l.join(' ').replace(/\s+/g, '')).toBe(all.replace(/\s+/g, '')); for (const b of l) expect(b.length, t.id).toBeLessThan(330); }
  });
  it('have plans for every house, and answers that go on in the same place', () => {
    const s = newSaga(5); s.oath = 'king'; s.scene = 'boar1'; s.stage = 'tale'; expect(stagePlan(s, 'boar1').men.length).toBe(4); answer(s, 0); expect(s.stage).toBe('tale'); expect(stageOf(s.scene)).toBe('boar1');
  });
  it('people squat, kneel, bow and walk about without falling over or fighting', async () => {
    const w = await World.create([0, 1, 2, 3].map((i) => ({ name: 'x', weapon: 'dagger', team: 0, x: i * 2.5, z: 0, yaw: 0 })) as any, 3, 'plain'); for (const f of w.fighters) { w.scrap(f.weapon!); f.weapon = null; f.safe = f.tireless = true; }
    (['stand', 'squat', 'kneel', 'bow'] as const).forEach((m, i) => w.fighters[i].as(m)); w.fighters[0].auto = false; for (let k = 0; k < 240 * 4; k++) { for (const f of w.fighters) f.intent = idleIntent(0); w.fighters[0].intent.moveZ = 1; w.step(); }
    const [a, b, c, d] = w.fighters; expect(a.phase).toBe('ready'); expect(Math.abs(a.pos.z)).toBeGreaterThan(3); expect(b.pos.y).toBeLessThan(0.72); expect(b.phase).toBe('ready'); expect(c.pos.y).toBeLessThan(0.75); expect(d.pos.y).toBeGreaterThan(0.75); expect(d.rig.parts.head!.p.y).toBeLessThan(1.6); w.dispose();
  });
});
