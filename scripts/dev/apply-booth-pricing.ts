/**
 * Brings the booth packages in a live database up to the organisers' booth
 * booking system of 7 December 2026.
 *
 * Why this exists at all
 * ----------------------
 * A deploy ships the application, not the database. Package names could be
 * corrected from the code, because a name is only ever printed — that is what
 * src/lib/content/package-copy.ts does. A price could not, and deliberately
 * was not: src/lib/orders/create.ts computes every order total from the
 * database row, on purpose, so that the browser is never believed about a
 * price. A price overridden in a file would therefore show a guest one figure
 * and record another on their order. That is the exact failure the order code
 * was written to prevent, so the figures stay where the order reads them, and
 * this script is how they get there.
 *
 * It changes prices, capacities and bottle lists. It does not touch approval
 * state: whether a package may be sold is the organisers' decision, taken in
 * their own admin, and not something a script should quietly grant.
 *
 * Safe to run twice. It prints what it would change and exits; nothing is
 * written until you pass --apply.
 *
 *   # see what differs, writing nothing
 *   node --import tsx scripts/dev/apply-booth-pricing.ts
 *
 *   # write it
 *   node --import tsx scripts/dev/apply-booth-pricing.ts --apply
 *
 * DIRECT_DATABASE_URL, or DATABASE_URL if that is absent, decides which
 * database that is. Point one at production only when you mean to change
 * production; the script prints the host it reached before it does anything,
 * so a run against the wrong database is visible in its first line rather
 * than discovered afterwards.
 */
import { PrismaClient } from '@prisma/client';

/**
 * Section 2 of the document, "THE NUMBERS PER PACKAGE", plus its closing
 * note revising Bombele. USD at the document's own 1 USD = 12 GHS.
 *
 * Keyed on slug, which is what the booths and the orders are keyed on and is
 * unchanged by any of the renames. The same figures are in scripts/seed.ts,
 * which governs a database built from scratch; this governs one that already
 * exists. Change both together.
 */
const DESIRED = [
  {
    slug: 'akwaaba',
    name: 'The Hype',
    priceGhsMinor: 2_000_000, // 20,000 GHS
    priceUsdMinor: 166_700, //    $1,667
    minGuests: 3,
    maxGuests: 6,
    bottles: [
      { name: 'Hennessy VSOP', quantity: 1 },
      { name: 'Casamigos Blanco', quantity: 1 },
      { name: 'Belaire Rosé', quantity: 2 },
    ],
  },
  {
    slug: 'dimples',
    name: 'Dimples After Dark',
    priceGhsMinor: 3_500_000, // 35,000 GHS
    priceUsdMinor: 291_700, //    $2,917
    minGuests: 5,
    maxGuests: 8,
    bottles: [
      { name: 'Hennessy VSOP', quantity: 1 },
      { name: 'Casamigos Reposado', quantity: 1 },
      { name: 'Moët Nectar Rosé', quantity: 2 },
      { name: 'Belaire Rosé', quantity: 2 },
    ],
  },
  {
    slug: 'bombele',
    name: 'BHIM Royalty',
    priceGhsMinor: 7_000_000, // 70,000 GHS, revised from 60,000
    priceUsdMinor: 583_300, //    $5,833
    minGuests: 8,
    maxGuests: 12,
    bottles: [
      { name: 'Ace of Spades Brut', quantity: 1 },
      { name: 'Clase Azul Reposado', quantity: 1 },
      // Replaces Don Julio 1942.
      { name: 'Casamigos Añejo', quantity: 1 },
      { name: 'Hennessy XO', quantity: 1 },
      { name: 'Moët Nectar Rosé', quantity: 4 },
    ],
  },
];

/** Bottles the lists above may need that a database may not hold yet. */
const CATALOGUE: Record<string, { category: string; volumeMl: number }> = {
  'Casamigos Añejo': { category: 'Tequila', volumeMl: 750 },
};

const apply = process.argv.includes('--apply');

/**
 * DIRECT_DATABASE_URL first, the same way migrations take it.
 *
 * On Supabase, DATABASE_URL is the Supavisor *transaction* pooler on 6543,
 * which hands a different backend connection to each statement and so cannot
 * hold an interactive transaction open — and the bottle list below is
 * rewritten inside one. DIRECT_DATABASE_URL is the session pooler on 5432,
 * which can. Pull both (`vercel env pull`) and this picks the right one
 * without anyone having to think about it.
 */
