import "server-only";

import { activeAgentWhere, findFeePolicy, prisma, usableMerchantWhere } from "database";
import QRCode from "qrcode";

import { toImageUrl } from "@/server/common/toImageUrl";

const guestUrl = (usersPublicUrl: string, merchantId: number) => {
  const url = new URL("/guest", usersPublicUrl);
  url.searchParams.set("merchant", String(merchantId));
  return url.toString();
};

const getMerchantProfile = async (merchantId: number, urls: { imageBaseUrl: string; usersPublicUrl: string }) => {
  const merchant = await prisma.merchant.findUniqueOrThrow({
    where: { id: merchantId },
    select: {
      id: true,
      name: true,
      address: true,
      addressDetail: true,
      postalCode: true,
      phone: true,
      photos: { select: { path: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      booth: {
        select: {
          id: true,
          photos: { select: { id: true, path: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
          agents: {
            where: activeAgentWhere,
            select: { staffId: true, createdAt: true, staff: { select: { name: true } } },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          },
        },
      },
    },
  });
  const usable = (await prisma.merchant.count({ where: { id: merchantId, ...usableMerchantWhere } })) > 0;
  const { booth } = merchant;
  const qrUrl = guestUrl(urls.usersPublicUrl, merchant.id);

  return {
    name: merchant.name,
    address: merchant.address,
    addressDetail: merchant.addressDetail,
    postalCode: merchant.postalCode,
    phone: merchant.phone,
    photoUrls: merchant.photos.map(({ path }) => toImageUrl(urls.imageBaseUrl, path)),
    agents: booth?.agents.map(({ staffId, createdAt, staff }) => ({ staffId, name: staff.name, createdAt })) ?? [],
    boothPhotos: booth?.photos.map(({ id, path }) => ({ id, url: toImageUrl(urls.imageBaseUrl, path) })) ?? [],
    feePolicy: booth ? await findFeePolicy(prisma, booth.id, new Date()) : null,
    qr: {
      url: qrUrl,
      usable,
      image: await QRCode.toDataURL(qrUrl, { width: 1024, margin: 2, errorCorrectionLevel: "M" }),
    },
  };
};

type MerchantProfile = Awaited<ReturnType<typeof getMerchantProfile>>;

export { getMerchantProfile };
export type { MerchantProfile };
