/**
 * Local development database.
 *
 * There is no Docker and no psql on this machine, so Postgres is PGlite with a
 * wire-protocol socket in front of it. Prisma cannot tell the difference, which
 * is the whole point: the SQL that runs here is the SQL that runs in production,
 * constraints and all. An in-memory fake would accept rows Postgres rejects, and
 * the first time anyone found out would be in production.
 *
 *   npm run db:dev
 *   npm run db:dev -- --reset     throw the data away and start clean
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DB_DATA_DIR ? resolve(process.env.DB_DATA_DIR) : resolve(here, '../.pgdata');
const port = Number.parseInt(process.env.DB_PORT ?? '5461', 10);
const reset = process.argv.includes('--reset') || process.env.DB_RESET === '1';

// Every migration, in order. Reading only the first one was fine while there
// was only one; it silently stopped applying the schema the moment there were
// two, which is a confusing way to discover a missing table.
const migrationsDir = resolve(here, '../prisma/migrations');
const migrations = readdirSync(migrationsDir)
  .filter((entry) => existsSync(resolve(migrationsDir, entry, 'migration.sql')))
  .sort()
  .map((entry) => ({
    name: entry,
    sql: readFileSync(resolve(migrationsDir, entry, 'migration.sql'), 'utf8'),
  }));

if (migrations.length === 0) throw new Error('No migrations found.');

// The name goes into the hash as well as the contents, so renaming or
// reordering a migration is also treated as a change.
const digest = createHash('sha256');
for (const migration of migrations) digest.update(migration.name).update(migration.sql);
const fingerprint = digest.digest('hex').slice(0, 16);
const stampFile = resolve(dataDir, '.schema-fingerprint');

if (reset) {
  rmSync(dataDir, { recursive: true, force: true });
  console.log('Data directory removed.');
}
mkdirSync(dataDir, { recursive: true });

const populated = readdirSync(dataDir).some((e) => e !== '.schema-fingerprint');
let stamped = null;
try { stamped = readFileSync(stampFile, 'utf8').trim(); } catch { stamped = null; }

// A stale data directory is refused loudly rather than half-migrated. Re-running
// the init migration over old data fails on the first CREATE and silently skips
// every table after it, which costs an afternoon to diagnose.
if (populated && stamped !== fingerprint) {
  console.error('\nThis development database was built from a different schema.');
  console.error(`  data:     ${dataDir}`);
  console.error(`  built as: ${stamped ?? 'unknown'}`);
  console.error(`  schema:   ${fingerprint}`);
  console.error('\nStart clean instead:  npm run db:dev -- --reset');
  console.error('That throws away local orders and reservations; the catalogue re-seeds.\n');
  process.exit(1);
}

const db = await PGlite.create({ dataDir });
if (!populated) {
  for (const migration of migrations) {
    await db.exec(migration.sql);
    console.log(`Applied ${migration.name}.`);
  }
} else {
  console.log(`Schema already present (${migrations.length} migrations).`);
}
writeFileSync(stampFile, `${fingerprint}\n`, 'utf8');

const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 10 });
await server.start();

console.log('\nAfro Beach development database ready.');
console.log(`  DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable&connection_limit=1&pgbouncer=true"`);
console.log(`  data: ${dataDir}`);
console.log('\nLeave this running. Ctrl+C to stop.\n');

const shutdown = async () => {
  await server.stop().catch(() => {});
  await db.close().catch(() => {});
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
