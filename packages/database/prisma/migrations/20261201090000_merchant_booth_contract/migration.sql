DELETE FROM "booths" WHERE "merchant_id" IS NULL;

-- DropForeignKey
ALTER TABLE "booth_bank_accounts" DROP CONSTRAINT "booth_bank_accounts_booth_id_fkey";

-- DropForeignKey
ALTER TABLE "booth_merchants" DROP CONSTRAINT "booth_merchants_booth_id_fkey";

-- DropForeignKey
ALTER TABLE "booth_merchants" DROP CONSTRAINT "booth_merchants_merchant_id_fkey";

-- DropForeignKey
ALTER TABLE "booths" DROP CONSTRAINT "booths_creator_id_fkey";

-- DropIndex
DROP INDEX "booth_agents_staff_id_status_idx";

-- DropIndex
DROP INDEX "booths_name_idx";

-- AlterTable
ALTER TABLE "booth_agents" DROP COLUMN "notifications_enabled",
DROP COLUMN "status",
DROP COLUMN "updated_at",
DROP COLUMN "work_end_time",
DROP COLUMN "work_start_time";

-- AlterTable
ALTER TABLE "booths" DROP COLUMN "address",
DROP COLUMN "address_detail",
DROP COLUMN "creator_id",
DROP COLUMN "deleted_at",
DROP COLUMN "name",
ALTER COLUMN "merchant_id" SET NOT NULL;

-- DropTable
DROP TABLE "booth_bank_accounts";

-- DropTable
DROP TABLE "booth_merchants";

-- DropEnum
DROP TYPE "BoothAgentStatus";

-- DropEnum
DROP TYPE "BoothMerchantStatus";

-- CreateIndex
CREATE INDEX "booth_agents_staff_id_idx" ON "booth_agents"("staff_id");

