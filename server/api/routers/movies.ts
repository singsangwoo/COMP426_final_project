import { z } from 'zod';
import { and, eq, ilike, sql, count, desc } from 'drizzle-orm';
import { publicProcedure, router } from '../trpc';
import { getMovie, getGenres, browseMovies, hasTmdb } from '@/server/movies';
import { getDb, communityConfigured } from '@/server/db';
import { moviesTable, watchlistTable } from '@/server/db/schema';
import { movieIdSchema, pageInput, sortSchema } from '@/server/models';
export async function cacheMovie(id: number) {
  const movie = await getMovie(id);
  await getDb()
    .insert(moviesTable)
    .values({ id, title: movie.title, data: movie })
    .onConflictDoUpdate({
      target: moviesTable.id,
      set: { title: movie.title, data: movie, updatedAt: new Date() },
    });
  return movie;
}
export const moviesRouter = router({
  genres: publicProcedure.query(() => getGenres()),
  browse: publicProcedure
    .input(
      z.object({
        query: z.string().trim().max(100).default(''),
        genre: z.number().int().min(0).default(0),
        sort: sortSchema.default('popular'),
        page: pageInput,
      }),
    )
    .query(async ({ input }) => {
      if (input.sort === 'watched' && communityConfigured()) {
        const db = getDb();
        const watched = db
          .select({ movieId: watchlistTable.movieId, total: count().as('total') })
          .from(watchlistTable)
          .where(eq(watchlistTable.status, 'watched'))
          .groupBy(watchlistTable.movieId)
          .as('watched');
        const condition = and(
          input.query
            ? ilike(moviesTable.title, `%${input.query.replace(/[%_\\]/g, '\\$&')}%`)
            : undefined,
          input.genre
            ? sql`exists (select 1 from jsonb_array_elements(${moviesTable.data}->'genres') g where (g->>'id')::int = ${input.genre})`
            : undefined,
        );
        const rows = await db
          .select({
            movie: moviesTable.data,
            total: sql<number>`coalesce(${watched.total},0)::int`,
          })
          .from(moviesTable)
          .leftJoin(watched, eq(watched.movieId, moviesTable.id))
          .where(condition)
          .orderBy(desc(sql`coalesce(${watched.total},0)`), moviesTable.title)
          .limit(12)
          .offset((input.page - 1) * 12);
        const [total] = await db.select({ value: count() }).from(moviesTable).where(condition);
        return {
          movies: rows.map((r) => ({ ...r.movie, watchedCount: r.total })),
          totalPages: Math.max(1, Math.ceil(total.value / 12)),
          totalResults: total.value,
          note: 'Ranked by watched entries in the Frame community. Only films saved by a member appear here.',
          sample: !hasTmdb(),
        };
      }
      const result = await browseMovies(input);
      if (communityConfigured() && result.movies.length) {
        const db = getDb();
        const counts = await db
          .select({ id: watchlistTable.movieId, total: count() })
          .from(watchlistTable)
          .where(eq(watchlistTable.status, 'watched'))
          .groupBy(watchlistTable.movieId);
        const map = new Map(counts.map((r) => [r.id, r.total]));
        result.movies = result.movies.map((m) => ({ ...m, watchedCount: map.get(m.id) ?? 0 }));
      }
      return result;
    }),
  detail: publicProcedure.input(z.object({ id: movieIdSchema })).query(async ({ input }) => {
    const movie = await getMovie(input.id);
    if (communityConfigured()) {
      const [value] = await getDb()
        .select({ total: count() })
        .from(watchlistTable)
        .where(and(eq(watchlistTable.movieId, input.id), eq(watchlistTable.status, 'watched')));
      movie.watchedCount = value.total;
    }
    return movie;
  }),
});
