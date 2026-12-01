"use client";

import { useRouter } from "next/navigation";

import ConfirmButton from "@/features/common/ConfirmButton";
import { apiClient } from "@/libs/common/apiClient";

export default function DeleteCarPraiseButton({ praiseId, message }: Readonly<{ praiseId: number; message: string }>) {
  const router = useRouter();

  return (
    <ConfirmButton
      label="삭제"
      title="문구를 삭제할까요?"
      description={`"${message}" 문구를 더 이상 보여 주지 않아요.`}
      confirmLabel="삭제"
      onConfirm={async () => {
        await apiClient.delete(`car-praises/${praiseId}`);
        router.refresh();
      }}
    />
  );
}
