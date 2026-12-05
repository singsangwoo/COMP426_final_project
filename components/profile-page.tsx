'use client';

import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  Eye,
  MessageSquare,
  Users,
  Pencil,
} from 'lucide-react';

import { api } from '@/utils/trpc/api';
import { MovieCard } from './movie-card';
import { ReviewCard } from './review-card';
import { FollowButton } from './follow-button';
import { Loading, ErrorMessage, Empty, Pagination } from './ui';

type ProfileTab =
  | 'watched'
  | 'want_to_watch'
  | 'reviews'
  | 'following'
  | 'followers';

const BASE_TABS = [
  { id: 'watched', name: 'Watched', icon: Eye },
  { id: 'want_to_watch', name: 'Watchlist', icon: Bookmark },
  { id: 'reviews', name: 'Reviews', icon: MessageSquare },
] as const;

const OWN_PROFILE_TABS = [
  { id: 'following', name: 'Following', icon: Users },
  { id: 'followers', name: 'Followers', icon: Users },
] as const;

export function ProfilePage({ id }: { id: string }) {
  const [tab, setTab] = useState<ProfileTab>('watched');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);

  const me = api.auth.me.useQuery();
  const profile = api.community.profile.useQuery({ id });

  const library = api.community.library.useQuery({ userId: id });

  const reviews = api.community.feed.useQuery({
    userId: id,
    page,
  });

  const own = me.data?.profile?.id === id;

  const follows = api.community.myFollows.useQuery(undefined, {
    enabled: own,
  });

  const watched = useMemo(
    () => library.data?.filter((entry) => entry.status === 'watched') ?? [],
    [library.data],
  );

  const wanted = useMemo(
    () =>
      library.data?.filter(
        (entry) => entry.status === 'want_to_watch',
      ) ?? [],
    [library.data],
  );

  const tabs = [
    ...BASE_TABS.map((item) => ({
      ...item,
      count:
        item.id === 'watched'
          ? watched.length
          : item.id === 'want_to_watch'
            ? wanted.length
            : reviews.data?.total ?? 0,
    })),
    ...(own
      ? OWN_PROFILE_TABS.map((item) => ({
          ...item,
          count:
            item.id === 'following'
              ? follows.data?.following.length ?? 0
              : follows.data?.followers.length ?? 0,
        }))
      : []),
  ];

  function handleTabChange(nextTab: ProfileTab) {
    setTab(nextTab);
    setPage(1);
  }

  if (profile.isLoading) {
    return <Loading label="Opening the film diary..." />;
  }

  if (profile.error) {
    return (
      <div className="page-shell">
        <ErrorMessage message={profile.error.message} />
      </div>
    );
  }

  if (!profile.data) {
    return (
      <div className="page-shell">
        <Empty title="Profile not found">
          This film diary may no longer be available.
        </Empty>
      </div>
    );
  }

  const user = profile.data;

  return (
    <div className="page-shell">
      <ProfileHeader
        user={user}
        own={own}
        editing={editing}
        onEdit={() => setEditing((current) => !current)}
      />

      {editing && own && (
        <ProfileEditor
          initial={{
            displayName: user.displayName,
            bio: user.bio ?? '',
          }}
          onDone={() => setEditing(false)}
        />
      )}

      <div className="profile-tabs">
        {tabs.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? 'selected' : ''}
              onClick={() => handleTabChange(item.id as ProfileTab)}
            >
              <Icon size={17} />
              {item.name}
              <span>{item.count}</span>
            </button>
          );
        })}
      </div>

      {(tab === 'watched' || tab === 'want_to_watch') && (
        <MovieCollection
          loading={library.isLoading}
          error={library.error?.message}
          movies={tab === 'watched' ? watched : wanted}
          tab={tab}
        />
      )}

      {tab === 'reviews' && (
        <ProfileReviews
          loading={reviews.isLoading}
          error={reviews.error?.message}
          reviews={reviews.data?.reviews ?? []}
          page={page}
          totalPages={reviews.data?.totalPages ?? 1}
          onPageChange={setPage}
        />
      )}

      {own && (tab === 'following' || tab === 'followers') && (
        <ProfilePeople
          loading={follows.isLoading}
          error={follows.error?.message}
          people={follows.data?.[tab] ?? []}
        />
      )}
    </div>
  );
}

