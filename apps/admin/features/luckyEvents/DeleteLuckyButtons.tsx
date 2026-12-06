"use client";

import { useRouter } from "next/navigation";

import ConfirmButton from "@/features/common/ConfirmButton";
import { apiClient } from "@/libs/common/apiClient";

export function DeleteLuckyEventButton({ eventId, title }: Readonly<{ eventId: number; title: string }>) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="이벤트 지우기"
      title="이벤트를 지울까요?"
      description={`"${title}" 을 지워요. 시작 전 이벤트만 지울 수 있어요.`}
      confirmLabel="지우기"
      onConfirm={async () => {
        await apiClient.delete(`lucky-events/${eventId}`);
        router.push("/lucky-events");
        router.refresh();
      }}
    />
  );
}

export function DeleteLuckyPrizeButton({ eventId, prizeId, name }: Readonly<{ eventId: number; prizeId: number; name: string }>) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="삭제"
      title="상품을 지울까요?"
      description={`"${name}" 을 이벤트에서 빼요.`}
      confirmLabel="삭제"
      onConfirm={async () => {
        await apiClient.delete(`lucky-events/${eventId}/prizes/${prizeId}`);
        router.refresh();
      }}
    />
  );
}
