'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Aperture, Film } from 'lucide-react';
import { api } from '@/utils/trpc/api';

export function AuthForm({ signup = false }: { signup?: boolean }) {
  const router = useRouter();
  const utils = api.useUtils();

  const me = api.auth.me.useQuery();

  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleAuthSuccess = async () => {
    await utils.invalidate();
    router.push('/');
    router.refresh();
  };

  const login = api.auth.login.useMutation({
    onSuccess: handleAuthSuccess,
  });

  const register = api.auth.signup.useMutation({
    onSuccess: handleAuthSuccess,
  });

  const busy = login.isPending || register.isPending;
  const error = login.error ?? register.error;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (signup) {
      register.mutate({ username, displayName, email, password });
    } else {
      login.mutate({ identifier, password });
    }
  };

  return (
    <div className="auth-layout">
      <section className="auth-story">
        <Aperture size={52} />

        <p className="eyebrow">YOUR FILMS, IN ONE PLACE</p>

        <h1>
          Keep track
          <br />
          of what you
          <br />
          <em>watch.</em>
        </h1>

        <p>
          Save films to your watchlist.
          <br />
          Keep a record of what you've seen.
          <br />
          Share your reviews.
        </p>

        <div className="auth-quote">
          Your watchlist.
          <br />
          Your reviews.
          <span>YOUR CINELIST ACCOUNT</span>
        </div>

        <Film className="auth-film-mark" size={180} />
      </section>

      <section className="auth-panel">
        <div className="auth-form-wrap">
          <p className="eyebrow">
            {signup ? 'CREATE AN ACCOUNT' : 'SIGN IN'}
          </p>

          <h2>{signup ? 'Create your account.' : 'Welcome back.'}</h2>

          <p className="auth-subtitle">
            {signup
              ? 'Create an account to build your watchlist and share reviews.'
              : 'Sign in to access your watchlist and reviews.'}
          </p>

          {me.data && !me.data.configured && (
            <div className="preview-notice">
              This is a read-only preview. Connect Supabase to enable accounts, reviews,
              watchlists, and follows.
            </div>
          )}

          {me.isError && (
            <p className="field-error" role="alert">
              Unable to check account configuration. Please try again.
            </p>
          )}

          <form onSubmit={handleSubmit}>
            {signup ? (
              <>
                <label htmlFor="display-name">Display name</label>
                <input
                  id="display-name"
                  autoComplete="name"
                  required
                  maxLength={60}
                  placeholder="Your name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />

                <label htmlFor="username">Username</label>
                <input
                  id="username"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={24}
                  pattern="[a-zA-Z0-9_]+"
                  placeholder="Choose a username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />

                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </>
            ) : (
              <>
                <label htmlFor="identifier">Username or email</label>
                <input
                  id="identifier"
                  autoComplete="username"
                  required
                  placeholder="Your username or email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </>
            )}

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={signup ? 'new-password' : 'current-password'}
              required
              minLength={signup ? 8 : 1}
              maxLength={128}
              placeholder={signup ? 'At least 8 characters' : 'Your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {error && (
              <p className="field-error" role="alert">
                {error.message}
              </p>
            )}

            <button
              type="submit"
              className="button primary"
              disabled={busy || me.isLoading || !me.data?.configured}
            >
              {busy ? 'Please wait...' : signup ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <p className="auth-switch">
            {signup ? 'Already have an account?' : 'New to CineList?'}{' '}
            <Link href={signup ? '/login' : '/signup'}>
              {signup ? 'Sign in' : 'Create an account'}
            </Link>
          </p>

          <Link href="/" className="back-link">
            Browse films
          </Link>
        </div>
      </section>
    </div>
  );
}
