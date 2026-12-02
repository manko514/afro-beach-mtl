/**
 * HTTP security headers.
 *
 * Imported by next.config.ts, so it must stay dependency-free — no React, no
 * Prisma, nothing that assumes a request is in flight.
 *
 * The CSP is deliberately strict. Next's App Router needs 'unsafe-inline' for
 * the small bootstrap script it injects into the document; it does not need
 * 'unsafe-eval' and does not get it. Payment providers that require their own
 * script host are added through NEXT_PUBLIC_PAYMENT_SCRIPT_HOSTS rather than by
 * widening the policy for everyone.
 */

function list(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function contentSecurityPolicy(env: NodeJS.ProcessEnv = process.env): string {
  const paymentHosts = list(env.NEXT_PUBLIC_PAYMENT_SCRIPT_HOSTS);
  const mediaHost = env.NEXT_PUBLIC_MEDIA_HOST ? [`https://${env.NEXT_PUBLIC_MEDIA_HOST}`] : [];
  const analyticsHosts = list(env.NEXT_PUBLIC_ANALYTICS_HOSTS);
  const isDev = env.NODE_ENV !== 'production';

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // 'unsafe-inline' covers Next's inline bootstrap. 'unsafe-eval' is only
    // ever allowed in development, where React refresh needs it.
    'script-src': ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : []), ...paymentHosts, ...analyticsHosts],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...mediaHost, ...analyticsHosts],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...paymentHosts, ...analyticsHosts, ...(isDev ? ['ws:'] : [])],
    // Hosted payment pages and the Google Maps embed are the only frames.
    'frame-src': ["'self'", 'https://www.google.com', ...paymentHosts],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'", ...paymentHosts],
    'frame-ancestors': ["'none'"],
    'upgrade-insecure-requests': [],
  };

  return Object.entries(directives)
    .map(([key, values]) => (values.length ? `${key} ${values.join(' ')}` : key))
    .join('; ');
}

export function securityHeaders(env: NodeJS.ProcessEnv = process.env): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(env) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      // The check-in scanner needs the camera on its own origin; nothing else does.
      value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'X-DNS-Prefetch-Control', value: 'off' },
  ];
}

/**
 * Headers for uploaded files.
 *
 * Served from our own origin, so the site-wide policy would otherwise apply
 * and an SVG opened directly would inherit a policy that allows scripts. This
 * one allows nothing at all. It is declared in next.config.ts *after* the
 * site-wide rule so that it wins on these paths; the route handler sets it
 * too, which costs nothing and keeps the guarantee next to the bytes.
 */
export function mediaSecurityHeaders(): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Cross-Origin-Resource-Policy', value: 'same-site' },
    { key: 'X-Frame-Options', value: 'DENY' },
  ];
}
