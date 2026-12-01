import 'server-only';
import { z } from 'zod';
import { unstable_cache } from 'next/cache';
import { demoMovies, genres as fallbackGenres } from './data/demo';
import type { Movie, MovieSort } from './models';
const rawMovie = z.object({
  id: z.number(),
  title: z.string(),
  overview: z.string().nullish(),
  poster_path: z.string().nullable(),
  backdrop_path: z.string().nullable(),
  release_date: z.string().optional(),
  vote_average: z.number(),
  vote_count: z.number(),
  genre_ids: z.array(z.number()).optional(),
  genres: z.array(z.object({ id: z.number(), name: z.string() })).optional(),
  runtime: z.number().nullable().optional(),
  tagline: z.string().optional(),
  credits: z
    .object({
      crew: z.array(z.object({ job: z.string(), name: z.string() })),
      cast: z.array(z.object({ name: z.string() })),
    })
    .optional(),
});
export const hasTmdb = () => Boolean(process.env.TMDB_READ_ACCESS_TOKEN);
async function tmdb(path: string, params: Record<string, string> = {}) {
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  for (const [k, v] of Object.entries({ language: 'en-US', ...params })) url.searchParams.set(k, v);
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${process.env.TMDB_READ_ACCESS_TOKEN}`,
      Accept: 'application/json',
    },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? 'TMDB rejected the API Read Access Token. Check your server environment.'
        : `The movie service is unavailable (${response.status}). Please try again.`,
    );
  return response.json() as Promise<unknown>;
}
export async function getGenres() {
  if (!hasTmdb()) return fallbackGenres;
  return z
    .object({ genres: z.array(z.object({ id: z.number(), name: z.string() })) })
    .parse(await tmdb('genre/movie/list')).genres;
}
function normalize(raw: z.infer<typeof rawMovie>, genres: typeof fallbackGenres): Movie {
  return {
    id: raw.id,
    title: raw.title,
    overview: raw.overview ?? '',
    posterPath: raw.poster_path,
    backdropPath: raw.backdrop_path,
    releaseDate: raw.release_date ?? '',
    rating: raw.vote_average,
    voteCount: raw.vote_count,
    runtime: raw.runtime ?? null,
    genres: raw.genres ?? genres.filter((g) => raw.genre_ids?.includes(g.id)),
    tagline: raw.tagline,
    director: raw.credits?.crew.find((c) => c.job === 'Director')?.name,
    cast: raw.credits?.cast.slice(0, 6).map((c) => c.name) ?? [],
    watchedCount: 0,
  };
}
export async function getMovie(id: number): Promise<Movie> {
  if (!hasTmdb()) {
    const movie = demoMovies.find((m) => m.id === id);
    if (!movie) throw new Error('Movie not found in the sample catalogue.');
    return movie;
  }
  return normalize(
    rawMovie.parse(await tmdb(`movie/${id}`, { append_to_response: 'credits' })),
    await getGenres(),
  );
}
const searchCandidates = unstable_cache(
  async (query: string) => {
    const schema = z.object({ results: z.array(rawMovie), total_pages: z.number() });
    const first = schema.parse(
      await tmdb('search/movie', { query, include_adult: 'false', page: '1' }),
    );
    const pages = Math.min(first.total_pages, 10);
    const results = [...first.results];
    for (let offset = 2; offset <= pages; offset += 3) {
      const batches = await Promise.all(
        Array.from({ length: Math.min(3, pages - offset + 1) }, (_, i) =>
          tmdb('search/movie', { query, include_adult: 'false', page: String(offset + i) }).then(
            (v) => schema.parse(v).results,
          ),
        ),
      );
      results.push(...batches.flat());
    }
    return { results, truncated: first.total_pages > 10 };
  },
  ['movie-search'],
  { revalidate: 300 },
);
export function sortMovies(movies: Movie[], sort: MovieSort) {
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
export async function browseMovies(input: {
  query: string;
  genre: number;
  sort: MovieSort;
  page: number;
}) {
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
    return {
      movies: matching.slice((input.page - 1) * pageSize, input.page * pageSize),
      totalPages: Math.max(1, Math.ceil(matching.length / pageSize)),
      totalResults: matching.length,
      note: null as string | null,
      sample: true,
    };
  }
  if (input.query) {
    const [candidate, genres] = await Promise.all([searchCandidates(input.query), getGenres()]);
    const matching = sortMovies(
      candidate.results
        .map((m) => normalize(m, genres))
        .filter((m) => !input.genre || m.genres.some((g) => g.id === input.genre)),
      input.sort,
    );
    const pageMovies = matching.slice((input.page - 1) * pageSize, input.page * pageSize);
    return {
      movies: await Promise.all(pageMovies.map((m) => getMovie(m.id))),
      totalPages: Math.max(1, Math.ceil(matching.length / pageSize)),
      totalResults: matching.length,
      note: candidate.truncated
        ? 'Showing the first 200 title matches. Narrow your search to include every match.'
        : null,
      sample: false,
    };
  }
  const sortMap = {
    popular: 'popularity.desc',
    rating: 'vote_average.desc',
    watched: 'popularity.desc',
    title: 'title.asc',
    release: 'primary_release_date.desc',
  };
  const raw = z
    .object({ results: z.array(rawMovie), total_pages: z.number(), total_results: z.number() })
    .parse(
      await tmdb('discover/movie', {
        page: String(input.page),
        sort_by: sortMap[input.sort],
        include_adult: 'false',
        'vote_count.gte': input.sort === 'rating' ? '200' : '5',
        ...(input.genre ? { with_genres: String(input.genre) } : {}),
        'primary_release_date.lte': new Date().toISOString().slice(0, 10),
      }),
    );
  return {
    movies: await Promise.all(raw.results.map((m) => getMovie(m.id))),
    totalPages: Math.min(500, raw.total_pages),
    totalResults: raw.total_results,
    note: null,
    sample: false,
  };
}
