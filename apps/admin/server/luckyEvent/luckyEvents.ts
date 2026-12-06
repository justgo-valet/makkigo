import "server-only";

import { randomUUID } from "node:crypto";

import { prisma } from "database";

import { LUCKY_MAX_RETRIES, luckyEventPhase } from "@/libs/luckyEvent/contracts";
import { toImageUrl } from "@/server/common/imageUrl";

import {
  checkEventCreate,
  checkEventDelete,
  checkEventUpdate,
  checkPrizeCreate,
  checkPrizeDelete,
  checkPrizeUpdate,
} from "./luckyEventRules";
import { deleteLuckyPrizeImage, finalizeLuckyPrizeImage } from "./luckyPrizeImages";

import type { LuckyRuleError } from "./luckyEventRules";
import type { LuckyEventInput, LuckyPrizeInput } from "@/libs/luckyEvent/contracts";
import type { Prisma } from "database";

type Tx = Prisma.TransactionClient;
type Failure = { ok: false; reason: LuckyRuleError | "NOT_FOUND" | "EVENT_OVERLAP" | "MERCHANT_NOT_FOUND" | "INVALID_UPLOAD" | "EVENT_STARTED" };

// 이벤트 생성 · 기간 변경은 한 번에 하나씩 해서 "기간이 겹치는 이벤트 없음" 을 지킨다
const lockEventSchedule = (tx: Tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('lucky_events_schedule'))`;

const lockEvent = async (tx: Tx, eventId: number) => {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM lucky_events WHERE id = ${eventId} AND deleted_at IS NULL FOR UPDATE`;
  return rows.length === 1;
};

const hasOverlap = async (tx: Tx, input: { audience: LuckyEventInput["audience"]; startsAt: Date; endsAt: Date }, exceptId?: number) =>
  (await tx.luckyEvent.count({
    where: {
      deletedAt: null,
      audience: input.audience,
      ...(exceptId ? { id: { not: exceptId } } : {}),
      startsAt: { lt: input.endsAt },
      endsAt: { gt: input.startsAt },
    },
  })) > 0;

const merchantsExist = async (tx: Tx, input: LuckyEventInput) => {
  if (input.merchantScope === "ALL") return true;
  const ids = [...new Set(input.merchantIds)];
  return (await tx.merchant.count({ where: { id: { in: ids }, deletedAt: null } })) === ids.length;
};

const eventData = (input: LuckyEventInput) => ({
  audience: input.audience,
  title: input.title,
  startsAt: input.startsAt,
  endsAt: input.endsAt,
  merchantScope: input.merchantScope,
  retryProbabilityPpm: input.retryProbabilityPpm,
  dailyLimitPerPerson: input.dailyLimitPerPerson,
  rulesText: input.rulesText,
});

const replaceMerchants = async (tx: Tx, eventId: number, input: LuckyEventInput) => {
  await tx.luckyEventMerchant.deleteMany({ where: { eventId } });
  if (input.merchantScope === "SELECTED") {
    await tx.luckyEventMerchant.createMany({
      data: [...new Set(input.merchantIds)].map((merchantId) => ({ eventId, merchantId })),
    });
  }
};

// 이벤트를 상품과 함께 만든다. 사진을 먼저 최종 위치로 옮기고, 저장에 실패하면 옮긴 사진을 지운다
const createLuckyEvent = async (adminId: number, input: LuckyEventInput, prizes: LuckyPrizeInput[], now = new Date()) => {
  const ruleError = checkEventCreate(input, prizes, now);
  if (ruleError) return { ok: false, reason: ruleError } as const;
  const folder = `new-${randomUUID()}`;
  const imageKeys: string[] = [];
  for (const prize of prizes) {
    const key = prize.imageStagingKey ? await finalizeLuckyPrizeImage(folder, prize.imageStagingKey) : null;
    if (!key) {
      await Promise.all(imageKeys.map(deleteLuckyPrizeImage));
      return { ok: false, reason: "INVALID_UPLOAD" } as const;
    }
    imageKeys.push(key);
  }
  const result = await prisma.$transaction(async (tx): Promise<Failure | { ok: true; id: number }> => {
    await lockEventSchedule(tx);
    if (await hasOverlap(tx, input)) return { ok: false, reason: "EVENT_OVERLAP" };
    if (!(await merchantsExist(tx, input))) return { ok: false, reason: "MERCHANT_NOT_FOUND" };
    const event = await tx.luckyEvent.create({
      data: { ...eventData(input), maxRetries: LUCKY_MAX_RETRIES, createdByAdminId: adminId },
      select: { id: true },
    });
    await replaceMerchants(tx, event.id, input);
    await tx.luckyPrize.createMany({
      data: prizes.map((prize, index) => ({ ...prizeData(prize), eventId: event.id, imageKey: imageKeys[index]! })),
    });
    return { ok: true, id: event.id };
  });
  if (!result.ok) await Promise.all(imageKeys.map(deleteLuckyPrizeImage));
  return result;
};

