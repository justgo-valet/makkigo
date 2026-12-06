"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { Button, Field, FieldDescription, FieldError, FieldGroup, FieldLabel, Input } from "@makkigo/ui";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@makkigo/ui/components/ui/dialog";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiClient } from "@/libs/common/apiClient";
import {
  LUCKY_TAXABLE_VALUE_WON,
  MAX_LUCKY_PRIZE_NAME_LENGTH,
  percentToPpm,
  ppmToPercent,
} from "@/libs/luckyEvent/contracts";
import { MAX_MERCHANT_PHOTO_BYTES, merchantPhotoMimeTypes } from "@/libs/merchant/contracts";

import { LUCKY_PRIZE_IMAGE_MIN_SIZE, LUCKY_PRIZE_IMAGE_SIZE, preparePrizeImage } from "./prizeImage";

import type { LuckyEventPhase, LuckyPrizeBody } from "@/libs/luckyEvent/contracts";

type StoredPrize = {
  id: number;
  name: string;
  imageUrl: string;
  valueWon: number;
  totalQuantity: number;
  dailyQuantity: number | null;
  probabilityPpm: number;
  displayOrder: number;
};

const uploadPrizeImage = async (file: File) => {
  if (!merchantPhotoMimeTypes.some((type) => type === file.type) || file.size < 1 || file.size > MAX_MERCHANT_PHOTO_BYTES) {
    throw new Error("JPEG, PNG, WebP 이미지를 5MB 이하로 올려 주세요.");
  }
  const reservation = await apiClient
    .post("lucky-events/prize-images/presign", { json: { contentType: file.type, size: file.size } })
    .json<{ key: string; upload: { url: string; fields: Record<string, string> } }>();
  const form = new FormData();
  Object.entries(reservation.upload.fields).forEach(([name, value]) => form.append(name, value));
  form.append("file", file);
  const uploaded = await fetch(reservation.upload.url, { method: "POST", body: form });
  if (!uploaded.ok) throw new Error("사진을 올리지 못했어요.");
  return reservation.key;
};

// 저장할 곳: 이미 있는 이벤트면 API, 만드는 중인 이벤트면 화면에만 담아 두었다가 이벤트와 함께 저장
type PrizeTarget =
  | { eventId: number; onDraftSave?: undefined }
  | { eventId?: undefined; onDraftSave: (body: LuckyPrizeBody, previewUrl: string | null) => void };

export type { StoredPrize as LuckyPrizeView };

