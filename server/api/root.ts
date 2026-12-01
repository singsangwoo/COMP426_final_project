import { router } from './trpc';
import { authRouter } from './routers/auth';
import { moviesRouter } from './routers/movies';
import { communityRouter } from './routers/community';
export const appRouter = router({
  auth: authRouter,
  movies: moviesRouter,
  community: communityRouter,
});
export type AppRouter = typeof appRouter;
