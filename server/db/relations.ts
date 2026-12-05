import { relations } from 'drizzle-orm';
import { profilesTable, moviesTable, watchlistTable, reviewsTable, followsTable } from './schema';

export const profilesRelations = relations(profilesTable, ({ many }) => ({
  reviews: many(reviewsTable),
  watchlist: many(watchlistTable),
  following: many(followsTable, { relationName: 'follower' }),
  followers: many(followsTable, { relationName: 'following' }),
}));

export const moviesRelations = relations(moviesTable, ({ many }) => ({
  reviews: many(reviewsTable),
  watchlist: many(watchlistTable),
}));

export const watchlistRelations = relations(watchlistTable, ({ one }) => ({
  user: one(profilesTable, {
    fields: [watchlistTable.userId],
    references: [profilesTable.id],
  }),
  movie: one(moviesTable, {
    fields: [watchlistTable.movieId],
    references: [moviesTable.id],
  }),
}));

export const reviewsRelations = relations(reviewsTable, ({ one }) => ({
  author: one(profilesTable, {
    fields: [reviewsTable.userId],
    references: [profilesTable.id],
  }),
  movie: one(moviesTable, {
    fields: [reviewsTable.movieId],
    references: [moviesTable.id],
  }),
}));

export const followsRelations = relations(followsTable, ({ one }) => ({
  follower: one(profilesTable, {
    fields: [followsTable.followerId],
    references: [profilesTable.id],
    relationName: 'follower',
  }),
  following: one(profilesTable, {
    fields: [followsTable.followingId],
    references: [profilesTable.id],
    relationName: 'following',
  }),
}));
