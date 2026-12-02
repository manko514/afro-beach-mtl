import { createHash, createHmac, randomUUID } from 'node:crypto';
import QRCode from 'qrcode';
import type { DbClient } from '@/lib/db/client';
import { newShortCode } from './reference';

/**
 * QR credentials.
 *
 * The token in the QR code is derived, not stored: HMAC(SESSION_SECRET,
 * credential id). The database holds only its SHA-256.
 *
 * That gets both halves of what we want. The customer's confirmation page can
 * re-render the same QR code on every visit, months later, without us keeping a
 * working ticket in a table — and a leaked database backup is worth nothing on
 * its own, because the attacker also needs the application secret that never
 * goes near the database.
 *
 * Every credential also carries a short code. Cameras fail: cracked screens,
 * low brightness, direct sun on a beach at four in the afternoon. A door
 * supervisor types eight characters instead and the queue keeps moving.
 */

export function credentialToken(credentialId: string, secret = process.env.SESSION_SECRET): string {
  if (!secret) throw new Error('SESSION_SECRET is not set; credentials cannot be derived.');
  return `ABM1.${createHmac('sha256', secret).update(`credential:${credentialId}`).digest('base64url')}`;
}

export function hashCredentialToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export type IssuedCredential = {
  id: string;
  shortCode: string;
  label: string;
  kind: 'TICKET' | 'BOOTH';
  maxAdmissions: number;
};

/**
 * Issues one credential per admission right on the order.
 *
 * A booth is one credential admitting the whole party, because the party
 * arrives as a party and the door counts them against the allowance. Tickets
 * are one credential each, because they are transferable one at a time.
 *
 * Idempotent: an order that already has credentials gets none added, so a
 * duplicate webhook cannot double-issue.
 */
export async function issueCredentials(db: DbClient, orderId: string): Promise<IssuedCredential[]> {
  const existing = await db.credential.count({ where: { orderId } });
  if (existing > 0) return [];

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      reservations: { where: { status: 'CONFIRMED' }, include: { booth: true } },
    },
  });
  if (!order) throw new Error(`Order ${orderId} does not exist.`);

  const planned: (Omit<IssuedCredential, 'id'> & { boothCode: string | null })[] = [];

  for (const reservation of order.reservations) {
    planned.push({
      shortCode: newShortCode(),
      label: `Booth ${reservation.booth.code}`,
      kind: 'BOOTH',
      maxAdmissions: reservation.guestAllowance,
      boothCode: reservation.booth.code,
    });
  }

  for (const item of order.items) {
    if (item.kind !== 'TICKET') continue;
    for (let i = 0; i < item.quantity; i += 1) {
      planned.push({
        shortCode: newShortCode(),
        label: item.quantity > 1 ? `${item.description} (${i + 1} of ${item.quantity})` : item.description,
        kind: 'TICKET',
        maxAdmissions: 1,
        boothCode: null,
      });
    }
  }

  const issued: IssuedCredential[] = [];
  for (const credential of planned) {
    // The id is generated here rather than by the database, because the token
    // is derived from it and the hash has to be known before the insert.
    const id = randomUUID();
    await db.credential.create({
      data: {
        id,
        orderId,
        kind: credential.kind,
        tokenHash: hashCredentialToken(credentialToken(id)),
        shortCode: credential.shortCode,
        label: credential.label,
        boothCode: credential.boothCode,
        maxAdmissions: credential.maxAdmissions,
      },
    });
    issued.push({ id, ...credential });
  }

  return issued;
}

/** A QR code as a data URL, rendered in the site's own ink. */
export async function qrDataUrl(value: string): Promise<string> {
  return QRCode.toDataURL(value, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 512,
    color: { dark: '#111111', light: '#ffffff' },
  });
}
