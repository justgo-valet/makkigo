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
      <a className="store-button" href={appStore} aria-label={`${name} App Store에서 다운로드`}>
        <svg viewBox="0 0 24 28" fill="currentColor" aria-hidden="true">
          <path
            d="M17.2 4.5c1-1.2 1.7-2.8 1.5-4.5-1.5.1-3.3 1-4.4 2.2-1 1-1.8 2.7-1.6 4.3 1.7.1 3.4-.8 4.5-2ZM21 15c0-3 2.5-4.5 2.6-4.6-1.4-2.1-3.5-2.4-4.3-2.5-1.8-.2-3.6 1.1-4.5 1.1-1 0-2.5-1.1-4-1.1-2.1.1-4 1.2-5.1 3-2.2 3.8-.6 9.4 1.5 12.5 1 1.5 2.2 3.1 3.8 3 1.5-.1 2.1-1 4-1 1.8 0 2.3 1 4 1 1.6 0 2.6-1.4 3.6-2.9 1.2-1.7 1.7-3.4 1.7-3.5-.1 0-3.3-1.2-3.3-5Z"
            transform="translate(-2 0)"
          />
        </svg>
        <span>
          <small>다운로드</small>
          <strong>App Store</strong>
        </span>
      </a>
      <a className="store-button" href={googlePlay} aria-label={`${name} Google Play에서 다운로드`}>
        <svg viewBox="0 0 24 28" fill="none" aria-hidden="true">
          <path d="M1 1.5 14 14 1 26.5V1.5Z" fill="#00C4F1" />
          <path d="m1 1.5 16.5 9L14 14 1 1.5Z" fill="#00D26A" />
          <path d="m14 14 3.5 3.5L1 26.5 14 14Z" fill="#F44355" />
          <path d="m17.5 10.5 5 2.7a.9.9 0 0 1 0 1.6l-5 2.7L14 14l3.5-3.5Z" fill="#FFCB3B" />
        </svg>
        <span>
          <small>다운로드</small>
          <strong>Google Play</strong>
        </span>
      </a>
    </div>
  );
}
