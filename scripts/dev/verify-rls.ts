/**
 * Confirms that every table in `public` has row-level security on.
 *
 * Run after any migration. Checking is the point: "I ran the script" is not
 * the same claim as "the database says it is on".
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const rows = await db.$queryRaw<{ tablename: string; rowsecurity: boolean }[]>`
  SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`;

const off = rows.filter((row) => !row.rowsecurity);
console.log(`${rows.length - off.length} of ${rows.length} tables have RLS enabled.`);
if (off.length > 0) {
  console.log('WITHOUT RLS:', off.map((row) => row.tablename).join(', '));
  process.exitCode = 1;
}

const grants = await db.$queryRaw<{ grantee: string; count: bigint }[]>`
  SELECT grantee, count(*) AS count
    FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
   GROUP BY grantee`;
console.log(
  grants.length === 0
    ? 'anon and authenticated hold no grants on public.'
    : `STILL GRANTED: ${grants.map((g) => `${g.grantee}=${g.count}`).join(', ')}`,
);
if (grants.length > 0) process.exitCode = 1;

await db.$disconnect();
