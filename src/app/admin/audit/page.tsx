import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff('audit.view');
  const query = await searchParams;
  const page = Math.max(1, Number(Array.isArray(query.page) ? query.page[0] : query.page) || 1);
  const pageSize = 50;

  const db = getPrisma();
  const [entries, total] = await Promise.all([
    db.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.auditLog.count(),
  ]);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <p className="eyebrow">Governance</p>
      <h1 className="display mt-2 text-3xl">Audit log</h1>
      <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-muted">
        Every administrative change, sign-in and door override, with who and when. Nothing in the
        application deletes from this table. {total} entries.
      </p>

      <table className="mt-8 w-full border-collapse text-sm">
        <thead>
          <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            <th className="py-3 font-semibold">When</th>
            <th className="py-3 font-semibold">Action</th>
            <th className="py-3 font-semibold">Entity</th>
            <th className="py-3 font-semibold">Actor</th>
            <th className="py-3 font-semibold">Detail</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="border-b border-line align-top">
              <td className="whitespace-nowrap py-3 text-xs text-ink-muted">
                {entry.createdAt.toISOString().replace('T', ' ').slice(0, 19)}
              </td>
              <td className="py-3 font-mono text-xs">{entry.action}</td>
              <td className="py-3 text-xs text-ink-muted">
                {entry.entity}
                {entry.entityId ? <span className="block">{entry.entityId.slice(0, 12)}</span> : null}
              </td>
              <td className="py-3 text-xs">{entry.actorLabel}</td>
              <td className="py-3">
                <pre className="max-w-md overflow-x-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-ink-muted">
                  {JSON.stringify({ before: entry.before, after: entry.after }, null, 0)}
                </pre>
              </td>
            </tr>
          ))}
          {entries.length === 0 ? (
            <tr><td colSpan={5} className="py-6 text-ink-muted">Nothing recorded yet.</td></tr>
          ) : null}
        </tbody>
      </table>

      {pages > 1 ? (
        <nav className="mt-6 flex gap-4 text-sm" aria-label="Audit log pages">
          {page > 1 ? <a className="underline underline-offset-4" href={`/admin/audit?page=${page - 1}`}>Newer</a> : null}
          <span className="text-ink-muted">Page {page} of {pages}</span>
          {page < pages ? <a className="underline underline-offset-4" href={`/admin/audit?page=${page + 1}`}>Older</a> : null}
        </nav>
      ) : null}
    </div>
  );
}
