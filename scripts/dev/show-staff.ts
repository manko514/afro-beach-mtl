import { PrismaClient } from '@prisma/client';
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const rows = await db.staffAccount.findMany({ orderBy: { email: 'asc' } });
for (const a of rows) {
  console.log(
    [
      a.email,
      a.fullName,
      a.role,
      a.isActive ? 'active' : 'DEACTIVATED',
      a.totpSecret ? 'authenticator set' : 'no authenticator',
      a.lastLoginAt ? `last signed in ${a.lastLoginAt.toISOString().slice(0, 10)}` : 'never signed in',
      a.lockedUntil && a.lockedUntil > new Date() ? `LOCKED until ${a.lockedUntil.toISOString()}` : 'not locked',
      `${a.failedAttempts} failed attempts`,
    ].join(' | '),
  );
}
await db.$disconnect();
