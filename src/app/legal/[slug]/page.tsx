import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPrisma } from '@/lib/db/client';
import { EVENT_SLUG } from '@/lib/content/public-event';

export const dynamic = 'force-dynamic';

async function loadPolicy(slug: string) {
  const db = getPrisma();
  const event = await db.event.findUnique({ where: { slug: EVENT_SLUG }, select: { id: true } });
  if (!event) return null;
  return db.policy.findUnique({ where: { eventId_slug: { eventId: event.id, slug } } });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = await loadPolicy(slug);
  // Still noindex: every policy is a DRAFT until the organisers supply final
  // text (readiness section 5), and a draft refund policy in search results is
  // a commercial problem. The canonical is set anyway so that a link shared to
  // one of these resolves to a single address rather than three.
  return {
    title: policy?.title ?? 'Policy',
    robots: { index: false, follow: false },
    alternates: { canonical: `/legal/${slug}` },
  };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = await loadPolicy(slug);
  if (!policy) notFound();

  return (
    <main className="shell max-w-3xl py-20">
      <a href="/" className="text-sm text-ink-muted underline underline-offset-4">
        Back to Afro Beach MTL Africa
      </a>
      <h1 className="display mt-8 text-4xl">{policy.title}</h1>
      <div className="rule-accent mt-6" />

      {policy.approval !== 'APPROVED' ? (
        <p className="mt-8 border border-line bg-surface px-5 py-4 text-sm leading-relaxed text-ink-muted">
          <span className="font-semibold text-ink">This policy is a draft.</span> It has not been approved by
          the organisers and does not yet bind anyone. The final text is supplied before sales open.
        </p>
      ) : null}

      <div className="mt-8 space-y-4 text-sm leading-relaxed text-ink-muted">
        {policy.body.split('\n\n').map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>

      <p className="mt-12 text-xs text-ink-muted">
        Last updated {policy.updatedAt.toLocaleDateString('en-GB', { dateStyle: 'long' })}.
      </p>
    </main>
  );
}
