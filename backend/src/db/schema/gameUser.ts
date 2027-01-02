import { index, integer, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { game } from './game.js';

// one row per (game, registered player), made on their first ranked match
export const gameUser = pgTable(
  'game_user',
  {
    gameId: text('game_id')
      .notNull()
      .references(() => game.id),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    elo: integer('elo'), // null in games without ELO
    wins: integer('wins').default(0).notNull(),
    draws: integer('draws').default(0).notNull(),
    losses: integer('losses').default(0).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.userId] }),
    index('game_user_userId_idx').on(table.userId),
  ],
);
