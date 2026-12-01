import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { createSupabaseServerClient } from '@/utils/supabase/server';
import { communityConfigured } from '@/server/db';
export async function createTRPCContext() {
  const supabase = await createSupabaseServerClient();
  const result = supabase ? await supabase.auth.getUser() : null;
  return { supabase, user: result?.data.user ?? null, configured: communityConfigured() };
}
const t = initTRPC.context<typeof createTRPCContext>().create({ transformer: superjson });
export const router = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.configured)
    throw new TRPCError({
      code: 'PRECONDITION_FAILED',
      message: 'Connect Supabase to save your film activity. The preview is read-only.',
    });
  if (!ctx.user) throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Sign in to continue.' });
  return next({ ctx: { ...ctx, user: ctx.user } });
});