export default function LuckyPrizeFormButton({
  eventId,
  onDraftSave,
  phase,
  prize,
  nextOrder = 0,
}: Readonly<PrizeTarget & { phase: LuckyEventPhase; prize?: StoredPrize; nextOrder?: number }>) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [valueWon, setValueWon] = useState("");
  const [total, setTotal] = useState("");
  const [daily, setDaily] = useState("");
  const [percent, setPercent] = useState("");
  const [order, setOrder] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 진행 중에 새로 더하는 상품(상품 없이 시작된 이벤트의 첫 상품)은 확률을 정해야 하므로 잠그지 않는다
  const live = phase === "LIVE" && Boolean(prize);

  const reset = () => {
    setName(prize?.name ?? "");
    setValueWon(prize ? String(prize.valueWon) : "");
    setTotal(prize ? String(prize.totalQuantity) : "");
    setDaily(prize?.dailyQuantity ? String(prize.dailyQuantity) : "");
    setPercent(prize ? String(ppmToPercent(prize.probabilityPpm)) : "");
    setOrder(String(prize?.displayOrder ?? nextOrder));
    showImage(null);
    setError(null);
  };

  // 맞춘 그림과 미리보기(512×512 그대로)를 함께 바꾼다
  const showImage = (next: File | null) => {
    setFile(next);
    setPreview((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return next ? URL.createObjectURL(next) : null;
    });
  };

  const pickImage = async (picked: File | undefined) => {
    showImage(null);
    if (!picked) return;
    if (!merchantPhotoMimeTypes.some((type) => type === picked.type) || picked.size > MAX_MERCHANT_PHOTO_BYTES) {
      return setError("JPEG, PNG, WebP 이미지를 5MB 이하로 올려 주세요.");
    }
    setPreparing(true);
    setError(null);
    try {
      showImage(await preparePrizeImage(picked));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "이미지를 맞추지 못했어요.");
    } finally {
      setPreparing(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset();
      }}
    >
      <DialogTrigger asChild>
        {prize ? (
          <Button type="button" variant="outline" size="sm">
            수정
          </Button>
        ) : (
          <Button type="button">
            <Plus aria-hidden />
            상품 추가
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{prize ? "상품 수정" : "상품 추가"}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (submit) => {
            submit.preventDefault();
            // 이벤트 만들기 폼 안에서 열려도 바깥 폼이 함께 제출되지 않게(React 이벤트는 portal 을 넘어 올라간다)
            submit.stopPropagation();
            const probability = Number(percent);
            if (!Number.isFinite(probability) || probability < 0 || probability > 100) {
              return setError("당첨 확률은 0~100% 사이로 입력해 주세요.");
            }
            if (!prize && !file) return setError("상품 사진을 골라 주세요.");
            setPending(true);
            setError(null);
            try {
              const body: LuckyPrizeBody = {
                name,
                valueWon: Number(valueWon),
                totalQuantity: Number(total),
                dailyQuantity: daily.trim() ? Number(daily) : null,
                probabilityPpm: percentToPpm(probability),
                displayOrder: Number(order),
                imageStagingKey: file ? await uploadPrizeImage(file) : null,
              };
              if (onDraftSave) {
                // 미리보기 주소는 목록에서 계속 쓰므로 여기서 해제하지 않고 넘긴다
                onDraftSave(body, preview);
                setFile(null);
                setPreview(null);
                setOpen(false);
                return;
              }
              if (prize) await apiClient.patch(`lucky-events/${eventId}/prizes/${prize.id}`, { json: body });
              else await apiClient.post(`lucky-events/${eventId}/prizes`, { json: body });
              setOpen(false);
              router.refresh();
            } catch (cause) {
              setError(getErrorMessage(cause, cause instanceof Error ? cause.message : "상품을 저장하지 못했어요."));
            } finally {
              setPending(false);
            }
          }}
        >
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="prizeName">이름</FieldLabel>
              <Input id="prizeName" value={name} maxLength={MAX_LUCKY_PRIZE_NAME_LENGTH} placeholder="예: 치킨 기프티콘" onChange={(change) => setName(change.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="prizeImage">사진</FieldLabel>
              {(preview ?? prize?.imageUrl) && (
                // eslint-disable-next-line @next/next/no-img-element -- 맞춘 그림 · CloudFront 원본 그대로
                <img
                  src={preview ?? prize?.imageUrl}
                  alt={preview ? "저장할 상품 그림 미리보기" : "지금 상품 그림"}
                  className="size-24! shrink-0 self-start rounded-lg border bg-[repeating-conic-gradient(#f1f5f9_0_25%,#fff_0_50%)] bg-[length:12px_12px] object-contain"
                />
              )}
              <Input
                id="prizeImage"
                type="file"
                accept={merchantPhotoMimeTypes.join(",")}
                disabled={preparing}
                onChange={(change) => void pickImage(change.target.files?.[0])}
              />
              <FieldDescription>
                긁는 칸 · 경품 안내 · 당첨 화면에 보이는 그림이에요. 올리면 {LUCKY_PRIZE_IMAGE_SIZE}×{LUCKY_PRIZE_IMAGE_SIZE} 정사각형에
                그림 전체가 보이게 맞춰 저장해요(남는 곳은 투명). 긴 변 {LUCKY_PRIZE_IMAGE_MIN_SIZE}px 이상 JPEG · PNG · WebP, 5MB 이하.
                배경이 투명한 PNG 를 권해요.
              </FieldDescription>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="prizeValue">가액 (원)</FieldLabel>
                <Input id="prizeValue" type="number" min={0} step={1} value={valueWon} onChange={(change) => setValueWon(change.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="prizePercent">당첨 확률 (%)</FieldLabel>
                <Input id="prizePercent" type="number" min={0} max={100} step="0.0001" value={percent} disabled={live} onChange={(change) => setPercent(change.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="prizeTotal">총 수량</FieldLabel>
                <Input id="prizeTotal" type="number" min={1} step={1} value={total} onChange={(change) => setTotal(change.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="prizeDaily">하루 수량 (비우면 제한 없음)</FieldLabel>
                <Input id="prizeDaily" type="number" min={1} step={1} value={daily} onChange={(change) => setDaily(change.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="prizeOrder">보여 주는 순서</FieldLabel>
                <Input id="prizeOrder" type="number" min={0} max={99} step={1} value={order} onChange={(change) => setOrder(change.target.value)} />
              </Field>
            </div>
            {Number(valueWon) > LUCKY_TAXABLE_VALUE_WON && (
              <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                5만 원이 넘는 상품은 제세공과금(22%) 안내가 고객 화면에 함께 나가요. 원천징수 절차를 운영팀이 준비해 주세요.
              </p>
            )}
            {live && <FieldDescription>진행 중인 이벤트는 확률을 바꿀 수 없고 수량은 늘리기만 할 수 있어요.</FieldDescription>}
            {error && <FieldError>{error}</FieldError>}
          </FieldGroup>
          <DialogFooter className="mt-6">
            <Button type="submit" disabled={pending || preparing}>
              {pending ? "저장하는 중…" : "저장"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
