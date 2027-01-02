import type { GameResult } from '../engines/engine.js';

export const START_ELO = 1000;
const K = 32;
const SCORE = { win: 1, draw: 0.5, loss: 0 } as const;

// The winner duels every opponent; duels between two losers are skipped.
export function eloDeltas(
  ratings: Record<string, number>,
  result: GameResult,
): Record<string, number> {
  const ids = Object.keys(result);
  const delta = Object.fromEntries(ids.map((id) => [id, 0]));

  for (const [i, a] of ids.entries()) {
    for (const b of ids.slice(i + 1)) {
      if (result[a] === 'loss' && result[b] === 'loss') continue;
      const expected = 1 / (1 + 10 ** ((ratings[b] - ratings[a]) / 400));
      const change = K * (SCORE[result[a]] - expected);
      delta[a] += change;
      delta[b] -= change;
    }
  }

  return Object.fromEntries(ids.map((id) => [id, Math.round(delta[id])]));
}
