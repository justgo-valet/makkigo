import { useRouter } from "next/navigation";
import { useState } from "react";

import { useCurrentLuckyEvent } from "@/features/luckyScratch/hooks/useLuckyScratchQueries";
import { formatLuckyEndDate } from "@/features/luckyScratch/luckyFormat";
import { markLuckySeen, readLuckySeen } from "@/features/luckyScratch/luckySeen";

// 홈 "발렛 티켓" 카드의 "긁기" 표시와, 긁을 칸이 새로 생긴 티켓마다 한 번 띄우는 앱 안 안내
const useHomeLuckyScratch = ({ canShowNotice }: { canShowNotice: boolean }) => {
  const router = useRouter();
  const { data } = useCurrentLuckyEvent();
  const [noticed, setNoticed] = useState(() => readLuckySeen("notice"));
  const readyIds = data?.readySessionIds ?? [];
  const firstReady = readyIds[0] ?? null;
  const scratchHref = firstReady === null ? null : `/ticket?scratch=${firstReady}`;
  const unseen = readyIds.filter((id) => !noticed.has(id));

  const dismiss = () => {
    markLuckySeen("notice", readyIds);
    setNoticed(new Set([...noticed, ...readyIds]));
  };

  return {
    scratchHref,
    notice: {
      isOpen: canShowNotice && unseen.length > 0 && data?.event !== null,
      description: data?.event
        ? `같은 그림 3개면 당첨 · ${formatLuckyEndDate(data.event.endsAt)}까지`
        : "",
      go: () => {
        dismiss();
        router.push(`/ticket?scratch=${unseen[0] ?? firstReady}`);
      },
      close: dismiss,
    },
  };
};

export { useHomeLuckyScratch };
