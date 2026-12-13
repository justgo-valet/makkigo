import { describe, expect, it } from "vitest";

import {
  buildGuestParkedButton,
  buildGuestParkedMessage,
  formatParkedAt,
} from "./guestParkedTemplate";

const variables = {
  place: "마끼고 강남점",
  plateNumber: "12가3456",
  parkedAt: new Date("2026-12-13T16:45:00Z"),
  merchantId: 7,
};

describe("비회원_주차완료알림 템플릿", () => {
  it("승인된 문구와 줄바꿈 그대로 변수만 바꾼다", () => {
    expect(buildGuestParkedMessage(variables)).toBe(
      [
        "주차 완료 안내",
        "",
        "마끼고 강남점에 맡기신 12가3456 차량의 주차가 완료되었습니다.",
        "- 주차 시각: 2026-12-14 01:45",
        "",
        "출차가 필요하실 때 아래 버튼에서 차량 번호를 입력해 출차를 요청해 주세요.",
      ].join("\n"),
    );
  });

  it("값에 $ 나 #{ } 가 들어 있어도 그대로 넣는다", () => {
    const message = buildGuestParkedMessage({ ...variables, place: "$& #{차량번호}점" });

    expect(message).toContain("$& #{차량번호}점에 맡기신");
  });

  it("버튼은 승인된 웹링크에 업체 ID 를 넣는다", () => {
    expect(JSON.parse(buildGuestParkedButton(variables))).toEqual({
      button: [
        {
          name: "주차 현황 보기",
          linkType: "WL",
          linkMo: "http://app.makkigo.com/guest?merchant=7",
          linkPc: "http://app.makkigo.com/guest?merchant=7",
        },
      ],
    });
  });

  it("주차 시각은 한국 시각으로 쓴다", () => {
    expect(formatParkedAt(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01-01 00:00");
  });
});
