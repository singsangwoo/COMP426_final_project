import { z } from 'zod';
import { and, eq, ilike, sql, count, desc } from 'drizzle-orm';
import { publicProcedure, router } from '../trpc';
import { getMovie, getGenres, searchMovies, discoverMovies, hasTmdb } from '@/server/movies';
import { getDb, communityConfigured } from '@/server/db';
import { moviesTable, watchlistTable } from '@/server/db/schema';
import { movieIdSchema, pageInput, sortSchema, type Movie, type MovieSort } from '@/server/models';
import { demoMovies } from '@/server/data/demo';

// Sort sample movies and title-search results. Discovery sorting is sent to TMDB below.
function sortMovies(movies: Movie[], sort: MovieSort) {
  return [...movies].sort((a, b) =>
    sort === 'title'
      ? a.title.localeCompare(b.title)
      : sort === 'rating'
        ? b.rating - a.rating
        : sort === 'release'
          ? b.releaseDate.localeCompare(a.releaseDate)
          : sort === 'watched'
            ? b.watchedCount - a.watchedCount || b.rating - a.rating
            : b.voteCount - a.voteCount,
  );
}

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
    let result: {
      movies: Movie[];
      totalPages: number;
      totalResults: number;
      note: string | null;
      sample: boolean;
    };
    const pageSize = 12;
    if (!hasTmdb()) {
      const matching = sortMovies(
        demoMovies.filter(
          (m) =>
            m.title.toLowerCase().includes(input.query.toLowerCase()) &&
            (!input.genre || m.genres.some((g) => g.id === input.genre)),
        ),
        input.sort,
      );
      result = {
        movies: matching.slice((input.page - 1) * pageSize, input.page * pageSize),
        totalPages: Math.max(1, Math.ceil(matching.length / pageSize)),
        totalResults: matching.length,
        note: null as string | null,
        sample: true,
      };
    } else if (input.query) {
      const candidate = await searchMovies(input.query);
      const matching = sortMovies(
        candidate.movies.filter((m) => !input.genre || m.genres.some((g) => g.id === input.genre)),
        input.sort,
      );
      const pageMovies = matching.slice((input.page - 1) * pageSize, input.page * pageSize);
      result = {
        movies: await Promise.all(pageMovies.map((m) => getMovie(m.id))),
        totalPages: Math.max(1, Math.ceil(matching.length / pageSize)),
        totalResults: matching.length,
        note: candidate.truncated
          ? 'Showing the first 200 title matches. Narrow your search to include every match.'
          : null,
        sample: false,
      };
    } else {
      const sortMap = {
        popular: 'popularity.desc',
        rating: 'vote_average.desc',
        watched: 'popularity.desc',
        title: 'title.asc',
        release: 'primary_release_date.desc',
      };
      const discovered = await discoverMovies({
        page: String(input.page),
        sort_by: sortMap[input.sort],
        include_adult: 'false',
        'vote_count.gte': input.sort === 'rating' ? '200' : '5',
        ...(input.genre ? { with_genres: String(input.genre) } : {}),
        'primary_release_date.lte': new Date().toISOString().slice(0, 10),
      });
      result = {
        movies: await Promise.all(discovered.movies.map((m) => getMovie(m.id))),
        totalPages: Math.min(500, discovered.totalPages),
        totalResults: discovered.totalResults,
        note: null,
        sample: false,
      };
    }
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
