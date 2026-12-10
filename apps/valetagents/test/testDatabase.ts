import { PARTNER_LOCATION_TERMS_VERSION } from "@/libs/consent/staffConsents";

import type { PrismaClient } from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;

const connectTestDatabase = async (): Promise<PrismaClient> => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for integration tests");

  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  process.env.DATABASE_URL = value;
  return (await import("database")).prisma;
};

const uniqueSuffix = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const BANK_ACCOUNT = { bankName: "테스트은행", accountNumber: "123-456", accountHolder: "홍길동" };
const FEE_POLICY = { baseMinutes: 60, baseFee: 12_000, extraUnitMinutes: 30, extraUnitFee: 5_000 };

const MERCHANT_POINT = { latitude: 37.5547, longitude: 126.9707 };
const LOCATION = { ...MERCHANT_POINT, accuracy: 10 };
const LOCATION_CONSENT = {
  create: { type: "PARTNER_LOCATION_BASED_SERVICE" as const, documentVersion: PARTNER_LOCATION_TERMS_VERSION },
};

export {
  BANK_ACCOUNT,
  connectTestDatabase,
  FEE_POLICY,
  LOCATION,
  LOCATION_CONSENT,
  MERCHANT_POINT,
  uniqueSuffix,
};
