import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "맡기고 | 차를 맡기는 순간부터, 다시 만나는 순간까지",
  description:
    "차량을 맡기고, 상태를 확인하고, 출차를 요청하는 일까지. 고객과 발렛 요원, 업체를 연결하는 디지털 발렛 서비스 맡기고.",
  openGraph: {
    title: "맡기고 — 주차를 맡기면, 일상이 가벼워져요",
    description: "고객의 출차 요청부터 요원의 차량 관리까지, 하나로 이어지는 디지털 발렛.",
    locale: "ko_KR",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
