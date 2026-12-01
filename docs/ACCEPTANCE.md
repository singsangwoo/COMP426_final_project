# Two-account acceptance checklist

Run after connecting Supabase and TMDB. A passing offline build is not proof that live authentication or SQL policies work.

- [ ] Apply migration to a fresh Supabase project, confirm all five public tables have RLS enabled.
- [ ] Turn Confirm email OFF in Supabase. Sign up as account A; confirm immediate login, home navigation, and automatic public profile creation.
- [ ] Log in with username + password, sign out, then log in with email + password. Refresh and verify the session persists.
- [ ] Search a known movie title, filter genre, change sort, and navigate multiple catalogue pages.
- [ ] Inspect a movie card: title, runtime, genre, overview. Click through to detail.
- [ ] Save Want to watch. It appears above discovery and in your Watchlist tab after refresh.
- [ ] Mark Watched. It moves out of Watchlist and into Watched. Community-watch count updates.
- [ ] Publish a 1?5 star review, edit it, and verify only one review remains for the film.
- [ ] Create account B in another browser profile. Find A through a review. Visit A's profile.
- [ ] B can see A's film lists and reviews, but no Followers/Following tabs or lists.
- [ ] Follow A as B. B's All reviews puts A first; Following shows only A and other followed authors.
- [ ] Search reviews by movie title, display name, and username. Check pagination.
- [ ] Unfollow A. Following results update immediately and after refresh.
- [ ] B cannot edit/delete A's reviews, modify A's profile or library, or submit a forged author ID.
- [ ] Direct REST requests for follows reveal only edges involving the authenticated user; anonymous requests reveal none.
- [ ] Delete your own review; the personal rating clears without deleting another user's review.
- [ ] Check 390px mobile and desktop widths, keyboard navigation, empty/error/loading states.
- [ ] Test immediate signup and password login again on the deployed origin. No email confirmation or external redirect should be required.
