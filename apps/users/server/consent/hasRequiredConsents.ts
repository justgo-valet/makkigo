import "server-only";
import { prisma } from "database";

import { REQUIRED_CONSENT_TYPES } from "@/libs/consent/contracts/consents";

import type { ConsentType } from "@/libs/consent/contracts/consents";

const hasRequiredConsents = async (userId: number) => {
  const latestConsents = await prisma.userConsent.findMany({
    where: { userId, type: { in: [...REQUIRED_CONSENT_TYPES] } },
    orderBy: { createdAt: "desc" },
    distinct: ["type"],
    select: { agreed: true },
  });

  return (
    latestConsents.length === REQUIRED_CONSENT_TYPES.length &&
    latestConsents.every(({ agreed }) => agreed)
  );
};

const findLatestConsent = (userId: number, type: ConsentType) =>
  prisma.userConsent.findFirst({
    where: { userId, type },
    orderBy: { createdAt: "desc" },
    select: { agreed: true, documentVersion: true },
  });

type LatestConsent = Awaited<ReturnType<typeof findLatestConsent>>;

/** 가장 최근 기록이 동의인지. `minDocumentVersion` 을 주면 그 시행일 이후 약관에 동의했어야 한다. */
const isAgreedConsent = (consent: LatestConsent, minDocumentVersion?: string) =>
  consent?.agreed === true &&
  (minDocumentVersion === undefined || consent.documentVersion >= minDocumentVersion);

const hasAgreedToConsent = async (userId: number, type: ConsentType, minDocumentVersion?: string) =>
  isAgreedConsent(await findLatestConsent(userId, type), minDocumentVersion);

export { findLatestConsent, hasAgreedToConsent, hasRequiredConsents, isAgreedConsent };
