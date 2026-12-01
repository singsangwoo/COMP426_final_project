'use client';
import Link from 'next/link';
import { Bookmark, Check, Star, Eye } from 'lucide-react';
import type { Movie } from '@/server/models';
import { api } from '@/utils/trpc/api';
import { Poster, MovieMeta } from './ui';
export function MovieCard({ movie, compact = false }: { movie: Movie; compact?: boolean }) {
  const utils = api.useUtils();
  const me = api.auth.me.useQuery();
  const library = api.community.library.useQuery({}, { enabled: Boolean(me.data?.profile) });
  const entry = library.data?.find((e) => e.movieId === movie.id);
  const save = api.community.setStatus.useMutation({ onSuccess: () => utils.invalidate() });
  const wanted = entry?.status === 'want_to_watch';
  const watched = entry?.status === 'watched';
  return (
    <article className={`movie-card ${compact ? 'movie-card-compact' : ''}`}>
      <div className="movie-art">
        <Link href={`/movie/${movie.id}`}>
          <Poster movie={movie} />
        </Link>
        <span className="rating-chip">
          <Star size={12} fill="currentColor" />
          {movie.rating.toFixed(1)}
        </span>
        {me.data?.profile ? (
          <button
            className={`save-button ${wanted || watched ? 'saved' : ''}`}
            disabled={save.isPending}
            title={
              wanted ? 'Remove from watchlist' : watched ? 'Move to watchlist' : 'Want to watch'
            }
            aria-label={`${wanted ? 'Remove' : 'Save'} ${movie.title}`}
            onClick={() =>
              save.mutate({ movieId: movie.id, status: wanted ? null : 'want_to_watch' })
            }
          >
            {watched ? (
              <Check size={18} />
            ) : (
              <Bookmark size={18} fill={wanted ? 'currentColor' : 'none'} />
            )}
          </button>
        ) : (
          <Link href="/login" className="save-button" aria-label={`Sign in to save ${movie.title}`}>
            <Bookmark size={18} />
          </Link>
        )}
      </div>
      <div className="movie-card-body">
        <Link href={`/movie/${movie.id}`}>
          <h3>{movie.title}</h3>
        </Link>
        <MovieMeta movie={movie} />
        <div className="genre-line">
          {movie.genres
            .slice(0, 2)
            .map((g) => g.name)
            .join(' / ')}
        </div>
        {!compact && (
          <>
            <p className="movie-summary">{movie.overview || 'No synopsis available yet.'}</p>
            <span className="watch-count">
              <Eye size={13} />
              {movie.watchedCount} community watches
            </span>
          </>
        )}
        {save.error && (
          <p role="alert" className="field-error">
            {save.error.message}
          </p>
        )}
      </div>
    </article>
  );
}
