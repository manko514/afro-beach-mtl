import { requireStaff } from '@/lib/auth/guard';
import { CountdownExport } from '@/components/admin/CountdownExport';

export const dynamic = 'force-dynamic';

/**
 * The countdown flyer, for posting.
 *
 * Deliberately inside the administration area and behind `content.manage`:
 * the homepage shows the countdown and nothing else, with no controls on it,
 * so a visitor can neither change the date nor pull the artwork down.
 */
export default async function AdminCountdownPage() {
  await requireStaff('content.manage');

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-xl font-semibold">Countdown flyer</h1>
        <p className="max-w-2xl text-sm text-ink-muted">
          The same artwork the homepage shows, rendered for Instagram. The number is drawn from the
          date rather than typed, so an exported flyer cannot disagree with the website.
        </p>
      </header>
      <CountdownExport />
    </div>
  );
}
