import { getPrisma } from '../../src/lib/db/client';
async function main() {
  const p = getPrisma();
  const rows = await p.mediaAsset.findMany({
    where: { status: 'APPROVED' },
    select: { key: true, width: true, height: true, category: true, altText: true },
    orderBy: { key: 'asc' },
  });
  for (const r of rows) console.log(`${r.key}\t${r.width}x${r.height}\t${r.category}`);
}
void main();
