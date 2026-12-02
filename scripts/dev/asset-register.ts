/**
 * Regenerates docs/ASSET-REGISTER.md from the database.
 *
 * The register is not a hand-written document that drifts: MediaAsset *is* the
 * register, and this prints it. Run after changing the seed.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const assets = await db.mediaAsset.findMany({
  orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { key: 'asc' }],
});

const CATEGORY: Record<string, string> = {
  LOGO: 'Brand',
  VENUE: 'Alora Beach Resort',
  FLOOR_PLAN: 'Floor plan',
  BOTTLE_SERVICE: 'Bottle service and products',
  ARTIST: 'Artists',
  SPONSOR: 'Partners',
};

const lines: string[] = [
  '# Asset register',
  '',
  'Every image the site needs, whether or not it exists yet.',
  '',
  'This file is generated from the `MediaAsset` table — the register is the',
  'database, not this document. Regenerate it with `npm run docs:assets`.',
  '',
  'Wherever an asset is not `APPROVED`, the site renders a labelled placeholder',
  'carrying the key and the shot required. Nothing is substituted, generated, or',
  'borrowed from elsewhere: the brief forbids presenting an invented building or',
  'an unrelated person as Alora or as a booked artist, and an unlicensed',
  'photograph is a legal problem rather than a design one.',
  '',
  'Files are uploaded on `/admin/content` by dropping them onto an entry. They',
  'are stored in the database and served from `/media/{key}/{checksum}`, so',
  'there is no object store to provision. An image hosted elsewhere can be used',
  'instead by pasting its https URL into the entry.',
  '',
  'An asset cannot be marked `APPROVED` without a file and a licence reference.',
  'That is enforced by a database constraint, not only by the form.',
  '',
  '## Status',
  '',
];

const total = assets.length;
const approved = assets.filter((asset) => asset.status === 'APPROVED').length;
const supplied = assets.filter((asset) => asset.status === 'SUPPLIED').length;
lines.push(
  `| Outstanding | Supplied, not cleared | Approved | Total |`,
  `| --- | --- | --- | --- |`,
  `| ${total - approved - supplied} | ${supplied} | ${approved} | ${total} |`,
  '',
);

let currentCategory = '';
for (const asset of assets) {
  if (asset.category !== currentCategory) {
    currentCategory = asset.category;
    lines.push('', `## ${CATEGORY[asset.category] ?? asset.category}`, '');
    lines.push('| Key | Status | File | Required |', '| --- | --- | --- | --- |');
  }
  const held = asset.fileId ? 'uploaded' : asset.url ? 'external URL' : '—';
  lines.push(
    `| \`${asset.key}\` | ${asset.status.toLowerCase()} | ${held} | ${asset.requiredSpec.replace(/\|/g, '\|')} |`,
  );
}

lines.push(
  '',
  '## Typography',
  '',
  '| Key | Status | File | Required |',
  '| --- | --- | --- | --- |',
  '| `BRAND-FONT-01` | substituted | — | Neue Montreal is the brief’s first choice but is a licensed retail typeface. The site ships Inter, which the brief names as an acceptable alternative and which is free to serve. Buy a webfont licence and swap the import in `src/app/layout.tsx` to use the real family. |',
  '',
);

writeFileSync(resolve(import.meta.dirname, '../../docs/ASSET-REGISTER.md'), lines.join('\n'), 'utf8');
console.log(`Wrote docs/ASSET-REGISTER.md — ${total} assets, ${approved} approved.`);
await db.$disconnect();
