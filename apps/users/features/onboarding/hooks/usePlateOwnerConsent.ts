import { getErrorMessage } from "@makkigo/api-client";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { recordConsents } from "@/features/consent/apis/recordConsents";
import { PLATE_OWNER_NOTICE_VERSION } from "@/libs/consent/contracts/consents";

const FALLBACK_ERROR_MESSAGE = "동의 여부를 저장하지 못했습니다. 다시 시도해주세요.";

const usePlateOwnerConsent = () => {
  const [plateNumber, setPlateNumber] = useState<string | null>(null);
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: (agreed: boolean) =>
      recordConsents({
        documentVersion: PLATE_OWNER_NOTICE_VERSION,
        consents: [{ type: "PLATE_OWNER_RESPONSIBILITY", agreed }],
      }),
    onSuccess: () => setPlateNumber(null),
  });

  const open = (value: string) => {
    reset();
    setPlateNumber(value);
  };

  return {
    open,
    dialogProps: {
      plateNumber,
      onClose: () => setPlateNumber(null),
      consent: {
        isSaving: isPending,
        errorMessage: error && getErrorMessage(error, FALLBACK_ERROR_MESSAGE),
        onRespond: (agreed: boolean) => {
          if (!isPending) mutate(agreed);
        },
      },
    },
  };
};

export { usePlateOwnerConsent };