const url = process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error(
    'No DIRECT_DATABASE_URL or DATABASE_URL in the environment. Point one at the database you mean to change.',
  );
  process.exit(1);
}
if (new URL(url).port === '6543') {
  console.error(
    'That is the transaction pooler on port 6543, which cannot hold the transaction this script needs. Use the session pooler on 5432 — DIRECT_DATABASE_URL.',
  );
  process.exit(1);
}
console.log(`Database: ${new URL(url).hostname}:${new URL(url).port}\n`);

const db = new PrismaClient({ datasources: { db: { url } } });

const money = (minor: number) => (minor / 100).toLocaleString('en-US');

let changes = 0;

for (const want of DESIRED) {
  // The slug is unique per event, and this app serves one event, so a slug
  // matches at most one row. findFirst rather than findUnique because the
  // compound key needs an eventId this script has no business knowing.
  const pkg = await db.boothPackage.findFirst({
    where: { slug: want.slug },
    include: { bottles: { include: { bottle: true } } },
  });

  if (!pkg) {
    console.log(`${want.slug}: no such package in this database — skipped.`);
    continue;
  }

  const diffs: string[] = [];
  if (pkg.name !== want.name) diffs.push(`name "${pkg.name}" -> "${want.name}"`);
  if (pkg.priceGhsMinor !== want.priceGhsMinor)
    diffs.push(`GH₵${money(pkg.priceGhsMinor)} -> GH₵${money(want.priceGhsMinor)}`);
  if (pkg.priceUsdMinor !== want.priceUsdMinor)
    diffs.push(`US$${money(pkg.priceUsdMinor)} -> US$${money(want.priceUsdMinor)}`);
  if (pkg.minGuests !== want.minGuests || pkg.maxGuests !== want.maxGuests)
    diffs.push(
      `${pkg.minGuests}–${pkg.maxGuests} guests -> ${want.minGuests}–${want.maxGuests}`,
    );

  const bottleCount = want.bottles.reduce((sum, b) => sum + b.quantity, 0);
  if (pkg.bottleCount !== bottleCount)
    diffs.push(`${pkg.bottleCount} bottles -> ${bottleCount}`);

  const held = pkg.bottles
    .map((entry) => `${entry.quantity} × ${entry.bottle.name}`)
    .sort()
    .join(', ');
  const wanted = want.bottles
    .map((entry) => `${entry.quantity} × ${entry.name}`)
    .sort()
    .join(', ');
  if (held !== wanted) diffs.push(`bottles [${held}] -> [${wanted}]`);

  console.log(`\n${pkg.name} (${want.slug}) · ${pkg.approval}`);
  if (diffs.length === 0) {
    console.log('  already correct');
    continue;
  }
  for (const diff of diffs) console.log(`  ${diff}`);
  changes += diffs.length;

  // Orders store their own unitPriceMinor, so a price change here cannot
  // rewrite one already placed. Worth saying out loud all the same: a guest
  // holding one of these paid the old figure, and somebody has to decide
  // what happens about that.
  const sold = await db.orderItem.count({ where: { packageId: pkg.id } });
  if (sold > 0)
    console.log(
      `  note: ${sold} order item(s) already recorded against this package, at the price it held when they were placed. They are not altered.`,
    );

  if (!apply) continue;

  await db.$transaction(async (tx) => {
    await tx.boothPackage.update({
      where: { id: pkg.id },
      data: {
        name: want.name,
        priceGhsMinor: want.priceGhsMinor,
        priceUsdMinor: want.priceUsdMinor,
        minGuests: want.minGuests,
        maxGuests: want.maxGuests,
        bottleCount,
      },
    });

    // The bottle list is replaced wholesale rather than reconciled entry by
    // entry: it is a short list, and a diff that gets a deletion wrong leaves
    // a booth serving a bottle nobody sold.
    await tx.packageBottle.deleteMany({ where: { packageId: pkg.id } });
    for (const [at, entry] of want.bottles.entries()) {
      const spec = CATALOGUE[entry.name];
      const bottle = await tx.bottle.upsert({
        where: { name: entry.name },
        update: {},
        create: {
          name: entry.name,
          category: spec?.category ?? 'Spirits',
          volumeMl: spec?.volumeMl ?? 750,
        },
      });
      await tx.packageBottle.create({
        data: {
          packageId: pkg.id,
          bottleId: bottle.id,
          quantity: entry.quantity,
          sortOrder: at,
        },
      });
    }
  });
  console.log('  applied');
}

console.log(
  changes === 0
    ? '\nNothing to do: this database already matches the 7 December document.'
    : apply
      ? `\n${changes} change(s) written. Approval state untouched — a PROVISIONAL package still cannot be sold.`
      : `\n${changes} change(s) pending. Re-run with --apply to write them.`,
);

await db.$disconnect();
