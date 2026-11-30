"use client";

import { useRouter } from "next/navigation";

import ConfirmButton from "@/features/common/ConfirmButton";
import { apiClient } from "@/libs/common/apiClient";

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
      description={`${agentName} 요원은 이 업체 차량을 더 받지 않고, 이 업체에 다시 등록할 수 없어요.`}
      confirmLabel="등록 해제"
      onConfirm={async () => {
        await apiClient.delete(`merchants/${merchantId}/agents/${staffId}`);
        router.refresh();
      }}
    />
  );
}
