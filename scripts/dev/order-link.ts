/** Development only: prints the customer-facing link for the latest order. */
import { PrismaClient } from '@prisma/client';
import { orderAccessToken } from '../../src/lib/orders/reference';
const db = new PrismaClient();
const order = await db.order.findFirst({ orderBy: { createdAt: 'desc' } });
console.log(order ? `/order/${order.reference}?t=${orderAccessToken(order.reference)}` : 'no orders');
await db.$disconnect();
