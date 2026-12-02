import { z } from 'zod';

/**
 * Input validation.
 *
 * Everything that crosses the network boundary is parsed here before it reaches
 * any query. Parsing rather than checking: what comes out the far side is a
 * typed value with no extra keys, so a hand-crafted body cannot smuggle a field
 * into a Prisma call.
 */

/**
 * E.164. The leading digit cannot be zero and the whole number is at most
 * fifteen digits — that is the standard, and it rejects the common mistake of
 * sending a local Ghanaian number with its trunk zero still attached.
 */
export const phoneE164 = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{6,14}$/, 'Enter the number with its country code, for example +233 24 123 4567.');

export const customerInput = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(200),
  phoneE164,
  marketingOptIn: z.boolean().default(false),
});

export const upgradeLine = z.object({
  upgradeId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
});

export const boothOrderInput = z.object({
  kind: z.literal('BOOTH'),
  packageId: z.string().min(1),
  boothId: z.string().min(1),
  guestCount: z.number().int().min(1).max(50),
  upgrades: z.array(upgradeLine).max(10).default([]),
});

export const ticketOrderInput = z.object({
  kind: z.literal('TICKETS'),
  lines: z
    .array(z.object({ ticketId: z.string().min(1), quantity: z.number().int().min(1).max(20) }))
    .min(1, 'Choose at least one ticket.')
    .max(6),
});

export const createOrderInput = z.object({
  customer: customerInput,
  cart: z.discriminatedUnion('kind', [boothOrderInput, ticketOrderInput]),
  promoCode: z.string().trim().max(40).optional(),
  referralCode: z.string().trim().max(60).optional(),
  utm: z
    .object({
      source: z.string().trim().max(80).optional(),
      medium: z.string().trim().max(80).optional(),
      campaign: z.string().trim().max(120).optional(),
    })
    .optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderInput>;

export const beginPaymentInput = z.object({
  reference: z.string().trim().min(3).max(32),
  channel: z.enum(['CARD', 'MOBILE_MONEY', 'BANK_TRANSFER']),
});

export const promoValidateInput = z.object({
  code: z.string().trim().min(1).max(40),
  scope: z.enum(['TICKETS', 'BOOTH']),
  subtotalMinor: z.number().int().min(0),
});

export const checkInInput = z.object({
  /** Either the scanned token or a typed short code. */
  token: z.string().trim().min(4).max(200).optional(),
  shortCode: z.string().trim().min(4).max(16).optional(),
  guests: z.number().int().min(1).max(30).default(1),
  deviceLabel: z.string().trim().max(60).optional(),
  scannedAt: z.string().datetime().optional(),
  /** Set by the offline queue so a replayed sync is a no-op. */
  clientEventId: z.string().trim().min(8).max(64).optional(),
  overrideReason: z.string().trim().max(300).optional(),
});

export const loginInput = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(256),
});

export const mfaInput = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the six-digit code from your authenticator.'),
});
