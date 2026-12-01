'use client';
import Link from 'next/link';
import type { Review } from '@/server/models';
import { Poster, Stars } from './ui';
import { FollowButton } from './follow-button';
export function ReviewCard({ review }: { review: Review }) {
  return (
    <article className="review-card">
      <div className="review-heading">
        <Link href={`/profile/${review.author.id}`} className="review-author">
          <span className="avatar">{review.author.displayName.slice(0, 1)}</span>
          <span>
            <strong>{review.author.displayName}</strong>
            <span className="muted">@{review.author.username}</span>
          </span>
        </Link>
        <FollowButton id={review.author.id} />
      </div>
      <div className="review-content">
        <Link href={`/movie/${review.movieId}`} className="review-poster">
          <Poster movie={review.movie} />
        </Link>
        <div>
          <Link href={`/movie/${review.movieId}`}>
            <h3>
              {review.movie.title}{' '}
              <span className="year">{review.movie.releaseDate.slice(0, 4)}</span>
            </h3>
          </Link>
          <Stars rating={review.rating} />
          <p className="review-copy">{review.content}</p>
          <time className="review-date" dateTime={review.createdAt}>
            {new Date(review.createdAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            })}
          </time>
        </div>
      </div>
    </article>
  );
}
