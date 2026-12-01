'use client';
import Link from 'next/link';
import { api } from '@/utils/trpc/api';
export function FollowButton({ id }: { id: string }) {
  const utils = api.useUtils();
  const me = api.auth.me.useQuery();
  const following = api.community.isFollowing.useQuery(
    { id },
    { enabled: Boolean(me.data?.profile) },
  );
  const mutation = api.community.setFollow.useMutation({ onSuccess: () => utils.invalidate() });
  if (me.data?.profile?.id === id) return null;
  if (!me.data?.profile)
    return (
      <Link href="/login" className="follow-link">
        Follow
      </Link>
    );
  return (
    <div>
      <button
        className={`follow-link ${following.data ? 'is-following' : ''}`}
        disabled={mutation.isPending || following.isLoading}
        onClick={() => mutation.mutate({ id, following: !following.data })}
      >
        {following.data ? 'Following' : 'Follow'}
      </button>
      {mutation.error && (
        <small role="alert" className="field-error">
          {mutation.error.message}
        </small>
      )}
    </div>
  );
}
