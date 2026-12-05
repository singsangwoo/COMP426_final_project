import { z } from 'zod';
import { eq, sql } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';
import { router, publicProcedure } from '../trpc';
import { getDb } from '@/server/db';
import { profilesTable } from '@/server/db/schema';
import { usernameSchema } from '@/server/models';
const attempts = new Map<string, { count: number; expires: number }>();
function throttle(key: string) {
  const now = Date.now();
  if (attempts.size > 1000) for (const [k, v] of attempts) if (v.expires < now) attempts.delete(k);
  const entry = attempts.get(key);
  if (entry && entry.expires > now && entry.count >= 10)
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many attempts. Please wait a few minutes.',
    });
  attempts.set(
    key,
    entry && entry.expires > now
      ? { ...entry, count: entry.count + 1 }
      : { count: 1, expires: now + 300000 },
  );
}

// Supabase keeps email addresses in auth.users, separate from public profiles.
const getEmailForUsername = async (username: string) => {
  const db = getDb();
  const profile = await db.query.profilesTable.findFirst({
    columns: { id: true },
    where: eq(profilesTable.username, username),
  });
  if (!profile) return null;

  const [account] = await db.execute<{ email: string }>(
    sql`select email from auth.users where id=${profile.id}`,
  );
  return account?.email ?? null;
};

// Get the current session and profile.
const getCurrentUser = publicProcedure.query(async ({ ctx }) => {
  if (!ctx.user || !ctx.configured) return { profile: null, configured: ctx.configured };
  const db = getDb();
  const profile = await db.query.profilesTable.findFirst({
    where: eq(profilesTable.id, ctx.user.id),
  });
  return {
    profile: profile ? { ...profile, createdAt: profile.createdAt.toISOString() } : null,
    configured: true,
  };
});

// Sign in using a username or email and password.
const login = publicProcedure
  .input(
    z.object({
      identifier: z.string().trim().min(1).max(254),
      password: z.string().min(1).max(128),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    if (!ctx.supabase || !ctx.configured)
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: 'Sign-in becomes available after Supabase is connected.',
      });
    throttle(input.identifier.toLowerCase());
    let email = input.identifier;
    if (!email.includes('@')) {
      email =
        (await getEmailForUsername(input.identifier.toLowerCase())) ??
        'missing-user@invalid.invalid';
    }
    const { error } = await ctx.supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });
    if (error)
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'The username/email or password is incorrect.',
      });
    return { ok: true };
  });

// Create an account and start a session.
const signup = publicProcedure
  .input(
    z.object({
      username: usernameSchema,
      displayName: z.string().trim().min(1).max(60),
      email: z.string().email().max(254),
      password: z.string().min(8).max(128),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    if (!ctx.supabase || !ctx.configured)
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: 'Create an account after connecting Supabase.',
      });
    throttle(input.email.toLowerCase());
    const db = getDb();
    const existingProfile = await db.query.profilesTable.findFirst({
      columns: { id: true },
      where: eq(profilesTable.username, input.username),
    });
    if (existingProfile)
      throw new TRPCError({ code: 'CONFLICT', message: 'That username is already taken.' });
    const { data, error } = await ctx.supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { username: input.username, display_name: input.displayName },
      },
    });
    if (error) throw new TRPCError({ code: 'BAD_REQUEST', message: error.message });
    if (!data.session)
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message:
          'Sign-up did not create a session. Check that Confirm email is disabled in Supabase, or try logging in.',
      });
    return { ok: true };
  });

// End the current session.
const logout = publicProcedure.mutation(async ({ ctx }) => {
  if (ctx.supabase) {
    const { error } = await ctx.supabase.auth.signOut();
    if (error)
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Could not sign out. Please try again.',
      });
  }
  return { ok: true };
});

export const authRouter = router({
  me: getCurrentUser,
  login: login,
  signup: signup,
  logout: logout,
});
