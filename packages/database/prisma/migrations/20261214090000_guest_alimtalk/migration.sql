-- AlterTable
ALTER TABLE "valet_sessions" ADD COLUMN     "guest_alimtalk_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "guest_alimtalk_phone_tail" CHAR(4),
ADD COLUMN     "guest_alimtalk_result" VARCHAR(40),
ADD COLUMN     "guest_alimtalk_sent_at" TIMESTAMPTZ(3);
