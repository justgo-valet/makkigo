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

export { connectTestDatabase, uniqueSuffix };
