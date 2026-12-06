import type { PrismaClient } from "database";

const TEST_DATABASE_NAME_PATTERN = /(?:^|[_-])test(?:$|[_-])/i;

// 통합 테스트용 DB 연결. 이름에 test 가 들어간 DB 만 쓴다(실수로 개발 DB 를 지우지 않게).
const connectTestDatabase = async (): Promise<PrismaClient> => {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("TEST_DATABASE_URL is required for integration tests");

  const databaseName = new URL(value).pathname.replace(/^\//, "");
  if (!TEST_DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to mutate database without a test name: ${databaseName}`);
  }
  process.env.DATABASE_URL = value;
  process.env.IMAGE_BASE_URL ??= "https://images.test.makkigo.invalid/";
  return (await import("database")).prisma;
};

const uniqueSuffix = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export { connectTestDatabase, uniqueSuffix };
