'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Bookmark, Eye, MessageSquare, Users, Pencil } from 'lucide-react';
import { api } from '@/utils/trpc/api';
import { MovieCard } from './movie-card';
import { ReviewCard } from './review-card';
import { FollowButton } from './follow-button';
import { Loading, ErrorMessage, Empty, Pagination } from './ui';
export function ProfilePage({ id }: { id: string }) {
  const [tab, setTab] = useState('watched');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const me = api.auth.me.useQuery();
  const profile = api.community.profile.useQuery({ id });
  const library = api.community.library.useQuery({ userId: id });
  const reviews = api.community.feed.useQuery({ userId: id, page });
  const own = me.data?.profile?.id === id;
  const follows = api.community.myFollows.useQuery(undefined, { enabled: own });
  if (profile.isLoading) return <Loading label="Opening the film diary..." />;
  if (profile.error)
    return (
      <div className="page-shell">
        <ErrorMessage message={profile.error.message} />
      </div>
    );
  if (!profile.data) return null;
  const user = profile.data;
  const watched = library.data?.filter((e) => e.status === 'watched') ?? [];
  const wanted = library.data?.filter((e) => e.status === 'want_to_watch') ?? [];
  const tabs = [
    { id: 'watched', name: 'Watched', icon: Eye, count: watched.length },
    { id: 'want_to_watch', name: 'Watchlist', icon: Bookmark, count: wanted.length },
    { id: 'reviews', name: 'Reviews', icon: MessageSquare, count: reviews.data?.total ?? 0 },
    ...(own
      ? [
          {
            id: 'following',
            name: 'Following',
            icon: Users,
            count: follows.data?.following.length ?? 0,
          },
          {
            id: 'followers',
            name: 'Followers',
            icon: Users,
            count: follows.data?.followers.length ?? 0,
          },
        ]
      : []),
  ];
  return (
    <div className="page-shell">
      <section className="profile-hero">
        <span className="avatar profile-avatar">{user.displayName.slice(0, 1)}</span>
        <div className="profile-copy">
          <p className="eyebrow">A LIFE IN FILMS</p>
          <h1>{user.displayName}</h1>
          <p className="handle">@{user.username}</p>
          <p className="bio">{user.bio || 'Every great film diary starts with one good movie.'}</p>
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
          <button className="button secondary" onClick={() => setEditing(!editing)}>
            <Pencil size={15} />
            Edit profile
          </button>
        ) : (
          <FollowButton id={id} />
        )}
      </section>
      {editing && own && <ProfileEditor initial={user} onDone={() => setEditing(false)} />}
      <div className="profile-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'selected' : ''}
            onClick={() => {
              setTab(t.id);
              setPage(1);
            }}
          >
            <t.icon size={17} />
            {t.name}
            <span>{t.count}</span>
          </button>
        ))}
      </div>
      {(tab === 'watched' || tab === 'want_to_watch') &&
        (library.isLoading ? (
          <Loading />
        ) : library.error ? (
          <ErrorMessage message={library.error.message} />
        ) : (tab === 'watched' ? watched : wanted).length ? (
          <div className="movie-grid">
            {(tab === 'watched' ? watched : wanted).map((e) => (
              <MovieCard key={e.movieId} movie={e.movie} />
            ))}
          </div>
        ) : (
          <Empty
            title={tab === 'watched' ? 'A story waiting to begin' : 'A little room for possibility'}
          >
            Explore films and start building a collection.
          </Empty>
        ))}
      {tab === 'reviews' &&
        (reviews.isLoading ? (
          <Loading />
        ) : reviews.error ? (
          <ErrorMessage message={reviews.error.message} />
        ) : reviews.data?.reviews.length ? (
          <>
            <div className="review-feed">
              {reviews.data.reviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </div>
            <Pagination page={page} totalPages={reviews.data.totalPages} onChange={setPage} />
          </>
        ) : (
          <Empty title="No reviews yet">The next great conversation could start here.</Empty>
        ))}
      {own &&
        (tab === 'following' || tab === 'followers') &&
        (follows.isLoading ? (
          <Loading />
        ) : follows.error ? (
          <ErrorMessage message={follows.error.message} />
        ) : follows.data?.[tab].length ? (
          <div className="people-grid">
            {follows.data[tab].map((person) => (
              <div className="person-card" key={person.id}>
                <Link href={`/profile/${person.id}`} className="review-author">
                  <span className="avatar">{person.displayName.slice(0, 1)}</span>
                  <span>
                    <strong>{person.displayName}</strong>
                    <span className="muted">@{person.username}</span>
                  </span>
                </Link>
                <FollowButton id={person.id} />
              </div>
            ))}
          </div>
        ) : (
          <Empty title="Your film circle starts here">
            Find reviewers you connect with on the Reviews page.
          </Empty>
        ))}
    </div>
  );
}
function ProfileEditor({
  initial,
  onDone,
}: {
  initial: { displayName: string; bio: string };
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
  return (
    <form
      className="profile-editor"
      onSubmit={(e) => {
        e.preventDefault();
        update.mutate({ displayName: name, bio });
      }}
    >
      <label>
        Display name
        <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Bio
        <textarea maxLength={300} value={bio} onChange={(e) => setBio(e.target.value)} />
      </label>
      <button className="button primary" disabled={update.isPending}>
        Save profile
      </button>
      {update.error && (
        <p role="alert" className="field-error">
          {update.error.message}
        </p>
      )}
    </form>
  );
}
