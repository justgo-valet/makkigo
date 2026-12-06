import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../generated/prisma/client";

export * from "../generated/prisma/client";

const createPrismaClient = () =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export { ACTIVE_VALET_SESSION_STATUSES, lockPlateNumber, PARKED_VALET_SESSION_STATUSES } from "./valetSession";
export {
  activeAgentWhere,
  addMerchantBoothPhoto,
  blockMerchantAgent,
  deleteMerchantBoothPhoto,
  ensureMerchantBooth,
  findLeaveBlocker,
  findStaffBankAccount,
  hasActiveParkedSession,
  lockMerchantBooths,
  MAX_BOOTH_PHOTOS,
  reorderMerchantBoothPhotos,
  saveMerchantFeePolicy,
  usableMerchantWhere,
} from "./merchantBooth";
export type { LeaveBlocker } from "./merchantBooth";
export { nextTicketNumber } from "./ticketNumber";
export { findLatestTicketVersionId } from "./ticketVersion";
export { calculateValetFee, findFeePolicy } from "./valetFee";
export type { ValetFee, ValetFeePolicy } from "./valetFee";
export {
  buildLuckySymbols,
  drawLuckyScratch,
  findLuckyEventAt,
  LUCKY_FILLER_SYMBOLS,
  LUCKY_PPM_TOTAL,
  LUCKY_RETRY_SYMBOL,
  luckyKstDayRange,
  pickLuckyOutcome,
} from "./luckyScratch";
export type { DrawLuckyScratchResult, LuckyActor, LuckyScratchRecord } from "./luckyScratch";
