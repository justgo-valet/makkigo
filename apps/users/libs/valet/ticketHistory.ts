import type { TicketScratch } from "@/libs/luckyScratch/contracts/luckyScratch";
import type { TicketDesign } from "@makkigo/ticket-design";

interface UserTicket {
  sessionId: number;
  design: TicketDesign;
  ticketNumber: number | null;
  merchantName: string | null;
  issuedAt: string | null;
  // 티켓 뒷면 행운 스크래치 상태(대상이 아니면 status NONE)
  scratch: TicketScratch;
  // 이용 중인 티켓이 진행 중 이벤트의 시작 전에 주차돼 긁는 칸이 없을 때 true(안내 문구용)
  parkedBeforeLuckyEvent: boolean;
}

interface UserTickets {
  current: UserTicket | null;
  past: UserTicket[];
}

export type { UserTicket, UserTickets };
