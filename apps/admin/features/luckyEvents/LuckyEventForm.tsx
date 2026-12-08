"use client";

import { getErrorMessage } from "@makkigo/api-client";
import { Button, Field, FieldDescription, FieldError, FieldGroup, FieldLabel, Input } from "@makkigo/ui";
import { Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import MerchantPicker from "@/features/common/MerchantPicker";
import { apiClient } from "@/libs/common/apiClient";
import {
  DEFAULT_AGENT_DAILY_LIMIT,
  DEFAULT_AGENT_LUCKY_RULES,
  DEFAULT_LUCKY_RULES,
  LUCKY_AUDIENCE_LABELS,
  LUCKY_MAX_RETRIES,
  LUCKY_TAXABLE_VALUE_WON,
  MAX_LUCKY_PRIZES,
  MAX_LUCKY_DAILY_LIMIT,
  MAX_LUCKY_EVENT_TITLE_LENGTH,
  MAX_LUCKY_RULES_LENGTH,
  percentToPpm,
  PPM_TOTAL,
  ppmToPercent,
  ticketWinPpm,
} from "@/libs/luckyEvent/contracts";

import { formatPercent, fromKstInput, toKstInput } from "./luckyFormat";
import LuckyPrizeFormButton from "./LuckyPrizeFormButton";

import type { LuckyEventBody, LuckyEventCreateBody, LuckyEventPhase, LuckyPrizeBody } from "@/libs/luckyEvent/contracts";
import type { LuckyPrizeView } from "./LuckyPrizeFormButton";
import type { MerchantOption } from "@/libs/merchant/contracts";

// 만드는 중인 이벤트의 상품(사진은 staging 에 올려 둔 상태). id 는 화면 안에서만 쓰는 번호
type DraftPrize = { body: LuckyPrizeBody & { imageStagingKey: string }; view: LuckyPrizeView };

const formatWon = (value: number) => `${value.toLocaleString("ko-KR")}원`;

type StoredEvent = {
  id: number;
  audience: "CUSTOMER" | "AGENT";
  dailyLimitPerPerson: number | null;
  title: string;
  startsAt: Date;
  endsAt: Date;
  merchantScope: "ALL" | "SELECTED";
  retryProbabilityPpm: number;
  rulesText: string;
  merchants: MerchantOption[];
};

export default function LuckyEventForm({
  event,
  phase = "UPCOMING",
}: Readonly<{ event?: StoredEvent; phase?: LuckyEventPhase }>) {
  const router = useRouter();
  const [audience, setAudience] = useState<"CUSTOMER" | "AGENT">(event?.audience ?? "CUSTOMER");
  const [dailyLimit, setDailyLimit] = useState(event?.dailyLimitPerPerson ? String(event.dailyLimitPerPerson) : "");
  const [title, setTitle] = useState(event?.title ?? "");
  const [startsAt, setStartsAt] = useState(event ? toKstInput(event.startsAt) : "");
  const [endsAt, setEndsAt] = useState(event ? toKstInput(event.endsAt) : "");
  const [scope, setScope] = useState<"ALL" | "SELECTED">(event?.merchantScope ?? "ALL");
  const [merchants, setMerchants] = useState<MerchantOption[]>(event?.merchants ?? []);
  const [retryPercent, setRetryPercent] = useState(String(event ? ppmToPercent(event.retryProbabilityPpm) : 10));
  const [rulesText, setRulesText] = useState(event?.rulesText ?? DEFAULT_LUCKY_RULES);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [drafts, setDrafts] = useState<DraftPrize[]>([]);
  const creating = !event;
  const draftPpm = drafts.reduce((sum, draft) => sum + draft.body.probabilityPpm, 0);
  const retryPpm = Number.isFinite(Number(retryPercent)) ? percentToPpm(Number(retryPercent)) : 0;
  const saveDraft = (index: number | null) => (body: LuckyPrizeBody, previewUrl: string | null) => {
    const previous = index === null ? null : drafts[index];
    const imageStagingKey = body.imageStagingKey ?? previous?.body.imageStagingKey;
    const imageUrl = previewUrl ?? previous?.view.imageUrl;
    if (!imageStagingKey || !imageUrl) return;
    if (previous && previewUrl && previous.view.imageUrl !== previewUrl) URL.revokeObjectURL(previous.view.imageUrl);
    const draft: DraftPrize = {
      body: { ...body, imageStagingKey },
      view: {
        id: previous?.view.id ?? Date.now(),
        name: body.name,
        imageUrl,
        valueWon: body.valueWon,
        totalQuantity: body.totalQuantity,
        dailyQuantity: body.dailyQuantity,
        probabilityPpm: body.probabilityPpm,
        displayOrder: body.displayOrder,
      },
    };
    const next = index === null ? [...drafts, draft] : drafts.map((item, at) => (at === index ? draft : item));
    setDrafts(next.toSorted((left, right) => left.body.displayOrder - right.body.displayOrder));
    setError(null);
  };
  const removeDraft = (index: number) => {
    URL.revokeObjectURL(drafts[index]!.view.imageUrl);
    setDrafts(drafts.filter((_, at) => at !== index));
  };
  const ended = phase === "ENDED";
  const locked = phase !== "UPCOMING";

  return (
    <form
      onSubmit={async (submit) => {
        submit.preventDefault();
        const retry = Number(retryPercent);
        if (!startsAt || !endsAt) return setError("시작 · 끝 시각을 입력해 주세요.");
        // 시작 전에 상품을 넣어야 하므로 시작 시각은 지금 이후만(서버도 같은 검사)
        if (!locked && new Date(fromKstInput(startsAt)) <= new Date()) {
          return setError("시작 시각은 지금 이후로 골라 주세요. 시작 전에 상품을 넣어야 해요.");
        }
        if (!Number.isFinite(retry) || retry < 0 || retry > 100) return setError("한 번 더 확률은 0~100% 사이로 입력해 주세요.");
        if (creating && drafts.length === 0) return setError("상품을 하나 이상 더해 주세요. 상품이 없으면 긁는 사람 모두 꽝이에요.");
        if (creating && draftPpm + percentToPpm(retry) > PPM_TOTAL) {
          return setError("상품 확률과 한 번 더 확률을 합해 100%를 넘을 수 없어요.");
        }
        const body: LuckyEventBody = {
          audience,
          title,
          startsAt: fromKstInput(startsAt),
          endsAt: fromKstInput(endsAt),
          merchantScope: scope,
          merchantIds: scope === "SELECTED" ? merchants.map(({ id }) => id) : [],
          retryProbabilityPpm: percentToPpm(retry),
          dailyLimitPerPerson: dailyLimit.trim() ? Number(dailyLimit) : null,
          rulesText,
        };
        setPending(true);
        setError(null);
        setSaved(false);
        try {
          if (event) {
            await apiClient.patch(`lucky-events/${event.id}`, { json: body });
            setSaved(true);
            router.refresh();
          } else {
            const createBody: LuckyEventCreateBody = { event: body, prizes: drafts.map((draft) => draft.body) };
            const created = await apiClient.post("lucky-events", { json: createBody }).json<{ id: number }>();
            router.push(`/lucky-events/${created.id}`);
          }
        } catch (cause) {
          setError(getErrorMessage(cause, "이벤트를 저장하지 못했어요."));
        } finally {
          setPending(false);
        }
      }}
    >
      <FieldGroup className="gap-5">
        <Field>
          <FieldLabel>누가 긁나요</FieldLabel>
          <div className="flex gap-4 text-sm" role="radiogroup" aria-label="누가 긁나요">
            {(["CUSTOMER", "AGENT"] as const).map((value) => (
              <label key={value} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="luckyAudience"
                  value={value}
                  checked={audience === value}
                  disabled={Boolean(event)}
                  onChange={() => {
                    setAudience(value);
                    // 대상을 바꾸면 그 대상의 기본 문안 · 하루 장수로 채운다(직접 고친 문안은 두고)
                    if (rulesText === DEFAULT_LUCKY_RULES || rulesText === DEFAULT_AGENT_LUCKY_RULES) {
                      setRulesText(value === "AGENT" ? DEFAULT_AGENT_LUCKY_RULES : DEFAULT_LUCKY_RULES);
                    }
                    setDailyLimit(value === "AGENT" ? String(DEFAULT_AGENT_DAILY_LIMIT) : "");
                  }}
                />
                {LUCKY_AUDIENCE_LABELS[value]}
              </label>
            ))}
          </div>
          <FieldDescription>
            고객 이벤트는 고객 앱의 발렛 티켓, 발렛 기사 이벤트는 파트너 앱의 발렛 티켓에서 긁어요. 상품 · 확률 · 기간을 따로 정하고, 만든 뒤에는 바꿀 수 없어요.
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="luckyTitle">이름</FieldLabel>
          <Input
            id="luckyTitle"
            value={title}
            maxLength={MAX_LUCKY_EVENT_TITLE_LENGTH}
            disabled={ended}
            placeholder="예: 12월 행운 스크래치"
            onChange={(change) => setTitle(change.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor="luckyStartsAt">시작 (한국 시간)</FieldLabel>
            {!locked && <FieldDescription>지금 이후로 골라 주세요. 시작 전에 상품을 넣어요.</FieldDescription>}
            <Input id="luckyStartsAt" type="datetime-local" value={startsAt} disabled={locked} onChange={(change) => setStartsAt(change.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="luckyEndsAt">끝 (한국 시간)</FieldLabel>
            <Input id="luckyEndsAt" type="datetime-local" value={endsAt} disabled={ended} onChange={(change) => setEndsAt(change.target.value)} />
          </Field>
        </div>
        <Field>
          <FieldLabel>대상 스토어</FieldLabel>
          <div className="flex gap-4 text-sm" role="radiogroup" aria-label="대상 스토어">
            {(["ALL", "SELECTED"] as const).map((value) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="luckyScope" value={value} checked={scope === value} disabled={locked} onChange={() => setScope(value)} />
                {value === "ALL" ? "모든 스토어" : "고른 스토어만"}
              </label>
            ))}
          </div>
          {scope === "SELECTED" && (
            <div className="mt-2 flex flex-col gap-2">
              {merchants.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {merchants.map((merchant) => (
                    <li key={merchant.id} className="flex items-center gap-1 rounded-full border bg-white py-1 pr-1 pl-3 text-sm">
                      {merchant.name}
                      {!locked && (
                        <button
                          type="button"
                          aria-label={`${merchant.name} 빼기`}
                          className="rounded-full p-1 hover:bg-muted"
                          onClick={() => setMerchants(merchants.filter(({ id }) => id !== merchant.id))}
                        >
                          <X className="size-3" aria-hidden />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {!locked && (
                <MerchantPicker
                  onSelect={(merchant) => {
                    if (!merchants.some(({ id }) => id === merchant.id)) setMerchants([...merchants, merchant]);
                  }}
                />
              )}
            </div>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor="luckyRetry">한 번 더 확률 (%)</FieldLabel>
            <Input id="luckyRetry" type="number" min={0} max={100} step="0.0001" value={retryPercent} disabled={locked} onChange={(change) => setRetryPercent(change.target.value)} />
            <FieldDescription>
              긁은 결과가 &quot;한 번 더&quot;일 확률이에요. 나오면 같은 티켓을 한 번 더 긁어요(티켓당 최대 {LUCKY_MAX_RETRIES}번). 다시 긁을 때도 확률은 같아요. 상품 확률과 합해 100%를 넘을 수 없고, 나머지는 꽝이에요.
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="luckyDailyLimit">한 사람당 하루 최대 장수 (비우면 제한 없음)</FieldLabel>
            <Input id="luckyDailyLimit" type="number" min={1} max={MAX_LUCKY_DAILY_LIMIT} step={1} value={dailyLimit} disabled={locked} onChange={(change) => setDailyLimit(change.target.value)} />
            <FieldDescription>
              {audience === "AGENT"
                ? "기사 한 명이 하루(한국 시간)에 긁을 수 있는 티켓 수예요. 가짜 주차로 긁는 칸을 늘리지 못하게 막아요."
                : "고객은 이미 같은 스토어 하루 1장으로 막혀 있어 보통 비워 둬요."}
            </FieldDescription>
          </Field>
        </div>
        {creating && (
          <Field>
            <div className="flex items-center justify-between">
              <FieldLabel>상품</FieldLabel>
              {drafts.length < MAX_LUCKY_PRIZES && (
                <LuckyPrizeFormButton
                  phase="UPCOMING"
                  nextOrder={drafts.reduce((max, draft) => Math.max(max, draft.body.displayOrder + 1), 0)}
                  onDraftSave={saveDraft(null)}
                />
              )}
            </div>
            {drafts.length === 0 ? (
              <p className="rounded-md border border-dashed px-4 py-6 text-center text-sm text-(--tertiary-color)">
                상품을 하나 이상 더해 주세요. 상품(사진 · 수량 · 확률)과 함께 저장돼요.
              </p>
            ) : (
              <ul className="flex flex-col divide-y rounded-md border bg-white">
                {drafts.map((draft, index) => (
                  <li key={draft.view.id} className="flex items-center gap-3 px-3 py-2">
                    {/* eslint-disable-next-line @next/next/no-img-element -- 올리기 전 미리보기 */}
                    <img src={draft.view.imageUrl} alt="" className="size-10 rounded-md border object-contain" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-medium">{draft.view.name}</span>
                      <span className="text-xs text-(--tertiary-color) tabular-nums">
                        {formatWon(draft.view.valueWon)} · 총 {draft.view.totalQuantity.toLocaleString("ko-KR")}개 · 확률{" "}
                        {formatPercent(draft.view.probabilityPpm)}
                        {draft.view.valueWon > LUCKY_TAXABLE_VALUE_WON && " · 제세공과금"}
                      </span>
                    </span>
                    <LuckyPrizeFormButton phase="UPCOMING" prize={draft.view} onDraftSave={saveDraft(index)} />
                    <Button type="button" variant="ghost" size="sm" aria-label={`${draft.view.name} 빼기`} onClick={() => removeDraft(index)}>
                      <Trash2 aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <FieldDescription>
              긁을 때마다: 상품 합계 {formatPercent(draftPpm)} · 한 번 더 {formatPercent(retryPpm)} · 꽝{" "}
              {formatPercent(Math.max(0, PPM_TOTAL - draftPpm - retryPpm))}
              {draftPpm > 0 && ` · 티켓 한 장에서 상품이 나올 확률 약 ${formatPercent(ticketWinPpm(draftPpm, retryPpm))}`}
            </FieldDescription>
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="luckyRules">이벤트 유의사항</FieldLabel>
          <textarea
            id="luckyRules"
            value={rulesText}
            maxLength={MAX_LUCKY_RULES_LENGTH}
            rows={10}
            disabled={ended}
            className="min-h-40 rounded-md border bg-white px-3 py-2 text-sm leading-relaxed disabled:opacity-50"
            onChange={(change) => setRulesText(change.target.value)}
          />
          <FieldDescription>한 줄이 한 항목이에요. {"{기간}"} · {"{대상 스토어}"} · {"{하루 장수}"} 는 앱에서 이벤트 값으로 바뀌어 보여요. 상품 · 확률 표는 자동으로 붙어요.</FieldDescription>
        </Field>
        {locked && !ended && (
          <p className="text-sm text-(--tertiary-color)">시작한 이벤트는 이름 · 끝 시각 · 유의사항만 고칠 수 있어요.</p>
        )}
        {error && <FieldError>{error}</FieldError>}
        {saved && <p className="text-sm text-primary" role="status">저장했어요.</p>}
        {!ended && (
          <div>
            <Button type="submit" disabled={pending || (creating && drafts.length === 0)}>
              {pending ? "저장하는 중…" : event ? "저장" : `상품 ${drafts.length}개와 함께 이벤트 만들기`}
            </Button>
          </div>
        )}
      </FieldGroup>
    </form>
  );
}
