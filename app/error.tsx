'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="page-shell library-welcome">
      <h1>A little intermission.</h1>
      <p>Something went wrong. Let’s try that scene again.</p>
      <button className="button primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
