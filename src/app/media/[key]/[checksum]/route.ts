import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/client';
import { currentStaff } from '@/lib/auth/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Serving an uploaded file.
 *
 * The checksum is in the path, so a response can never be stale: a replaced
 * photograph gets a different URL. That lets approved images be cached
 * immutably for a year by the browser and by any CDN in front of us, which is
 * most of what an object store was going to buy us.
 *
 * Access follows the asset's status. An approved image is public — it is
 * meant for publication. One that has been supplied but not cleared is visible
 * only to signed-in staff, so a photograph the organisers have not yet
 * approved cannot leak from a guessed URL before they have decided.
 *
 * Every response carries a policy that stops an SVG doing anything. An SVG
 * inside an `<img>` cannot run script, but a direct navigation to this URL
 * loads it as a document, where it could.
 */

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  'Cross-Origin-Resource-Policy': 'same-site',
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string; checksum: string }> },
): Promise<NextResponse> {
  const { key, checksum } = await params;
  const db = getPrisma();

  const asset = await db.mediaAsset.findUnique({
    where: { key: decodeURIComponent(key) },
    include: { file: true },
  });

  if (!asset?.file) {
    return new NextResponse('Not found', { status: 404, headers: SECURITY_HEADERS });
  }

  // A mismatched checksum means a stale link to a replaced file. 404 rather
  // than quietly serving the current one, so a cache never holds the wrong
  // image under the right URL.
  if (asset.file.checksum !== checksum) {
    return new NextResponse('Not found', { status: 404, headers: SECURITY_HEADERS });
  }

  const published = asset.status === 'APPROVED';
  if (!published) {
    const principal = await currentStaff();
    if (!principal) {
      return new NextResponse('Not found', { status: 404, headers: SECURITY_HEADERS });
    }
  }

  const body = new Uint8Array(asset.file.data);

  return new NextResponse(body, {
    status: 200,
    headers: {
      ...SECURITY_HEADERS,
      'Content-Type': asset.file.contentType,
      'Content-Length': String(asset.file.byteSize),
      'Content-Disposition': `inline; filename="${asset.key}"`,
      'Cache-Control': published
        ? 'public, max-age=31536000, immutable'
        : 'private, no-store',
      ETag: `"${asset.file.checksum}"`,
    },
  });
}
