/**
 * Development only: drives the real upload and serving routes over HTTP.
 *
 * The admin file picker needs an operating-system dialog, which cannot be
 * driven from a test, so this exercises the same route handlers the browser
 * would — session cookie, origin check, magic-byte inspection, storage,
 * serving, and the rule that an unapproved image is not public.
 *
 *   node --import tsx scripts/dev/verify-upload.ts <path-to-image>
 */
import { readFileSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { hashToken } from '../../src/lib/auth/session';

const BASE = process.env.VERIFY_BASE ?? 'http://localhost:3065';
const imagePath = process.argv[2];
if (!imagePath) throw new Error('Pass the path to an image.');

const db = new PrismaClient();
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const staff = await db.staffAccount.findFirstOrThrow({ where: { role: 'SUPER_ADMIN' } });
const token = randomBytes(32).toString('base64url');
const session = await db.session.create({
  data: {
    tokenHash: hashToken(token),
    csrfSecret: randomBytes(32).toString('base64url'),
    mfaSatisfied: true,
    staffId: staff.id,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  },
});
const cookie = `abm_staff_session=${token}`;

const asset = await db.mediaAsset.findUniqueOrThrow({ where: { key: 'ALORA-HERO-01' } });
const originalStatus = asset.status;
const bytes = readFileSync(imagePath);

async function upload(body: BodyInit, withCookie = true) {
  return fetch(`${BASE}/api/admin/media/${asset.id}`, {
    method: 'POST',
    headers: { Origin: BASE, ...(withCookie ? { Cookie: cookie } : {}) },
    body,
  });
}

function form(data: Buffer, name: string, type: string) {
  const fd = new FormData();
  fd.append('file', new Blob([new Uint8Array(data)], { type }), name);
  return fd;
}

try {
  // 1. An unauthenticated upload is refused.
  const anonymous = await upload(form(bytes, 'hero.png', 'image/png'), false);
  check('unauthenticated upload refused', anonymous.status === 401, `status ${anonymous.status}`);

  // 2. A genuine upload is accepted and inspected.
  const uploaded = await upload(form(bytes, 'hero.png', 'image/png'));
  const payload = (await uploaded.json()) as {
    width?: number; height?: number; contentType?: string; checksum?: string; warning?: string | null; error?: string;
  };
  check('upload accepted', uploaded.ok, payload.error ?? `${payload.width}x${payload.height} ${payload.contentType}`);
  check(
    'dimensions parsed from the file itself',
    payload.width === 1200 && payload.height === 675,
    `${payload.width}x${payload.height}`,
  );
  check(
    'checksum is the sha-256 of the bytes',
    payload.checksum === createHash('sha256').update(bytes).digest('hex'),
  );
  check(
    'warns that the file is smaller than the register asks for',
    typeof payload.warning === 'string' && payload.warning.includes('2400'),
    payload.warning ?? 'no warning',
  );

  const stored = await db.mediaAsset.findUniqueOrThrow({ where: { id: asset.id } });
  check('status moved from required to supplied', stored.status === 'SUPPLIED', stored.status);

  const url = `${BASE}/media/${encodeURIComponent(asset.key)}/${payload.checksum}`;

  // 3. An unapproved image is not public, but staff can see it.
  const publicBefore = await fetch(url);
  check('unapproved image is not public', publicBefore.status === 404, `status ${publicBefore.status}`);

  const staffView = await fetch(url, { headers: { Cookie: cookie } });
  check('staff can see the unapproved image', staffView.ok, `status ${staffView.status}`);
  check(
    'served with the right type and no-store',
    staffView.headers.get('content-type') === 'image/png' &&
      (staffView.headers.get('cache-control') ?? '').includes('no-store'),
    `${staffView.headers.get('content-type')} / ${staffView.headers.get('cache-control')}`,
  );

  // 4. Approving it makes it public and cacheable.
  await db.mediaAsset.update({
    where: { id: asset.id },
    data: { status: 'APPROVED', licenceRef: 'TEST-ONLY — removed by this script' },
  });
  const publicAfter = await fetch(url);
  check('approved image is public', publicAfter.ok, `status ${publicAfter.status}`);
  check(
    'cached immutably once approved',
    (publicAfter.headers.get('cache-control') ?? '').includes('immutable'),
    publicAfter.headers.get('cache-control') ?? '',
  );
  check(
    'served with a policy that neutralises an svg',
    (publicAfter.headers.get('content-security-policy') ?? '').includes("default-src 'none'"),
  );
  const servedBytes = Buffer.from(await publicAfter.arrayBuffer());
  check('bytes come back identical', servedBytes.equals(bytes), `${servedBytes.length} bytes`);

  // 5. A stale checksum is a miss, not the current file under an old URL.
  const stale = await fetch(`${BASE}/media/${encodeURIComponent(asset.key)}/${'0'.repeat(64)}`);
  check('a stale checksum is not served', stale.status === 404, `status ${stale.status}`);

  // 6. A file that is not an image is refused whatever it claims to be.
  const notAnImage = Buffer.from('#!/bin/sh\necho "this is a shell script"\n');
  const disguised = await upload(form(notAnImage, 'hero.png', 'image/png'));
  const disguisedBody = (await disguised.json()) as { error?: string };
  check('a disguised non-image is refused', disguised.status === 422, disguisedBody.error ?? '');

  // 7. An SVG is refused for a photograph.
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
  const svgAttempt = await upload(form(svg, 'hero.svg', 'image/svg+xml'));
  const svgBody = (await svgAttempt.json()) as { error?: string };
  check('an svg is refused for a venue photograph', svgAttempt.status === 422, svgBody.error ?? '');

  // 8. Removing the file puts the asset back to awaiting a photograph.
  await db.mediaAsset.update({ where: { id: asset.id }, data: { status: 'SUPPLIED' } });
  const removed = await fetch(`${BASE}/api/admin/media/${asset.id}`, {
    method: 'DELETE',
    headers: { Origin: BASE, Cookie: cookie },
  });
  check('file removed', removed.ok, `status ${removed.status}`);
  const after = await db.mediaAsset.findUniqueOrThrow({ where: { id: asset.id } });
  check('asset is back to required', after.status === 'REQUIRED' && after.fileId === null, after.status);
  check('no orphaned file rows', (await db.mediaFile.count()) === 0);
} finally {
  // Leave nothing behind: the delivered state must still say 25 outstanding.
  await db.mediaAsset.update({
    where: { id: asset.id },
    data: { status: originalStatus, licenceRef: null, fileId: null, width: null, height: null },
  });
  await db.mediaFile.deleteMany({});
  await db.session.delete({ where: { id: session.id } }).catch(() => {});
  await db.auditLog.deleteMany({ where: { action: { in: ['media.upload', 'media.delete'] } } });
  await db.$disconnect();
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length > 0) process.exitCode = 1;