const updateLuckyEvent = async (eventId: number, input: LuckyEventInput, now = new Date()) =>
  prisma.$transaction(async (tx): Promise<Failure | { ok: true }> => {
    await lockEventSchedule(tx);
    if (!(await lockEvent(tx, eventId))) return { ok: false, reason: "NOT_FOUND" };
    const stored = await tx.luckyEvent.findUniqueOrThrow({
      where: { id: eventId },
      select: {
        audience: true,
        dailyLimitPerPerson: true,
        startsAt: true,
        endsAt: true,
        merchantScope: true,
        retryProbabilityPpm: true,
        merchants: { select: { merchantId: true } },
        prizes: { select: { probabilityPpm: true } },
      },
    });
    const prizePpmSum = stored.prizes.reduce((sum, prize) => sum + prize.probabilityPpm, 0);
    const ruleError = checkEventUpdate(
      { ...stored, merchantIds: stored.merchants.map(({ merchantId }) => merchantId) },
      input,
      prizePpmSum,
      now,
    );
    if (ruleError) return { ok: false, reason: ruleError };
    if (await hasOverlap(tx, input, eventId)) return { ok: false, reason: "EVENT_OVERLAP" };
    if (!(await merchantsExist(tx, input))) return { ok: false, reason: "MERCHANT_NOT_FOUND" };
    await tx.luckyEvent.update({ where: { id: eventId }, data: eventData(input) });
    await replaceMerchants(tx, eventId, input);
    return { ok: true };
  });

const deleteLuckyEvent = async (eventId: number, now = new Date()) =>
  prisma.$transaction(async (tx): Promise<Failure | { ok: true }> => {
    if (!(await lockEvent(tx, eventId))) return { ok: false, reason: "NOT_FOUND" };
    const event = await tx.luckyEvent.findUniqueOrThrow({ where: { id: eventId }, select: { startsAt: true, endsAt: true } });
    const ruleError = checkEventDelete(event, now);
    if (ruleError) return { ok: false, reason: ruleError };
    await tx.luckyEvent.update({ where: { id: eventId }, data: { deletedAt: now } });
    return { ok: true };
  });

const readEventForPrize = (tx: Tx, eventId: number, exceptPrizeId?: number) =>
  tx.luckyEvent.findUniqueOrThrow({
    where: { id: eventId },
    select: {
      startsAt: true,
      endsAt: true,
      retryProbabilityPpm: true,
      prizes: {
        where: exceptPrizeId ? { id: { not: exceptPrizeId } } : undefined,
        select: { probabilityPpm: true },
      },
    },
  });

const prizeData = (input: LuckyPrizeInput) => ({
  name: input.name,
  valueWon: input.valueWon,
  totalQuantity: input.totalQuantity,
  dailyQuantity: input.dailyQuantity,
  probabilityPpm: input.probabilityPpm,
  displayOrder: input.displayOrder,
});

const countWins = (tx: Tx, prizeId: number) =>
  tx.luckyScratch.count({ where: { prizeId, outcome: "WIN", deliveryStatus: { not: "CANCELLED" } } });

const createLuckyPrize = async (eventId: number, input: LuckyPrizeInput, now = new Date()) => {
  if (!input.imageStagingKey) return { ok: false, reason: "INVALID_UPLOAD" } as const;
  const imageKey = await finalizeLuckyPrizeImage(eventId, input.imageStagingKey);
  if (!imageKey) return { ok: false, reason: "INVALID_UPLOAD" } as const;
  const result = await prisma.$transaction(async (tx): Promise<Failure | { ok: true; id: number }> => {
    if (!(await lockEvent(tx, eventId))) return { ok: false, reason: "NOT_FOUND" };
    const event = await readEventForPrize(tx, eventId);
    const ruleError = checkPrizeCreate(event, event.prizes, input, now);
    if (ruleError) return { ok: false, reason: ruleError };
    const prize = await tx.luckyPrize.create({ data: { ...prizeData(input), eventId, imageKey }, select: { id: true } });
    return { ok: true, id: prize.id };
  });
  if (!result.ok) await deleteLuckyPrizeImage(imageKey);
  return result;
};

