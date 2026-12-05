import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { and, eq, or, ilike, inArray, desc } from 'drizzle-orm';
import { router, publicProcedure, protectedProcedure } from '../trpc';
import { getDb } from '@/server/db';
import {
  profilesTable,
  reviewsTable,
  moviesTable,
  watchlistTable,
  followsTable,
} from '@/server/db/schema';
import { demoProfiles, demoReviews, demoLibrary } from '@/server/data/demo';
import { movieIdSchema, pageInput } from '@/server/models';
import { cacheMovie } from './movies';

const formatProfile = (profile: typeof profilesTable.$inferSelect) => ({
  ...profile,
  createdAt: profile.createdAt.toISOString(),
});
const searchPattern = (value: string) => `%${value.replace(/[%_\\]/g, '\\$&')}%`;

// Get a user's watched movies and watchlist.
const getLibrary = publicProcedure
  .input(z.object({ userId: z.string().uuid().optional() }))
  .query(async ({ ctx, input }) => {
    const userId = input.userId ?? ctx.user?.id;
    if (!userId) return [];
    if (!ctx.configured) return demoLibrary.filter((entry) => entry.userId === userId);

    const db = getDb();
    const libraryEntries = await db.query.watchlistTable.findMany({
      where: eq(watchlistTable.userId, userId),
      with: { movie: true },
      orderBy: [desc(watchlistTable.addedAt)],
    });

    return libraryEntries.map(({ movie, ...entry }) => ({
      ...entry,
      addedAt: entry.addedAt.toISOString(),
      movie: movie.data,
    }));
  });

// Save, change, or remove a movie's watch status.
const setWatchStatus = protectedProcedure
  .input(
    z.object({ movieId: movieIdSchema, status: z.enum(['want_to_watch', 'watched']).nullable() }),
  )
  .mutation(async ({ ctx, input }) => {
    const db = getDb();
    const ownMovie = and(
      eq(watchlistTable.userId, ctx.user.id),
      eq(watchlistTable.movieId, input.movieId),
    );

    if (!input.status) {
      await db.delete(watchlistTable).where(ownMovie);
      return { ok: true };
    }

    await cacheMovie(input.movieId);
    await db
      .insert(watchlistTable)
      .values({ userId: ctx.user.id, movieId: input.movieId, status: input.status })
      .onConflictDoUpdate({
        target: [watchlistTable.userId, watchlistTable.movieId],
        set: { status: input.status, addedAt: new Date() },
      });
    return { ok: true };
  });

// Get paginated reviews, prioritizing followed reviewers.
const getReviewFeed = publicProcedure
  .input(
    z.object({
      query: z.string().trim().max(100).default(''),
      following: z.boolean().default(false),
      movieId: movieIdSchema.optional(),
      userId: z.string().uuid().optional(),
      page: pageInput,
    }),
  )
  .query(async ({ ctx, input }) => {
    const pageSize = 12;
    if (input.following && !ctx.user)
      return { reviews: [], totalPages: 1, total: 0, sample: !ctx.configured };

    if (!ctx.configured) {
      const matchingReviews = demoReviews.filter(
        (review) =>
          (!input.movieId || review.movieId === input.movieId) &&
          (!input.userId || review.userId === input.userId) &&
          `${review.movie.title} ${review.author.username} ${review.author.displayName}`
            .toLowerCase()
            .includes(input.query.toLowerCase()),
      );
      return {
        reviews: matchingReviews.slice((input.page - 1) * pageSize, input.page * pageSize),
        totalPages: Math.max(1, Math.ceil(matchingReviews.length / pageSize)),
        total: matchingReviews.length,
        sample: true,
      };
    }

    const db = getDb();

    // Each subquery selects IDs for a review filter; it does not load every row into JavaScript.
    const matchingReviewers = db
      .select({ id: profilesTable.id })
      .from(profilesTable)
      .where(
        or(
          ilike(profilesTable.username, searchPattern(input.query)),
          ilike(profilesTable.displayName, searchPattern(input.query)),
        ),
      );
    const matchingMovies = db
      .select({ id: moviesTable.id })
      .from(moviesTable)
      .where(ilike(moviesTable.title, searchPattern(input.query)));
    const followedReviewers = ctx.user
      ? db
          .select({ id: followsTable.followingId })
          .from(followsTable)
          .where(eq(followsTable.followerId, ctx.user.id))
      : null;

    const reviewFilters = and(
      input.movieId ? eq(reviewsTable.movieId, input.movieId) : undefined,
      input.userId ? eq(reviewsTable.userId, input.userId) : undefined,
      input.query
        ? or(
            inArray(reviewsTable.userId, matchingReviewers),
            inArray(reviewsTable.movieId, matchingMovies),
          )
        : undefined,
      input.following && followedReviewers
        ? inArray(reviewsTable.userId, followedReviewers)
        : undefined,
    );

    const reviews = await db.query.reviewsTable.findMany({
      where: reviewFilters,
      with: { author: true, movie: true },
      orderBy: (review, { desc, asc }) => [
        ...(followedReviewers ? [desc(inArray(review.userId, followedReviewers))] : []),
        desc(review.createdAt),
        asc(review.id),
      ],
      limit: pageSize,
      offset: (input.page - 1) * pageSize,
    });
    const totalReviews = await db.$count(reviewsTable, reviewFilters);

    return {
      reviews: reviews.map(({ author, movie, ...review }) => ({
        ...review,
        createdAt: review.createdAt.toISOString(),
        author: formatProfile(author),
        movie: movie.data,
      })),
      totalPages: Math.max(1, Math.ceil(totalReviews / pageSize)),
      total: totalReviews,
      sample: false,
    };
  });

