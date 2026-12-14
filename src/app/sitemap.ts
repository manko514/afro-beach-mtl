import type { MetadataRoute } from 'next';
import { getPrisma } from '@/lib/db/client';
import { EVENT_SLUG } from '@/lib/content/public-event';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3065';
  if (process.env.NEXT_PUBLIC_ALLOW_INDEXING !== 'true') return [];

  const db = getPrisma();
  const event = await db.event.findUnique({ where: { slug: EVENT_SLUG }, select: { updatedAt: true } });

  // The legal pages are deliberately NOT listed. Each one sets
  // robots: { index: false } of its own, because every policy is still a
  // draft (readiness section 5), and a sitemap that submits noindex URLs
  // earns "Submitted URL marked noindex" errors in Search Console against
  // every one of them — the first report the owner will ever look at, filled
  // with failures we caused ourselves.
  //
  // List them here the day the policies stop being drafts AND the noindex in
  // legal/[slug]/page.tsx comes off. The two have to move together.
  return [
    { url: siteUrl, lastModified: event?.updatedAt ?? new Date(), changeFrequency: 'weekly', priority: 1 },
  ];
}
