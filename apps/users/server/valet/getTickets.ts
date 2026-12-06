import "server-only";
import { ticketDesignSchema } from "@makkigo/ticket-design";
import { ACTIVE_VALET_SESSION_STATUSES, findLuckyEventAt, prisma } from "database";

import { findTicketScratches } from "@/server/luckyScratch/findTicketScratches";
import { NO_TICKET_SCRATCH } from "@/server/luckyScratch/ticketScratchRules";

import type { TicketScratch } from "@/libs/luckyScratch/contracts/luckyScratch";
import type { UserTicket, UserTickets } from "@/libs/valet/ticketHistory";
import type { Prisma } from "database";

const PAST_TICKET_LIMIT = 60;

const TICKET_SELECT = {
  id: true,
  ticketNumber: true,
  parkedAt: true,
  merchantId: true,
  status: true,
  ticketVersionId: true,
  merchant: { select: { name: true } },
  ticketVersion: { select: { design: true } },
} satisfies Prisma.ValetSessionSelect;

type TicketSession = Prisma.ValetSessionGetPayload<{ select: typeof TICKET_SELECT }>;

const toUserTicket = (
  session: TicketSession | null,
  scratches: Map<number, { scratch: TicketScratch }>,
  parkedBeforeLuckyEvent = false,
): UserTicket | null => {
  const design = ticketDesignSchema.safeParse(session?.ticketVersion?.design);
  if (!session || !design.success) {
    // 티켓이 안 보이는 원인(티켓 디자인 없음 · 형식 불일치)을 운영 로그로 가려내기 위한 한 줄
    if (session) {
      console.warn("Ticket not shown", {
        valetSessionId: session.id,
        merchantId: session.merchantId,
        hasTicketVersion: session.ticketVersionId !== null,
      });
    }
    return null;
  }
  return {
    sessionId: session.id,
    design: design.data,
    ticketNumber: session.ticketNumber,
    merchantName: session.merchant?.name ?? null,
    issuedAt: session.parkedAt?.toISOString() ?? null,
    scratch: scratches.get(session.id)?.scratch ?? NO_TICKET_SCRATCH,
    parkedBeforeLuckyEvent,
  };
};

// 이용 중인 티켓에 긁는 칸이 없는 이유가 "이벤트 시작 전에 주차" 인가(그 업체가 대상인 진행 중 이벤트 기준)
const isParkedBeforeLuckyEvent = async (
  session: TicketSession | null,
  scratch: TicketScratch | undefined,
  now: Date,
) => {
  if (!session?.parkedAt || session.merchantId === null || session.ticketVersionId === null)
    return false;
  if (scratch && scratch.status !== "NONE") return false;
  const event = await findLuckyEventAt(prisma, "CUSTOMER", session.merchantId, now);
  return event !== null && session.parkedAt < event.startsAt;
};

const getTickets = async (userId: number, now = new Date()): Promise<UserTickets> => {
  const [currentSession, pastSessions] = await Promise.all([
    prisma.valetSession.findFirst({
      where: { userId, status: { in: [...ACTIVE_VALET_SESSION_STATUSES] } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: TICKET_SELECT,
    }),
    prisma.valetSession.findMany({
      where: { userId, status: "COMPLETED", ticketVersionId: { not: null } },
      orderBy: [{ completedAt: "desc" }, { id: "desc" }],
      take: PAST_TICKET_LIMIT,
      select: TICKET_SELECT,
    }),
  ]);
  const scratches = await findTicketScratches(
    userId,
    currentSession ? [currentSession, ...pastSessions] : pastSessions,
    now,
  );
  const parkedBefore = await isParkedBeforeLuckyEvent(
    currentSession,
    currentSession ? scratches.get(currentSession.id)?.scratch : undefined,
    now,
  );
  return {
    current: toUserTicket(currentSession, scratches, parkedBefore),
    past: pastSessions.flatMap((session) => toUserTicket(session, scratches) ?? []),
  };
};

export { getTickets };
