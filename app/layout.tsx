import type { Metadata } from 'next';
import Link from 'next/link';
import { TRPCProvider } from '@/utils/trpc/provider';
import { Header } from '@/components/header';
import '@/styles/globals.css';
export const metadata: Metadata = {
  title: { default: 'Frame — A life in films', template: '%s · Frame' },
  description:
    'Discover your next favorite movie, build your film diary, and find your people through honest reviews.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <TRPCProvider>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <Header />
          <main id="main-content">{children}</main>
          <footer className="site-footer">
            <Link href="/" className="brand">
              frame<span className="brand-dot">.</span>
            </Link>
            <span>A life in films. A little better, together.</span>
            <div>
              <a
                href="https://www.themoviedb.org/"
                target="_blank"
                rel="noreferrer"
                className="tmdb-credit"
              >
                <img src="/tmdb-logo.svg" alt="The Movie Database" width={70} height={10} />
              </a>
              <small>
                This product uses the TMDB API but is not endorsed or certified by TMDB.
              </small>
            </div>
          </footer>
        </TRPCProvider>
      </body>
    </html>
  );
}
