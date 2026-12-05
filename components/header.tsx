'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Aperture,
  Search,
  MessageSquare,
  Library,
  LogOut,
} from 'lucide-react';

import { api } from '@/utils/trpc/api';
import { cn } from '@/utils/cn';

export function Header() {
  const pathname = usePathname();
  const router = useRouter();

  const utils = api.useUtils();

  const me = api.auth.me.useQuery();
  const profile = me.data?.profile;

  const logout = api.auth.logout.useMutation({
    onSuccess: async () => {
      await utils.invalidate();
      router.push('/');
      router.refresh();
    },
  });

  const isDiscoverActive =
    pathname === '/' || pathname === '/search';

  const isReviewsActive = pathname === '/reviews';

  const isProfileActive = pathname.startsWith('/profile');

  const libraryHref = profile
    ? `/profile/${profile.id}`
    : '/library';

  function handleLogout() {
    logout.mutate();
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="Frame home">
          <Aperture size={30} />

          <span>
            frame<span className="brand-dot">.</span>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Main navigation">
          <Link
            className={cn(
              'nav-link',
              isDiscoverActive && 'active',
            )}
            href="/"
          >
            <Search size={17} />
            Discover
          </Link>

          <Link
            className={cn(
              'nav-link',
              isReviewsActive && 'active',
            )}
            href="/reviews"
          >
            <MessageSquare size={17} />
            Reviews
          </Link>

          <Link
            className={cn(
              'nav-link',
              isProfileActive && 'active',
            )}
            href={libraryHref}
          >
            <Library size={17} />
            My library
          </Link>
        </nav>

        <div className="header-account">
          {profile ? (
            <>
              <Link
                href={`/profile/${profile.id}`}
                className="account-link"
              >
                <span className="avatar small">
                  {profile.displayName?.slice(0, 1).toUpperCase() || '?'}
                </span>

                <span>{profile.username}</span>
              </Link>

              <button
                type="button"
                className="icon-button"
                onClick={handleLogout}
                disabled={logout.isPending}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="login-link">
                Log in
              </Link>

              <Link
                href="/signup"
                className="button primary compact"
              >
                Join the club
              </Link>
            </>
          )}
        </div>
      </div>

      {logout.error && (
        <p role="alert" className="header-error">
          {logout.error.message}
        </p>
      )}
    </header>
  );
}
