# 마끼고 랜딩 페이지

고객·발렛 요원·업체 관리자에게 서비스를 소개하는 독립 Next.js 워크스페이스 패키지입니다. 기존 앱과 같은 Next.js/React 버전을 사용하며, API·DB·로그인 환경변수 없이 실행합니다.

```sh
pnpm install
pnpm dev:landing
# http://localhost:3004

pnpm --filter @makkigo/landing lint
pnpm --filter @makkigo/landing typecheck
pnpm --filter @makkigo/landing build
```

## 초안 구성

- 서비스 소개와 체험용 발렛 티켓: 버튼으로 주차 완료 → 출차 요청 → 출차 준비를 살펴볼 수 있습니다. 실제 요청은 전송하지 않습니다.
- 고객 이용 흐름, 요원·업체 관리자 안내, FAQ, 서비스 진입 링크.
- 모바일 반응형, 키보드 탐색, 진행 상태 읽기, 기본 검색·공유 메타데이터.

웹 서비스 링크는 `app/page.tsx`의 `links`, 앱 다운로드 링크는 `app/StoreButtons.tsx`에서 관리합니다. 첫 화면과 하단에는 고객용 마끼고, 요원 안내에는 마끼고 파트너의 App Store·Google Play 버튼을 표시합니다. 로고는 공용 브랜드 SVG를 사용합니다. 요금·고객사·이용 실적·미확정 연락처는 넣지 않았습니다.

| 앱            | App Store      | Google Play              |
| ------------- | -------------- | ------------------------ |
| 마끼고        | `id6831286845` | `com.makkigo.user`       |
| 마끼고 파트너 | `id6831289732` | `com.makkigo.valetagent` |

## 배포 범위

기존 앱과 같은 `standalone` 출력으로 빌드하며, 소개 페이지는 빌드 시 미리 렌더링됩니다. 빌드 후 `pnpm start:landing`으로 실행합니다. 운영에서는 `www.makkigo.com` 으로 배포합니다(Docker 이미지 `landing` · Caddy, `makkigo.com` 은 www 로 이동) → [deployment.md](../../docs/architecture/deployment.md). 문의 채널과 사업자 표기는 확정 후 반영해야 합니다.

## UI 참고 및 사진

[Sweedr](https://www.sweedr.com/)의 고정 헤더, 화면을 채우는 사진/영상, 가벼운 글자와 굵은 글자의 대비, 간결한 버튼과 어두운 푸터를 참고했습니다. 마끼고에서는 정적 사진을 사용하고, 기존 티켓 체험과 안내 콘텐츠를 유지합니다. 모바일에는 펼침 메뉴를 제공합니다.

사진은 로컬 WebP 파일로 저장해 외부 이미지 서버에 의존하지 않습니다. 이미지 출처:

- 첫 화면: [flower pot / Unsplash](https://unsplash.com/photos/black-car-parked-in-a-sunny-parking-lot-83SC5GYLEVA)
- 파트너 안내: [Unsplash — 주차장 속 차량](https://unsplash.com/it/foto/auto-grigia-parcheggiata-in-un-moderno-garage-in-cemento-WmHq1_aSuxA)
