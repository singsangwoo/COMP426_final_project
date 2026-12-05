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

// Get the available movie genres.
const getMovieGenres = publicProcedure.query(() => getGenres());

// Search, filter, sort, and paginate movies.
const getMovieList = publicProcedure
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
      const watchCounts = db
        .select({ movieId: watchlistTable.movieId, total: count().as('total') })
        .from(watchlistTable)
        .where(eq(watchlistTable.status, 'watched'))
        .groupBy(watchlistTable.movieId)
        .as('watch_counts');
      const movieFilters = and(
        input.query
          ? ilike(moviesTable.title, `%${input.query.replace(/[%_\\]/g, '\\$&')}%`)
          : undefined,
        input.genre
          ? sql`exists (select 1 from jsonb_array_elements(${moviesTable.data}->'genres') g where (g->>'id')::int = ${input.genre})`
          : undefined,
      );
      const rankedMovies = await db
        .select({
          movie: moviesTable.data,
          total: sql<number>`coalesce(${watchCounts.total},0)::int`,
        })
        .from(moviesTable)
        .leftJoin(watchCounts, eq(watchCounts.movieId, moviesTable.id))
        .where(movieFilters)
        .orderBy(desc(sql`coalesce(${watchCounts.total},0)`), moviesTable.title)
        .limit(12)
        .offset((input.page - 1) * 12);
      const totalMovies = await db.$count(moviesTable, movieFilters);
      return {
        movies: rankedMovies.map(({ movie, total }) => ({ ...movie, watchedCount: total })),
        totalPages: Math.max(1, Math.ceil(totalMovies / 12)),
        totalResults: totalMovies,
        note: 'Ranked by watched entries in the Frame community. Only films saved by a member appear here.',
        sample: !hasTmdb(),
      };
    }
    const result = await browseMovies(input);
    if (communityConfigured() && result.movies.length) {
      const db = getDb();
      const watchedMovies = await db
        .select({ id: watchlistTable.movieId, total: count() })
        .from(watchlistTable)
        .where(eq(watchlistTable.status, 'watched'))
        .groupBy(watchlistTable.movieId);
      const watchCountsByMovie = new Map(watchedMovies.map(({ id, total }) => [id, total]));
      result.movies = result.movies.map((movie) => ({
        ...movie,
        watchedCount: watchCountsByMovie.get(movie.id) ?? 0,
      }));
    }
    return result;
  });

// Get one movie and its community watch count.
const getMovieDetails = publicProcedure
  .input(z.object({ id: movieIdSchema }))
  .query(async ({ input }) => {
    const movie = await getMovie(input.id);
    if (communityConfigured()) {
      const db = getDb();
      movie.watchedCount = await db.$count(
        watchlistTable,
        and(eq(watchlistTable.movieId, input.id), eq(watchlistTable.status, 'watched')),
      );
    }
    return movie;
  });

export const moviesRouter = router({
  genres: getMovieGenres,
  browse: getMovieList,
  detail: getMovieDetails,
});
