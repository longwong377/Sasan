import { describe, expect, it } from 'vitest';
import { groundOf } from '../src/sim/grounds';
import { SIGHTS, visitPlan } from '../src/game/visit';
import { TOWNS } from '../src/game/realms';
import { newSaga } from '../src/game/saga';
describe('the great sights', () => {
  for (const [id, q] of Object.entries(SIGHTS)) it(`${id}: everything can be walked up to`, () => {
    const g = groundOf(q.ground ?? q.place), S = 0.5, W = Math.floor(g.x / S), H = Math.floor(g.z / S), key = (i: number, j: number) => i * 1000 + j;
    const shut = (x: number, z: number) => Math.abs(x) > g.x - 0.3 || Math.abs(z) > g.z - 0.3 || (g.blocks ?? []).some(([a, b, c, d]) => x > a - 0.3 && x < b + 0.3 && z > c - 0.3 && z < d + 0.3);
    const seen = new Set<number>(), todo: [number, number][] = [[Math.round(q.at[0] / S), Math.round(q.at[1] / S)]]; expect(shut(q.at[0], q.at[1])).toBe(false);
    while (todo.length) { const [i, j] = todo.pop()!; if (Math.abs(i) > W || Math.abs(j) > H || seen.has(key(i, j)) || shut(i * S, j * S)) continue; seen.add(key(i, j)); todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    const near = (x: number, z: number, r: number) => [...seen].some((k) => { const j = ((k % 1000) + 1500) % 1000 - 500, i = Math.round((k - j) / 1000); return Math.hypot(i * S - x, j * S - z) < r; });
    for (const t of q.things) expect(near(t.x, t.z, (t.r ?? 3) - 0.3), t.name).toBe(true); for (const p of q.people) { expect(shut(p.x, p.z), p.who).toBe(false); if (p.says) expect(near(p.x, p.z, 2.4), p.who).toBe(true); }
    if (q.on) { expect(near(q.on.x, q.on.z, 2.9)).toBe(true); expect(SIGHTS[q.on.to]).toBeTruthy(); } expect(TOWNS.some((t) => t.name === q.town)).toBe(true); const pl = visitPlan(newSaga(3), id); expect(pl.men.length).toBe(q.people.length + 1); for (const m of pl.men) expect(m.dress).toBeTruthy();
  });
});
