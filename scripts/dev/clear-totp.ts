/** Development only: clears enrolled second factors so sign-in re-enrols. */
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
await db.staffAccount.updateMany({ data: { totpSecret: null, totpEnrolledAt: null } });
await db.partnerAccount.updateMany({ data: { totpSecret: null, totpEnrolledAt: null } });
await db.session.updateMany({ data: { revokedAt: new Date() } });
console.log('Second factors cleared.');
await db.$disconnect();
