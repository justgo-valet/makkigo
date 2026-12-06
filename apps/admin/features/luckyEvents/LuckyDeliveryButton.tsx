"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { Button, Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@makkigo/ui";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@makkigo/ui/components/ui/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiClient } from "@/libs/common/apiClient";
import { LUCKY_DELIVERY_LABELS, luckyDeliveryStatuses, MAX_LUCKY_DELIVERY_MEMO_LENGTH } from "@/libs/luckyEvent/contracts";

import type { LuckyDeliveryBody } from "@/libs/luckyEvent/contracts";

type Status = LuckyDeliveryBody["status"];

export default function LuckyDeliveryButton({
  eventId,
  scratchId,
  status,
  memo,
  sessionCompleted,
}: Readonly<{ eventId: number; scratchId: number; status: Status; memo: string | null; sessionCompleted: boolean }>) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState<Status>(status);
  const [text, setText] = useState(memo ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setNext(status);
        setText(memo ?? "");
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          처리
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>지급 처리</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (submit) => {
            submit.preventDefault();
            setSaving(true);
            setError(null);
            try {
              const body: LuckyDeliveryBody = { status: next, memo: text.trim() || null };
              await apiClient.patch(`lucky-events/${eventId}/winners/${scratchId}`, { json: body });
              setOpen(false);
              router.refresh();
            } catch (cause) {
              setError(getErrorMessage(cause, "지급 상태를 저장하지 못했어요."));
            } finally {
              setSaving(false);
            }
          }}
        >
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel>지급 상태</FieldLabel>
              <div className="flex flex-wrap gap-4 text-sm" role="radiogroup" aria-label="지급 상태">
                {luckyDeliveryStatuses.map((value) => (
                  <label key={value} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="luckyDelivery"
                      value={value}
                      checked={next === value}
                      disabled={value === "SENT" && !sessionCompleted}
                      onChange={() => setNext(value)}
                    />
                    {LUCKY_DELIVERY_LABELS[value]}
                  </label>
                ))}
              </div>
              {!sessionCompleted && <FieldDescription>출차 완료 전 발렛이라 아직 &ldquo;보냄&rdquo; 으로 바꿀 수 없어요.</FieldDescription>}
            </Field>
            <Field>
              <FieldLabel htmlFor="luckyDeliveryMemo">메모</FieldLabel>
              <textarea
                id="luckyDeliveryMemo"
                className="min-h-24 rounded-md border bg-white px-3 py-2 text-sm"
                maxLength={MAX_LUCKY_DELIVERY_MEMO_LENGTH}
                value={text}
                onChange={(change) => setText(change.target.value)}
                placeholder="예: 12/8 기프티콘 문자 발송"
              />
            </Field>
            {error && <FieldError>{error}</FieldError>}
          </FieldGroup>
          <DialogFooter className="mt-6">
            <Button type="submit" disabled={saving}>
              {saving ? "저장 중…" : "저장"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
