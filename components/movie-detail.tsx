'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bookmark, Check, Star, Clock, Eye, CalendarDays } from 'lucide-react';
import { api } from '@/utils/trpc/api';
import { Poster, Loading, ErrorMessage, Empty, Pagination } from './ui';
import { ReviewCard } from './review-card';
import { ReviewEditor } from './review-editor';

export function MovieDetail({ id }: { id: number }) {
  const utils = api.useUtils();
  const [page, setPage] = useState(1);

  const film = api.movies.detail.useQuery({ id });
  const me = api.auth.me.useQuery();

  const isAuthenticated = Boolean(me.data?.profile);

  const library = api.community.library.useQuery(
    {},
    { enabled: isAuthenticated },
  );

  const mine = api.community.myReview.useQuery(
    { movieId: id },
    { enabled: isAuthenticated },
  );

  const feed = api.community.feed.useQuery({ movieId: id, page });

  const status = library.data?.find((entry) => entry.movieId === id)?.status;

  const save = api.community.setStatus.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.community.library.invalidate(),
        utils.movies.detail.invalidate({ id }),
      ]);
    },
  });

  const toggleStatus = (target: 'want_to_watch' | 'watched') => {
    save.mutate({
      movieId: id,
      status: status === target ? null : target,
    });
  };

  if (film.isLoading) {
    return <Loading label="Setting the scene..." />;
  }

  if (film.error) {
    return (
      <div className="page-shell">
        <ErrorMessage
          message={film.error.message}
          retry={() => film.refetch()}
        />
      </div>
    );
  }

  if (!film.data) return null;

  const movie = film.data;

  return (
    <div className="page-shell detail-page">
      <Link className="back-link" href="/">
        Back to discovery
      </Link>

      <section className="film-hero">
        <div className="detail-poster">
          <Poster movie={movie} priority />
        </div>

        <div className="film-info">
          <p className="eyebrow">
            {movie.releaseDate?.slice(0, 4) || 'COMING SOON'} ·{' '}
            {movie.genres.map((g) => g.name).join(' / ')}
          </p>

          <h1>{movie.title}</h1>

          {movie.tagline && <p className="tagline">{movie.tagline}</p>}

          <div className="film-facts">
            <span>
              <Star size={17} fill="currentColor" className="accent" />
              <strong>{movie.rating.toFixed(1)}</strong>
              <small>TMDB</small>
            </span>

            <span>
              <Clock size={16} />
              {movie.runtime ? `${movie.runtime} min` : 'Runtime unavailable'}
            </span>

            <span>
              <CalendarDays size={16} />
              {movie.releaseDate || 'TBA'}
            </span>

            <span>
              <Eye size={16} />
              {movie.watchedCount} watched
            </span>
          </div>

          <p className="film-overview">
            {movie.overview || 'No synopsis is available for this film yet.'}
          </p>

          <dl className="film-credits">
            <div>
              <dt>DIRECTED BY</dt>
              <dd>{movie.director || 'Not listed'}</dd>
            </div>

            {Boolean(movie.cast?.length) && (
              <div>
                <dt>STARRING</dt>
                <dd>{movie.cast?.join(', ')}</dd>
              </div>
            )}
          </dl>

          <div className="film-actions">
            {me.isLoading ? (
              <Loading />
            ) : isAuthenticated ? (
              <>
                <button
                  type="button"
                  className={`button ${status === 'want_to_watch' ? 'primary' : 'secondary'}`}
                  disabled={save.isPending || library.isLoading}
                  onClick={() => toggleStatus('want_to_watch')}
                >
                  <Bookmark size={17} />
                  {status === 'want_to_watch' ? 'On your watchlist' : 'Want to watch'}
                </button>

                <button
                  type="button"
                  className={`button ${status === 'watched' ? 'primary' : 'secondary'}`}
                  disabled={save.isPending || library.isLoading}
                  onClick={() => toggleStatus('watched')}
                >
                  <Check size={17} />
                  {status === 'watched' ? 'Watched' : 'Mark as watched'}
                </button>
              </>
            ) : (
              <>
                <Link className="button primary" href="/login">
                  <Bookmark size={17} />
                  Want to watch
                </Link>

                <Link className="button secondary" href="/login">
                  <Check size={17} />
                  Mark as watched
                </Link>
              </>
            )}
          </div>

          {save.error && (
            <p role="alert" className="field-error">
              {save.error.message}
            </p>
          )}
        </div>
      </section>

      <div className="detail-columns">
        <section>
          <div className="section-title">
            <h2>The conversation</h2>
            <span className="result-count">
              {feed.data?.total ?? 0} reviews
            </span>
          </div>

          {feed.data?.sample && (
            <p className="sample-label">Sample community reviews</p>
          )}

          {feed.isLoading ? (
            <Loading />
          ) : feed.error ? (
            <ErrorMessage message={feed.error.message} />
          ) : feed.data?.reviews.length ? (
            <>
              <div className="review-feed">
                {feed.data.reviews.map((review) => (
                  <ReviewCard key={review.id} review={review} />
                ))}
              </div>

              <Pagination
                page={page}
                totalPages={feed.data.totalPages}
                onChange={setPage}
                busy={feed.isFetching}
              />
            </>
          ) : (
            <Empty title="Be the first to share your take">
              What did this story leave you thinking about?
            </Empty>
          )}
        </section>

        <aside className="review-sidebar">
          <p className="eyebrow">YOUR POINT OF VIEW</p>

          <h2>
            Leave a little
            <br />
            of your perspective.
          </h2>

          {me.isLoading ? (
            <Loading />
          ) : isAuthenticated ? (
            mine.isLoading ? (
              <Loading />
            ) : mine.error ? (
              <ErrorMessage message={mine.error.message} />
            ) : (
              <ReviewEditor
                key={mine.data?.createdAt ?? 'new'}
                movieId={id}
                existing={mine.data ?? null}
              />
            )
          ) : (
            <>
              <p>Some films stay with you. Tell us why.</p>

              <Link href="/login" className="button primary">
                Sign in to write a review
              </Link>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
