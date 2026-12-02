-- ============================================================================
-- Guarantees Prisma's schema language cannot express.
-- These are not belt-and-braces: they are the actual correctness boundary.
-- ============================================================================

-- One live reservation per booth, full stop.
--
-- Two customers pressing "reserve" on booth A12 in the same millisecond both
-- pass any SELECT-then-INSERT check in application code, however carefully it
-- is written, because neither transaction can see the other's uncommitted row.
-- This index makes the second INSERT fail with 23505 and the loser is told the
-- booth has gone. It is the only thing standing between us and selling the same
-- booth twice.
CREATE UNIQUE INDEX "booth_one_live_reservation"
  ON "BoothReservation" ("boothId")
  WHERE "status" IN ('HELD', 'CONFIRMED');

-- A ticket category can never oversell its inventory.
ALTER TABLE "TicketCategory"
  ADD CONSTRAINT "ticket_sold_within_inventory"
  CHECK ("inventory" IS NULL OR "sold" <= "inventory");

-- Money is never negative, and a refund can never exceed what was paid.
ALTER TABLE "Order"
  ADD CONSTRAINT "order_amounts_non_negative"
  CHECK ("subtotalMinor" >= 0 AND "discountMinor" >= 0 AND "feeMinor" >= 0
     AND "totalMinor" >= 0 AND "amountPaidMinor" >= 0 AND "amountRefundedMinor" >= 0);

ALTER TABLE "Order"
  ADD CONSTRAINT "order_refund_within_paid"
  CHECK ("amountRefundedMinor" <= "amountPaidMinor");

ALTER TABLE "Payment"
  ADD CONSTRAINT "payment_amount_positive" CHECK ("amountMinor" > 0);

ALTER TABLE "Refund"
  ADD CONSTRAINT "refund_amount_positive" CHECK ("amountMinor" > 0);

-- A credential cannot admit more people than it is worth.
ALTER TABLE "Credential"
  ADD CONSTRAINT "credential_admissions_within_allowance"
  CHECK ("usedAdmissions" >= 0 AND "usedAdmissions" <= "maxAdmissions");

-- Guest capacity has to be a range, not a contradiction.
ALTER TABLE "BoothPackage"
  ADD CONSTRAINT "package_guest_range" CHECK ("minGuests" >= 1 AND "maxGuests" >= "minGuests");

ALTER TABLE "BoothPackage"
  ADD CONSTRAINT "package_prices_positive"
  CHECK ("priceUsdMinor" > 0 AND "priceGhsMinor" > 0);

-- A ticket price is either absent (not on sale) or positive. Never zero-by-accident.
ALTER TABLE "TicketCategory"
  ADD CONSTRAINT "ticket_prices_positive"
  CHECK (("priceUsdMinor" IS NULL OR "priceUsdMinor" > 0)
     AND ("priceGhsMinor" IS NULL OR "priceGhsMinor" > 0));

-- A session belongs to exactly one kind of account.
ALTER TABLE "Session"
  ADD CONSTRAINT "session_exactly_one_principal"
  CHECK (("staffId" IS NOT NULL)::int + ("partnerId" IS NOT NULL)::int = 1);

-- An image may only be published once it has a file and a licence reference.
-- The file is either uploaded here or hosted elsewhere; either satisfies this,
-- but a licence reference never stops being required. Publishing a photograph
-- we have no permission to use is the kind of mistake that arrives as a letter.
ALTER TABLE "MediaAsset"
  ADD CONSTRAINT "approved_asset_has_file_and_licence"
  CHECK ("status" <> 'APPROVED'
     OR (("url" IS NOT NULL OR "fileId" IS NOT NULL) AND "licenceRef" IS NOT NULL));

-- An uploaded file has bytes and a size that agrees with them being there.
ALTER TABLE "MediaFile"
  ADD CONSTRAINT "media_file_has_bytes" CHECK ("byteSize" > 0);

-- Frequently-scanned lookups.
CREATE INDEX "order_reference_lower" ON "Order" (lower("reference"));
CREATE INDEX "credential_short_code_lower" ON "Credential" (lower("shortCode"));
