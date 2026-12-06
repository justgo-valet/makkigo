// 상품 그림을 올리기 전에 한 크기로 맞춘다 → docs/planning/lucky-scratch.md
// 긁는 칸 · 경품 안내 · 당첨 시트가 모두 정사각형 칸이라, 어떤 사진이 와도 512×512 안에
// 그림 전체가 보이게 넣고(남는 곳은 투명) WebP 로 저장한다.

export const LUCKY_PRIZE_IMAGE_SIZE = 512;
export const LUCKY_PRIZE_IMAGE_MIN_SIZE = 240;
const WEBP_QUALITY = 0.9;

// 원본을 정사각형 칸 가운데에 비율 그대로 넣을 자리
export const fitPrizeImage = (width: number, height: number, size = LUCKY_PRIZE_IMAGE_SIZE) => {
  const scale = size / Math.max(width, height);
  const drawWidth = Math.round(width * scale);
  const drawHeight = Math.round(height * scale);
  return { x: Math.round((size - drawWidth) / 2), y: Math.round((size - drawHeight) / 2), width: drawWidth, height: drawHeight };
};

// 너무 작아 흐려지는 그림은 받지 않는다(긴 변이 아니라 짧은 변 기준이면 가로로 긴 로고가 막혀서 긴 변 기준)
export const checkPrizeImageSize = (width: number, height: number) =>
  Math.max(width, height) < LUCKY_PRIZE_IMAGE_MIN_SIZE
    ? `그림이 너무 작아요. ${LUCKY_PRIZE_IMAGE_MIN_SIZE}px 이상인 이미지를 골라 주세요.`
    : null;

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, WEBP_QUALITY));

// 브라우저에서 512×512 WebP 로 다시 그린다. WebP 를 못 만드는 브라우저는 PNG(투명 유지)
export const preparePrizeImage = async (file: File): Promise<File> => {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("이미지를 읽지 못했어요. JPEG · PNG · WebP 파일을 골라 주세요.");
  try {
    const sizeError = checkPrizeImageSize(bitmap.width, bitmap.height);
    if (sizeError) throw new Error(sizeError);
    const canvas = document.createElement("canvas");
    canvas.width = LUCKY_PRIZE_IMAGE_SIZE;
    canvas.height = LUCKY_PRIZE_IMAGE_SIZE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("이미지를 맞추지 못했어요.");
    const area = fitPrizeImage(bitmap.width, bitmap.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, area.x, area.y, area.width, area.height);
    const webp = await toBlob(canvas, "image/webp");
    const blob = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/png");
    if (!blob) throw new Error("이미지를 맞추지 못했어요.");
    const extension = blob.type === "image/webp" ? "webp" : "png";
    return new File([blob], `prize.${extension}`, { type: blob.type });
  } finally {
    bitmap.close();
  }
};
