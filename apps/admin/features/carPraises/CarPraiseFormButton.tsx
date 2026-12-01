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
import { MAX_CAR_PRAISE_LENGTH } from "@/libs/carPraise/contracts";

import type { CarPraiseBody, CarPraiseBrand } from "@/libs/carPraise/contracts";

const SELECT_CLASS = "h-9 rounded-md border bg-white px-3 text-sm disabled:opacity-50";

export default function CarPraiseFormButton({
  brands,
  praise,
}: Readonly<{ brands: CarPraiseBrand[]; praise?: CarPraiseBody & { id: number } }>) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(praise?.message ?? "");
  const [brandId, setBrandId] = useState(praise?.brandId ?? null);
  const [modelId, setModelId] = useState(praise?.modelId ?? null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const models = brands.find(({ id }) => id === brandId)?.models ?? [];
  const title = praise ? "문구 수정" : "문구 추가";

  const reset = () => {
    setMessage(praise?.message ?? "");
    setBrandId(praise?.brandId ?? null);
    setModelId(praise?.modelId ?? null);
    setError(null);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        {praise ? (
          <Button type="button" variant="outline" size="sm">
            수정
          </Button>
        ) : (
          <Button type="button">
            <Plus aria-hidden />
            문구 추가
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const body: CarPraiseBody = { message, brandId, modelId };
            setPending(true);
            setError(null);
            try {
              if (praise) await apiClient.patch(`car-praises/${praise.id}`, { json: body });
              else await apiClient.post("car-praises", { json: body });
              setOpen(false);
              if (!praise) reset();
              router.refresh();
            } catch (cause) {
              setError(getErrorMessage(cause, "문구를 저장하지 못했어요."));
            } finally {
              setPending(false);
            }
          }}
        >
          <FieldGroup className="gap-5">
            <Field>
              <FieldLabel htmlFor="praiseBrand">대상 차</FieldLabel>
              <div className="grid grid-cols-2 gap-2">
                <select
                  id="praiseBrand"
                  aria-label="브랜드"
                  value={brandId ?? ""}
                  className={SELECT_CLASS}
                  onChange={(event) => {
                    setBrandId(event.target.value ? Number(event.target.value) : null);
                    setModelId(null);
                  }}
                >
                  <option value="">모든 차 (공통)</option>
                  {brands.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="모델"
                  value={modelId ?? ""}
                  disabled={brandId === null}
                  className={SELECT_CLASS}
                  onChange={(event) => setModelId(event.target.value ? Number(event.target.value) : null)}
                >
                  <option value="">브랜드 전체</option>
                  {models.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <FieldDescription>
                모델 문구와 브랜드 문구 중에서 랜덤으로 보여 주고, 둘 다 없을 때만 공통 문구를 보여 줘요.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="praiseMessage">문구</FieldLabel>
              <Input
                id="praiseMessage"
                value={message}
                maxLength={MAX_CAR_PRAISE_LENGTH}
                placeholder="오늘도 도로 위 주인공은 그랜저예요"
                autoComplete="off"
                onChange={(event) => setMessage(event.target.value)}
              />
              <FieldDescription>
                {message.trim().length}/{MAX_CAR_PRAISE_LENGTH}자 · 차주가 기분 좋아지게, 차나 차주를 낮추는 말은 쓰지 않아요.
                발렛 전후 언제든 보이니 &quot;도착했어요&quot; 처럼 때를 정하는 말은 피해 주세요.
              </FieldDescription>
            </Field>
            {error && <FieldError>{error}</FieldError>}
            <DialogFooter>
              <Button type="submit" disabled={pending || message.trim().length === 0}>
                저장
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
