import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../db/db.module.js';
import type { Database } from '../db/db.module.js';
import {
  game,
  gameUser,
  match,
  matchPlayer,
  user,
} from '../db/schema/index.js';
import type { GameResult } from '../engines/engine.js';
import { eloDeltas, START_ELO } from './elo.js';

// games without ELO are ranked by wins, but only after this many games
const MIN_GAMES_FOR_WINS_RANKING = 3;
const MAX_LIMIT = 100;

const limitOf = (limit: string | undefined, fallback: number) =>
  Math.min(Math.max(Number(limit) || fallback, 1), MAX_LIMIT);

export async function reassignMatches(
  db: Database,
  fromUserId: string,
  toUserId: string,
): Promise<void> {
  const alreadyThere = db
    .select({ id: matchPlayer.matchId })
    .from(matchPlayer)
    .where(eq(matchPlayer.userId, toUserId));

  await db
    .update(matchPlayer)
    .set({ userId: toUserId })
    .where(
      and(
        eq(matchPlayer.userId, fromUserId),
        notInArray(matchPlayer.matchId, alreadyThere),
      ),
    );
}

@Injectable()
export class MatchesService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Database) {}

  // A match is ranked when the table is public and nobody in it is a guest.
  // Ranked matches update wins/draws/losses, and ELO in games that use it.
  async record(
    gameId: string,
    startedAt: Date,
    result: GameResult,
    publicTable = true,
  ): Promise<void> {
    const id = randomUUID();
    const ids = Object.keys(result);

    await this.db.transaction(async (tx) => {
      const users = await tx
        .select({ id: user.id, isAnonymous: user.isAnonymous })
        .from(user)
        .where(inArray(user.id, ids));
      const ranked =
        publicTable &&
        users.length === ids.length &&
        users.every((u) => !u.isAnonymous);

      await tx.insert(match).values({ id, gameId, startedAt, ranked });
      await tx.insert(matchPlayer).values(
        ids.map((userId) => ({
          matchId: id,
          userId,
          outcome: result[userId],
        })),
      );

      if (!ranked) return;

      const [{ usesElo }] = await tx
        .select({ usesElo: game.usesElo })
        .from(game)
        .where(eq(game.id, gameId));
      const rows = await tx
        .select()
        .from(gameUser)
        .where(and(eq(gameUser.gameId, gameId), inArray(gameUser.userId, ids)))
        .for('update');
      const current = new Map(rows.map((r) => [r.userId, r]));
      const ratings = Object.fromEntries(
        ids.map((u) => [u, current.get(u)?.elo ?? START_ELO]),
      );
      const delta = usesElo ? eloDeltas(ratings, result) : {};

      await tx
        .insert(gameUser)
        .values(
          ids.map((userId) => {
            const row = current.get(userId);
            return {
              gameId,
              userId,
              elo: usesElo ? ratings[userId] + delta[userId] : null,
              wins: (row?.wins ?? 0) + Number(result[userId] === 'win'),
              draws: (row?.draws ?? 0) + Number(result[userId] === 'draw'),
              losses: (row?.losses ?? 0) + Number(result[userId] === 'loss'),
            };
          }),
        )
        .onConflictDoUpdate({
          target: [gameUser.gameId, gameUser.userId],
          set: {
            elo: sql`excluded.elo`,
            wins: sql`excluded.wins`,
            draws: sql`excluded.draws`,
            losses: sql`excluded.losses`,
          },
        });
    });
  }

  userStats(userId: string) {
    return this.db
      .select({
        gameId: gameUser.gameId,
        userId: gameUser.userId,
        name: user.name,
        elo: gameUser.elo,
        wins: gameUser.wins,
        draws: gameUser.draws,
        losses: gameUser.losses,
        played: sql<number>`${gameUser.wins} + ${gameUser.draws} + ${gameUser.losses}`,
      })
      .from(gameUser)
      .innerJoin(user, eq(user.id, gameUser.userId))
      .where(eq(gameUser.userId, userId));
  }

  userMatches(userId: string, gameId?: string, limit?: string) {
    return this.db
      .select({
        matchId: match.id,
        gameId: match.gameId,
        startedAt: match.startedAt,
        endedAt: match.endedAt,
        ranked: match.ranked,
        outcome: matchPlayer.outcome,
      })
      .from(matchPlayer)
      .innerJoin(match, eq(match.id, matchPlayer.matchId))
      .where(
        and(
          eq(matchPlayer.userId, userId),
          gameId ? eq(match.gameId, gameId) : undefined,
        ),
      )
      .orderBy(desc(match.endedAt))
      .limit(limitOf(limit, 20));
  }

  async ranking(gameId: string, limit?: string) {
    const [found] = await this.db
      .select({ usesElo: game.usesElo })
      .from(game)
      .where(eq(game.id, gameId));
    if (!found) throw new NotFoundException('no such game');

    return this.db
      .select({
        userId: gameUser.userId,
        name: user.name,
        elo: gameUser.elo,
        wins: gameUser.wins,
        draws: gameUser.draws,
        losses: gameUser.losses,
      })
      .from(gameUser)
      .innerJoin(user, eq(user.id, gameUser.userId))
      .where(
        and(
          eq(gameUser.gameId, gameId),
          found.usesElo
            ? undefined
            : sql`${gameUser.wins} + ${gameUser.draws} + ${gameUser.losses} >= ${MIN_GAMES_FOR_WINS_RANKING}`,
        ),
      )
      .orderBy(desc(found.usesElo ? gameUser.elo : gameUser.wins))
      .limit(limitOf(limit, 50));
  }
}
