import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '../db/db.module.js';
import { match, matchPlayer } from '../db/schema/index.js';
import { MatchesService, reassignMatches } from './matches.service.js';

describe('MatchesService', () => {
  it('saves the match and a row per player in one transaction', async () => {
    const inserted: [unknown, unknown][] = [];
    const tx = {
      insert: (table: unknown) => ({
        values: async (values: unknown) => void inserted.push([table, values]),
      }),
    };
    const transaction = vi.fn(async (run: (t: typeof tx) => Promise<void>) =>
      run(tx),
    );
    const service = new MatchesService({ transaction } as unknown as Database);
    const startedAt = new Date('2026-12-08T10:00:00Z');

    await service.record('checkers', startedAt, { a: 'win', b: 'loss' });

    expect(transaction).toHaveBeenCalledTimes(1);
    const [[matchTable, matchValues], [playerTable, playerValues]] = inserted;
    expect(matchTable).toBe(match);
    expect(matchValues).toMatchObject({ gameId: 'checkers', startedAt });
    const matchId = (matchValues as { id: string }).id;
    expect(playerTable).toBe(matchPlayer);
    expect(playerValues).toEqual([
      { matchId, userId: 'a', outcome: 'win' },
      { matchId, userId: 'b', outcome: 'loss' },
    ]);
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
