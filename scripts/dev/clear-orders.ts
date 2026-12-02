/**
 * Development only: removes every order and customer.
 *
 * Payments are deleted first: the foreign key from Payment to Order is
 * RESTRICT, not CASCADE, so a financial record cannot be silently removed by
 * deleting the order it belongs to. That is the right default in production
 * and merely an extra line here.
 */
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
await db.refund.deleteMany({});
await db.payment.deleteMany({});
await db.order.deleteMany({});
await db.customer.deleteMany({});
console.log('orders remaining:', await db.order.count(), '| payments:', await db.payment.count());
await db.$disconnect();
