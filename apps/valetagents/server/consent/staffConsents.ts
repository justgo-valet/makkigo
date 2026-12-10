import "server-only";

import { prisma } from "database";

import {
  PARTNER_DOCUMENT_VERSION,
  PARTNER_LOCATION_TERMS_VERSION,
  STAFF_CONSENT_TYPES,
} from "@/libs/consent/staffConsents";

const recordStaffConsents = async (staffId: number) => {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.staffConsent.findMany({
      where: { staffId, documentVersion: PARTNER_DOCUMENT_VERSION },
      select: { type: true },
    });
    const recorded = new Set(existing.map(({ type }) => type));
    await tx.staffConsent.createMany({
      data: STAFF_CONSENT_TYPES.filter((type) => !recorded.has(type)).map((type) => ({
        staffId,
        type,
        documentVersion: PARTNER_DOCUMENT_VERSION,
      })),
    });
    await tx.staff.updateMany({
      where: { id: staffId, role: null, deletedAt: null },
      data: { role: "VALET_AGENT" },
    });
  });
};

const LOCATION_CONSENT = {
  type: "PARTNER_LOCATION_BASED_SERVICE",
  documentVersion: PARTNER_LOCATION_TERMS_VERSION,
} as const;

const hasStaffLocationConsent = async (staffId: number) =>
  (await prisma.staffConsent.count({ where: { staffId, ...LOCATION_CONSENT } })) > 0;

const recordStaffLocationConsent = async (staffId: number) => {
  if (await hasStaffLocationConsent(staffId)) return;
  await prisma.staffConsent.create({ data: { staffId, ...LOCATION_CONSENT }, select: { id: true } });
};

export { hasStaffLocationConsent, recordStaffConsents, recordStaffLocationConsent };
