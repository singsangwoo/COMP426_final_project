# Frame

A movie discovery and review website for the COMP 426 final project.

## Features

- Search movies by title and genre.
- Sort by popularity, rating, community watch count, title, or release date.
- Save movies to a watchlist or mark them as watched.
- Write, edit, and delete reviews with a rating from 1 to 5.
- Follow reviewers and view a following-only review feed.
- View public profiles, film lists, and reviews. Following and follower lists are private.

## Stack

Next.js, React, TypeScript, Tailwind CSS, tRPC, React Query, Drizzle ORM, Supabase, and TMDB.

## Development

```bash
npm install
npm run dev
```

Create `.env` next to `package.json`:

```dotenv
DATABASE_URL=your_supabase_database_connection
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
TMDB_READ_ACCESS_TOKEN=your_tmdb_read_access_token
```

Supabase Email authentication is used with **Confirm email disabled**. Login accepts a username or email address and a password. Signup creates a session immediately.

The database uses `profiles`, `movies`, `watchlist`, `reviews`, and `follows`. Table definitions are in `server/db/schema.ts`. The connected Supabase project also has row-level security policies and a signup trigger that creates profiles.

To apply changes to table definitions:

```bash
npx drizzle-kit push
```

The signup trigger and access policies are managed separately in Supabase.

Without service configuration, the website displays a read-only sample catalogue. TMDB title searches process up to 200 matches; broad searches show a notice asking for a more specific title. Community watch counts reflect this website's users.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Browser tests use an installed Google Chrome and run against sample data.

## Credits

Movie data and posters are provided by [TMDB](https://www.themoviedb.org/).

This product uses the TMDB API but is not endorsed or certified by TMDB.
