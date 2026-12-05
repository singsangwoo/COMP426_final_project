'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search, SlidersHorizontal, Bookmark, Film, Sparkles } from 'lucide-react';
import { keepPreviousData } from '@tanstack/react-query';
import { api } from '@/utils/trpc/api';
import type { MovieSort } from '@/server/models';
import { MovieCard } from './movie-card';
import { Loading, ErrorMessage, Empty, Pagination, Poster } from './ui';

const FEATURED_GENRES = [
  'Drama',
  'Science Fiction',
  'Comedy',
  'Thriller',
  'Animation',
];

export function Discover() {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState(0);
  const [sort, setSort] = useState<MovieSort>('popular');
  const [page, setPage] = useState(1);

  const movies = api.movies.browse.useQuery(
    { query, genre, sort, page },
    { placeholderData: keepPreviousData },
  );

  const highlights = api.movies.browse.useQuery({
    query: '',
    genre: 0,
    sort: 'popular',
    page: 1,
  });

  const genres = api.movies.genres.useQuery();
  const me = api.auth.me.useQuery();

  const library = api.community.library.useQuery(
    {},
    { enabled: Boolean(me.data?.profile) },
  );

  const watchlist =
    library.data?.filter((entry) => entry.status === 'want_to_watch') ?? [];

  const featured = highlights.data?.movies.slice(0, 3) ?? [];

  const featuredGenres = genres.data?.filter((g) =>
    FEATURED_GENRES.includes(g.name),
  );

  const resetPage = () => setPage(1);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setQuery(draft.trim());
    resetPage();
  };

  return (
    <div className="page-shell">
      <section className="discover-hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="tiny-line" />
            YOUR FILM COLLECTION
          </p>

          <h1>
            Find your
            <br />
            next <em>film.</em>
          </h1>

          <p className="hero-description">
            Explore films, build your watchlist, and share your reviews.
          </p>

          <a href="#browse" className="button primary">
            <Search size={17} />
            Browse films
          </a>

          <div className="hero-caption">
            <Film size={15} />
            Films worth your time.
          </div>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="hero-orbit" />

          {featured.map((movie, i) => (
            <div key={movie.id} className={`hero-poster hero-poster-${i}`}>
              <Poster movie={movie} priority />
            </div>
          ))}

          <div className="hero-note">
            <Sparkles size={16} />
            <span>
              Films bring us
              <br />
              <strong>together.</strong>
            </span>
          </div>
        </div>
      </section>

      {movies.data?.sample && (
        <div className="preview-notice">
          <span>PREVIEW EDITION</span>
          Explore a sample film collection and community. Connect TMDB and Supabase to
          discover live films and save your activity.
        </div>
      )}

      {watchlist.length > 0 && (
        <section className="watchlist-section">
          <div className="section-title">
            <div>
              <p className="eyebrow">YOUR COLLECTION</p>
              <h2>
                <Bookmark size={21} />
                Your watchlist
              </h2>
            </div>

            <Link href={`/profile/${me.data?.profile?.id}`} className="text-link">
              View your library
            </Link>
          </div>

          <div className="watchlist-grid">
            {watchlist.slice(0, 6).map((entry) => (
              <MovieCard
                key={entry.movieId}
                movie={entry.movie}
                compact
              />
            ))}
          </div>
        </section>
      )}

      <section id="browse" className="browse-section">
        <div className="section-title">
          <div>
            <p className="eyebrow">EXPLORE</p>
            <h2>
              {query ? `Results for “${query}”` : 'Browse films'}
            </h2>
          </div>

          <span className="result-count">
            {movies.data?.totalResults.toLocaleString() ?? '...'} films
          </span>
        </div>

        <div className="filter-bar">
          <form className="search-box" onSubmit={handleSearch}>
            <Search size={19} />

            <input
              aria-label="Search films by title"
              placeholder="Search films by title..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />

            <button type="submit">Search</button>
          </form>

          <label className="select-control">
            <SlidersHorizontal size={16} />

            <select
              aria-label="Filter by genre"
              value={genre}
              onChange={(e) => {
                setGenre(Number(e.target.value));
                resetPage();
              }}
            >
              <option value={0}>All genres</option>

              {genres.data?.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>

          <label className="select-control">
            <span>Sort:</span>

            <select
              aria-label="Sort films"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as MovieSort);
                resetPage();
              }}
            >
              <option value="popular">Popular</option>
              <option value="rating">Highest rated</option>
              <option value="watched">Community watches</option>
              <option value="title">Title A-Z</option>
              <option value="release">Newest release</option>
            </select>
          </label>
        </div>

        <div className="genre-tabs">
          <button
            type="button"
            className={genre === 0 ? 'selected' : ''}
            onClick={() => {
              setGenre(0);
              resetPage();
            }}
          >
            All films
          </button>

          {featuredGenres?.map((g) => (
            <button
              key={g.id}
              type="button"
              className={genre === g.id ? 'selected' : ''}
              onClick={() => {
                setGenre(g.id);
                resetPage();
              }}
            >
              {g.name}
            </button>
          ))}
        </div>

        {movies.isLoading ? (
          <Loading />
        ) : movies.error ? (
          <ErrorMessage
            message={movies.error.message}
            retry={() => movies.refetch()}
          />
        ) : movies.data?.movies.length ? (
          <>
            <p className="query-note">{movies.data.note}</p>

            <div className={`movie-grid ${movies.isPlaceholderData ? 'refreshing' : ''}`}>
              {movies.data.movies.map((movie) => (
                <MovieCard key={movie.id} movie={movie} />
              ))}
            </div>

            <Pagination
              page={page}
              totalPages={movies.data.totalPages}
              onChange={setPage}
              busy={movies.isFetching}
            />
          </>
        ) : (
          <Empty title="No films found">
            Try a different title or genre.
          </Empty>
        )}
      </section>

      <section className="club-banner">
        <div className="banner-icon">
          <Film size={32} />
        </div>

        <div>
          <p className="eyebrow">COMMUNITY</p>
          <h2>Talk about what you've watched.</h2>
          <p>Read and share reviews.</p>
        </div>

        <Link href="/reviews" className="button secondary">
          View reviews
        </Link>
      </section>
    </div>
  );
}
