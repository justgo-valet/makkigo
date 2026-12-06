import "server-only";
import { prisma } from "database";

import { findAddressCoordinates, findDrivingDuration } from "@/server/location/kakaoApi";

import type { Coordinates } from "@/server/location/kakaoApi";

interface MerchantLocation {
  id: number;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

/**
 * 예상 도착 시각을 냈는지, 못 냈다면 왜인지. 운영 로그로 '미정' 원인을 가려내려고 돌려준다.
 * 좌표는 담지 않는다(위치정보는 계산에만 쓰고 남기지 않음).
 */
type ArrivalEtaOutcome =
  | "ESTIMATED"
  /** 앱이 위치를 보내지 않음: 앱 밖 브라우저, OS 위치 권한 거부, 위치 조회 실패 · 시간 초과, '동의 안 하고 보내기' */
  | "NO_LOCATION"
  /** 위치는 왔지만 위치기반서비스 동의 기록이 없음 */
  | "NO_LOCATION_CONSENT"
  | "MERCHANT_COORDINATES_NOT_FOUND"
  | "NO_ROUTE"
  | "KAKAO_ERROR";

interface ArrivalEstimate {
  expectedArrivalAt: Date | null;
  outcome: ArrivalEtaOutcome;
  kakaoResultCode: number | null;
}

const findMerchantCoordinates = async (merchant: MerchantLocation) => {
  if (merchant.latitude !== null && merchant.longitude !== null) {
    return { latitude: merchant.latitude, longitude: merchant.longitude };
  }

  const coordinates = await findAddressCoordinates(merchant.address);

  if (coordinates) {
    await prisma.merchant.updateMany({
      where: { id: merchant.id, latitude: null },
      data: coordinates,
    });
  }

  return coordinates;
};

const estimateArrivalAt = async (
  origin: Coordinates,
  merchant: MerchantLocation,
): Promise<ArrivalEstimate> => {
  try {
    const destination = await findMerchantCoordinates(merchant);

    if (!destination) {
      return {
        expectedArrivalAt: null,
        outcome: "MERCHANT_COORDINATES_NOT_FOUND",
        kakaoResultCode: null,
      };
    }

    const { durationSeconds, resultCode } = await findDrivingDuration(origin, destination);

    if (durationSeconds === null) {
      return { expectedArrivalAt: null, outcome: "NO_ROUTE", kakaoResultCode: resultCode };
    }

    return {
      expectedArrivalAt: new Date(Date.now() + durationSeconds * 1000),
      outcome: "ESTIMATED",
      kakaoResultCode: resultCode,
    };
  } catch (error) {
    console.error("Failed to estimate arrival time", error instanceof Error ? error.message : "");

    return { expectedArrivalAt: null, outcome: "KAKAO_ERROR", kakaoResultCode: null };
  }
};

export { estimateArrivalAt };
export type { ArrivalEstimate, ArrivalEtaOutcome };
