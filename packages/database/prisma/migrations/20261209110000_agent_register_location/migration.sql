-- AlterEnum
ALTER TYPE "StaffConsentType" ADD VALUE 'PARTNER_LOCATION_BASED_SERVICE';

-- AlterEnum
ALTER TYPE "LocationUsePurpose" ADD VALUE 'MERCHANT_REGISTRATION';

-- AlterTable
ALTER TABLE "location_use_logs" ALTER COLUMN "user_id" DROP NOT NULL,
ADD COLUMN "staff_id" INTEGER;

-- CreateIndex
CREATE INDEX "location_use_logs_staff_id_created_at_idx" ON "location_use_logs"("staff_id", "created_at");

-- AddForeignKey
ALTER TABLE "location_use_logs" ADD CONSTRAINT "location_use_logs_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddCheckConstraint
ALTER TABLE "location_use_logs" ADD CONSTRAINT "location_use_logs_one_subject" CHECK (num_nonnulls("user_id", "staff_id") = 1);
