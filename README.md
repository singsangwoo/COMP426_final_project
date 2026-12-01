# Frame — a life in films

Movie discovery, personal film diaries, and a review community for COMP 426.
All implementation files are inside this `final project` folder. Nothing in the earlier Pokedex or Oriole applications is needed at runtime.

## Run now

```powershell
npm install
npm run dev
```

Open the **Local** URL printed in the terminal. Without environment variables the application deliberately displays a **read-only sample collection** (12 films, fictional sample reviewers). Search, genre filters, sorting, movie detail pages, review searches, and sample profiles work. Sign-in and writes are disabled until Supabase is configured. Fictional sample reviewers/reviews are never inserted into your database. If you connect only Supabase, saving one of the sample films will cache that film’s metadata in your database.

## Connect Supabase and TMDB

1. Create a new Supabase project. Do not reuse your Oriole tables.
2. In the Supabase SQL Editor run `supabase/migrations/0001_frame.sql` once. This creates the tables, Auth profile trigger, indexes, and row-level security policies. Merely adding env values does not create tables.
3. Create or edit `.env` next to `package.json` and fill these values:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
DATABASE_URL=postgresql://postgres.PROJECT_REF:URL_ENCODED_PASSWORD@YOUR_POOLER_HOST:6543/postgres
TMDB_READ_ACCESS_TOKEN=YOUR_TMDB_API_READ_ACCESS_TOKEN
```

Use the **Transaction pooler** connection from Supabase > Connect. The server uses `prepare: false`. Never prefix DATABASE_URL or TMDB_READ_ACCESS_TOKEN with NEXT_PUBLIC_. No service-role key is required. Username login resolves email through `auth.users` on the server; use Supabase's supplied postgres connection, which can read that schema.

4. Enable Supabase Auth's Email provider (password sign-in) and turn **Confirm email OFF**. Registration immediately creates a session and the app navigates to the home page. No email confirmation template or Supabase Redirect URLs configuration is needed for this password-only flow.
5. Request TMDB API access under Account > Settings > API. Copy the **API Read Access Token**, not the shorter API key. TMDB calls happen only on the server with Bearer authentication.
6. Restart `npm run dev`. Register two users with different usernames and email addresses to test cross-account features. Login accepts a username/ID or an email plus password.

## Functionality and routes

| Plan                                             | Implementation                                                                                |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Search by title and genre                        | `/` (also `/search`), title search + genre filter                                             |
| Sort by rating, watched count, alphabet, release | Sort dropdown; watched count comes from this application's watched rows                       |
| Cards with title, genre, runtime, description    | Movie cards; real TMDB details supply runtime                                                 |
| Want-to-watch films on top                       | Personal watchlist strip above discovery, up to six previews; entire collection in My library |
| Detailed movie page                              | `/movie/[id]`, poster, synopsis, genres, director, cast, date, runtime, TMDB rating           |
| Want to watch / watched                          | Authenticated exclusive statuses; click active status to remove                               |
| Ratings and reviews                              | 1-5 stars, create/update/delete own review; review creation marks film watched                |
| Review searches and following-first feed         | `/reviews`, title/reviewer search, All reviews / Following tabs, pagination                   |
| User pages and public film diaries               | `/profile/[id]`; watched/watchlist, all paginated reviews, author links                       |
| Private following/follower lists                 | Only your profile shows relationship tabs; server exposes only `myFollows()`                  |
| Login and account creation                       | `/login`, `/signup`, Supabase password authentication; immediate sign-in without email confirmation                 |
| Edit profile                                     | Own profile: display name and bio                                                             |

## Architecture and Oriole reference

Analyzed the submitted GitHub revision `9eedf15c35fd81eaf0db9e7480b53291b12ea8be` from https://github.com/singsangwoo/comp-426-a05-oriole-singsangwoo. A reference checkout is ignored under `.reference/oriole` and is not imported or bundled.

Oriole uses Next.js App Router, a client-side tRPC/React Query provider, public/protected tRPC procedures, Zod inputs, Drizzle/Postgres, Supabase cookie authentication, and a session-refresh proxy. Frame uses that same division of responsibilities, with newly written domain logic, validation, UI, data models, and routes. Instead of post/like models, it defines films, reviews, library entries, and follows. No Oriole source components or credentials were copied into the app. The reference's `handleNewUser` flow requires a session; Frame creates profiles with an Auth trigger, and this project uses immediate sign-in with email confirmation disabled. Direct database calls are lazy, so builds do not require credentials.

```text
app/                    Next.js pages + tRPC API route
components/             Client screens and reusable UI
server/api/routers/     Auth, movie, and community procedures
server/db/              Drizzle tables + lazy Postgres connection
server/models/          Shared types and Zod input validation
server/movies.ts        Server-only TMDB requests + normalization/cache
server/data/demo.ts     Explicitly labeled read-only sample content
utils/supabase/         Cookie-aware Supabase server client
utils/trpc/             Typed React client/provider
supabase/migrations/    SQL setup, Auth trigger, RLS
styles/                 Responsive dark film-club theme
```

Database expands the supplied Profiles + watchlist sketch with `reviews`, `follows`, and a `movies` metadata cache. Passwords/emails remain in Supabase Auth. Public profile outputs exclude email. Review ownership comes from the verified session, never a client-supplied author ID. Ratings are checked in both Zod and SQL. One review and one library status per user/movie are enforced by unique indexes. Saves use upserts; rating/watchlist updates run in a transaction.

## Limits and decisions

- Actual authentication, writes, cross-user behavior, and SQL migration execution require your Supabase credentials. These cannot be verified against a live database before you create one.
- Without a TMDB token only the 12 sample films are searchable. Real TMDB failures show an error; they do not silently turn into sample data.
- TMDB discover supports global sorting. Its title-search endpoint does not. Title searches collect up to 200 candidate matches, then apply genre/sort and local pagination. A visible note asks users to narrow broad searches when truncated.
- Community-watch sorting ranks films already saved by this site's members, not worldwide viewing statistics. Before anyone saves a film, this list is empty. No fake watch counts are displayed.
- TMDB data is cached for 5 minutes. Movie details for list cards are fetched concurrently to supply runtimes. Poster availability depends on TMDB; missing posters have a designed fallback.
- Signup requires username, display name, email, password; email identifies the Supabase Auth account, while username is also available for login. No email verification step is used.
- A user's watched list and watchlist are mutually exclusive. Publishing a review marks the film watched and synchronizes personal rating. Removing the watched status does not delete an existing review.
- One account can follow another, but cannot follow itself. Relationship lists are private. Public review order intentionally reveals that _you_ follow an author without revealing anyone else's network.
- Auth attempt throttling is process-local. Add a shared rate limiter for large multi-instance deployments. Supabase Auth also enforces its own limits.
- SQL is the authoritative initial setup. `npm run db:generate` is for future schema changes; review generated migrations before applying them. The SQL-only Auth trigger and RLS must be preserved.

## Verify

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

After connecting real services, use `docs/ACCEPTANCE.md` for the two-user acceptance test. No credentials are committed. Deploy as a Next.js application to Vercel, add the same four environment variables there. This password-only flow does not require Supabase redirect configuration.

## Sources

- Functional scope: supplied `COMP 426 Final Project Plan.docx`.
- Schema/API sketch: supplied `COMP_426_Final_Project_Schema.pdf`.
- https://developer.themoviedb.org/docs/getting-started
- https://developer.themoviedb.org/reference/discover-movie
- https://supabase.com/docs/guides/auth/server-side/nextjs

This product uses the TMDB API but is not endorsed or certified by TMDB. Movie data and poster imagery are supplied by TMDB. The footer includes the approved TMDB short logo downloaded from its official branding page, with the required attribution notice.

Browser tests require an installed Google Chrome (`channel: chrome`). Test runs force empty service env values and only exercise the read-only sample. Live Supabase flows must be verified separately. Runtime dependency audit is clean; Drizzle Kit currently brings four moderate development-only esbuild advisories. Do not expose its development server to the internet.