// Create or update your review and personal rating.
const saveReview = protectedProcedure
  .input(
    z.object({
      movieId: movieIdSchema,
      rating: z.number().int().min(1).max(5),
      content: z.string().trim().min(10, 'Write at least 10 characters.').max(3000),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    await cacheMovie(input.movieId);
    const db = getDb();
    await db.transaction(async (transaction) => {
      await transaction
        .insert(reviewsTable)
        .values({ ...input, userId: ctx.user.id })
        .onConflictDoUpdate({
          target: [reviewsTable.userId, reviewsTable.movieId],
          set: { rating: input.rating, content: input.content, createdAt: new Date() },
        });
      await transaction
        .insert(watchlistTable)
        .values({
          userId: ctx.user.id,
          movieId: input.movieId,
          status: 'watched',
          personalRating: input.rating,
        })
        .onConflictDoUpdate({
          target: [watchlistTable.userId, watchlistTable.movieId],
          set: { personalRating: input.rating, status: 'watched' },
        });
    });
    return { ok: true };
  });

// Get your review for one movie.
const getMyReview = publicProcedure
  .input(z.object({ movieId: movieIdSchema }))
  .query(async ({ ctx, input }) => {
    if (!ctx.user || !ctx.configured) return null;
    const db = getDb();
    const review = await db.query.reviewsTable.findFirst({
      where: and(eq(reviewsTable.userId, ctx.user.id), eq(reviewsTable.movieId, input.movieId)),
    });
    return review ? { ...review, createdAt: review.createdAt.toISOString() } : null;
  });

// Delete your review and clear its personal rating.
const deleteReview = protectedProcedure
  .input(z.object({ movieId: movieIdSchema }))
  .mutation(async ({ ctx, input }) => {
    const db = getDb();
    await db.transaction(async (transaction) => {
      await transaction
        .delete(reviewsTable)
        .where(and(eq(reviewsTable.userId, ctx.user.id), eq(reviewsTable.movieId, input.movieId)));
      await transaction
        .update(watchlistTable)
        .set({ personalRating: null })
        .where(
          and(eq(watchlistTable.userId, ctx.user.id), eq(watchlistTable.movieId, input.movieId)),
        );
    });
    return { ok: true };
  });

// Get a public user profile.
const getProfile = publicProcedure
  .input(z.object({ id: z.string().uuid() }))
  .query(async ({ ctx, input }) => {
    if (!ctx.configured) {
      const profile = demoProfiles.find((profile) => profile.id === input.id);
      if (!profile) throw new TRPCError({ code: 'NOT_FOUND', message: 'Profile not found.' });
      return profile;
    }
    const db = getDb();
    const profile = await db.query.profilesTable.findFirst({
      where: eq(profilesTable.id, input.id),
    });
    if (!profile) throw new TRPCError({ code: 'NOT_FOUND', message: 'Profile not found.' });
    return formatProfile(profile);
  });

// Get only your own following and follower lists.
const getMyFollows = publicProcedure.query(async ({ ctx }) => {
  if (!ctx.user || !ctx.configured) return { following: [], followers: [] };
  const db = getDb();
  const followingConnections = await db.query.followsTable.findMany({
    where: eq(followsTable.followerId, ctx.user.id),
    with: { following: true },
  });
  const followerConnections = await db.query.followsTable.findMany({
    where: eq(followsTable.followingId, ctx.user.id),
    with: { follower: true },
  });
  return {
    following: followingConnections.map((connection) => formatProfile(connection.following)),
    followers: followerConnections.map((connection) => formatProfile(connection.follower)),
  };
});

// Check whether you follow a user.
const getIsFollowing = publicProcedure
  .input(z.object({ id: z.string().uuid() }))
  .query(async ({ ctx, input }) => {
    if (!ctx.user || !ctx.configured) return false;
    const db = getDb();
    const follow = await db.query.followsTable.findFirst({
      where: and(eq(followsTable.followerId, ctx.user.id), eq(followsTable.followingId, input.id)),
    });
    return Boolean(follow);
  });

// Follow or unfollow another user.
const setFollow = protectedProcedure
  .input(z.object({ id: z.string().uuid(), following: z.boolean() }))
  .mutation(async ({ ctx, input }) => {
    if (input.id === ctx.user.id)
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'You cannot follow yourself.' });
    const db = getDb();
    const targetProfile = await db.query.profilesTable.findFirst({
      columns: { id: true },
      where: eq(profilesTable.id, input.id),
    });
    if (!targetProfile) throw new TRPCError({ code: 'NOT_FOUND', message: 'Profile not found.' });
    if (input.following) {
      await db
        .insert(followsTable)
        .values({ followerId: ctx.user.id, followingId: input.id })
        .onConflictDoNothing();
    } else {
      await db
        .delete(followsTable)
        .where(
          and(eq(followsTable.followerId, ctx.user.id), eq(followsTable.followingId, input.id)),
        );
    }
    return { ok: true };
  });

// Update your display name and bio.
const updateProfile = protectedProcedure
  .input(
    z.object({ displayName: z.string().trim().min(1).max(60), bio: z.string().trim().max(300) }),
  )
  .mutation(async ({ ctx, input }) => {
    const db = getDb();
    await db.update(profilesTable).set(input).where(eq(profilesTable.id, ctx.user.id));
    return { ok: true };
  });

export const communityRouter = router({
  library: getLibrary,
  setStatus: setWatchStatus,
  feed: getReviewFeed,
  saveReview: saveReview,
  myReview: getMyReview,
  deleteReview: deleteReview,
  profile: getProfile,
  myFollows: getMyFollows,
  isFollowing: getIsFollowing,
  setFollow: setFollow,
  updateProfile: updateProfile,
});
