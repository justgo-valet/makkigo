import { getErrorMessage } from "@makkigo/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";

import {
  getGuestSession,
  isSessionNotFound,
  requestGuestPickup,
  sendGuestAlimtalk,
} from "@/features/guest/apis/guestValet";
import { GUEST_LEGAL_DOCUMENTS } from "@/features/guest/legalDocuments";
import { useBankTransfer } from "@/features/valet/hooks/useBankTransfer";
import { toValetFeeView } from "@/features/valet/valetFeeFormat";
import {
  PHONE_NUMBER_PATTERN,
  PLATE_NUMBER_PATTERN,
  normalizePhoneNumber,
  normalizePlateNumber,
} from "@/libs/guest/contracts/guest";

import type { GuestLegalDocumentType } from "@/features/guest/legalDocuments";
import type { ChangeEvent, FormEvent } from "react";

const GUEST_SESSION_REFETCH_MS = 5 * 1000;
const LOOKUP_ERROR_MESSAGE = "차량 정보를 불러오지 못했어요. 다시 시도해 주세요.";
const PICKUP_ERROR_MESSAGE = "출차 요청을 보내지 못했어요. 다시 시도해 주세요.";

const plateStorageKey = (merchantId: number) => `makkigo:guest-plate:${merchantId}`;
const plateListeners = new Set<() => void>();

const subscribePlate = (listener: () => void) => {
  plateListeners.add(listener);
  return () => plateListeners.delete(listener);
};

const savePlate = (merchantId: number, plateNumber: string | null) => {
  if (plateNumber) window.sessionStorage.setItem(plateStorageKey(merchantId), plateNumber);
  else window.sessionStorage.removeItem(plateStorageKey(merchantId));
  plateListeners.forEach((listener) => listener());
};

const readPlate = (merchantId: number) => {
  const saved = window.sessionStorage.getItem(plateStorageKey(merchantId));
  return saved && PLATE_NUMBER_PATTERN.test(saved) ? saved : null;
};

const ALIMTALK_ERROR_MESSAGE = "안내를 보내지 못했어요. 잠시 후 다시 시도해 주세요.";

// 번호는 이 휴대폰 브라우저에만 기억한다(서버에는 저장하지 않음). 다음 방문 때 미리 채우는 데만 쓴다
const PHONE_STORAGE_KEY = "makkigo:guest-phone";
const phoneListeners = new Set<() => void>();

const subscribePhone = (listener: () => void) => {
  phoneListeners.add(listener);
  return () => phoneListeners.delete(listener);
};

const savePhone = (phoneNumber: string | null) => {
  try {
    if (phoneNumber) window.localStorage.setItem(PHONE_STORAGE_KEY, phoneNumber);
    else window.localStorage.removeItem(PHONE_STORAGE_KEY);
  } catch {
    // 저장소를 못 쓰는 브라우저(사생활 보호 모드 등)에서는 기억하지 않는다
  }
  phoneListeners.forEach((listener) => listener());
};

const readPhone = () => {
  try {
    const saved = window.localStorage.getItem(PHONE_STORAGE_KEY);
    return saved && PHONE_NUMBER_PATTERN.test(saved) ? saved : null;
  } catch {
    return null;
  }
};

