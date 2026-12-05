'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Search, MessageSquare } from 'lucide-react';
import Link from 'next/link';
import { keepPreviousData } from '@tanstack/react-query';

import { api } from '@/utils/trpc/api';
import { ReviewCard } from './review-card';
import { Loading, ErrorMessage, Empty, Pagination } from './ui';

export function ReviewsPage() {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [following, setFollowing] = useState(false);
  const [page, setPage] = useState(1);

  const me = api.auth.me.useQuery();

  const feed = api.community.feed.useQuery(
    {
      query,
      following,
      page,
    },
    {
      placeholderData: keepPreviousData,
    },
  );

  const isAuthenticated = Boolean(me.data?.profile);
  const requiresLogin = following && !isAuthenticated;

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setQuery(draft.trim());
    setPage(1);
  }

  function handleFilterChange(nextFollowing: boolean) {
    setFollowing(nextFollowing);
    setPage(1);
  }

  return (
    <div className="page-shell narrow">
      <section className="page-intro">
        <p className="eyebrow">
          THE FILM ENDS. THE CONVERSATION DOESN’T.
        </p>

        <h1>
          Through another <em>lens.</em>
        </h1>

        <p>
          Honest takes, unexpected favorites, and people who love a good story.
        </p>
      </section>

      <div className="feed-toolbar">
        <div className="tab-row">
          <button
            type="button"
            className={!following ? 'selected' : ''}
            aria-pressed={!following}
            onClick={() => handleFilterChange(false)}
          >
            All reviews
          </button>

          <button
            type="button"
            className={following ? 'selected' : ''}
            aria-pressed={following}
            onClick={() => handleFilterChange(true)}
          >
            Following
          </button>
        </div>

        <form className="search-box" onSubmit={handleSearch}>
          <Search size={18} />

          <input
            aria-label="Search reviews by movie or reviewer"
            placeholder="Film or reviewer..."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />

          <button type="submit">Search</button>
        </form>
      </div>

      {!following && isAuthenticated && (
        <p className="query-note">
          Reviews from people you follow appear first.
        </p>
      )}

      {feed.data?.sample && (
        <p className="sample-label">
          Sample reviews · connect Supabase to join the conversation
        </p>
      )}

      {requiresLogin ? (
        <Empty title="Your people, your perspective">
          <Link href="/login" className="text-link">
            Sign in
          </Link>{' '}
          to see reviews from people you follow.
        </Empty>
      ) : feed.isLoading ? (
        <Loading label="Opening the conversation..." />
      ) : feed.error ? (
        <ErrorMessage
          message={feed.error.message}
          retry={() => feed.refetch()}
        />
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
        <Empty title="No reviews here yet">
          Search for another film or reviewer, or follow someone whose taste you love.
        </Empty>
      )}

      <div className="feed-end">
        <MessageSquare size={18} />
        A different perspective makes a better movie night.
      </div>
    </div>
  );
}
