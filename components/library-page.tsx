'use client';

import Link from 'next/link';

import { api } from '@/utils/trpc/api';
import { Loading } from './ui';
import { ProfilePage } from './profile-page';

export function LibraryPage() {
  const me = api.auth.me.useQuery();

  if (me.isLoading) {
    return <Loading />;
  }

  if (me.data?.profile) {
    return <ProfilePage id={me.data.profile.id} />;
  }

  return <LibraryWelcome configured={me.data?.configured ?? true} />;
}

function LibraryWelcome({
  configured,
}: {
  configured: boolean;
}) {
  return (
    <div className="page-shell library-welcome">
      <p className="eyebrow">YOUR PERSONAL FILM DIARY</p>

      <h1>
        A home for the films
        <br />
        you <em>love.</em>
      </h1>

      <p>
        Keep a watchlist, remember what you’ve watched, and share your perspective.
      </p>

      <Link className="button primary" href="/login">
        Sign in to your library
      </Link>

      {!configured && (
        <Link
          className="text-link"
          href="/profile/11111111-1111-4111-8111-111111111111"
        >
          Explore a sample profile
        </Link>
      )}
    </div>
  );
}
