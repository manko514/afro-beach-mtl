import type { MetadataRoute } from 'next';

/**
 * Nothing is indexed until the organisers say so.
 *
 * A half-finished event page with provisional prices appearing in search
 * results is a commercial problem, not a technical one, so indexing is opt-in
 * through NEXT_PUBLIC_ALLOW_INDEXING rather than on by default.
 */
export default function robots(): MetadataRoute.Robots {
  const allow = process.env.NEXT_PUBLIC_ALLOW_INDEXING === 'true';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3065';

  return {
    rules: allow
      ? [{ userAgent: '*', allow: '/', disallow: ['/admin', '/partner', '/checkin', '/order', '/api', '/sandbox'] }]
      : [{ userAgent: '*', disallow: '/' }],
    sitemap: allow ? `${siteUrl}/sitemap.xml` : undefined,
  };
}
