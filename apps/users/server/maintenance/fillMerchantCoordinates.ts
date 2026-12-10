import "server-only";
import { prisma, usableMerchantWhere } from "database";

import { findAddressCoordinates } from "@/server/location/kakaoApi";

/** 한 번에 주소로 찾는 최대 업체 수. 카카오 요청은 3초 제한이라 작업 하나가 1분을 넘지 않게. */
const MERCHANT_COORDINATE_BATCH = 20;
/** 후보를 이만큼 읽은 뒤 그중에서 고른다. 고를 수 있거나 기사가 등록할 수 있는 업체 중 좌표가 빈 곳은 많지 않다. */
const MERCHANT_COORDINATE_CANDIDATES = 500;

const missingCoordinates = { OR: [{ latitude: null }, { longitude: null }] };
const registrableMerchantWhere = {
  deletedAt: null,
  tickets: { some: { deletedAt: null, versions: { some: {} } } },
};
const missingCoordinatesWhere = {
  AND: [
    { OR: [usableMerchantWhere, registrableMerchantWhere] },
    missingCoordinates,
    { reviewOnly: false },
  ],
};

/**
 * 후보 중 `size` 개를 고른다. 주소로 못 찾는 업체가 늘 앞에 있으면 나머지를 계속 못 채우므로
 * 매번 무작위로 고른다(부분 Fisher–Yates).
 */
const pickRandom = <T>(items: T[], size: number, random: () => number = Math.random) => {
  const pool = [...items];
  const count = Math.min(size, pool.length);

  for (let index = 0; index < count; index += 1) {
    const swapIndex = index + Math.floor(random() * (pool.length - index));
    [pool[index], pool[swapIndex]] = [pool[swapIndex] as T, pool[index] as T];
  }

  return pool.slice(0, count);
};

const countMerchantsWithoutCoordinates = () =>
  prisma.merchant.count({ where: missingCoordinatesWhere });

/**
 * 고객이 고를 수 있는 업체(등록 기사 1명 이상)와 기사가 등록할 수 있는 업체(티켓 디자인 있음) 중
 * 좌표가 빈 곳을 주소로 찾아 채운다. 좌표가 없으면 지도에 보이지 않고 예상 도착 시각도 계산할 수 없으며,
 * 기사는 스토어 근처에 있는지 확인할 수 없어 등록하지 못한다.
 * 그사이 다른 곳(도착 알림 · 어드민)이 채웠으면 덮지 않는다.
 */
const fillMerchantCoordinates = async (random?: () => number) => {
  const candidates = await prisma.merchant.findMany({
    where: missingCoordinatesWhere,
    select: { id: true, address: true },
    orderBy: { id: "asc" },
    take: MERCHANT_COORDINATE_CANDIDATES,
  });

  let filled = 0;
  let notFound = 0;

  // 카카오에 한꺼번에 보내지 않고 하나씩 묻는다. 요청이 실패하면 거기서 멈추고 다음 시간에 다시 한다.
  for (const merchant of pickRandom(candidates, MERCHANT_COORDINATE_BATCH, random)) {
    const coordinates = await findAddressCoordinates(merchant.address);

    if (!coordinates) {
      notFound += 1;
      continue;
    }

    const { count } = await prisma.merchant.updateMany({
      where: { id: merchant.id, ...missingCoordinates },
      data: coordinates,
    });
    filled += count;
  }

  return { filled, notFound, remaining: await countMerchantsWithoutCoordinates() };
};

export {
  countMerchantsWithoutCoordinates,
  fillMerchantCoordinates,
  MERCHANT_COORDINATE_BATCH,
  pickRandom,
};
