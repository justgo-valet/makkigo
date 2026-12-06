import "server-only";
import {
  countExpiredAuthRecords,
  deleteExpiredAuthRecords,
} from "@/server/maintenance/deleteExpiredAuthRecords";
import {
  countOldLocationUseLogs,
  deleteOldLocationUseLogs,
} from "@/server/maintenance/deleteOldLocationUseLogs";
import {
  countMerchantsWithoutCoordinates,
  fillMerchantCoordinates,
} from "@/server/maintenance/fillMerchantCoordinates";
import {
  countIncompleteSignups,
  purgeIncompleteSignups,
} from "@/server/maintenance/purgeIncompleteSignups";
import {
  countDueWithdrawnUsers,
  purgeWithdrawnUsers,
} from "@/server/maintenance/purgeWithdrawnUsers";

type JobResult<T> = { ok: true; result: T } | { ok: false };

const getErrorCode = (error: unknown) => {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  const code = error.code;
  return typeof code === "string" && /^[A-Za-z0-9_.-]{1,64}$/.test(code) ? code : undefined;
};

const runJob = async <T>(name: string, job: () => Promise<T>): Promise<JobResult<T>> => {
  try {
    return { ok: true, result: await job() };
  } catch (error) {
    const errorCode = getErrorCode(error);
    console.error(`Maintenance job ${name} failed`, {
      errorName: error instanceof Error ? error.name : "UnknownError",
      ...(errorCode && { errorCode }),
    });
    return { ok: false };
  }
};

const runMaintenance = async ({ dryRun }: { dryRun: boolean }) => {
  const now = new Date();

  const withdrawnUsers = await runJob("withdrawnUsers", async () =>
    dryRun ? { purged: 0, remaining: await countDueWithdrawnUsers(now) } : purgeWithdrawnUsers(now),
  );
  const incompleteSignups = await runJob("incompleteSignups", async () =>
    dryRun
      ? { purged: 0, remaining: await countIncompleteSignups(now) }
      : purgeIncompleteSignups(now),
  );
  const authRecords = await runJob("authRecords", () =>
    dryRun ? countExpiredAuthRecords(now) : deleteExpiredAuthRecords(now),
  );
  const locationUseLogs = await runJob("locationUseLogs", () =>
    dryRun ? countOldLocationUseLogs(now) : deleteOldLocationUseLogs(now),
  );
  const merchantCoordinates = await runJob("merchantCoordinates", async () =>
    dryRun
      ? { filled: 0, notFound: 0, remaining: await countMerchantsWithoutCoordinates() }
      : fillMerchantCoordinates(),
  );

  return {
    ok:
      withdrawnUsers.ok &&
      incompleteSignups.ok &&
      authRecords.ok &&
      locationUseLogs.ok &&
      merchantCoordinates.ok,
    dryRun,
    withdrawnUsers: withdrawnUsers.ok ? withdrawnUsers.result : null,
    incompleteSignups: incompleteSignups.ok ? incompleteSignups.result : null,
    expiredAuthRecords: authRecords.ok ? authRecords.result : null,
    oldLocationUseLogs: locationUseLogs.ok ? locationUseLogs.result : null,
    merchantCoordinates: merchantCoordinates.ok ? merchantCoordinates.result : null,
  };
};

export { runMaintenance };
