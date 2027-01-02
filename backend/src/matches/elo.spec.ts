import { describe, expect, it } from 'vitest';
import { eloDeltas } from './elo.js';

describe('eloDeltas', () => {
  it('moves 16 points between equal players', () => {
    expect(eloDeltas({ a: 1000, b: 1000 }, { a: 'win', b: 'loss' })).toEqual({
      a: 16,
      b: -16,
    });
  });

  it('rewards an upset more than an expected win', () => {
    const upset = eloDeltas({ a: 1000, b: 1400 }, { a: 'win', b: 'loss' });
    const expected = eloDeltas({ a: 1400, b: 1000 }, { a: 'win', b: 'loss' });
    expect(upset.a).toBeGreaterThan(expected.a);
  });

  it('gives a draw between equal players no change', () => {
    expect(eloDeltas({ a: 1000, b: 1000 }, { a: 'draw', b: 'draw' })).toEqual({
      a: 0,
      b: 0,
    });
  });

  it('skips duels between losers in a game of three', () => {
    const ratings = { a: 1000, b: 1000, c: 1000 };
    expect(eloDeltas(ratings, { a: 'win', b: 'loss', c: 'loss' })).toEqual({
      a: 32,
      b: -16,
      c: -16,
    });
  });

  it('changes nothing when nobody won', () => {
    expect(eloDeltas({ a: 1000 }, { a: 'loss' })).toEqual({ a: 0 });
  });
});
