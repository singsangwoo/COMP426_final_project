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

        <p className="eyebrow">A PLACE FOR YOUR LOVE OF FILM</p>

        <h1>
          Some stories
          <br />
          are better
          <br />
          <em>shared.</em>
        </h1>

        <p>
          Your next favorite film.
          <br />
          Your next favorite conversation.
          <br />
          Your own little corner of cinema.
        </p>

        <div className="auth-quote">
          A watchlist full of possibilities.
          <br />A film diary full of memories.
          <span>YOUR NEXT CHAPTER STARTS HERE</span>
        </div>

        <Film className="auth-film-mark" size={180} />
      </section>

      <section className="auth-panel">
        <div className="auth-form-wrap">
          <p className="eyebrow">
            {signup ? 'ROLL THE OPENING CREDITS' : 'GOOD TO SEE YOU AGAIN'}
          </p>

          <h2>{signup ? 'Join the club.' : 'Welcome back.'}</h2>

          <p className="auth-subtitle">
            {signup
              ? 'Make room for more great stories.'
              : 'Your film diary is right where you left it.'}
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

                <label htmlFor="username">Username / ID</label>
                <input
                  id="username"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={24}
                  pattern="[a-zA-Z0-9_]+"
                  placeholder="your_screen_name"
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
              {busy ? 'One moment...' : signup ? 'Create account' : 'Log in'}
            </button>
          </form>

          <p className="auth-switch">
            {signup ? 'Already a member?' : 'New to Frame?'}{' '}
            <Link href={signup ? '/login' : '/signup'}>
              {signup ? 'Log in' : 'Create an account'}
            </Link>
          </p>

          <Link href="/" className="back-link">
            Keep exploring films
          </Link>
        </div>
      </section>
    </div>
  );
}
