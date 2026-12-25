import { expect, it } from 'vitest';
import { weekIn, weekLine, weekOf, weekSaga, weekText } from '../src/game/week';
import { load, save, setOut } from '../src/game/saga';

it('for seven days it is the same song for everybody, and then it is another', () => {
  const mon = Date.UTC(2026, 11, 21), a = weekOf(mon), b = weekOf(mon + 7 * 864e5 - 1), c = weekOf(mon + 7 * 864e5); expect(a).toEqual(b); expect(c.n).toBe(a.n + 1); expect(c.seed).not.toBe(a.seed); expect(a.from).toBe('21 December');
  const p = weekSaga(a), q = weekSaga(b); setOut(p); setOut(q); expect(p).toEqual(q); expect(weekIn(load(save(p))!)).toBe(a.n); const houses = new Set<string>();
  for (let k = 0; k < 30; k++) { const w = weekOf(mon + k * 7 * 864e5); houses.add(w.house); expect(weekText(w) + weekLine(w, 5)).not.toMatch(/undefined|a axe/); weekSaga(w); } expect(houses.size).toBeGreaterThan(2);
});
