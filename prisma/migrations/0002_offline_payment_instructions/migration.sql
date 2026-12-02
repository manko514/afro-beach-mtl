-- AlterEnum
ALTER TYPE "PaymentProvider" ADD VALUE 'OFFLINE';

-- CreateTable
CREATE TABLE "PaymentInstruction" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "label" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "heading" TEXT NOT NULL,
    "steps" TEXT[],
    "note" TEXT,
    "externalUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "approval" "Approval" NOT NULL DEFAULT 'PROVISIONAL',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentInstruction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentInstruction_eventId_sortOrder_idx" ON "PaymentInstruction"("eventId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentInstruction_eventId_method_key" ON "PaymentInstruction"("eventId", "method");

-- AddForeignKey
ALTER TABLE "PaymentInstruction" ADD CONSTRAINT "PaymentInstruction_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ----------------------------------------------------------------------------
-- A new table arrives with row-level security OFF, which is how Supabase's
-- data API ends up serving it to anyone holding the public anon key. Doing it
-- here rather than relying on someone remembering to re-run prisma/rls.sql.
-- ----------------------------------------------------------------------------
ALTER TABLE "PaymentInstruction" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "PaymentInstruction" FROM anon, authenticated;
  END IF;
END
$$;
