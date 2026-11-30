-- CancelOldBoothSessions
UPDATE "valet_sessions" SET "status" = 'CANCELLED', "cancelled_at" = CURRENT_TIMESTAMP, "updated_at" = CURRENT_TIMESTAMP
WHERE "status" IN ('ARRIVING', 'PARKED', 'PICKUP_REQUESTED', 'PICKUP_PREPARING')
  AND ("booth_id" IS NOT NULL OR "merchant_id" IN (SELECT "merchant_id" FROM "booth_merchants"));

-- DeleteOldBooths
DELETE FROM "booths";

-- AlterTable
ALTER TABLE "booth_agents" ADD COLUMN     "blocked_at" TIMESTAMPTZ(3),
ALTER COLUMN "status" SET DEFAULT 'APPROVED';

-- AlterTable
ALTER TABLE "booths" ADD COLUMN     "merchant_id" INTEGER,
ALTER COLUMN "name" SET DEFAULT '',
ALTER COLUMN "address" SET DEFAULT '',
ALTER COLUMN "creator_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "notifications_enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifications_updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "work_end_time" TIME(0),
ADD COLUMN     "work_start_time" TIME(0);

-- CreateTable
CREATE TABLE "staff_bank_accounts" (
    "id" SERIAL NOT NULL,
    "staff_id" INTEGER NOT NULL,
    "bank_name" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "account_holder" TEXT NOT NULL,
    "effective_from" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_bank_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_bank_accounts_staff_id_effective_from_idx" ON "staff_bank_accounts"("staff_id", "effective_from");

-- CreateIndex
CREATE UNIQUE INDEX "booths_merchant_id_key" ON "booths"("merchant_id");

-- AddForeignKey
ALTER TABLE "booths" ADD CONSTRAINT "booths_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_bank_accounts" ADD CONSTRAINT "staff_bank_accounts_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

