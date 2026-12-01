import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="page-shell library-welcome">
      <p className="eyebrow">A MISSING SCENE</p>
      <h1>This story isn’t here.</h1>
      <p>The page may have moved, or the address isn’t quite right.</p>
      <Link className="button primary" href="/">
        Back to discovery
      </Link>
    </div>
  );
}
