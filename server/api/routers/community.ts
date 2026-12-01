import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { and, eq, or, ilike, count, desc, sql } from 'drizzle-orm';
import { router, publicProcedure, protectedProcedure } from '../trpc';
import { getDb } from '@/server/db';
import {
  profilesTable as p,
  reviewsTable as r,
  moviesTable as m,
  watchlistTable as w,
  followsTable as f,
} from '@/server/db/schema';
import { demoProfiles, demoReviews, demoLibrary } from '@/server/data/demo';
import { movieIdSchema, pageInput } from '@/server/models';
import { cacheMovie } from './movies';
const profileJson = (profile: typeof p.$inferSelect) => ({
  ...profile,
  createdAt: profile.createdAt.toISOString(),
});
const searchPattern = (value: string) => `%${value.replace(/[%_\\]/g, '\\$&')}%`;
export const communityRouter = router({
  library: publicProcedure
    .input(z.object({ userId: z.string().uuid().optional() }))
    .query(async ({ ctx, input }) => {
      const userId = input.userId ?? ctx.user?.id;
      if (!userId) return [];
      if (!ctx.configured) return demoLibrary.filter((e) => e.userId === userId);
      const entries = await getDb()
        .select({ entry: w, movie: m.data })
        .from(w)
        .innerJoin(m, eq(m.id, w.movieId))
        .where(eq(w.userId, userId))
        .orderBy(desc(w.addedAt));
      return entries.map(({ entry, movie }) => ({
        ...entry,
        addedAt: entry.addedAt.toISOString(),
        movie,
      }));
    }),
  setStatus: protectedProcedure
    .input(
      z.object({ movieId: movieIdSchema, status: z.enum(['want_to_watch', 'watched']).nullable() }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      if (!input.status) {
        await db.delete(w).where(and(eq(w.userId, ctx.user.id), eq(w.movieId, input.movieId)));
        return { ok: true };
      }
      await cacheMovie(input.movieId);
      await db
        .insert(w)
        .values({ userId: ctx.user.id, movieId: input.movieId, status: input.status })
        .onConflictDoUpdate({
          target: [w.userId, w.movieId],
          set: { status: input.status, addedAt: new Date() },
        });
      return { ok: true };
    }),
  feed: publicProcedure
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
      const size = 12;
      if (input.following && !ctx.user)
        return { reviews: [], totalPages: 1, total: 0, sample: !ctx.configured };
      if (!ctx.configured) {
        const filtered = demoReviews.filter(
          (v) =>
            (!input.movieId || v.movieId === input.movieId) &&
            (!input.userId || v.userId === input.userId) &&
            `${v.movie.title} ${v.author.username} ${v.author.displayName}`
              .toLowerCase()
              .includes(input.query.toLowerCase()),
        );
        return {
          reviews: filtered.slice((input.page - 1) * size, input.page * size),
          totalPages: Math.max(1, Math.ceil(filtered.length / size)),
          total: filtered.length,
          sample: true,
        };
      }
      const db = getDb();
      const isFollowing = ctx.user
        ? sql<boolean>`exists(select 1 from ${f} where ${f.followerId}=${ctx.user.id} and ${f.followingId}=${r.userId})`
        : sql<boolean>`false`;
      const condition = and(
        input.movieId ? eq(r.movieId, input.movieId) : undefined,
        input.userId ? eq(r.userId, input.userId) : undefined,
        input.query
          ? or(
              ilike(p.username, searchPattern(input.query)),
              ilike(p.displayName, searchPattern(input.query)),
              ilike(m.title, searchPattern(input.query)),
            )
          : undefined,
        input.following ? isFollowing : undefined,
      );
      const rows = await db
        .select({ review: r, author: p, movie: m.data })
        .from(r)
        .innerJoin(p, eq(p.id, r.userId))
        .innerJoin(m, eq(m.id, r.movieId))
        .where(condition)
        .orderBy(...(ctx.user ? [desc(isFollowing)] : []), desc(r.createdAt), r.id)
        .limit(size)
        .offset((input.page - 1) * size);
      const [total] = await db
        .select({ value: count() })
        .from(r)
        .innerJoin(p, eq(p.id, r.userId))
        .innerJoin(m, eq(m.id, r.movieId))
        .where(condition);
      return {
        reviews: rows.map((v) => ({
          ...v.review,
          createdAt: v.review.createdAt.toISOString(),
          author: profileJson(v.author),
          movie: v.movie,
        })),
        totalPages: Math.max(1, Math.ceil(total.value / size)),
        total: total.value,
        sample: false,
      };
    }),
  saveReview: protectedProcedure
    .input(
      z.object({
        movieId: movieIdSchema,
        rating: z.number().int().min(1).max(5),
        content: z.string().trim().min(10, 'Write at least 10 characters.').max(3000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await cacheMovie(input.movieId);
      await getDb().transaction(async (tx) => {
        await tx
          .insert(r)
          .values({ ...input, userId: ctx.user.id })
          .onConflictDoUpdate({
            target: [r.userId, r.movieId],
            set: { rating: input.rating, content: input.content, createdAt: new Date() },
          });
        await tx
          .insert(w)
          .values({
            userId: ctx.user.id,
            movieId: input.movieId,
            status: 'watched',
            personalRating: input.rating,
          })
          .onConflictDoUpdate({
            target: [w.userId, w.movieId],
            set: { personalRating: input.rating, status: 'watched' },
          });
      });
      return { ok: true };
    }),
  myReview: publicProcedure
    .input(z.object({ movieId: movieIdSchema }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user || !ctx.configured) return null;
      const [review] = await getDb()
        .select()
        .from(r)
        .where(and(eq(r.userId, ctx.user.id), eq(r.movieId, input.movieId)));
      return review ? { ...review, createdAt: review.createdAt.toISOString() } : null;
    }),
  deleteReview: protectedProcedure
    .input(z.object({ movieId: movieIdSchema }))
    .mutation(async ({ ctx, input }) => {
      await getDb().transaction(async (tx) => {
        await tx.delete(r).where(and(eq(r.userId, ctx.user.id), eq(r.movieId, input.movieId)));
        await tx
          .update(w)
          .set({ personalRating: null })
          .where(and(eq(w.userId, ctx.user.id), eq(w.movieId, input.movieId)));
      });
      return { ok: true };
    }),
  profile: publicProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.configured) {
        const profile = demoProfiles.find((v) => v.id === input.id);
        if (!profile) throw new TRPCError({ code: 'NOT_FOUND', message: 'Profile not found.' });
        return profile;
      }
      const [profile] = await getDb().select().from(p).where(eq(p.id, input.id));
      if (!profile) throw new TRPCError({ code: 'NOT_FOUND', message: 'Profile not found.' });
      return profileJson(profile);
    }),
  myFollows: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user || !ctx.configured) return { following: [], followers: [] };
    const db = getDb();
    const following = await db
      .select({ profile: p })
      .from(f)
      .innerJoin(p, eq(p.id, f.followingId))
      .where(eq(f.followerId, ctx.user.id));
    const followers = await db
      .select({ profile: p })
      .from(f)
      .innerJoin(p, eq(p.id, f.followerId))
      .where(eq(f.followingId, ctx.user.id));
    return {
      following: following.map((v) => profileJson(v.profile)),
      followers: followers.map((v) => profileJson(v.profile)),
    };
  }),
  isFollowing: publicProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user || !ctx.configured) return false;
      const [row] = await getDb()
        .select()
        .from(f)
        .where(and(eq(f.followerId, ctx.user.id), eq(f.followingId, input.id)));
      return Boolean(row);
    }),
  setFollow: protectedProcedure
    .input(z.object({ id: z.string().uuid(), following: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (input.id === ctx.user.id)
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'You cannot follow yourself.' });
      const db = getDb();
      const [profile] = await db.select({ id: p.id }).from(p).where(eq(p.id, input.id));
      if (!profile) throw new TRPCError({ code: 'NOT_FOUND', message: 'Profile not found.' });
      if (input.following)
        await db
          .insert(f)
          .values({ followerId: ctx.user.id, followingId: input.id })
          .onConflictDoNothing();
      else
        await db.delete(f).where(and(eq(f.followerId, ctx.user.id), eq(f.followingId, input.id)));
      return { ok: true };
    }),
  updateProfile: protectedProcedure
    .input(
      z.object({ displayName: z.string().trim().min(1).max(60), bio: z.string().trim().max(300) }),
    )
    .mutation(async ({ ctx, input }) => {
      await getDb().update(p).set(input).where(eq(p.id, ctx.user.id));
      return { ok: true };
    }),
});
