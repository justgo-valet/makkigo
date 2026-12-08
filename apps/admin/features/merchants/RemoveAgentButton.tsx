"use client";

import { useRouter } from "next/navigation";

import ConfirmButton from "@/features/common/ConfirmButton";
import { apiClient } from "@/libs/common/apiClient";

const warnings = {
  PARKED_SESSION_ACTIVE: "이 기사가 주차한 진행 중 차량이 있어요. 고객 앱에는 입금 계좌 대신 현장 안내가 보여요.",
  LAST_AGENT_WITH_ACTIVE_SESSION: "이 스토어에 남은 기사가 없어 진행 중 차량을 처리할 사람이 없어요.",
};

export default function RemoveAgentButton({
  merchantId,
  staffId,
  agentName,
}: Readonly<{ merchantId: number; staffId: number; agentName: string }>) {
  const router = useRouter();

  return (
    <ConfirmButton
      label="등록 해제"
      title="등록을 해제할까요?"
      description={`${agentName} 기사는 이 스토어 차량을 더 받지 않고, 이 스토어에 다시 등록할 수 없어요.`}
      confirmLabel="등록 해제"
      onConfirm={async () => {
        const { warning } = await apiClient
          .delete(`merchants/${merchantId}/agents/${staffId}`)
          .json<{ ok: true; warning: keyof typeof warnings | null }>();
        if (warning) window.alert(warnings[warning]);
        router.refresh();
      }}
    />
  );
}
