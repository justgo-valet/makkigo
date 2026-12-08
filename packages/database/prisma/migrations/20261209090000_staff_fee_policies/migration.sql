-- CreateTable
CREATE TABLE "staff_fee_policies" (
    "id" SERIAL NOT NULL,
    "staff_id" INTEGER NOT NULL,
    "base_minutes" INTEGER NOT NULL,
    "base_fee" INTEGER NOT NULL,
    "extra_unit_minutes" INTEGER NOT NULL,
    "extra_unit_fee" INTEGER NOT NULL,
    "effective_from" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_fee_policies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_fee_policies_staff_id_effective_from_idx" ON "staff_fee_policies"("staff_id", "effective_from");

-- AddForeignKey
ALTER TABLE "staff_fee_policies" ADD CONSTRAINT "staff_fee_policies_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CopyData
INSERT INTO "staff_fee_policies" ("staff_id", "base_minutes", "base_fee", "extra_unit_minutes", "extra_unit_fee", "effective_from")
SELECT DISTINCT ON (a."staff_id")
    a."staff_id", p."base_minutes", p."base_fee", p."extra_unit_minutes", p."extra_unit_fee",
    LEAST(p."effective_from", a."created_at")
FROM "booth_agents" a
JOIN "booths" b ON b."id" = a."booth_id"
JOIN "merchants" m ON m."id" = b."merchant_id"
JOIN LATERAL (
    SELECT * FROM "booth_fee_policies" f
    WHERE f."booth_id" = a."booth_id" AND f."effective_from" <= CURRENT_TIMESTAMP
    ORDER BY f."effective_from" DESC, f."id" DESC
    LIMIT 1
) p ON TRUE
ORDER BY a."staff_id", (a."blocked_at" IS NULL AND m."deleted_at" IS NULL) DESC, a."created_at" DESC, a."id" DESC;

-- DropTable
DROP TABLE "booth_fee_policies";
