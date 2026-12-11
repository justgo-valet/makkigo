import { useKeyboardInset } from "@makkigo/ui/hooks/use-keyboard-inset";
import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";

import { useDuplicateCheck } from "@/features/onboarding/hooks/useDuplicateCheck";
import { useOnboarding } from "@/features/onboarding/hooks/useOnboarding";
import { useOnboardingStep } from "@/features/onboarding/hooks/useOnboardingStep";
import { useOnboardingSubmit } from "@/features/onboarding/hooks/useOnboardingSubmit";
import { usePlateOwnerConsent } from "@/features/onboarding/hooks/usePlateOwnerConsent";
import { findFirstIncompleteStep, onboardingFlow } from "@/features/onboarding/onboardingFlow";
import { useMe } from "@/features/user/hooks/useMe";

import type { OnboardingFormValues } from "@/features/onboarding/schemas/onboarding.schema";
import type { FormEvent } from "react";

const useOnboardingContent = () => {
  const {
    onboardingStep,
    isCustomInput,
    openCustomInput,
    buttonType,
    handleMoveNextStep,
    handleMoveToStep,
  } = useOnboarding();
  const form = useFormContext<OnboardingFormValues>();
  const { data: me } = useMe();
  const [hasAgreedConsents, setHasAgreedConsents] = useState(me?.requiredConsentsAgreed ?? false);
  const { verify: verifyNotDuplicated, isChecking } = useDuplicateCheck();
  const plateOwnerConsent = usePlateOwnerConsent();
  const {
    submit,
    isSubmitting,
    errorMessage: submitErrorMessage,
  } = useOnboardingSubmit({
    onCompleted: handleMoveNextStep,
    onMoveToStep: handleMoveToStep,
    onConsentsMissing: () => setHasAgreedConsents(false),
  });
  const step = onboardingFlow[onboardingStep];
  const isBusy = isSubmitting || isChecking;
  const isSubmitStep = buttonType === "SUBMIT";

  useEffect(() => {
    const incompleteStep = findFirstIncompleteStep(form.getValues(), onboardingStep);

    if (incompleteStep) handleMoveToStep(incompleteStep);
  }, [form, onboardingStep, handleMoveToStep]);

  // 현재 단계 입력 검증 → (마지막 단계면 저장, 아니면 중복 확인 후 다음 단계)
  const goForward = async () => {
    if (isBusy) return;

    const isValid = await form.trigger(step.fields, { shouldFocus: true });

    if (!isValid) return;

    if (isSubmitStep) {
      submit();
      return;
    }

    if (!(await verifyNotDuplicated(onboardingStep))) return;

    if (onboardingStep === "CAR_NUMBER") plateOwnerConsent.open(form.getValues("vehicleNumber"));

    handleMoveNextStep();
  };

  const stepProps = useOnboardingStep(onboardingStep, openCustomInput, goForward);
  const keyboardInset = useKeyboardInset();

  return {
    onboardingStep,
    isCustomInput,
    stepProps,
    isSubmitStep,
    isBusy,
    submitErrorMessage: isSubmitStep ? submitErrorMessage : null,
    keyboardInset,
    isConsentSheetOpen: !hasAgreedConsents,
    handleConsentsAgreed: () => setHasAgreedConsents(true),
    ownerNotice: plateOwnerConsent.dialogProps,
    handleSubmit: (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      void goForward();
    },
  };
};

export { useOnboardingContent };
