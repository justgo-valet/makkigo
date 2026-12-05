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

웹 서비스 링크는 `app/page.tsx`의 `links`, 앱 다운로드 링크는 `app/StoreButtons.tsx`에서 관리합니다. 첫 화면에는 고객용 마끼고, 요원 안내에는 마끼고 파트너의 App Store·Google Play 배지를 표시합니다. 하단 다운로드 버튼은 첫 화면의 고객용 배지로 이동합니다. 로고는 공용 브랜드 SVG를 사용합니다. 요금·고객사·이용 실적·미확정 연락처는 넣지 않았습니다.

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

## 공식 스토어 배지 기준

2026-12-05에 확인한 [Apple 공식 가이드](https://developer.apple.com/kr/app-store/marketing/guidelines/)와 [Google 공식 가이드](https://partnermarketinghub.withgoogle.com/brands/google-play/google-play/lockups-icons-badges/)를 적용합니다.

- 자체 제작 로고·문구 조합을 제거하고 각 사에서 제공하는 한국어 다운로드 배지 원본을 `public/badges/`에 저장합니다. 파일의 색상, 문구, 비율, 테두리를 수정하거나 hover 효과로 변경하지 않습니다.
- 다른 플랫폼 배지와 함께 사용할 때 App Store는 검정 배지를 사용하고 첫 번째에 배치합니다. 고객용·파트너용 소개 영역마다 배지 한 쌍을 두고, 하단의 중복 고객용 배지는 다운로드 영역으로 연결되는 버튼으로 교체합니다.
- Apple 배지의 높이는 44px, Google 배지는 45px로 표시합니다. Google 원본 SVG의 미세한 하단 투명 영역을 고려해 실제 배경 높이도 Apple 이상으로 유지합니다. Apple 화면용 최소 높이 40px, Google 최소 높이 28px 및 다른 스토어 배지 이상의 크기 기준을 충족합니다.
- 더 큰 배지 높이의 1/4 이상인 12px를 바깥 여백으로, 배지 사이에는 24px를 확보합니다. 사진이 여백을 침범하지 않도록 단색 배경을 두며, 좁은 화면에서는 크기를 줄이지 않고 줄바꿈합니다.
- 사이트 푸터에 Apple·Apple 로고·App Store 및 Google Play의 상표 크레딧을 한 번 표시합니다.

배지 출처:

- Apple 한국어 검정 배지: https://toolbox.marketingtools.apple.com/api/v2/badges/download-on-the-app-store/black/ko-kr
- Google 한국어 최신 다운로드 배지: [공식 한국어 자산 목록](https://partnermarketinghub.withgoogle.com/brands/google-play/google-play/lockups-icons-badges/?folder=65627), 자산 ID `f9187e44-4c8b-4519-a947-bc3c75fef45b` (2026-10-06 등록), 원본 viewBox `0 0 238.96 70.87`.

원본 파일 검증(SHA-256, 포맷 변경 없이 저장):

```text
fc82d5344d0f2919a7ae697e677fc9c62872f1ee47bd70e24a581245423de9c1  app-store-ko.svg
14cd92c4b78a1419746cb878f74f2a9c65b8e0b5edd56160cad39e98df82a4cc  google-play-ko.svg
```
