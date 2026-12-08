import type { NextConfig } from 'next';
import { mediaSecurityHeaders, securityHeaders } from './src/lib/security/headers';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // There are other lockfiles above this directory on the machine this was
  // built on; without this Next picks a workspace root by walking up and
  // guesses wrong.
  turbopack: { root: import.meta.dirname },
  // `next dev` owns .next, so a production build run beside a dev server
  // fights it for the same directory. Setting NEXT_DIST_DIR sends the build
  // somewhere else; unset — as it is on Vercel — nothing changes. Note that
  // Next adds that directory to tsconfig's "include" as it builds, so revert
  // tsconfig.json afterwards.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  images: {
    formats: ['image/avif', 'image/webp'],
    // Remote photography is served from the configured object store / CDN only.
    remotePatterns: process.env.NEXT_PUBLIC_MEDIA_HOST
      ? [{ protocol: 'https', hostname: process.env.NEXT_PUBLIC_MEDIA_HOST }]
      : [],
  },
  async headers() {
    // Order matters: a later rule overrides an earlier one for the same header
    // name, so the strict media policy must come second.
    return [
      { source: '/:path*', headers: securityHeaders() },
      { source: '/media/:path*', headers: mediaSecurityHeaders() },
    ];
  },
};

export default nextConfig;
