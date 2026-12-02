import { PrismaClient } from '@prisma/client';
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const rows = await db.ticketCategory.findMany({ orderBy: { sortOrder: 'asc' } });
console.log(rows.map((r) => `${r.sortOrder} ${r.slug} "${r.name}" usd=${r.priceUsdMinor} ghs=${r.priceGhsMinor} inv=${r.inventory} ${r.approval}`).join('\n'));
const fx = await db.fxRate.findMany({ orderBy: { capturedAt: 'desc' }, take: 2 });
console.log('fx:', fx.map((f) => `${f.base}->${f.quote} ${f.rate}`).join(' | ') || 'none');
await db.$disconnect();
