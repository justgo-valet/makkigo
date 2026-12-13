/**
 * 입금 계좌 은행 선택 목록. 기사는 이 목록에서 눌러서 고르기만 한다.
 *
 * `logo` 는 `public/icons/banks/` 의 파일명. `.png` 는 꽉 찬 앱 아이콘(사용자 앱 입금하기 시트와 같은 것),
 * `.svg` 는 심볼만 있는 로고라 흰 배경 위에 여백을 두고 보여준다.
 * 아이콘이 없는 은행은 `color` 배경에 이름 첫 글자를 얹은 배지로 보여준다.
 * `name` 은 그대로 계좌 정보(`bankName`, 20자 이하)로 저장되어 고객에게 보인다.
 */
interface Bank {
  name: string;
  logo?: string;
  color: string;
}

const BANKS: readonly Bank[] = [
  { name: "KB국민은행", logo: "kb.png", color: "#FFB81C" },
  { name: "신한은행", logo: "shinhan.png", color: "#0046FF" },
  { name: "우리은행", logo: "woori.png", color: "#0067AC" },
  { name: "하나은행", logo: "hana.png", color: "#009490" },
  { name: "NH농협은행", logo: "nh.png", color: "#0066B3" },
  { name: "IBK기업은행", logo: "ibk.png", color: "#0070BA" },
  { name: "카카오뱅크", logo: "kakaobank.png", color: "#FFE300" },
  { name: "케이뱅크", logo: "kbank.png", color: "#FF6A13" },
  { name: "토스뱅크", logo: "toss.svg", color: "#0064FF" },
  { name: "SC제일은행", logo: "sc-jeil.svg", color: "#0472CE" },
  { name: "한국씨티은행", logo: "citi.svg", color: "#056DAE" },
  { name: "iM뱅크(대구)", logo: "daegu.svg", color: "#00A19B" },
  { name: "부산은행", logo: "busan.svg", color: "#E4002B" },
  { name: "경남은행", color: "#E5352B" },
  { name: "광주은행", color: "#00963F" },
  { name: "전북은행", color: "#0A4C9C" },
  { name: "제주은행", color: "#F18A00" },
  { name: "Sh수협은행", logo: "suhyup.svg", color: "#0077C8" },
  { name: "KDB산업은행", logo: "kdb.svg", color: "#003A70" },
  { name: "우체국", logo: "post.svg", color: "#E60012" },
  { name: "새마을금고", logo: "kfcc.svg", color: "#0072BC" },
  { name: "신협", color: "#00A0E9" },
  { name: "저축은행", color: "#6B7280" },
  { name: "산림조합", color: "#3F8F3F" },
  { name: "지역농축협", color: "#2E7D32" },
  { name: "지역수협", color: "#1E88E5" },
  { name: "BNP파리바은행", color: "#00915A" },
  { name: "HSBC은행", color: "#DB0011" },
  { name: "도이치은행", color: "#0018A8" },
  { name: "JP모간체이스은행", color: "#4B5563" },
  { name: "뱅크오브아메리카", color: "#E31837" },
  { name: "중국공상은행", color: "#C7000B" },
  { name: "중국건설은행", color: "#0B4EA2" },
  { name: "중국은행", color: "#A6192E" },
  { name: "미즈호은행", color: "#1C3F94" },
  { name: "MUFG은행", color: "#E60012" },
] as const;

const getBankLogoSrc = (bank: Bank) => (bank.logo ? `/icons/banks/${bank.logo}` : null);

const findBank = (name: string) => BANKS.find((bank) => bank.name === name.trim());

export { BANKS, findBank, getBankLogoSrc };
export type { Bank };
