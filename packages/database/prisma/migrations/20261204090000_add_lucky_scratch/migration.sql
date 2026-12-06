-- CreateEnum
CREATE TYPE "LuckyAudience" AS ENUM ('CUSTOMER', 'AGENT');

-- CreateEnum
CREATE TYPE "LuckyMerchantScope" AS ENUM ('ALL', 'SELECTED');

-- CreateEnum
CREATE TYPE "LuckyScratchOutcome" AS ENUM ('WIN', 'RETRY', 'LOSE');

-- CreateEnum
CREATE TYPE "LuckyDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'UNREACHABLE', 'CANCELLED');

-- CreateTable
CREATE TABLE "lucky_events" (
    "id" SERIAL NOT NULL,
    "audience" "LuckyAudience" NOT NULL DEFAULT 'CUSTOMER',
    "title" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "merchant_scope" "LuckyMerchantScope" NOT NULL,
    "retry_probability_ppm" INTEGER NOT NULL DEFAULT 0,
    "max_retries" INTEGER NOT NULL DEFAULT 3,
    "daily_limit_per_person" INTEGER,
    "rules_text" TEXT NOT NULL,
    "created_by_admin_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "lucky_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lucky_event_merchants" (
    "event_id" INTEGER NOT NULL,
    "merchant_id" INTEGER NOT NULL,

    CONSTRAINT "lucky_event_merchants_pkey" PRIMARY KEY ("event_id","merchant_id")
);

-- CreateTable
CREATE TABLE "lucky_prizes" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "image_key" TEXT NOT NULL,
    "value_won" INTEGER NOT NULL,
    "total_quantity" INTEGER NOT NULL,
    "daily_quantity" INTEGER,
    "probability_ppm" INTEGER NOT NULL,
    "display_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lucky_prizes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lucky_scratches" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "valet_session_id" INTEGER NOT NULL,
    "user_id" INTEGER,
    "staff_id" INTEGER,
    "attempt" INTEGER NOT NULL,
    "outcome" "LuckyScratchOutcome" NOT NULL,
    "prize_id" INTEGER,
    "symbols" TEXT[],
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "phone_confirmed_at" TIMESTAMPTZ(3),
    "delivery_status" "LuckyDeliveryStatus",
    "delivery_handled_at" TIMESTAMPTZ(3),
    "delivery_handled_by_admin_id" INTEGER,
    "delivery_memo" TEXT,

    CONSTRAINT "lucky_scratches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lucky_events_audience_starts_at_ends_at_idx" ON "lucky_events"("audience", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "lucky_event_merchants_merchant_id_idx" ON "lucky_event_merchants"("merchant_id");

-- CreateIndex
CREATE INDEX "lucky_prizes_event_id_display_order_idx" ON "lucky_prizes"("event_id", "display_order");

-- CreateIndex
CREATE INDEX "lucky_scratches_event_id_outcome_created_at_idx" ON "lucky_scratches"("event_id", "outcome", "created_at");

-- CreateIndex
CREATE INDEX "lucky_scratches_user_id_created_at_idx" ON "lucky_scratches"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "lucky_scratches_staff_id_created_at_idx" ON "lucky_scratches"("staff_id", "created_at");

-- CreateIndex
CREATE INDEX "lucky_scratches_prize_id_created_at_idx" ON "lucky_scratches"("prize_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "lucky_scratches_event_id_valet_session_id_attempt_key" ON "lucky_scratches"("event_id", "valet_session_id", "attempt");

-- AddForeignKey
ALTER TABLE "lucky_events" ADD CONSTRAINT "lucky_events_created_by_admin_id_fkey" FOREIGN KEY ("created_by_admin_id") REFERENCES "admins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_event_merchants" ADD CONSTRAINT "lucky_event_merchants_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "lucky_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_event_merchants" ADD CONSTRAINT "lucky_event_merchants_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_prizes" ADD CONSTRAINT "lucky_prizes_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "lucky_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_scratches" ADD CONSTRAINT "lucky_scratches_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "lucky_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_scratches" ADD CONSTRAINT "lucky_scratches_valet_session_id_fkey" FOREIGN KEY ("valet_session_id") REFERENCES "valet_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_scratches" ADD CONSTRAINT "lucky_scratches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_scratches" ADD CONSTRAINT "lucky_scratches_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_scratches" ADD CONSTRAINT "lucky_scratches_prize_id_fkey" FOREIGN KEY ("prize_id") REFERENCES "lucky_prizes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lucky_scratches" ADD CONSTRAINT "lucky_scratches_delivery_handled_by_admin_id_fkey" FOREIGN KEY ("delivery_handled_by_admin_id") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;
