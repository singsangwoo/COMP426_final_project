'use client';
import { useState } from 'react';
import { Star, ChevronLeft, ChevronRight, Film, LoaderCircle } from 'lucide-react';
import type { Movie } from '@/server/models';
import { cn } from '@/utils/cn';
export function Poster({
  movie,
  className = '',
  priority = false,
}: {
  movie: Movie;
  className?: string;
  priority?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={cn('poster', className)}>
      {movie.posterPath && !broken ? (
        <img
          src={`https://image.tmdb.org/t/p/w500${movie.posterPath}`}
          alt={`${movie.title} poster`}
          loading={priority ? 'eager' : 'lazy'}
          onError={() => setBroken(true)}
        />
      ) : (
        <div className="poster-fallback">
          <Film size={36} />
          <span>{movie.title}</span>
        </div>
      )}
    </div>
  );
}
export function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={14}
          fill={i < rating ? 'currentColor' : 'none'}
          className={i < rating ? '' : 'star-empty'}
        />
      ))}
    </span>
  );
}
export function Pagination({
  page,
  totalPages,
  onChange,
  busy = false,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  busy?: boolean;
}) {
  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        className="button secondary"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1 || busy}
      >
        <ChevronLeft size={16} />
        Previous
      </button>
      <span>
        Page <strong>{page}</strong> of {totalPages}
      </span>
      <button
        className="button secondary"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages || busy}
      >
        Next
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}
export function Loading({ label = 'Finding a good story...' }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={22} />
      {label}
    </div>
  );
}
export function ErrorMessage({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="error-box" role="alert">
      <p>{message}</p>
      {retry && (
        <button className="button secondary" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <Film size={32} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
export function MovieMeta({ movie }: { movie: Movie }) {
  return (
    <span className="movie-meta">
      {movie.releaseDate.slice(0, 4) || 'TBA'}
      <span>·</span>
      {movie.runtime ? `${movie.runtime} min` : 'Runtime unavailable'}
    </span>
  );
}