const useGuestValet = (merchantId: number) => {
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const savedPlate = useSyncExternalStore(
    subscribePlate,
    () => readPlate(merchantId),
    () => null,
  );
  const [typedPlate, setTypedPlate] = useState<string | null>(null);
  const [noticedPlate, setNoticedPlate] = useState<string | null>(null);
  const plateNumber = savedPlate ?? typedPlate;
  const [agreed, setAgreed] = useState(false);
  const [isAcceptedOpen, setIsAcceptedOpen] = useState(false);
  const [isFeeExpanded, setIsFeeExpanded] = useState(false);
  const [openedDocumentType, setOpenedDocumentType] = useState<GuestLegalDocumentType | null>(null);

  const savedPhone = useSyncExternalStore(subscribePhone, readPhone, () => null);
  const [phoneInput, setPhoneInput] = useState<string | null>(null);
  const [phoneAgreed, setPhoneAgreed] = useState(false);
  const [rememberPhone, setRememberPhone] = useState(true);
  const [isChangingPhone, setIsChangingPhone] = useState(false);
  const [isPhoneStepSkipped, setIsPhoneStepSkipped] = useState(false);

  const queryKey = ["guest", merchantId, plateNumber] as const;
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const data = await getGuestSession(merchantId, plateNumber ?? "", signal);
      savePlate(merchantId, data.session.plateNumber);
      return data;
    },
    enabled: plateNumber !== null,
    refetchInterval: (current) =>
      isSessionNotFound(current.state.error) ? false : GUEST_SESSION_REFETCH_MS,
    retry: false,
  });

  const pickup = useMutation({
    mutationFn: () => requestGuestPickup(merchantId, plateNumber ?? ""),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
      setIsFeeExpanded(false);
      setIsAcceptedOpen(true);
    },
  });

  const phoneNumber = normalizePhoneNumber(phoneInput ?? savedPhone ?? "");
  const alimtalk = query.data?.alimtalk ?? null;

  const alimtalkSend = useMutation({
    mutationFn: () => sendGuestAlimtalk(merchantId, plateNumber ?? "", phoneNumber),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
      savePhone(rememberPhone ? phoneNumber : null);
      setPhoneInput(null);
      setIsChangingPhone(false);
    },
  });

  const session = query.data?.session ?? null;
  const isCompleted = savedPlate !== null && isSessionNotFound(query.error);
  const bankTransfer = useBankTransfer(
    session?.bankAccount
      ? { bankName: session.bankAccount.bankName, accountNumber: session.bankAccount.accountNumber }
      : null,
    session?.actualFee ?? session?.fee?.total ?? null,
  );

  const normalizedInput = normalizePlateNumber(input);

  const lookup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!PLATE_NUMBER_PATTERN.test(normalizedInput)) return;
    setTypedPlate(normalizedInput);
    setNoticedPlate(normalizedInput);
  };

  const reset = () => {
    queryClient.removeQueries({ queryKey: ["guest", merchantId] });
    pickup.reset();
    setAgreed(false);
    setIsAcceptedOpen(false);
    setTypedPlate(null);
    savePlate(merchantId, null);
    alimtalkSend.reset();
    setPhoneInput(null);
    setPhoneAgreed(false);
    setIsChangingPhone(false);
    setIsPhoneStepSkipped(false);
  };

  const isPickupRequested =
    session?.status === "PICKUP_REQUESTED" || session?.status === "PICKUP_PREPARING";

  return {
    input,
    canLookup: PLATE_NUMBER_PATTERN.test(normalizedInput),
    isLookingUp: query.isLoading,
    lookupErrorMessage:
      query.error && !session && !isCompleted
        ? getErrorMessage(query.error, LOOKUP_ERROR_MESSAGE)
        : null,
    plateNumber,
    session,
    ticket: query.data?.ticket ?? null,
    isCompleted,
    isPickupRequested,
    agreed,
    canRequestPickup: session?.status === "PARKED" && agreed && !pickup.isPending,
    isRequesting: pickup.isPending,
    pickupErrorMessage: pickup.error && getErrorMessage(pickup.error, PICKUP_ERROR_MESSAGE),
    isAcceptedOpen,
    fee: session?.fee ? toValetFeeView(session.fee) : null,
    isFeeExpanded,
    bankTransfer,
    isAccountUnavailable: session?.bankAccountUnavailable ?? false,
    openedDocument: openedDocumentType ? GUEST_LEGAL_DOCUMENTS[openedDocumentType] : null,
    changeInput: (event: ChangeEvent<HTMLInputElement>) =>
      setInput(event.target.value.slice(0, 12)),
    alimtalk: {
      info: alimtalk,
      phoneInput: phoneInput ?? savedPhone ?? "",
      isPrefilled: phoneInput === null && savedPhone !== null,
      agreed: phoneAgreed,
      remember: rememberPhone,
      isChanging: isChangingPhone,
      // 차량을 찾은 직후, 아직 한 번도 안 보냈으면 티켓보다 번호 입력을 먼저 보여준다
      isStepOpen:
        session?.status === "PARKED" &&
        !isCompleted &&
        alimtalk?.canSend === true &&
        alimtalk.sentCount === 0 &&
        !isPhoneStepSkipped,
      skipStep: () => {
        alimtalkSend.reset();
        setIsPhoneStepSkipped(true);
      },
      isSending: alimtalkSend.isPending,
      canSend:
        alimtalk?.canSend === true &&
        PHONE_NUMBER_PATTERN.test(phoneNumber) &&
        phoneAgreed &&
        !alimtalkSend.isPending,
      errorMessage:
        alimtalkSend.error && getErrorMessage(alimtalkSend.error, ALIMTALK_ERROR_MESSAGE),
      changePhone: (event: ChangeEvent<HTMLInputElement>) =>
        setPhoneInput(event.target.value.replace(/[^\d-]/g, "").slice(0, 13)),
      clearSavedPhone: () => {
        savePhone(null);
        setPhoneInput("");
      },
      changeAgreed: setPhoneAgreed,
      changeRemember: setRememberPhone,
      startChanging: () => {
        alimtalkSend.reset();
        setPhoneInput("");
        setIsChangingPhone(true);
      },
      send: (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        alimtalkSend.mutate();
      },
    },
    lookup,
    noticedPlate,
    closeNotice: () => setNoticedPlate(null),
    reset,
    changeAgreed: setAgreed,
    requestPickup: () => pickup.mutate(),
    openAccepted: () => setIsAcceptedOpen(true),
    closeAccepted: () => setIsAcceptedOpen(false),
    toggleFee: () => setIsFeeExpanded((expanded) => !expanded),
    openDocument: setOpenedDocumentType,
    closeDocument: () => setOpenedDocumentType(null),
  };
};

export { useGuestValet };
