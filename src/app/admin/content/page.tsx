import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { ActionButton, ActionForm, Check, Field } from '@/components/admin/ActionControls';
import { AssetUpload } from '@/components/admin/AssetUpload';
import { HeroPicker } from '@/components/admin/HeroPicker';
import { specFor } from '@/lib/content/asset-specs';
import { approveFaqs, updateAsset, updatePolicy } from '../actions';

export const dynamic = 'force-dynamic';

const CATEGORY_LABEL: Record<string, string> = {
  VENUE: 'Venue',
  BOTTLE_SERVICE: 'Bottle service',
  ARTIST: 'Artists',
  LOGO: 'Brand',
  SPONSOR: 'Partners',
  FLOOR_PLAN: 'Floor plan',
};

export default async function AdminContentPage() {
  await requireStaff('content.manage');
  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({ where: { slug: EVENT_SLUG } });

  const [assets, policies, faqs] = await Promise.all([
    db.mediaAsset.findMany({
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { key: 'asc' }],
      // Never the `data` column: these rows hold megabytes each and the page
      // only needs to know what is there.
      include: {
        file: {
          select: {
            checksum: true,
            contentType: true,
            byteSize: true,
            width: true,
            height: true,
            originalName: true,
            uploadedAt: true,
          },
        },
      },
    }),
    db.policy.findMany({ where: { eventId: event.id }, orderBy: { title: 'asc' } }),
    db.faqEntry.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: 'asc' } }),
  ]);

  const outstanding = assets.filter((asset) => asset.status !== 'APPROVED');
  const grouped = new Map<string, typeof assets>();
  for (const asset of assets) {
    const list = grouped.get(asset.category) ?? [];
    list.push(asset);
    grouped.set(asset.category, list);
  }
  const unapprovedFaqs = faqs.filter((faq) => faq.approval !== 'APPROVED').length;

  return (
    <div>
      <p className="eyebrow">Content</p>
      <h1 className="display mt-2 text-3xl">Content and media</h1>

      <section className="mt-8 border border-line bg-surface p-5">
        <h2 className="text-sm font-semibold">Asset register</h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
          {outstanding.length} of {assets.length} images are still outstanding. Wherever one is missing the
          site renders a labelled placeholder naming the shot required — it does not substitute a
          generated image or an unrelated photograph.
        </p>
        <p className="mt-3 max-w-prose text-xs leading-relaxed text-ink-muted">
          The image at the top of the page is whichever one is marked as such below. A photograph of the
          venue is used as a backdrop with the headline printed over it; the event&rsquo;s key artwork is
          shown whole, with nothing over it, because a flyer already carries its own headline.
        </p>
        <p className="mt-3 max-w-prose text-xs leading-relaxed text-ink-muted">
          Drop a file straight onto an entry below — there is no bucket to set up. An image can only be
          marked approved once it has a file and a licence reference. That is enforced by the database,
          not only by this form: publishing a photograph we have no permission to use is the kind of
          mistake that arrives as a letter.
        </p>
      </section>

      {[...grouped.entries()].map(([category, list]) => (
        <section key={category} className="mt-10">
          <h2 className="eyebrow">{CATEGORY_LABEL[category] ?? category}</h2>
          <div className="mt-4 space-y-6">
            {list.map((asset) => (
              <div key={asset.id} className="border border-line p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="font-mono text-sm font-semibold">{asset.key}</h3>
                  <span
                    className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                      asset.status === 'APPROVED' ? 'bg-ink text-white' : 'border border-line text-ink-muted'
                    }`}
                  >
                    {asset.status.toLowerCase()}
                  </span>
                </div>
                {/* specFor, not asset.requiredSpec: the live row can still
                    hold a spec the stage has outgrown. See asset-specs.ts. */}
                <p className="mt-2 max-w-prose text-xs leading-relaxed text-ink-muted">
                  {specFor(asset)}
                </p>

                <HeroPicker
                  eventId={event.id}
                  assetId={asset.id}
                  assetKey={asset.key}
                  isHero={event.heroAssetId === asset.id}
                  eligible={
                    asset.status === 'APPROVED' &&
                    Boolean(asset.file || asset.url) &&
                    ['VENUE', 'LOGO'].includes(asset.category)
                  }
                  reason={
                    ['VENUE', 'LOGO'].includes(asset.category)
                      ? asset.status === 'APPROVED'
                        ? null
                        : 'Approve this image to be able to put it at the top of the page.'
                      : null
                  }
                />

                <AssetUpload
                  assetId={asset.id}
                  assetKey={asset.key}
                  file={
                    asset.file
                      ? {
                          url: `/media/${encodeURIComponent(asset.key)}/${asset.file.checksum}`,
                          contentType: asset.file.contentType,
                          byteSize: asset.file.byteSize,
                          width: asset.file.width,
                          height: asset.file.height,
                          originalName: asset.file.originalName,
                          uploadedAt: asset.file.uploadedAt.toISOString(),
                        }
                      : null
                  }
                />

                <ActionForm action={updateAsset} submitLabel="Save asset" className="mt-4">
                  <input type="hidden" name="id" value={asset.id} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      name="url"
                      label="External URL (https)"
                      defaultValue={asset.url}
                      hint="Only for an image already hosted elsewhere. An uploaded file takes precedence."
                    />
                    <Field
                      name="licenceRef"
                      label="Licence or permission reference"
                      defaultValue={asset.licenceRef}
                      hint="Contract, email or media-library licence id."
                    />
                    <Field name="altText" label="Alternative text" defaultValue={asset.altText} />
                    <Field name="credit" label="Credit" defaultValue={asset.credit} />
                    <Field
                      name="focalX"
                      label="Focal point across (%)"
                      type="number"
                      min={0}
                      defaultValue={asset.focalX}
                      hint="0 is the left edge, 50 the centre, 100 the right."
                    />
                    <Field
                      name="focalY"
                      label="Focal point down (%)"
                      type="number"
                      min={0}
                      defaultValue={asset.focalY}
                      hint="Every frame crops differently; this keeps the subject in shot."
                    />
                    <div>
                      <label className="field-label" htmlFor={`status-${asset.id}`}>
                        Status
                      </label>
                      <select
                        id={`status-${asset.id}`}
                        name="status"
                        defaultValue={asset.status}
                        className="field"
                      >
                        <option value="REQUIRED">Required — nothing supplied</option>
                        <option value="SUPPLIED">Supplied — not yet cleared</option>
                        <option value="APPROVED">Approved — publish it</option>
                      </select>
                    </div>
                  </div>
                </ActionForm>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="mt-14">
        <h2 className="eyebrow">Policies</h2>
        <div className="mt-4 space-y-6">
          {policies.map((policy) => (
            <div key={policy.id} className="border border-line p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-sm font-semibold">{policy.title}</h3>
                <span className="text-xs text-ink-muted">
                  /legal/{policy.slug} &middot; {policy.approval.toLowerCase()}
                </span>
              </div>
              <ActionForm action={updatePolicy} submitLabel="Save policy" className="mt-4">
                <input type="hidden" name="id" value={policy.id} />
                <Field name="title" label="Title" defaultValue={policy.title} required />
                <div className="mt-4">
                  <label className="field-label" htmlFor={`body-${policy.id}`}>
                    Body
                  </label>
                  <textarea
                    id={`body-${policy.id}`}
                    name="body"
                    rows={8}
                    defaultValue={policy.body}
                    className="field h-auto py-3 font-mono text-xs"
                    required
                  />
                  <p className="mt-1 text-xs text-ink-muted">Blank lines separate paragraphs.</p>
                </div>
                <div className="mt-4">
                  <Check
                    name="approve"
                    defaultChecked={policy.approval === 'APPROVED'}
                    label="The organisers have approved this text for publication."
                  />
                </div>
              </ActionForm>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="eyebrow">Frequently asked questions</h2>
        <p className="mt-3 text-sm text-ink-muted">
          {faqs.length} published, {unapprovedFaqs} not yet approved. FAQ answers state policy, so they are
          reviewed alongside the policies above.
        </p>
        {unapprovedFaqs > 0 ? (
          <div className="mt-4">
            <ActionButton
              action={approveFaqs.bind(null, event.id)}
              label={`Approve all ${unapprovedFaqs} answers`}
              className="btn btn-secondary"
              confirm="Confirm the organisers have reviewed every FAQ answer?"
            />
          </div>
        ) : null}
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {faqs.map((faq) => (
            <li key={faq.id} className="py-4">
              <p className="text-sm font-medium">{faq.question}</p>
              <p className="mt-1 max-w-prose text-xs leading-relaxed text-ink-muted">{faq.answer}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
