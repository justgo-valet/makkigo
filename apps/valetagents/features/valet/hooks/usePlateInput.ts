"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import {
  onAppInputSupport,
  openAppSettings,
  onAppSpeech,
  scanTextWithApp,
  startAppSpeech,
  stopAppSpeech,
} from "@/features/auth/appBridge";

import { findPlateNumber, parseSpokenPlateNumber } from "../plateText";

const MESSAGES = {
  scanMissed: "번호판을 읽지 못했어요. 다시 찍거나 직접 입력해 주세요",
  speechMissed: "차량 번호를 알아듣지 못했어요. 다시 말하거나 직접 입력해 주세요",
  cameraDenied: "카메라 권한이 꺼져 있어요. 설정에서 켜 주세요",
  microphoneDenied: "마이크 · 음성 인식 권한이 꺼져 있어요. 설정에서 켜 주세요",
  failed: "지금은 쓸 수 없어요. 직접 입력해 주세요",
} as const;

const SPEECH_TIME_LIMIT_MS = 30_000;

const usePlateInput = (onPlateNumber: (plateNumber: string) => void) => {
  const [isSupported, setIsSupported] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [heardText, setHeardText] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState(false);
  const isListeningRef = useRef(false);
  const fillPlateNumber = useEffectEvent(onPlateNumber);

  useEffect(() => onAppInputSupport(() => setIsSupported(true)), []);

  useEffect(
    () =>
      onAppSpeech(({ status, text }) => {
        if (status === "partial") {
          setHeardText(text);
          return;
        }
        isListeningRef.current = status === "listening";
        setIsListening(isListeningRef.current);
        setHeardText("");
        if (status === "listening") return;
        if (status === "final") {
          const plateNumber = parseSpokenPlateNumber(text);
          if (plateNumber) fillPlateNumber(plateNumber);
          else setMessage(MESSAGES.speechMissed);
          return;
        }
        setIsPermissionDenied(status === "denied");
        setMessage(status === "denied" ? MESSAGES.microphoneDenied : MESSAGES.failed);
      }),
    [],
  );

  useEffect(() => {
    if (!isListening) return;
    const timer = setTimeout(() => {
      stopAppSpeech();
      isListeningRef.current = false;
      setIsListening(false);
      setHeardText("");
      setMessage(MESSAGES.failed);
    }, SPEECH_TIME_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [isListening]);

  useEffect(
    () => () => {
      if (isListeningRef.current) stopAppSpeech();
    },
    [],
  );

  const clearMessage = () => {
    setMessage(null);
    setIsPermissionDenied(false);
  };

  const scan = async () => {
    clearMessage();
    setIsScanning(true);
    const { status, lines } = await scanTextWithApp();
    setIsScanning(false);
    if (status === "cancelled") return;
    if (status === "success") {
      const plateNumber = findPlateNumber(lines);
      if (plateNumber) onPlateNumber(plateNumber);
      else setMessage(MESSAGES.scanMissed);
      return;
    }
    setIsPermissionDenied(status === "denied");
    setMessage(status === "denied" ? MESSAGES.cameraDenied : MESSAGES.failed);
  };

  const toggleListening = () => {
    clearMessage();
    if (isListening) stopAppSpeech();
    else startAppSpeech();
  };

  return {
    isSupported,
    isScanning,
    isListening,
    heardText,
    message,
    isPermissionDenied,
    scan,
    toggleListening,
    openSettings: openAppSettings,
  };
};

export { usePlateInput };
