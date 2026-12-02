import type { MetadataRoute } from 'next';
import { getPrisma } from '@/lib/db/client';
import { EVENT_SLUG } from '@/lib/content/public-event';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3065';
  if (process.env.NEXT_PUBLIC_ALLOW_INDEXING !== 'true') return [];

  const db = getPrisma();
  const event = await db.event.findUnique({ where: { slug: EVENT_SLUG }, select: { id: true, updatedAt: true } });
  const policies = event
    ? await db.policy.findMany({ where: { eventId: event.id }, select: { slug: true, updatedAt: true } })
    : [];

  return [
    { url: siteUrl, lastModified: event?.updatedAt ?? new Date(), changeFrequency: 'weekly', priority: 1 },
    ...policies.map((policy) => ({
      url: `${siteUrl}/legal/${policy.slug}`,
      lastModified: policy.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.3,
    })),
  ];
}
