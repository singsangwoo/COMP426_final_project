import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  primaryKey,
  uniqueIndex,
  index,
  jsonb,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { Movie } from '@/server/models';
export const profilesTable = pgTable('profiles', {
  id: uuid('id').primaryKey(),
  username: text('username').notNull().unique(),
  displayName: text('display_name').notNull(),
  bio: text('bio').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
export const moviesTable = pgTable('movies', {
  id: integer('id').primaryKey(),
  title: text('title').notNull(),
  data: jsonb('data').$type<Movie>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
export const watchlistTable = pgTable(
  'watchlist',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profilesTable.id, { onDelete: 'cascade' }),
    movieId: integer('movie_id')
      .notNull()
      .references(() => moviesTable.id, { onDelete: 'cascade' }),
    status: text('status').$type<'want_to_watch' | 'watched'>().notNull(),
    personalRating: integer('personal_rating'),
    addedAt: timestamp('added_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('watchlist_user_movie').on(t.userId, t.movieId),
    index('watchlist_movie_idx').on(t.movieId),
    check('watchlist_status', sql`${t.status} in ('want_to_watch', 'watched')`),
    check('watchlist_rating', sql`${t.personalRating} between 1 and 5`),
  ],
);
export const reviewsTable = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profilesTable.id, { onDelete: 'cascade' }),
    movieId: integer('movie_id')
      .notNull()
      .references(() => moviesTable.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('reviews_user_movie').on(t.userId, t.movieId),
    index('reviews_created_idx').on(t.createdAt),
    check('reviews_rating', sql`${t.rating} between 1 and 5`),
  ],
);
export const followsTable = pgTable(
  'follows',
  {
    followerId: uuid('follower_id')
      .notNull()
      .references(() => profilesTable.id, { onDelete: 'cascade' }),
    followingId: uuid('following_id')
      .notNull()
      .references(() => profilesTable.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.followingId] }),
    check('no_self_follow', sql`${t.followerId} <> ${t.followingId}`),
  ],
);
