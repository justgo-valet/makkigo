import { afterEach, describe, expect, it, vi } from "vitest";

const jobs = vi.hoisted(() => ({
  countDueWithdrawnUsers: vi.fn(),
  purgeWithdrawnUsers: vi.fn(),
  countIncompleteSignups: vi.fn(),
  purgeIncompleteSignups: vi.fn(),
  countExpiredAuthRecords: vi.fn(),
  deleteExpiredAuthRecords: vi.fn(),
  countOldLocationUseLogs: vi.fn(),
  deleteOldLocationUseLogs: vi.fn(),
  countMerchantsWithoutCoordinates: vi.fn(),
  fillMerchantCoordinates: vi.fn(),
}));

vi.mock("@/server/maintenance/purgeWithdrawnUsers", () => jobs);
vi.mock("@/server/maintenance/purgeIncompleteSignups", () => jobs);
vi.mock("@/server/maintenance/deleteExpiredAuthRecords", () => jobs);
vi.mock("@/server/maintenance/deleteOldLocationUseLogs", () => jobs);
vi.mock("@/server/maintenance/fillMerchantCoordinates", () => jobs);

import { runMaintenance } from "./runMaintenance";

describe("runMaintenance", () => {
  afterEach(() => vi.clearAllMocks());

  it("keeps running the other jobs and logs sanitized error codes when one fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    jobs.purgeWithdrawnUsers.mockRejectedValue(
      Object.assign(new Error("db down"), { code: "P1001" }),
    );
    jobs.purgeIncompleteSignups.mockResolvedValue({ purged: 2, remaining: 0 });
    jobs.deleteExpiredAuthRecords.mockResolvedValue({ refreshTokens: 3, loginCodes: 1 });
    jobs.deleteOldLocationUseLogs.mockResolvedValue(4);
    jobs.fillMerchantCoordinates.mockResolvedValue({ filled: 1, notFound: 0, remaining: 0 });

    expect(await runMaintenance({ dryRun: false })).toEqual({
      ok: false,
      dryRun: false,
      withdrawnUsers: null,
      incompleteSignups: { purged: 2, remaining: 0 },
      expiredAuthRecords: { refreshTokens: 3, loginCodes: 1 },
      oldLocationUseLogs: 4,
      merchantCoordinates: { filled: 1, notFound: 0, remaining: 0 },
    });
    expect(log).toHaveBeenCalledWith("Maintenance job withdrawnUsers failed", {
      errorName: "Error",
      errorCode: "P1001",
    });
  });

  it("only counts on a dry run", async () => {
    jobs.countDueWithdrawnUsers.mockResolvedValue(2);
    jobs.countIncompleteSignups.mockResolvedValue(6);
    jobs.countExpiredAuthRecords.mockResolvedValue({ refreshTokens: 5, loginCodes: 0 });
    jobs.countOldLocationUseLogs.mockResolvedValue(7);
    jobs.countMerchantsWithoutCoordinates.mockResolvedValue(3);

    expect(await runMaintenance({ dryRun: true })).toEqual({
      ok: true,
      dryRun: true,
      withdrawnUsers: { purged: 0, remaining: 2 },
      incompleteSignups: { purged: 0, remaining: 6 },
      expiredAuthRecords: { refreshTokens: 5, loginCodes: 0 },
      oldLocationUseLogs: 7,
      merchantCoordinates: { filled: 0, notFound: 0, remaining: 3 },
    });
    expect(jobs.purgeWithdrawnUsers).not.toHaveBeenCalled();
    expect(jobs.purgeIncompleteSignups).not.toHaveBeenCalled();
    expect(jobs.deleteExpiredAuthRecords).not.toHaveBeenCalled();
    expect(jobs.deleteOldLocationUseLogs).not.toHaveBeenCalled();
    expect(jobs.fillMerchantCoordinates).not.toHaveBeenCalled();
  });
});
