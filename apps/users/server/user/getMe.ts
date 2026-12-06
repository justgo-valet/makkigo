import "server-only";
import { prisma } from "database";

import { NEARBY_MERCHANTS_LOCATION_TERMS_VERSION } from "@/libs/consent/contracts/consents";
import {
  findLatestConsent,
  hasRequiredConsents,
  isAgreedConsent,
} from "@/server/consent/hasRequiredConsents";

import type { MeResponse } from "@/libs/user/contracts/me";

const getMe = async (userId: number): Promise<MeResponse> => {
  const [user, requiredConsentsAgreed, locationConsent] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { phone: true, vehicle: { select: { id: true } } },
    }),
    hasRequiredConsents(userId),
    findLatestConsent(userId, "LOCATION_BASED_SERVICE"),
  ]);

  return {
    requiredConsentsAgreed,
    onboardingCompleted: Boolean(user.phone && user.vehicle),
    locationAgreed: isAgreedConsent(locationConsent),
    nearbyLocationAgreed: isAgreedConsent(locationConsent, NEARBY_MERCHANTS_LOCATION_TERMS_VERSION),
  };
};

export { getMe };
