'use client';

import Link from 'next/link';

import { api } from '@/utils/trpc/api';

export function FollowButton({ id }: { id: string }) {
  const utils = api.useUtils();

  const me = api.auth.me.useQuery();

  const isAuthenticated = Boolean(me.data?.profile);
  const isOwnProfile = me.data?.profile?.id === id;

  const following = api.community.isFollowing.useQuery(
    { id },
    {
      enabled: isAuthenticated && !isOwnProfile,
    },
  );

  const mutation = api.community.setFollow.useMutation({
    onSuccess: async () => {
      await utils.invalidate();
    },
  });

  function handleFollowToggle() {
    mutation.mutate({
      id,
      following: !following.data,
    });
  }

  if (isOwnProfile) {
    return null;
  }

  if (me.isLoading) {
    return null;
  }

  if (!isAuthenticated) {
    return (
      <Link href="/login" className="follow-link">
        Follow
      </Link>
    );
  }

  return (
    <div>
      <button
        type="button"
        className={`follow-link ${
          following.data ? 'is-following' : ''
        }`}
        disabled={mutation.isPending || following.isLoading}
        aria-pressed={Boolean(following.data)}
        onClick={handleFollowToggle}
      >
        {mutation.isPending
          ? 'Please wait...'
          : following.data
            ? 'Following'
            : 'Follow'}
      </button>

      {following.error && (
        <small role="alert" className="field-error">
          {following.error.message}
        </small>
      )}

      {mutation.error && (
        <small role="alert" className="field-error">
          {mutation.error.message}
        </small>
      )}
    </div>
  );
}
