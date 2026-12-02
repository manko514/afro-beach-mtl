/**
 * Rebuilds prisma/migrations/0001_init/migration.sql.
 *
 * The migration is the schema Prisma can express, plus `prisma/constraints.sql`
 * — the partial unique indexes and CHECK constraints it cannot. Keeping the
 * second half in its own file means regenerating the first half can never
 * silently drop it, which is exactly the accident that would remove the index
 * stopping a booth being sold twice.
 *
 * While nothing is deployed the initial migration is regenerated rather than
 * amended. After the first deployment, add a numbered migration instead.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

// The Prisma CLI is invoked through Node directly rather than through npx:
// Node 24 refuses to spawn a .cmd shim without a shell, and running it through
// a shell would mean quoting a path that contains a space on this machine.
const prismaCli = resolve(root, 'node_modules/prisma/build/index.js');

const generated = execFileSync(
  process.execPath,
  [prismaCli, 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', 'prisma/schema.prisma', '--script'],
  { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
);

const constraints = readFileSync(resolve(root, 'prisma/constraints.sql'), 'utf8');
const target = resolve(root, 'prisma/migrations/0001_init/migration.sql');

writeFileSync(target, `${generated.trimEnd()}\n\n${constraints.trimStart()}`, 'utf8');
console.log(`Wrote ${target}`);
console.log('Now run: npm run db:dev -- --reset  (and re-seed)');
