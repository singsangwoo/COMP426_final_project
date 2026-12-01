-- Run once in a NEW Supabase project's SQL editor. No existing tables are dropped.
begin;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
 display_name text not null check (char_length(display_name) between 1 and 60),
 bio text not null default '' check (char_length(bio) <= 300),
 created_at timestamptz not null default now()
);
create table public.movies (
 id integer primary key check(id > 0), title text not null,
 data jsonb not null, updated_at timestamptz not null default now()
);
create table public.watchlist (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 movie_id integer not null references public.movies(id) on delete cascade,
 status text not null constraint watchlist_status check(status in ('want_to_watch','watched')),
 personal_rating integer constraint watchlist_rating check(personal_rating between 1 and 5),
 added_at timestamptz not null default now()
);
create unique index watchlist_user_movie on public.watchlist(user_id,movie_id);
create index watchlist_movie_idx on public.watchlist(movie_id);
create table public.reviews (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 movie_id integer not null references public.movies(id) on delete cascade,
 rating integer not null constraint reviews_rating check(rating between 1 and 5),
 content text not null check(char_length(trim(content)) between 10 and 3000),
 created_at timestamptz not null default now()
);
create unique index reviews_user_movie on public.reviews(user_id,movie_id);
create index reviews_created_idx on public.reviews(created_at);
create table public.follows (
 follower_id uuid not null references public.profiles(id) on delete cascade,
 following_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(follower_id,following_id),
 constraint no_self_follow check(follower_id <> following_id)
);
create index follows_following_idx on public.follows(following_id);

-- Passwords and email live only in Supabase Auth. This trigger creates a public profile,
-- even when email confirmation is enabled and signUp does not return a session.
create or replace function public.handle_new_frame_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
 handle text := lower(trim(new.raw_user_meta_data->>'username'));
 display text := trim(new.raw_user_meta_data->>'display_name');
begin
 if handle is null or handle !~ '^[a-z0-9_]{3,24}$' then
  raise exception 'A valid username is required';
 end if;
 if display is null or char_length(display) not between 1 and 60 then
  raise exception 'A display name is required';
 end if;
 insert into public.profiles(id,username,display_name) values(new.id,handle,display);
 return new;
end;
$$;
revoke all on function public.handle_new_frame_user() from public,anon,authenticated;
create trigger frame_user_created after insert on auth.users
for each row execute function public.handle_new_frame_user();

alter table public.profiles enable row level security;
alter table public.movies enable row level security;
alter table public.watchlist enable row level security;
alter table public.reviews enable row level security;
alter table public.follows enable row level security;

-- Public film diaries and reviews. Profile rows contain no private email addresses.
create policy profiles_read on public.profiles for select using(true);
create policy profiles_edit_self on public.profiles for update to authenticated
 using((select auth.uid())=id) with check((select auth.uid())=id);
create policy movies_read on public.movies for select using(true);
create policy watchlist_read on public.watchlist for select using(true);
create policy watchlist_insert_self on public.watchlist for insert to authenticated
 with check((select auth.uid())=user_id);
create policy watchlist_update_self on public.watchlist for update to authenticated
 using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy watchlist_delete_self on public.watchlist for delete to authenticated
 using((select auth.uid())=user_id);
create policy reviews_read on public.reviews for select using(true);
create policy reviews_insert_self on public.reviews for insert to authenticated
 with check((select auth.uid())=user_id);
create policy reviews_update_self on public.reviews for update to authenticated
 using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy reviews_delete_self on public.reviews for delete to authenticated
 using((select auth.uid())=user_id);

-- Relationship lists are private: a user can see only edges involving themselves.
-- tRPC is stricter still: myFollows accepts no target-user ID.
create policy follows_read_self on public.follows for select to authenticated
 using((select auth.uid())=follower_id or (select auth.uid())=following_id);
create policy follows_insert_self on public.follows for insert to authenticated
 with check((select auth.uid())=follower_id);
create policy follows_delete_self on public.follows for delete to authenticated
 using((select auth.uid())=follower_id);

revoke all on public.profiles,public.movies,public.watchlist,public.reviews,public.follows from anon,authenticated;
grant usage on schema public to anon,authenticated;
grant select on public.profiles,public.movies,public.watchlist,public.reviews to anon,authenticated;
grant update(display_name,bio) on public.profiles to authenticated;
grant insert,update,delete on public.watchlist,public.reviews to authenticated;
grant select,insert,delete on public.follows to authenticated;
commit;
