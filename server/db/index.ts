import 'server-only';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema';
import * as tableRelations from './relations';
let connection: ReturnType<typeof postgres> | undefined;
export function getDb() {
  if (!process.env.DATABASE_URL)
    throw new Error('Set DATABASE_URL before using your film library.');
  connection ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return drizzle(connection, { schema: { ...schema, ...tableRelations } });
}
export const communityConfigured = () =>
  Boolean(
    process.env.DATABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
