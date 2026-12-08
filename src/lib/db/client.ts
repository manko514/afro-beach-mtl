import { PrismaClient, type Prisma } from '@prisma/client';

/**
 * The Prisma client, cached on globalThis.
 *
 * Next's dev server reloads modules on every edit; a fresh client per reload
 * exhausts the connection pool within about a minute.
 */
const store = globalThis as unknown as { __afroPrisma?: PrismaClient };

export function databaseUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  for (const name of ['DATABASE_URL', 'POSTGRES_PRISMA_URL', 'POSTGRES_URL'] as const) {
    const value = env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

/** Supavisor's transaction-mode port. Session mode is 5432 and needs none of this. */
const TRANSACTION_POOLER_PORT = '6543';

/**
 * Adds the two parameters a connection string on the transaction pooler cannot
 * work without, if whoever set the variable left them off.
 *
 * Supavisor in transaction mode hands a different backend connection to each
 * statement, so Prisma's prepared statements collide and every query fails with
 *   42P05: prepared statement "s0" already exists
 * which takes the whole site down while looking like an application bug.
 * `pgbouncer=true` turns prepared statements off; `connection_limit=1` stops a
 * serverless instance opening a pool of its own behind the pooler.
 *
 * This belongs in code rather than in the deployment notes because the symptom
 * is total and the cause is invisible: on 8 December 2026 the production site
 * returned 500 on every page for exactly this reason, and the only record of
 * the requirement was a sentence in a document. An environment variable set by
 * hand, by a dashboard, or by a Vercel integration can all omit it. A value
 * that already carries either parameter is left exactly as it is.
 */
export function poolerSafeUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw; // not our business to validate; Prisma will report it
  }
  if (url.port !== TRANSACTION_POOLER_PORT) return raw;
  if (!url.searchParams.has('pgbouncer')) url.searchParams.set('pgbouncer', 'true');
  if (!url.searchParams.has('connection_limit')) url.searchParams.set('connection_limit', '1');
  return url.toString();
}

export function getPrisma(): PrismaClient {
  if (store.__afroPrisma) return store.__afroPrisma;
  const url = databaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL is not set. Start the development database with `npm run db:dev`.');
  }
  const client = new PrismaClient({
    datasources: { db: { url: poolerSafeUrl(url) } },
    log: ['warn', 'error'],
  });
  store.__afroPrisma = client;
  return client;
}

/** Drops the cached client. Used by tests that point at a fresh database. */
export async function resetPrisma(): Promise<void> {
  const existing = store.__afroPrisma;
  if (existing) await existing.$disconnect();
  delete store.__afroPrisma;
}

/**
 * The connection, or an open transaction on it.
 *
 * Repository functions take one of these and do not reach for getPrisma()
 * themselves — a write issued on the connection would not roll back with the
 * transaction around it.
 */
export type DbClient = Prisma.TransactionClient;

export { PrismaClient };
export type * from '@prisma/client';
