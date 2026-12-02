/** Development only: returns Early Bird to its unpriced, provisional state. */
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
const updated = await db.ticketCategory.updateMany({
  where: { slug: 'early-bird' },
  data: { priceGhsMinor: null, priceUsdMinor: null, approval: 'PROVISIONAL' },
});
console.log('reverted', updated.count, 'category');
await db.$disconnect();
