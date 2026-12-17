"use client";

import { track } from "@makkigo/analytics";
import Image from "next/image";

const apps = {
  customer: {
    name: "마끼고",
    appStore: "https://apps.apple.com/kr/app/%EB%A7%88%EB%81%BC%EA%B3%A0/id6831286845",
    googlePlay: "https://play.google.com/store/apps/details?id=com.makkigo.user&hl=ko",
  },
  partner: {
    name: "마끼고 파트너",
    appStore:
      "https://apps.apple.com/kr/app/%EB%A7%88%EB%81%BC%EA%B3%A0-%ED%8C%8C%ED%8A%B8%EB%84%88/id6831289732",
    googlePlay: "https://play.google.com/store/apps/details?id=com.makkigo.valetagent&hl=ko",
  },
};

export default function StoreButtons({ app }: { app: keyof typeof apps }) {
  const { name, appStore, googlePlay } = apps[app];

  return (
    <div className="store-buttons" role="group" aria-label={`${name} 앱 다운로드`}>
      <a
        className="store-button"
        href={appStore}
        aria-label={`${name} App Store에서 다운로드`}
        onClick={() => track("App Download Clicked", { target: app, market: "app_store" })}
      >
        <Image
          className="store-badge"
          src="/badges/app-store-ko.svg"
          alt="App Store에서 다운로드하기"
          width={129.70071}
          height={40}
          unoptimized
        />
      </a>
      <a
        className="store-button"
        href={googlePlay}
        aria-label={`${name} Google Play에서 다운로드`}
        onClick={() => track("App Download Clicked", { target: app, market: "google_play" })}
      >
        <Image
          className="store-badge store-badge-google"
          src="/badges/google-play-ko.svg"
          alt="Google Play에서 다운로드"
          width={238.96}
          height={70.87}
          unoptimized
        />
      </a>
    </div>
  );
}
