import type { BankTransferAccount } from "@/features/valet/bankApps";
import type { CurrentSession, CurrentSessionStatus } from "@/libs/valet/contracts/currentSession";

type HomeStatus =
  | "NONE"
  | "MERCHANT_SELECTED"
  | "ARRIVAL_SCHEDULED"
  | "PARKED"
  | "EXIT_REQUESTED"
  | "EXIT_PREPARING";

interface HomeSnapshot {
  status: HomeStatus;
  ticketNumber: number | null;
  merchantId: number | null;
  merchantName: string | null;
  plateNumber: string | null;
  expectedArrivalAt: number | null;
  arrivalDelayMinutes: number | null;
  parkedAt: number | null;
  waitingExitCount: number | null;
  currentFee: number | null;
  actualFee: number | null;
  expectedExitAt: number | null;
  bankAccount: BankTransferAccount | null;
  bankAccountUnavailable: boolean;
}

const HOME_STATUS_BY_SESSION_STATUS: Record<CurrentSessionStatus, HomeStatus> = {
  ARRIVING: "ARRIVAL_SCHEDULED",
  PARKED: "PARKED",
  PICKUP_REQUESTED: "EXIT_REQUESTED",
  PICKUP_PREPARING: "EXIT_PREPARING",
};

const toTime = (value: string | null) => (value ? Date.parse(value) : null);

const getBeforeSessionSnapshot = (merchantName: string | null): HomeSnapshot => ({
  status: merchantName ? "MERCHANT_SELECTED" : "NONE",
  ticketNumber: null,
  merchantId: null,
  merchantName,
  plateNumber: null,
  expectedArrivalAt: null,
  arrivalDelayMinutes: null,
  parkedAt: null,
  waitingExitCount: null,
  currentFee: null,
  actualFee: null,
  expectedExitAt: null,
  bankAccount: null,
  bankAccountUnavailable: false,
});

const toHomeSnapshot = (session: CurrentSession): HomeSnapshot => ({
  status: HOME_STATUS_BY_SESSION_STATUS[session.status],
  ticketNumber: session.ticketNumber,
  merchantId: session.merchantId,
  merchantName: session.merchantName,
  plateNumber: session.plateNumber,
  expectedArrivalAt: toTime(session.expectedArrivalAt),
  arrivalDelayMinutes: session.arrivalDelayMinutes,
  parkedAt: toTime(session.parkedAt),
  waitingExitCount: session.waitingPickupCount,
  currentFee: session.fee?.total ?? null,
  actualFee: session.actualFee,
  expectedExitAt: toTime(session.expectedPickupAt),
  bankAccount: session.bankAccount && {
    bankName: session.bankAccount.bankName,
    accountNumber: session.bankAccount.accountNumber,
  },
  bankAccountUnavailable: session.bankAccountUnavailable,
});

export { getBeforeSessionSnapshot, toHomeSnapshot };
export type { HomeSnapshot, HomeStatus };
