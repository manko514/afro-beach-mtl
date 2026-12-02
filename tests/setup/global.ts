import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

/**
 * The test database.
 *
 * A real Postgres — PGlite behind a wire-protocol socket — created fresh in
 * memory for the run and thrown away afterwards. The same migration file that
 * builds production builds it, which is the whole point: these tests exercise
 * the partial unique index, the CHECK constraints and the transaction
 * semantics, none of which an in-memory fake would have.
 *
 * It runs on its own port so a development database can stay up alongside.
 */

let server: PGLiteSocketServer | undefined;
let db: PGlite | undefined;

const PORT = Number(process.env.TEST_DB_PORT ?? 5471);

export async function setup(): Promise<void> {
  // Every migration, in order — not just the first. Reading only 0001 is a
  // bug that hides until the second migration exists and then presents itself
  // as "the table does not exist" in an unrelated test.
  const migrationsDir = resolve(import.meta.dirname, '../../prisma/migrations');
  const names = readdirSync(migrationsDir)
    .filter((entry) => existsSync(resolve(migrationsDir, entry, 'migration.sql')))
    .sort();

  db = await PGlite.create();
  for (const name of names) {
    await db.exec(readFileSync(resolve(migrationsDir, name, 'migration.sql'), 'utf8'));
  }

  server = new PGLiteSocketServer({ db, port: PORT, host: '127.0.0.1', maxConnections: 10 });
  await server.start();

  process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres?sslmode=disable&connection_limit=1&pgbouncer=true`;
  process.env.SESSION_SECRET ??= 'test-secret-0123456789abcdef0123456789abcdef';
  process.env.PAYMENTS_PROVIDER ??= 'sandbox';
}

export async function teardown(): Promise<void> {
  await server?.stop().catch(() => {});
  await db?.close().catch(() => {});
}