function ProfileHeader({
  user,
  own,
  editing,
  onEdit,
}: {
  user: {
    id: string;
    displayName: string;
    username: string;
    bio: string | null;
    createdAt: string;
  };
  own: boolean;
  editing: boolean;
  onEdit: () => void;
}) {
  return (
    <section className="profile-hero">
      <span className="avatar profile-avatar">
        {user.displayName?.slice(0, 1).toUpperCase() || '?'}
      </span>

      <div className="profile-copy">
        <p className="eyebrow">A LIFE IN FILMS</p>
        <h1>{user.displayName}</h1>
        <p className="handle">@{user.username}</p>

        <p className="bio">
          {user.bio || 'Every great film diary starts with one good movie.'}
        </p>

        <span className="muted">
          Member since{' '}
          {new Date(user.createdAt).toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          })}
        </span>
      </div>

      {own ? (
        <button
          type="button"
          className="button secondary"
          onClick={onEdit}
          aria-expanded={editing}
        >
          <Pencil size={15} />
          {editing ? 'Close editor' : 'Edit profile'}
        </button>
      ) : (
        <FollowButton id={user.id} />
      )}
    </section>
  );
}

function MovieCollection({
  loading,
  error,
  movies,
  tab,
}: {
  loading: boolean;
  error?: string;
  movies: Array<{
    movieId: number;
    movie: any;
  }>;
  tab: 'watched' | 'want_to_watch';
}) {
  if (loading) return <Loading />;

  if (error) {
    return <ErrorMessage message={error} />;
  }

  if (!movies.length) {
    return (
      <Empty
        title={
          tab === 'watched'
            ? 'A story waiting to begin'
            : 'A little room for possibility'
        }
      >
        Explore films and start building a collection.
      </Empty>
    );
  }

  return (
    <div className="movie-grid">
      {movies.map((entry) => (
        <MovieCard key={entry.movieId} movie={entry.movie} />
      ))}
    </div>
  );
}

function ProfileReviews({
  loading,
  error,
  reviews,
  page,
  totalPages,
  onPageChange,
}: {
  loading: boolean;
  error?: string;
  reviews: any[];
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (loading) return <Loading />;

  if (error) {
    return <ErrorMessage message={error} />;
  }

  if (!reviews.length) {
    return (
      <Empty title="No reviews yet">
        The next great conversation could start here.
      </Empty>
    );
  }

  return (
    <>
      <div className="review-feed">
        {reviews.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        onChange={onPageChange}
      />
    </>
  );
}

function ProfilePeople({
  loading,
  error,
  people,
}: {
  loading: boolean;
  error?: string;
  people: Array<{
    id: string;
    displayName: string;
    username: string;
  }>;
}) {
  if (loading) return <Loading />;

  if (error) {
    return <ErrorMessage message={error} />;
  }

  if (!people.length) {
    return (
      <Empty title="Your film circle starts here">
        Find reviewers you connect with on the Reviews page.
      </Empty>
    );
  }

  return (
    <div className="people-grid">
      {people.map((person) => (
        <div className="person-card" key={person.id}>
          <Link
            href={`/profile/${person.id}`}
            className="review-author"
          >
            <span className="avatar">
              {person.displayName?.slice(0, 1).toUpperCase() || '?'}
            </span>

            <span>
              <strong>{person.displayName}</strong>
              <span className="muted">@{person.username}</span>
            </span>
          </Link>

          <FollowButton id={person.id} />
        </div>
      ))}
    </div>
  );
}

function ProfileEditor({
  initial,
  onDone,
}: {
  initial: {
    displayName: string;
    bio: string;
  };
  onDone: () => void;
}) {
  const [name, setName] = useState(initial.displayName);
  const [bio, setBio] = useState(initial.bio);

  const utils = api.useUtils();

  const update = api.community.updateProfile.useMutation({
    onSuccess: async () => {
      await utils.invalidate();
      onDone();
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    update.mutate({
      displayName: name.trim(),
      bio: bio.trim(),
    });
  }

  return (
    <form className="profile-editor" onSubmit={handleSubmit}>
      <label>
        Display name
        <input
          required
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>

      <label>
        Bio
        <textarea
          maxLength={300}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
      </label>

      <button
        type="submit"
        className="button primary"
        disabled={update.isPending || !name.trim()}
      >
        {update.isPending ? 'Saving...' : 'Save profile'}
      </button>

      {update.error && (
        <p role="alert" className="field-error">
          {update.error.message}
        </p>
      )}
    </form>
  );
}