const updateLuckyPrize = async (eventId: number, prizeId: number, input: LuckyPrizeInput, now = new Date()) => {
  const newImageKey = input.imageStagingKey ? await finalizeLuckyPrizeImage(eventId, input.imageStagingKey) : null;
  if (input.imageStagingKey && !newImageKey) return { ok: false, reason: "INVALID_UPLOAD" } as const;
  const result = await prisma.$transaction(async (tx): Promise<Failure | { ok: true; oldImageKey: string | null }> => {
    if (!(await lockEvent(tx, eventId))) return { ok: false, reason: "NOT_FOUND" };
    const stored = await tx.luckyPrize.findFirst({
      where: { id: prizeId, eventId },
      select: { totalQuantity: true, dailyQuantity: true, probabilityPpm: true, imageKey: true },
    });
    if (!stored) return { ok: false, reason: "NOT_FOUND" };
    const event = await readEventForPrize(tx, eventId, prizeId);
    const ruleError = checkPrizeUpdate(event, event.prizes, { ...stored, wonCount: await countWins(tx, prizeId) }, input, now);
    if (ruleError) return { ok: false, reason: ruleError };
    await tx.luckyPrize.update({
      where: { id: prizeId },
      data: { ...prizeData(input), ...(newImageKey ? { imageKey: newImageKey } : {}) },
    });
    return { ok: true, oldImageKey: newImageKey ? stored.imageKey : null };
  });
  if (!result.ok) {
    if (newImageKey) await deleteLuckyPrizeImage(newImageKey);
    return result;
  }
  if (result.oldImageKey) await deleteLuckyPrizeImage(result.oldImageKey);
  return { ok: true } as const;
};

const deleteLuckyPrize = async (eventId: number, prizeId: number, now = new Date()) => {
  const result = await prisma.$transaction(async (tx): Promise<Failure | { ok: true; imageKey: string }> => {
    if (!(await lockEvent(tx, eventId))) return { ok: false, reason: "NOT_FOUND" };
    const prize = await tx.luckyPrize.findFirst({ where: { id: prizeId, eventId }, select: { imageKey: true } });
    if (!prize) return { ok: false, reason: "NOT_FOUND" };
    const event = await tx.luckyEvent.findUniqueOrThrow({ where: { id: eventId }, select: { startsAt: true, endsAt: true } });
    const others = await tx.luckyPrize.count({ where: { eventId, id: { not: prizeId } } });
    const ruleError = checkPrizeDelete(event, await tx.luckyScratch.count({ where: { prizeId } }), others, now);
    if (ruleError) return { ok: false, reason: ruleError };
    await tx.luckyPrize.delete({ where: { id: prizeId } });
    return { ok: true, imageKey: prize.imageKey };
  });
  if (result.ok) await deleteLuckyPrizeImage(result.imageKey);
  return result.ok ? ({ ok: true } as const) : result;
};

const listLuckyEvents = async (now = new Date()) => {
  const events = await prisma.luckyEvent.findMany({
    where: { deletedAt: null },
    orderBy: [{ startsAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      audience: true,
      title: true,
      startsAt: true,
      endsAt: true,
      merchantScope: true,
      _count: { select: { prizes: true, merchants: true, scratches: true } },
    },
  });
  return events.map(({ _count, ...event }) => ({
    ...event,
    phase: luckyEventPhase(event, now),
    prizeCount: _count.prizes,
    merchantCount: _count.merchants,
    scratchCount: _count.scratches,
  }));
};

const readLuckyEvent = async (eventId: number, now = new Date()) => {
  const event = await prisma.luckyEvent.findFirst({
    where: { id: eventId, deletedAt: null },
    select: {
      id: true,
      title: true,
      startsAt: true,
      endsAt: true,
      merchantScope: true,
      audience: true,
      dailyLimitPerPerson: true,
      retryProbabilityPpm: true,
      maxRetries: true,
      rulesText: true,
      merchants: { select: { merchant: { select: { id: true, name: true, address: true } } } },
      prizes: {
        orderBy: [{ displayOrder: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          imageKey: true,
          valueWon: true,
          totalQuantity: true,
          dailyQuantity: true,
          probabilityPpm: true,
          displayOrder: true,
        },
      },
    },
  });
  if (!event) return null;
  const wins = await prisma.luckyScratch.groupBy({
    by: ["prizeId"],
    where: { eventId, outcome: "WIN", deliveryStatus: { not: "CANCELLED" } },
    _count: true,
  });
  const wonByPrize = new Map(wins.map((row) => [row.prizeId, row._count]));
  const { merchants, prizes, ...rest } = event;
  return {
    ...rest,
    phase: luckyEventPhase(event, now),
    merchants: merchants.map(({ merchant }) => merchant),
    prizes: prizes.map((prize) => ({
      ...prize,
      imageUrl: toImageUrl(prize.imageKey),
      wonCount: wonByPrize.get(prize.id) ?? 0,
    })),
  };
};

export {
  createLuckyEvent,
  createLuckyPrize,
  deleteLuckyEvent,
  deleteLuckyPrize,
  listLuckyEvents,
  readLuckyEvent,
  updateLuckyEvent,
  updateLuckyPrize,
};
