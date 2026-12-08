"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { Button } from "@makkigo/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiClient } from "@/libs/common/apiClient";

const warnings = {
  PARKED_SESSION_ACTIVE: "이 기사가 주차한 진행 중 차량이 있어요. 고객 앱에는 입금 계좌 대신 현장 안내가 보여요.",
  LAST_AGENT_WITH_ACTIVE_SESSION: "이 스토어에 남은 기사가 없어 진행 중 차량을 처리할 사람이 없어요.",
};

export default function RemoveAgentButton({ staffId, agentName }: Readonly<{ staffId: number; agentName: string }>) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const remove = async () => {
    if (!window.confirm(`${agentName} 기사의 등록을 해제할까요? 이 스토어 차량을 더 받지 않고, 다시 등록할 수 없어요.`)) return;
    setPending(true);
    try {
      const { warning } = await apiClient
        .delete(`merchant/agents/${staffId}`)
        .json<{ warning: keyof typeof warnings | null }>();
      if (warning) window.alert(warnings[warning]);
      router.refresh();
    } catch (cause) {
      window.alert(getErrorMessage(cause, "등록을 해제하지 못했어요."));
    } finally {
      setPending(false);
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => void remove()}>
      등록 해제
    </Button>
  );
}
