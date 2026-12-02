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

export function getPrisma(): PrismaClient {
  if (store.__afroPrisma) return store.__afroPrisma;
  const url = databaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL is not set. Start the development database with `npm run db:dev`.');
  }
  const client = new PrismaClient({ datasources: { db: { url } }, log: ['warn', 'error'] });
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
