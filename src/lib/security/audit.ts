import type { DbClient } from '@/lib/db/client';

/**
 * The audit trail.
 *
 * Every write a human makes through the admin or partner surface lands here
 * with who, what, and the before and after. It is append-only by convention and
 * nothing in the application deletes from it — the one thing an operator must
 * never be able to do is quietly undo their own record.
 */
export async function audit(
  db: DbClient,
  entry: {
    action: string;
    entity: string;
    entityId?: string | null;
    staffId?: string | null;
    actorLabel: string;
    ipAddress?: string | null;
    before?: unknown;
    after?: unknown;
  },
): Promise<void> {
  await db.auditLog.create({
    data: {
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId ?? null,
      staffId: entry.staffId ?? null,
      actorLabel: entry.actorLabel,
      ipAddress: entry.ipAddress ?? null,
      before: (entry.before ?? undefined) as never,
      after: (entry.after ?? undefined) as never,
    },
  });
}

/** The caller's address, as far as the proxy chain can be trusted. */
export function clientIp(headerList: Headers): string {
  const forwarded = headerList.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return headerList.get('x-real-ip') ?? 'unknown';
}
