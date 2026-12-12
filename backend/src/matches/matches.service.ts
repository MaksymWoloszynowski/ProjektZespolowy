import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, eq, notInArray } from 'drizzle-orm';
import { DATABASE_CONNECTION } from '../db/db.module.js';
import type { Database } from '../db/db.module.js';
import { match, matchPlayer } from '../db/schema/index.js';
import type { GameResult } from '../engines/engine.js';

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

  async record(
    gameId: string,
    startedAt: Date,
    result: GameResult,
  ): Promise<void> {
    const id = randomUUID();

    await this.db.transaction(async (tx) => {
      await tx.insert(match).values({ id, gameId, startedAt });
      await tx.insert(matchPlayer).values(
        Object.entries(result).map(([userId, outcome]) => ({
          matchId: id,
          userId,
          outcome,
        })),
      );
    });
  }
}
