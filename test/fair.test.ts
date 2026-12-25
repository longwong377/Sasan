// Fairness that can be checked by arithmetic. Win rates are measured with tools/story.ts, since they need many plays.
import { describe, expect, it } from 'vitest';
import { Battle } from '../src/sim/battle';

describe('fairness', () => {
  it('fewer men press a captain who is bleeding, but never fewer than two', () => {
    expect([1, 0.7, 0.5].map((b) => Battle.press(9, b))).toEqual([4, 3, 2]); expect(Battle.press(4, 0.3)).toBe(2);
  });
});
