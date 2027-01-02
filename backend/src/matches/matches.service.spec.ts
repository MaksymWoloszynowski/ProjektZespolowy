import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '../db/db.module.js';
import { gameUser, match, matchPlayer } from '../db/schema/index.js';
import { MatchesService, reassignMatches } from './matches.service.js';

describe('MatchesService', () => {
  // selects answer in call order: users, game, existing game_user rows
  const fakeDb = (selects: unknown[][]) => {
    const inserted: [unknown, unknown][] = [];
    const tx = {
      select: () => ({
        from: () => ({
          where: () => {
            const rows = Promise.resolve(selects.shift());
            return Object.assign(rows, { for: () => rows });
          },
        }),
      }),
      insert: (table: unknown) => ({
        values: (values: unknown) => {
          inserted.push([table, values]);
          return Object.assign(Promise.resolve(), {
            onConflictDoUpdate: async () => {},
          });
        },
      }),
    };
    const transaction = async (run: (t: typeof tx) => Promise<void>) => run(tx);
    return {
      service: new MatchesService({ transaction } as unknown as Database),
      inserted,
    };
  };
  const registered = [
    { id: 'a', isAnonymous: false },
    { id: 'b', isAnonymous: false },
  ];
  const startedAt = new Date('2026-12-08T10:00:00Z');

  it('saves the match and a row per player, and updates ELO when ranked', async () => {
    const { service, inserted } = fakeDb([
      registered,
      [{ usesElo: true }],
      [
        {
          gameId: 'checkers',
          userId: 'b',
          elo: 1100,
          wins: 4,
          draws: 0,
          losses: 2,
        },
      ],
    ]);

    await service.record('checkers', startedAt, { a: 'win', b: 'loss' });

    const [
      [matchTable, matchValues],
      [playerTable, playerValues],
      [gu, stats],
    ] = inserted;
    expect(matchTable).toBe(match);
    expect(matchValues).toMatchObject({
      gameId: 'checkers',
      startedAt,
      ranked: true,
    });
    const matchId = (matchValues as { id: string }).id;
    expect(playerTable).toBe(matchPlayer);
    expect(playerValues).toEqual([
      { matchId, userId: 'a', outcome: 'win' },
      { matchId, userId: 'b', outcome: 'loss' },
    ]);
    expect(gu).toBe(gameUser);
    // a starts at 1000 and beats b (1100): 32 * (1 - 0.36) = 20
    expect(stats).toEqual([
      {
        gameId: 'checkers',
        userId: 'a',
        elo: 1020,
        wins: 1,
        draws: 0,
        losses: 0,
      },
      {
        gameId: 'checkers',
        userId: 'b',
        elo: 1080,
        wins: 4,
        draws: 0,
        losses: 3,
      },
    ]);
  });

  it('counts results but keeps ELO empty in a game without ELO', async () => {
    const { service, inserted } = fakeDb([
      registered,
      [{ usesElo: false }],
      [],
    ]);

    await service.record('makao', startedAt, { a: 'draw', b: 'draw' });

    expect(inserted[2][1]).toEqual([
      { gameId: 'makao', userId: 'a', elo: null, wins: 0, draws: 1, losses: 0 },
      { gameId: 'makao', userId: 'b', elo: null, wins: 0, draws: 1, losses: 0 },
    ]);
  });

  it('does not rank a match with a guest or at a private table', async () => {
    const guest = fakeDb([[registered[0], { id: 'b', isAnonymous: true }]]);
    await guest.service.record('checkers', startedAt, { a: 'win', b: 'loss' });
    expect(guest.inserted).toHaveLength(2);
    expect(guest.inserted[0][1]).toMatchObject({ ranked: false });

    const priv = fakeDb([registered]);
    await priv.service.record(
      'checkers',
      startedAt,
      { a: 'win', b: 'loss' },
      false,
    );
    expect(priv.inserted).toHaveLength(2);
    expect(priv.inserted[0][1]).toMatchObject({ ranked: false });
  });

  it('moves a guest history to the account, skipping shared matches', async () => {
    const dialect = new PgDialect();
    let sql: { sql: string; params: unknown[] } | undefined;
    const where = vi.fn((condition) => {
      sql = dialect.sqlToQuery(condition);
      return Promise.resolve();
    });
    const db = {
      select: () => ({
        from: () => ({ where: (c: unknown) => c }),
      }),
      update: () => ({ set: () => ({ where }) }),
    } as unknown as Database;

    await reassignMatches(db, 'guest-1', 'user-9');

    expect(where).toHaveBeenCalledTimes(1);
    expect(sql!.sql).toContain('"match_player"."user_id" = $1');
    expect(sql!.sql).toContain('not in');
    expect(sql!.params).toContain('guest-1');
  });
});
