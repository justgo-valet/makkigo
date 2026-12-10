-- AlterTable
ALTER TABLE "car_models" ADD COLUMN "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[];
