import { Button, Field, FieldError, FieldLabel } from "@makkigo/ui";
import { Checkbox } from "@makkigo/ui/components/ui/checkbox";

import type { useGuestValet } from "@/features/guest/hooks/useGuestValet";

type GuestAlimtalkState = ReturnType<typeof useGuestValet>["alimtalk"];

interface GuestAlimtalkProps {
  alimtalk: GuestAlimtalkState;
  // 차량 조회 바로 다음에 화면 전체를 쓰는 단계로 보여줄 때 true
  isStep?: boolean;
}

const maskPhone = (tail: string | null) => `010-****-${tail ?? "****"}`;

export default function GuestAlimtalk({
  alimtalk,
  isStep = false,
}: Readonly<GuestAlimtalkProps>) {
  const { info } = alimtalk;
  if (!info) return null;

  const hasSent = info.sentCount > 0 && !alimtalk.isChanging;

  if (hasSent) {
    return (
      <section aria-label="주차 완료 안내" className="mt-4 rounded-md bg-[#f1f5f9] px-4 py-3">
        <p className="text-sm font-medium text-(--base-color)">
          주차 완료 안내를 카카오톡으로 보냈어요
        </p>
        <p className="mt-1 text-xs text-(--tertiary-color)">
          {info.phoneTail
            ? `${maskPhone(info.phoneTail)} 로 보냈고, 번호는 저장하지 않았어요.`
            : ""}
        </p>
        {info.canSend && (
          <button
            type="button"
            className="mt-2 min-h-8 text-xs text-(--tertiary-color) underline underline-offset-2"
            onClick={alimtalk.startChanging}
          >
            다른 번호로 다시 받기
          </button>
        )}
      </section>
    );
  }

  return (
    <form
      aria-label="주차 완료 안내 받기"
      className={isStep ? "mt-6 flex flex-1 flex-col" : "mt-4 rounded-md bg-[#f1f5f9] px-4 py-3"}
      onSubmit={alimtalk.send}
    >
      <p
        className={
          isStep
            ? "text-lg font-bold break-keep text-(--base-color)"
            : "text-sm font-medium text-(--base-color)"
        }
      >
        주차 완료 안내를 카카오톡으로 받기
      </p>
      <label htmlFor="guest-phone-number" className="sr-only">
        휴대폰 번호
      </label>
      <input
        id="guest-phone-number"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="휴대폰 번호 (010-0000-0000)"
        value={alimtalk.phoneInput}
        onChange={alimtalk.changePhone}
        className="mt-2 h-[42px] w-full rounded-md border border-[#e2e8f0] bg-white px-3 text-base text-(--base-color) outline-none placeholder:text-(--tertiary-color) focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15"
      />
      {alimtalk.isPrefilled && (
        <p className="mt-1 flex items-center gap-2 text-xs text-(--tertiary-color)">
          이전에 입력하셨던 번호예요
          <button type="button" className="min-h-6 underline" onClick={alimtalk.clearSavedPhone}>
            지우기
          </button>
        </p>
      )}

      <Field orientation="horizontal" className="mt-3 items-start gap-2">
        <Checkbox
          id="guest-alimtalk-consent"
          className="mt-0.5 size-5"
          checked={alimtalk.agreed}
          onCheckedChange={(checked) => alimtalk.changeAgreed(checked === true)}
        />
        <FieldLabel
          htmlFor="guest-alimtalk-consent"
          className="block text-xs leading-5 font-normal break-keep"
        >
          <span className="text-(--primary-color)">(필수)</span> 휴대폰 번호를 주차 완료 안내 카카오
          알림톡 발송에만 쓰고, 발송 후 서버에 저장하지 않는 것에 동의합니다
        </FieldLabel>
      </Field>
      <Field orientation="horizontal" className="mt-2 items-start gap-2">
        <Checkbox
          id="guest-alimtalk-remember"
          className="mt-0.5 size-5"
          checked={alimtalk.remember}
          onCheckedChange={(checked) => alimtalk.changeRemember(checked === true)}
        />
        <FieldLabel
          htmlFor="guest-alimtalk-remember"
          className="block text-xs leading-5 font-normal break-keep"
        >
          다음에 입력하지 않도록 이 휴대폰에만 번호 기억하기
        </FieldLabel>
      </Field>

      {alimtalk.errorMessage && <FieldError className="mt-2">{alimtalk.errorMessage}</FieldError>}
      <Button
        type="submit"
        disabled={!alimtalk.canSend}
        className={isStep ? "mt-auto h-14 w-full" : "mt-3 h-11 w-full"}
      >
        {alimtalk.isSending ? "보내는 중…" : "알림톡 받기"}
      </Button>
      {isStep && (
        <button
          type="button"
          className="mt-2 min-h-11 text-sm text-(--tertiary-color) underline underline-offset-2"
          onClick={alimtalk.skipStep}
        >
          받지 않고 티켓 보기
        </button>
      )}
    </form>
  );
}
