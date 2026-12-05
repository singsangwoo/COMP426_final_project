'use client';

import Link from 'next/link';

import type { Review } from '@/server/models';
import { Poster, Stars } from './ui';
import { FollowButton } from './follow-button';

type ReviewCardProps = {
  review: Review;
};

function formatReviewDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function ReviewCard({ review }: ReviewCardProps) {
  const author = review.author;
  const movie = review.movie;

  const avatarInitial =
    author.displayName?.slice(0, 1).toUpperCase() || '?';

  const releaseYear = movie.releaseDate?.slice(0, 4);

  return (
    <article className="review-card">
      <div className="review-heading">
        <Link
          href={`/profile/${author.id}`}
          className="review-author"
          aria-label={`View ${author.displayName}'s profile`}
        >
          <span className="avatar">{avatarInitial}</span>

          <span>
            <strong>{author.displayName}</strong>
            <span className="muted">@{author.username}</span>
          </span>
        </Link>

        <FollowButton id={author.id} />
      </div>

      <div className="review-content">
        <Link
          href={`/movie/${review.movieId}`}
          className="review-poster"
          aria-label={`View ${movie.title}`}
        >
          <Poster movie={movie} />
        </Link>

        <div>
          <Link href={`/movie/${review.movieId}`}>
            <h3>
              {movie.title}{' '}
              {releaseYear && (
                <span className="year">{releaseYear}</span>
              )}
            </h3>
          </Link>

          <Stars rating={review.rating} />

          <p className="review-copy">{review.content}</p>

          <time
            className="review-date"
            dateTime={review.createdAt}
          >
            {formatReviewDate(review.createdAt)}
          </time>
        </div>
      </div>
    </article>
  );
}
