import {
  boolean,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { PlayerOutcome } from '../../engines/engine.js';
import { user } from './auth.js';
import { game } from './game.js';

export const match = pgTable('match', {
  id: text('id').primaryKey(),
  gameId: text('game_id')
    .notNull()
    .references(() => game.id),
  startedAt: timestamp('started_at').notNull(),
  endedAt: timestamp('ended_at').defaultNow().notNull(),
  ranked: boolean('ranked').default(false).notNull(),
});

export const matchPlayer = pgTable(
  'match_player',
  {
    matchId: text('match_id')
      .notNull()
      .references(() => match.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    outcome: text('outcome').$type<PlayerOutcome>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.matchId, table.userId] }),
    index('match_player_userId_idx').on(table.userId),
  ],
);
