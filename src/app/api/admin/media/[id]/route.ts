import { NextResponse } from 'next/server';
import { fail, handle, ok } from '@/lib/api';
import { getPrisma } from '@/lib/db/client';
import { currentStaff } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { audit, clientIp } from '@/lib/security/audit';
import { assertSameOrigin } from '@/lib/security/csrf';
import { MAX_BYTES, MediaRejected, dimensionWarning, inspect } from '@/lib/media/inspect';
import { specFor } from '@/lib/content/asset-specs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Uploading and removing an asset's file.
 *
 * A route handler rather than a server action, because a server action's body
 * is capped at a megabyte by default and a press photograph is not.
 *
 * The file is never trusted. Its bytes decide what it is; the name and the
 * content type the browser reported are read only to be ignored.
 */

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    const principal = await currentStaff();
    if (!principal) return fail(401, 'Sign in again.', 'NO_SESSION');
    if (!can(principal.staff.role, 'media.manage')) {
      return fail(403, 'Your role may not manage media.', 'FORBIDDEN');
    }

    const { id } = await params;
    const db = getPrisma();
    const asset = await db.mediaAsset.findUnique({ where: { id }, include: { file: true } });
    if (!asset) return fail(404, 'That asset does not exist.', 'NO_ASSET');

    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) return fail(400, 'No file was received.', 'NO_FILE');
    if (file.size > MAX_BYTES) {
      return fail(413, `That file is larger than the ${MAX_BYTES / 1024 / 1024} MB limit.`, 'TOO_LARGE');
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    let inspection;
    try {
      inspection = inspect(bytes, asset.category);
    } catch (error) {
      if (error instanceof MediaRejected) return fail(error.status, error.message, 'REJECTED');
      throw error;
    }

    const previousFileId = asset.fileId;

    await db.$transaction(async (tx) => {
      const created = await tx.mediaFile.create({
        data: {
          contentType: inspection.contentType,
          byteSize: inspection.byteSize,
          width: inspection.width,
          height: inspection.height,
          checksum: inspection.checksum,
          data: Buffer.from(bytes),
          originalName: file.name.slice(0, 200) || null,
          uploadedByStaffId: principal.staff.id,
        },
      });

      await tx.mediaAsset.update({
        where: { id: asset.id },
        data: {
          fileId: created.id,
          width: inspection.width,
          height: inspection.height,
          // A file has now been supplied. It is still not published: clearing
          // it for publication needs a licence reference and a human.
          status: asset.status === 'REQUIRED' ? 'SUPPLIED' : asset.status,
        },
      });

      // The replaced file is removed rather than orphaned — these rows hold
      // megabytes each and nothing refers to the old one any more.
      if (previousFileId) {
        await tx.mediaFile.delete({ where: { id: previousFileId } }).catch(() => {});
      }
    });

    await audit(db, {
      action: 'media.upload',
      entity: 'MediaAsset',
      entityId: asset.id,
      staffId: principal.staff.id,
      actorLabel: principal.staff.email,
      ipAddress: clientIp(request.headers),
      before: { fileId: previousFileId, status: asset.status },
      after: {
        contentType: inspection.contentType,
        byteSize: inspection.byteSize,
        width: inspection.width,
        height: inspection.height,
        checksum: inspection.checksum,
      },
    });

    return ok({
      key: asset.key,
      contentType: inspection.contentType,
      byteSize: inspection.byteSize,
      width: inspection.width,
      height: inspection.height,
      checksum: inspection.checksum,
      url: `/media/${encodeURIComponent(asset.key)}/${inspection.checksum}`,
      warning: dimensionWarning(inspection, specFor(asset)),
    });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    const principal = await currentStaff();
    if (!principal) return fail(401, 'Sign in again.', 'NO_SESSION');
    if (!can(principal.staff.role, 'media.manage')) {
      return fail(403, 'Your role may not manage media.', 'FORBIDDEN');
    }

    const { id } = await params;
    const db = getPrisma();
    const asset = await db.mediaAsset.findUnique({ where: { id } });
    if (!asset) return fail(404, 'That asset does not exist.', 'NO_ASSET');
    if (!asset.fileId) return fail(409, 'That asset has no uploaded file.', 'NO_FILE');

    await db.$transaction(async (tx) => {
      await tx.mediaAsset.update({
        where: { id: asset.id },
        data: {
          fileId: null,
          width: null,
          height: null,
          // Removing the file un-publishes the asset: the database constraint
          // would refuse an APPROVED row with neither a file nor a URL, and
          // silently leaving it approved would be worse anyway.
          status: asset.url ? asset.status : 'REQUIRED',
        },
      });
      await tx.mediaFile.delete({ where: { id: asset.fileId! } });
    });

    await audit(db, {
      action: 'media.delete',
      entity: 'MediaAsset',
      entityId: asset.id,
      staffId: principal.staff.id,
      actorLabel: principal.staff.email,
      ipAddress: clientIp(request.headers),
      before: { fileId: asset.fileId, status: asset.status },
      after: { fileId: null },
    });

    return ok({ ok: true });
  });
}
