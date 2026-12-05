'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Star,
  ChevronLeft,
  ChevronRight,
  Film,
  LoaderCircle,
} from 'lucide-react';

import type { Movie } from '@/server/models';
import { cn } from '@/utils/cn';

type PosterProps = {
  movie: Movie;
  className?: string;
  priority?: boolean;
};

export function Poster({
  movie,
  className = '',
  priority = false,
}: PosterProps) {
  const [broken, setBroken] = useState(false);

  const posterUrl = movie.posterPath ? `https://image.tmdb.org/t/p/w500${movie.posterPath}` : null;

  return (
    <div className={cn('poster', className)}>
      {posterUrl && !broken ? (
        <img
          src={posterUrl}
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
  const safeRating = Math.max(0, Math.min(5, rating));

  return (
    <span
      className="stars"
      role="img"
      aria-label={`${safeRating} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const filled = index < safeRating;

        return (
          <Star
            key={index}
            size={14}
            fill={filled ? 'currentColor' : 'none'}
            className={filled ? '' : 'star-empty'}
          />
        );
      })}
    </span>
  );
}

type PaginationProps = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  busy?: boolean;
};

export function Pagination({
  page,
  totalPages,
  onChange,
  busy = false,
}: PaginationProps) {
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        type="button"
        className="button secondary"
        onClick={() => onChange(page - 1)}
        disabled={!hasPrevious || busy}
      >
        <ChevronLeft size={16} />
        Previous
      </button>

      <span aria-live="polite">
        Page <strong>{page}</strong> of {totalPages}
      </span>

      <button
        type="button"
        className="button secondary"
        onClick={() => onChange(page + 1)}
        disabled={!hasNext || busy}
      >
        Next
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

export function Loading({
  label = 'Finding a good story...',
}: {
  label?: string;
}) {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={22} />
      {label}
    </div>
  );
}

type ErrorMessageProps = {
  message: string;
  retry?: () => void;
};

export function ErrorMessage({
  message,
  retry,
}: ErrorMessageProps) {
  return (
    <div className="error-box" role="alert">
      <p>{message}</p>

      {retry && (
        <button
          type="button"
          className="button secondary"
          onClick={retry}
        >
          Try again
        </button>
      )}
    </div>
  );
}

type EmptyProps = {
  title: string;
  children?: ReactNode;
};

export function Empty({ title, children }: EmptyProps) {
  return (
    <div className="empty">
      <Film size={32} />

      <h3>{title}</h3>

      {children && <p>{children}</p>}
    </div>
  );
}

export function MovieMeta({ movie }: { movie: Movie }) {
  const releaseYear = movie.releaseDate?.slice(0, 4) || 'TBA';

  const runtime = movie.runtime
    ? `${movie.runtime} min`
    : 'Runtime unavailable';

  return (
    <span className="movie-meta">
      {releaseYear}
      <span>·</span>
      {runtime}
    </span>
  );
}
