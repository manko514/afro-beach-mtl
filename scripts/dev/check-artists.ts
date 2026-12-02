import { PrismaClient } from '@prisma/client';
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const artists = await db.artist.findMany({ orderBy: { sortOrder: 'asc' }, include: { photo: true } });
console.log(artists.map((a) => `${a.sortOrder} ${a.name} [${a.photo?.key ?? 'no photo'}]`).join('\n'));
console.log('artists:', artists.length, '| assets:', await db.mediaAsset.count(),
  '| stale key:', await db.mediaAsset.count({ where: { key: 'ARTIST-DJ-DIMPLES-NIPPLE' } }));
await db.$disconnect();
