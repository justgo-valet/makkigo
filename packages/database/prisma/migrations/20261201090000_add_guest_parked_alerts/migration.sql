-- AlterEnum
ALTER TYPE "NotificationChannel" ADD VALUE 'SMS';

-- CreateTable
CREATE TABLE "guest_parked_alerts" (
    "id" SERIAL NOT NULL,
    "merchant_id" INTEGER NOT NULL,
    "plate_number" TEXT NOT NULL,
    "phone" TEXT,
    "document_version" TEXT NOT NULL,
    "agreed_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "valet_session_id" INTEGER,
    "send_claimed_at" TIMESTAMPTZ(3),
    "channel" "NotificationChannel",
    "send_result" TEXT,
    "phone_purged_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_parked_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guest_parked_alerts_valet_session_id_key" ON "guest_parked_alerts"("valet_session_id");

-- CreateIndex
CREATE INDEX "guest_parked_alerts_plate_number_valet_session_id_expires_a_idx" ON "guest_parked_alerts"("plate_number", "valet_session_id", "expires_at");

-- CreateIndex
CREATE INDEX "guest_parked_alerts_phone_purged_at_created_at_idx" ON "guest_parked_alerts"("phone_purged_at", "created_at");

-- AddForeignKey
ALTER TABLE "guest_parked_alerts" ADD CONSTRAINT "guest_parked_alerts_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_parked_alerts" ADD CONSTRAINT "guest_parked_alerts_valet_session_id_fkey" FOREIGN KEY ("valet_session_id") REFERENCES "valet_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
