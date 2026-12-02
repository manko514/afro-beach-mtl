import { PrismaClient } from '@prisma/client';
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const rows = await db.paymentInstruction.findMany({ orderBy: { sortOrder: 'asc' } });
for (const r of rows) {
  console.log(`[${r.method}] ${r.approval} active=${r.isActive} url=${r.externalUrl ?? 'none'}`);
  console.log(`  label: ${r.label}`);
  console.log(`  steps: ${r.steps.join(' | ')}`);
}
await db.$disconnect();
