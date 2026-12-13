// 알리고에 승인된 템플릿 "비회원_주차완료알림" (UO_5362). 승인 문구와 줄바꿈까지 같아야 발송된다.
// 문구를 바꾸려면 알리고에서 템플릿을 다시 승인받고 이 파일과 테스트를 함께 고친다.
const GUEST_PARKED_TEMPLATE_NAME = "비회원_주차완료알림";
const GUEST_PARKED_TEMPLATE_BODY = [
  "주차 완료 안내",
  "",
  "#{장소}에 맡기신 #{차량번호} 차량의 주차가 완료되었습니다.",
  "- 주차 시각: #{주차시각}",
  "",
  "출차가 필요하실 때 아래 버튼에서 차량 번호를 입력해 출차를 요청해 주세요.",
].join("\n");

const GUEST_PARKED_BUTTON_NAME = "주차 현황 보기";
// 승인된 웹링크. #{업체ID} 만 바꿔 넣는다
const GUEST_PARKED_BUTTON_LINK = "http://app.makkigo.com/guest?merchant=#{업체ID}";

interface GuestParkedVariables {
  place: string;
  plateNumber: string;
  parkedAt: Date;
  merchantId: number;
}

const KST_PARTS = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// 2026-12-14 01:45 (한국 시각)
const formatParkedAt = (date: Date) => KST_PARTS.format(date);

// 한 번에 바꿔서, 넣은 값 안의 #{ } 는 다시 바꾸지 않는다
const fill = (template: string, values: Record<string, string>) =>
  template.replace(/#\{([^}]+)\}/g, (match, name: string) => values[name] ?? match);

const buildGuestParkedMessage = ({ place, plateNumber, parkedAt }: GuestParkedVariables) =>
  fill(GUEST_PARKED_TEMPLATE_BODY, {
    장소: place,
    차량번호: plateNumber,
    주차시각: formatParkedAt(parkedAt),
  });

const buildGuestParkedButton = ({ merchantId }: GuestParkedVariables) => {
  const link = fill(GUEST_PARKED_BUTTON_LINK, { 업체ID: String(merchantId) });
  return JSON.stringify({
    button: [{ name: GUEST_PARKED_BUTTON_NAME, linkType: "WL", linkMo: link, linkPc: link }],
  });
};

export {
  GUEST_PARKED_BUTTON_LINK,
  GUEST_PARKED_BUTTON_NAME,
  GUEST_PARKED_TEMPLATE_BODY,
  GUEST_PARKED_TEMPLATE_NAME,
  buildGuestParkedButton,
  buildGuestParkedMessage,
  formatParkedAt,
};
export type { GuestParkedVariables };
