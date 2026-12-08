# API

## 규칙

- 경로에 버전: `/api/v1/...` (Flutter 앱은 업데이트 안 한 옛 버전이 남으므로)
- 오류 응답: `{ "message": "사용자에게 보여줄 문장" }` + 상태 코드
  - 화면이 오류 종류에 따라 다르게 움직여야 하면 `code` 를 함께 보냄 (예: 온보딩 `DUPLICATE_PHONE`, `DUPLICATE_VEHICLE`, `ALREADY_COMPLETED`, `REQUIRED_CONSENTS_MISSING`)
- 요청·응답 스키마(zod): `apps/<앱>/libs/<도메인>/contracts/`
- 서버 로직: `apps/<앱>/server/<도메인>/` (`import "server-only"` 로 클라이언트에서 못 가져오게 막음), 공통 인증: `packages/auth`
- 클라이언트 기능 코드(화면 · 훅 · API 호출 · 폼 스키마): `apps/<앱>/features/<도메인>/{components,hooks,apis,schemas}/`
- **1 API = 1 PR = 1 커밋**. 앞 작업에 의존하면 앞 PR 위에 쌓습니다.
- 머지는 **Squash and merge** (기능 PR → dev). 쌓인 PR 은 앞 PR 이 머지되면 새 dev 위로 옮기고 **base 를 dev 로 바꾼 뒤** 머지합니다.
- **dev → main 은 merge commit 만** 씁니다. → [deployment.md](deployment.md#브랜치--버전--릴리스)
- PR 제목 · 커밋 메시지는 Conventional Commits (`feat(scope): ...`) — CI 가 검사합니다 ([#32](https://github.com/justgo-valet/makkigo/pull/32), dev 대상 PR 은 커밋 메시지까지).

## 프론트에서 API 부르기

공통 클라이언트 `@makkigo/api-client` ([#18](https://github.com/justgo-valet/makkigo/pull/18)) 를 씁니다. 고객 앱은 `apps/users/libs/common/api/apiClient.ts`.

- 기본 경로 `/api/v1`, 같은 출처 쿠키, 10초 시간 초과
- 401 → 재발급을 **한 번만** 보내고 원래 요청을 한 번 재시도. 재발급 실패 → 앱의 `onAuthExpired` (고객 앱: `/login` 이동)
- 오류 문장은 `getErrorMessage(error, 기본 문장)`
- 브라우저(웹뷰) 요청 전용. 서버 코드는 DB 를 직접 씁니다.

## 고객 앱 (`apps/users`)

| 메서드 · 경로 | 하는 일 | 로그인 | PR |
|---|---|---|---|
| `GET /api/v1/cars/brands` | 차량 브랜드 이름 · 로고 전체 주소 (`display_order` 순) | | [#51](https://github.com/justgo-valet/makkigo/pull/51) |
| `GET /api/v1/cars/models?brand=` | 브랜드별 차량 모델 이름 (한국어 순). 옛 경로 `/api/car/get-car-models` 는 삭제 | | dev (#5), [#26](https://github.com/justgo-valet/makkigo/pull/26) |
| `POST /api/v1/auth/oauth/{kakao\|google\|apple}/native` | **앱(웹뷰) 로그인** — 앱이 SDK 로 받은 토큰 확인(카카오 `{ accessToken }`, 구글 `{ idToken }`, 애플 `{ idToken, authorizationCode? }`) → 회원 확인 · 가입, 로그인 쿠키 + `{ redirectTo }`. JSON 요청만(아니면 415), 토큰이 틀리면 401, 그 밖은 500 | | [#190](https://github.com/justgo-valet/makkigo/pull/190) |
| `GET /api/v1/auth/oauth/{kakao\|google\|apple}` | 소셜 로그인 시작(일반 브라우저) → 제공자 로그인 페이지로 이동. 예전 앱 방식은 `?app_challenge=` | | [#38](https://github.com/justgo-valet/makkigo/pull/38) |
| `GET · POST /api/v1/auth/oauth/{provider}/callback` | 제공자 콜백: 회원 확인 · 가입 → 웹은 쿠키 + 이동, 앱은 1회용 코드로 앱 복귀 | | [#38](https://github.com/justgo-valet/makkigo/pull/38) |
| `POST /api/v1/auth/oauth/{provider}/app-session` | (예전 앱 방식, 고객 앱은 지금 안 씀) 앱 로그인 준비: `verifier` 를 웹뷰 쿠키에 심고, 앱이 열 `authUrl` · 돌아올 `returnUrl` 을 돌려줌 | | [#46](https://github.com/justgo-valet/makkigo/pull/46) |
| `GET /api/v1/auth/oauth/exchange?code=` (또는 `?error=`) | (예전 앱 방식) 앱 웹뷰에서 1회용 코드 + `verifier` 쿠키 → 로그인 쿠키 + 이동 | | [#38](https://github.com/justgo-valet/makkigo/pull/38) |
| `POST /api/v1/auth/refresh` | 토큰 재발급 (리프레시 토큰 교체, 새 리프레시 토큰은 다시 30일) | 리프레시 쿠키 | [#12](https://github.com/justgo-valet/makkigo/pull/12) → [#24](https://github.com/justgo-valet/makkigo/pull/24) |
| `GET /api/v1/auth/refresh?next=` | 페이지용 재발급: 액세스 쿠키 없이 로그인 표시 쿠키(`makkigo_session`)만 있는 페이지 요청을 `proxy.ts` 가 여기로 보냄. 성공하면 새 쿠키 + `next` 로, 실패하면 표시 쿠키만 지우고 `next` 로 (`next` 는 같은 주소의 `/api/` 가 아닌 경로만, 아니면 `/`). 파트너 앱도 같은 경로 | 리프레시 쿠키 | [#249](https://github.com/justgo-valet/makkigo/pull/249) |
| `POST /api/v1/auth/logout` | 이 기기 로그아웃 | | [#13](https://github.com/justgo-valet/makkigo/pull/13) |
| `POST /api/v1/consents` | 약관 동의 기록 (선택 항목 동의 · 철회도 같은 API, 필수 항목 철회는 400). 위치기반서비스를 철회하면 위치 이용 기록을 모두 삭제 | ✅ | [#14](https://github.com/justgo-valet/makkigo/pull/14), [#113](https://github.com/justgo-valet/makkigo/pull/113), [#117](https://github.com/justgo-valet/makkigo/pull/117), [#176](https://github.com/justgo-valet/makkigo/pull/176) |
| `POST /api/v1/location-use-logs` | 위치 이용 기록(2026-12-06): `{ purpose: "NEARBY_MERCHANTS" }` → 204. 업체 찾기 지도가 기기 위치를 받은 뒤 부름. **좌표는 받지 않음**(다른 키가 있으면 400). 2026-12-06 시행 위치기반서비스 약관(주변 업체 찾기 목적)에 동의하지 않았으면(옛 약관에만 동의 포함) 403 `LOCATION_CONSENT_REQUIRED`, 400 `INVALID_REQUEST` | ✅ | [#377](https://github.com/justgo-valet/makkigo/pull/377), [#393](https://github.com/justgo-valet/makkigo/pull/393) |
| `GET /api/v1/users/me` | 내 정보: 필수 약관 동의 여부(`requiredConsentsAgreed`), 온보딩 완료 여부(`onboardingCompleted`), 위치기반서비스 동의 여부(`locationAgreed`, 도착 알림 예상 시각용), 지도에서 내 위치를 쓸 수 있는 약관(2026-12-06 시행 이후)에 동의했는지(`nearbyLocationAgreed`) | ✅ | [#37](https://github.com/justgo-valet/makkigo/pull/37), [#75](https://github.com/justgo-valet/makkigo/pull/75), [#112](https://github.com/justgo-valet/makkigo/pull/112), [#176](https://github.com/justgo-valet/makkigo/pull/176) |
| `GET /api/v1/users/me/vehicle` | 내 차량 목록 조회(차량 번호, 브랜드, 모델, 차량 이미지 `carImageUrl`). 브랜드 · 모델을 직접 입력했거나 모델 이미지가 아직 없으면 `carImageUrl` 은 기본 이미지(`cars/_default.png`)이고 `isCarImagePlaceholder` 가 `true`. `praise` 는 차종 칭찬 문구 하나(모델 · 브랜드 문구 중 랜덤, 없으면 공통 문구, 하나도 없거나 조회 실패면 `null`. 요청마다 새로 고름, 2026-12-02) | ✅ | [#67](https://github.com/justgo-valet/makkigo/pull/67) |
| `GET /api/v1/users/me/profile` | 마이페이지 내 정보: 휴대폰 번호(`phoneNumber`), 차량 번호(`plateNumber`), 연동 계정(`socialAccounts`: 제공자 · 이메일), 선택 동의 상태(`consents`: `locationBasedService`) | ✅ | [#110](https://github.com/justgo-valet/makkigo/pull/110), [#176](https://github.com/justgo-valet/makkigo/pull/176) |
| `PATCH /api/v1/users/me/phone-number` | 휴대폰 번호 수정: `{ phoneNumber }` (하이픈 · 공백 허용, 숫자만 저장) → 204. 다른 회원(탈퇴 후 보관 중 포함) 번호면 409 `DUPLICATE_PHONE`, 형식 오류 400 | ✅ | [#111](https://github.com/justgo-valet/makkigo/pull/111) |
| `PATCH /api/v1/users/me/vehicle` | 차량 번호 수정: `{ vehicleNumber }` → 204. 브랜드 · 모델은 그대로. 다른 회원 차량이면 409 `DUPLICATE_VEHICLE`, 진행 중인 발렛 세션(완료 · 취소 아님)이 있으면 409 `ACTIVE_SESSION_EXISTS`, 차량 없음 404 `VEHICLE_REQUIRED`, 형식 오류 400 | ✅ | [#114](https://github.com/justgo-valet/makkigo/pull/114) |
| `DELETE /api/v1/users/me` | 회원 탈퇴 (푸시 기기도 삭제) → 204. 진행 중인 발렛 세션(도착 예정 · 주차 완료 · 출차 요청 · 출차 준비 중)이 있으면 409 `ACTIVE_VALET_SESSION`. 애플 회원은 애플 토큰도 철회 | ✅ | [#15](https://github.com/justgo-valet/makkigo/pull/15), [#169](https://github.com/justgo-valet/makkigo/pull/169), [#170](https://github.com/justgo-valet/makkigo/pull/170) |
| `POST /api/v1/push-devices` | 앱 푸시 기기 등록: `{ token, platform: "IOS" \| "ANDROID" }`. 같은 토큰이 있으면 지금 회원으로 옮김 (204) | ✅ | [#75](https://github.com/justgo-valet/makkigo/pull/75) |
| `DELETE /api/v1/push-devices` | 앱 푸시 기기 삭제: `{ token }` (내 기기만, 204). 로그아웃 때 부름 | ✅ | [#75](https://github.com/justgo-valet/makkigo/pull/75) |
| `POST /api/v1/onboarding` | 휴대폰 번호 · 차량 저장 | ✅ | [#16](https://github.com/justgo-valet/makkigo/pull/16) |
| `POST /api/v1/onboarding/phone-number/check` | 온보딩 휴대폰 번호 단계에서 다음으로 넘어가기 전 중복 확인 (204 사용 가능 · 409 `DUPLICATE_PHONE`, 내 번호는 통과) | ✅ | [#45](https://github.com/justgo-valet/makkigo/pull/45) |
| `POST /api/v1/onboarding/vehicle-number/check` | 온보딩 차량 번호 단계에서 다음으로 넘어가기 전 중복 확인 (204 사용 가능 · 409 `DUPLICATE_VEHICLE`, 내 차량은 통과) | ✅ | [#47](https://github.com/justgo-valet/makkigo/pull/47) |
| `GET /api/v1/merchants/{id}` | 업체 상세: `{ id, name, address, addressDetail, latitude, longitude, photoUrls, available, booth: { photoUrls, feeRange } \| null }`(2026-11-30, 부스 목록 `booths[]` 대신). `available` 은 그 업체에 해제 · 탈퇴하지 않은 등록 기사가 1명 이상인지(`usableMerchantWhere`) — 화면은 이 값으로만 "이 업체 선택하기"를 막음. `booth` 는 업체 부스의 위치 사진과 요금 범위 `feeRange`(2026-12-09: 해제 · 탈퇴하지 않은 등록 기사들의 현재 요금에서 칸마다 `{ min, max }`, 요금이 있는 기사가 없으면 `null`), 사진 · 요금이 둘 다 없으면 `null`. 사진(업체 · 부스 각각)은 순서대로 전체 주소. 삭제된 업체는 404 `MERCHANT_NOT_FOUND` | ✅ | [#101](https://github.com/justgo-valet/makkigo/pull/101), [#348](https://github.com/justgo-valet/makkigo/pull/348) |
| `GET /api/v1/merchants/map` | 지도 화면용 업체 목록(2026-12-06) → `{ merchants: [{ id, name, address, addressDetail, latitude, longitude, photoUrl, feeRange }] }`. **고를 수 있는 업체**(`usableMerchantWhere`) 중 좌표가 있는 것 **전부**(id 순 최대 2,000곳, 닿으면 서버 경고 로그). 지도 범위 · 고객 위치를 받지 않음 — 화면이 범위 · 거리 · 검색어로 직접 거름. `photoUrl` 은 업체 사진 첫 장, `feeRange` 는 업체 상세와 같은 요금 범위 | ✅ | [#375](https://github.com/justgo-valet/makkigo/pull/375) |
| `GET /api/v1/merchants?q=` | 업체 검색: **업체명**에 검색어(일부 · 초성 `ㅅㅌㅂ` · 입력 중인 섞인 글자 `스타ㅂ`)가 맞는 업체 **전부** — 등록 기사가 없는 업체(슈퍼 어드민이 등록 · 공공데이터로 가져온 업체 등)도 나옴, 2026-11-21 (삭제 제외, 이름 순 최대 20개). 주소로는 찾지 않음(2026-12-01). `q` 없음 · 50자 초과는 400. 업체 찾기 검색 화면 `/merchants/search` 가 씀 | ✅ | [#72](https://github.com/justgo-valet/makkigo/pull/72), [#339](https://github.com/justgo-valet/makkigo/pull/339) |
| `POST /api/v1/valet-sessions` | 도착 알림 보내기: `{ merchantId, location? }` → 도착 예정 세션 생성(201 `{ id }`) + 받을 기사(그 업체에 등록한 기사 중 알림이 켜진 사람)에게 알림 기록, 응답 뒤 푸시. 트랜잭션 안에서 업체 부스를 `FOR SHARE` 로 잡고 쓸 수 있는 업체인지 · 받을 기사를 다시 고름. `location`(`{ latitude, longitude }`)이 있고 위치기반서비스에 동의했으면 예상 도착 시각을 계산해 저장(실패해도 세션은 만듦). 403 `VEHICLE_REQUIRED` · 404 `MERCHANT_NOT_FOUND` · 409 `ACTIVE_SESSION_EXISTS` · 422 `NO_AVAILABLE_BOOTH`(등록 기사가 없는 업체) | ✅ | [#73](https://github.com/justgo-valet/makkigo/pull/73), [#100](https://github.com/justgo-valet/makkigo/pull/100), [#348](https://github.com/justgo-valet/makkigo/pull/348) |
| `POST /api/v1/valet-sessions/{id}/cancel` | 도착 알림 취소: 내 도착 예정 세션 → 취소(204) + 도착 알림을 받았던 기사 중 지금도 그 업체에 등록된 사람에게 취소 알림 기록, 응답 뒤 푸시. 404 `SESSION_NOT_FOUND` · 409 `NOT_CANCELLABLE`(이미 취소 · 주차 시작) | ✅ | [#74](https://github.com/justgo-valet/makkigo/pull/74) |
| `GET /api/v1/notifications?cursor=` | 내 알림 내역: 최신순 20개씩 `{ notifications: [{ id, type, title, body, valetSessionId, readAt, createdAt }], nextCursor }`. 다음 페이지는 `nextCursor` 를 `cursor` 로 넘김(없으면 `null`). 잘못된 `cursor` 는 400 `INVALID_CURSOR` | ✅ | [#105](https://github.com/justgo-valet/makkigo/pull/105) |
| `GET /api/v1/valet-sessions/current` | 현재 세션 조회: 내 세션 중 출차 완료 · 취소가 아닌 가장 최근 것 → `{ session }`(없으면 `null`). 주차된 뒤에는 `ticketNumber`(업체별 그날 일련번호, 화면에서는 6자리 `000001`). 업체 id(`merchantId`, 메인이 도착 예정일 때 업체 상세로 부스 위치 사진을 받음) · 업체 이름(부스 이름 `boothName` 은 2026-11-30 에 없앰), 도착 알림 · 지연, 입차 · 출차 요청 시각, 같은 업체 부스 출차 대기 대수(`waitingPickupCount`), 요금(`fee`: 주차 완료는 지금 기준, 출차 요청 이후는 출차 요청 시각 기준), 실제 요금 · 예상 출차 시각, 출차 요청 이후 **주차한 기사의** 현재 계좌(`bankAccount`). 그 기사가 이 업체에서 해제됐거나 탈퇴했으면 `bankAccount: null` · `bankAccountUnavailable: true`(화면은 현장 기사에게 결제 방법을 물으라는 안내). 티켓 디자인 본문은 별도 페이지가 로그인 회원의 세션을 확인해 불러옴. 형식은 `libs/valet/contracts/currentSession.ts` | ✅ | [#115](https://github.com/justgo-valet/makkigo/pull/115), [#157](https://github.com/justgo-valet/makkigo/pull/157), [#348](https://github.com/justgo-valet/makkigo/pull/348) |
| `POST /api/v1/valet-sessions/{id}/pickup-request` | 출차 요청: 내 주차 완료 세션 → 출차 요청(출차 요청 시각 · 기준 요금 저장) + 세션 부스(업체)에 등록한 기사 중 알림 켜진 사람에게 알림 기록, 응답 뒤 푸시 → 200 `{ session }`(현재 세션 조회와 같은 형식, 계좌 포함). 그 차를 주차한 기사에게 요금 기준표가 없으면 기준 요금을 비워 두고 접수. 404 `SESSION_NOT_FOUND`(남의 세션 · 끝난 세션) · 409 `NOT_PARKED`(도착 예정) · 409 `ALREADY_REQUESTED`(이미 요청 · 출차 준비 중, 동시 요청의 나머지) · 422 `NO_BOOTH`(부스 없는 세션) | ✅ | [#119](https://github.com/justgo-valet/makkigo/pull/119) |
| `POST /api/v1/valet-sessions/{id}/delay` | 지연 알림 보내기: `{ minutes }`(5분 단위, 5 ~ 60) → 내 도착 예정 세션의 지연 시간 · 시각 저장(204, 다시 보내면 덮어씀) + 도착 알림을 받았던 기사 중 지금도 그 업체에 등록된 사람에게 지연 알림 기록, 응답 뒤 푸시. 400 잘못된 `minutes` · 404 `SESSION_NOT_FOUND` · 409 `NOT_DELAYABLE`(이미 취소 · 주차 시작) | ✅ | [#121](https://github.com/justgo-valet/makkigo/pull/121) |
| `POST /api/v1/valet-sessions/{id}/scratch` | 행운 스크래치 긁기: `{ attempt }`(1부터, 한 번 더면 다음 번호) → 200 `{ scratchId, attempt, outcome: "WIN" \| "RETRY" \| "LOSE", prizeId, symbols, prize, canRetry }`. 내 출차 완료 세션 중 그 업체 · 기간에 맞는 이벤트가 있고 그날(서울) 내 첫 출차 완료 세션만. 추첨은 `packages/database` `drawLuckyScratch`(같은 `attempt` 를 다시 보내면 저장된 결과, 동시에 보내도 한 줄). 404 `SESSION_NOT_FOUND` · 409 `NOT_ELIGIBLE` · `EVENT_ENDED` · `RETRY_LIMIT` · `ATTEMPT_MISMATCH` · `DAILY_LIMIT` · `SOLD_OUT` · 400 `INVALID_REQUEST`. 티켓 내역(`/ticket` 서버 읽기)의 티켓마다 `scratch`(`NONE` · `READY` · `DONE`, 경품 · 지난 결과 · 다음 `attempt`)가 붙음 → [lucky-scratch.md](../planning/lucky-scratch.md) | ✅ | |
| `GET /api/v1/lucky-scratch/current` | 지금 진행 중인 고객 이벤트 `{ event: { id, title, endsAt, period, rulesText, prizes(남은 수량 포함) } \| null, readySessionIds }`. `rulesText` 의 `{기간}` · `{대상 업체}` · `{하루 장수}` 를 채움. `readySessionIds` 는 아직 긁지 않은 내 티켓(홈 "긁기" 표시) | ✅ | |
| `GET /api/v1/lucky-scratch/wins` | 내 당첨 내역 `{ wins: [{ scratchId, valetSessionId, prize, createdAt, phoneConfirmed, deliveryStatus }] }`(최신순) | ✅ | |
| `POST /api/v1/lucky-scratch/{scratchId}/phone-confirmation` | 당첨 연락 번호 확인 → 204(다시 보내도 204). 내 당첨이 아니면 404 `WIN_NOT_FOUND`. 번호를 바꿀 때는 `PATCH /api/v1/users/me/phone-number` 뒤 이걸 부름 | ✅ | |
| `POST /api/v1/notifications/read` | 내 안 읽은 알림을 모두 읽음으로(204). 알림 바텀시트를 열 때 부름 | ✅ | [#130](https://github.com/justgo-valet/makkigo/pull/130) |
| `GET /api/v1/guest/merchants/{id}` | **비회원(업체 QR)**: 업체 정보와 최신 티켓 `{ merchant: { id, name }, ticket }`(티켓 없으면 `null`). 닫힌 업체 · 등록 기사가 없는 업체는 404 `MERCHANT_NOT_FOUND` | 없음 | |
| `POST /api/v1/guest/merchants/{id}/session` | **비회원**: `{ plateNumber }`(공백 · 하이픈 허용) → `{ session, ticket }`. `session` 은 현재 세션 조회와 같은 형식. 찾는 범위는 그 번호의 진행 중 세션 중 **이 업체 세션**(2026-11-30, 업체 없는 세션이 없어져 부스 분기를 지움). `ticket` 은 세션의 티켓, 세션에 티켓이 없으면 이 업체 최신 티켓. 번호가 주소 · 로그에 남지 않게 POST. 400 `INVALID_PLATE_NUMBER` · 404 `MERCHANT_NOT_FOUND` · `SESSION_NOT_FOUND` | 없음 | |
| `POST /api/v1/guest/merchants/{id}/pickup-request` | **비회원 출차 요청**: `{ plateNumber, agreed: true, documentVersion }` → 회원 출차 요청과 같은 처리(기준 요금 고정 · 기사 알림 · 푸시) + `guest_consents` 에 이용약관 · 제3자 제공 동의 기록 → 200 `{ session, ticket }`. 400 `CONSENT_REQUIRED` · 404 · 409 `NOT_PARKED` · `ALREADY_REQUESTED` · 422 `NO_BOOTH` | 없음 | |
| `GET /api/v1/guest/ticket-assets/{tickets/final/…}` | **비회원 티켓 이미지**: 티켓 이미지 레이어를 같은 출처로 내려 줌(서버가 `IMAGE_BASE_URL` 에서 받아 그대로, `Cache-Control: public, max-age=31536000, immutable`). 경로는 티켓 디자인 규칙(`tickets/final/…` JPEG · PNG · WebP, `..` 금지)만, 아니면 404. 비회원 화면이 티켓을 이미지로 저장하려면 그림을 읽을 수 있어야 해서 둠(CloudFront 는 CSP · CORS 로 읽지 못함) | ✅ 누구나 | |
| (비회원 API 공통) | 로그인 없음, `Cache-Control: no-store`. **IP 당 분당 조회 120회 · 출차 요청 10회**(따로 셈, 서버 메모리 — EC2 한 대 기준) 넘으면 429 `TOO_MANY_REQUESTS`. 화면이 5초마다 다시 읽어(탭 하나 분당 12회) 같은 와이파이 · 통신사 IP 를 쓰는 손님 여럿을 고려. IP 는 Caddy 가 채우는 `X-Forwarded-For` 첫 값 | | |

상태 코드, 요청 예시, 확인 결과는 각 PR 본문에 있습니다.

## 파트너 앱 (`apps/valetagents`)

| 메서드 · 경로 | 하는 일 | 로그인 | PR |
|---|---|---|---|
| `GET /api/v1/merchants?q=` | 업체 검색(2026-11-30): 이름 · 주소에 검색어가 들어간 업체(삭제 제외, 이름 순 최대 20개) → `{ items: [{ id, name, address, addressDetail, myStatus }] }`. `myStatus` 는 내 등록 상태 `REGISTERED` · `BLOCKED`(슈퍼 어드민이 해제, 다시 등록 못 함) · `NONE`. `q` 없음 · 50자 초과는 400 `INVALID_QUERY`, 기사가 아니면 403 `VALET_AGENT_REQUIRED` | ✅ 기사 | [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `GET /api/v1/staff/me/merchants` | 내 업체 목록 → `{ items: [{ id, name, address, addressDetail }] }`. 해제된 등록 · 삭제된 업체는 빠짐, 업체 이름 순 | ✅ | [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `PATCH /api/v1/staff/me/phone-number` | 기사 휴대폰 번호 등록 · 변경 `{ phoneNumber }`(010 11자리, 공백 · - 허용). 인증하지 않음. 행운 스크래치 당첨 연락용. 설정 "휴대폰 번호" 와 발렛 티켓의 당첨 안내 · 내 당첨 내역에서 씀. 400 `INVALID_REQUEST` |
| `POST /api/v1/staff/me/merchants` | 업체 등록: `{ merchantIds, location: { latitude, longitude, accuracy }, name?, workStartTime?, workEndTime?, bankAccount?, feePolicy? }` → 204. **위치 확인(2026-12-09)**: 기사 위치기반서비스 동의가 없으면 403 `LOCATION_CONSENT_REQUIRED`(위치를 쓰지 않음). 있으면 위치 이용 기록(`MERCHANT_REGISTRATION`)을 남기고, 고른 업체 **모두**가 `거리 − min(오차, 50m) ≤ 50m` 여야 함. 아니면 403 `TOO_FAR`(메시지에 가장 먼 업체까지 거리), 업체 좌표가 없으면 409 `MERCHANT_LOCATION_MISSING`. 좌표는 저장하지 않음. `merchantIds` 는 겹치지 않는 1~10개(2026-12-02, 온보딩에서 여러 곳을 한 번에). 예전 화면을 위해 `{ merchantId }` 하나도 받음. **승인 없이 바로 등록**(그 업체 부스가 없으면 만듦). 한 곳이라도 못 하면 아무 곳도 등록하지 않음. 기사 행을 잠그고 처리. 이름 · 근무 시간(HH:mm, 둘 다 같이) · 계좌 · 발렛 요금(2026-12-09, 규칙은 아래 `fee-policies`)은 아직 없을 때만 필수이고, 주면 이름 · 근무 시간은 바꾸고 계좌 · 요금은 새 행으로 쌓음. 400 `INVALID_REQUEST` · `NAME_REQUIRED` · `WORK_TIME_REQUIRED` · `BANK_ACCOUNT_REQUIRED` · `FEE_POLICY_REQUIRED` · 403 `VALET_AGENT_REQUIRED` · `MERCHANT_BLOCKED`(슈퍼 어드민이 해제한 업체) · 404 `MERCHANT_NOT_FOUND` · 409 `ALREADY_REGISTERED` | ✅ | [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `DELETE /api/v1/staff/me/merchants/{merchantId}` | 업체 해제 → 204(등록 행 삭제). 업체 부스를 `FOR UPDATE` 로 잡고 확인. 409 `PARKED_SESSION_ACTIVE`(내가 주차한 차가 그 업체에서 진행 중) · `LAST_AGENT_WITH_ACTIVE_SESSION`(내가 마지막 기사고 진행 중 세션이 있음, 도착 예정 포함) · 404 `MERCHANT_NOT_REGISTERED` · 400 `INVALID_REQUEST`. 마지막 업체를 해제하면 화면이 온보딩으로 감 | ✅ | [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `PUT /api/v1/staff/me/work-time` | 근무 시간 `{ workStartTime, workEndTime }`(HH:mm, 서로 달라야 함) → 204. `staff` 에 저장하고 `notifications_updated_at` 을 지금으로. 400 `INVALID_WORK_TIME` | ✅ | [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `PUT /api/v1/staff/me/notification-setting` | 내 알림 켜기 · 끄기 `{ enabled }` → 204. `staff.notifications_enabled`(도착 · 출차 요청 알림을 받을지, 기사마다 하나). 알림 내역 `staff/me/notifications` 와 다른 경로. 400 `INVALID_REQUEST` | ✅ | [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `POST /api/v1/staff/me/bank-accounts` | 입금 계좌 `{ bankName, accountNumber, accountHolder }`(은행 1~20자 · 숫자와 하이픈 30자 이하 · 예금주 1~30자, 앞뒤 공백 제거) → 204. 덮어쓰지 않고 새 행. 내가 주차한 차의 고객에게 보이는 계좌. 400 `INVALID_REQUEST` | ✅ | [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `POST /api/v1/staff/me/fee-policies` | 발렛 요금(2026-12-09) `{ baseMinutes, baseFee, extraUnitMinutes, extraUnitFee }`(기본 1~24시간 60분 단위, 추가 1~180분, 금액 0~1,000,000원) → 204. 기사마다 하나로 등록한 모든 업체에 같이 씀. 덮어쓰지 않고 새 행(이미 출차 요청한 차의 기준 요금은 그대로). 내가 주차한 차의 기준 요금을 이 요금으로 계산. 400 `INVALID_REQUEST` | ✅ | |
| `POST /api/v1/staff/me/consents/location` | 기사 위치기반서비스 동의(2026-12-09): `PARTNER_LOCATION_BASED_SERVICE` 를 지금 약관 버전으로 기록(이미 있으면 그대로) → 204. 업체 등록 전 위치 확인 시트에서 부름 | ✅ | |
| `POST /api/v1/staff/me/consents` | 기사 약관 동의: 동의를 기록하고, 역할이 비어 있으면 **같은 트랜잭션에서 `VALET_AGENT` 로 정함** → 업체 검색 온보딩으로. 역할 선택 API(`POST · DELETE /api/v1/onboarding`)는 업체 관리자가 파트너 앱에서 빠지며 없앰 (decisions 2026-11-19) | ✅ | |
| `GET /api/v1/onboarding/status` | 온보딩 상태: `role`, `state`(`ROLE_REQUIRED` · `MERCHANT_REQUIRED` · `COMPLETE`), `nextPath`(`/onboarding` · `/`), `name`. 해제되지 않은 업체 등록(삭제된 업체 제외)이 하나라도 있으면 `COMPLETE`, 없으면 `MERCHANT_REQUIRED`(2026-11-30, 승인 대기 상태와 등록 요청 목록은 없앰) | ✅ | [#79](https://github.com/justgo-valet/makkigo/pull/79), [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `GET /api/v1/staff/me/notifications?cursor=` | 내가 받은 알림(도착 · 지연 · 취소 · 출차 요청 등) 최신순 20개씩 → `{ notifications: [{ id, type, title, body, createdAt }], nextCursor }`. 알림이 꺼져 있을 때는 알림이 만들어지지 않으므로 받은 것만 보임. 400 `INVALID_CURSOR` · 401 | ✅ 기사 | |
| `GET /api/v1/valet-sessions` | 내 차량 목록: 내 **모든 업체**의 진행 중 세션을 들어온 순으로 `{ items: [{ id, status, plateNumber, ticketNumber, merchantName, carImageUrl, expectedArrivalAt, arrivalDelayMinutes, parkedAt, pickupRequestedAt, fee }], completedCount, notificationsEnabled }`. 도착 예정은 내 업체로 온 차, 주차 완료 · 출차 요청 · 출차 준비 중은 내 업체 부스의 차. `merchantName` 은 칸마다 보이는 업체 이름(티켓 번호가 업체마다 겹침). `completedCount` 는 오늘(서울 시간 0시 이후) 출차 완료된 차 중 **내가 그 업체에 등록한 뒤 만든 세션** 대수. `notificationsEnabled` 는 `staff.notifications_enabled`(홈 종 아이콘). 출차 완료 목록은 집계 화면(`/history`)이 서버에서 직접 읽음(같은 등록 뒤 기준). `fee` 는 출차 요청 때 고정된 기준 요금(없으면 `null`), `carImageUrl` 은 차량 모델 이미지 또는 기본 이미지. 페이지 없음 — 화면이 5초마다 다시 부름 | ✅ | [#149](https://github.com/justgo-valet/makkigo/pull/149), [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `POST /api/v1/valet-sessions` | 차량 추가(알림 없이 온 차): `{ plateNumber, merchantId? }`(공백 · 하이픈 허용, `12가3456` 형태로 저장) → 주차 완료 세션 생성(201 `{ id }`). 내 업체가 1곳이면 `merchantId` 를 빼도 그 업체, 2곳 이상이면 필수(400 `MERCHANT_REQUIRED`). 세션 업체 · 부스(그 업체 부스) · 최신 티켓 · 티켓 일련번호를 정함. 차량 번호 잠금과 업체 부스 `FOR SHARE` 뒤 등록을 다시 확인. 그 번호로 가입한 회원이 있으면(탈퇴 보관 중 제외) 연결하고 응답 뒤 주차 완료 알림. 403 `MERCHANT_NOT_REGISTERED` · 409 `ACTIVE_SESSION_EXISTS` · 400 `INVALID_REQUEST` | ✅ | [#153](https://github.com/justgo-valet/makkigo/pull/153), [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `POST /api/v1/valet-sessions/{sessionId}/park` | 주차 처리: 내 업체로 온 도착 예정 차 → 주차 완료(204). 부스 = 그 업체 부스, 주차 시각 · 처리한 기사, **업체의 최신 티켓**, **티켓 일련번호**, 회원 차면(탈퇴 보관 중 제외) 응답 뒤 고객에게 주차 완료 알림. 업체 부스 `FOR SHARE` 뒤 등록을 다시 확인. 404 `SESSION_NOT_FOUND`(내 업체 세션이 아님) · 409 `NOT_PARKABLE`(이미 주차 처리 · 취소) · 400 `INVALID_REQUEST` | ✅ | [#152](https://github.com/justgo-valet/makkigo/pull/152), [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `POST /api/v1/valet-sessions/{sessionId}/complete` | 출차 완료: 내 업체 부스의 주차 완료 · 출차 요청 · 출차 준비 중 차 → 출차 완료(204), 완료 시각 · 처리한 기사(주차 완료 차는 완료 시각까지의 기준 요금도 저장), 회원 차면 응답 뒤 출차 완료 알림. 404 `SESSION_NOT_FOUND` · 409 `NOT_COMPLETABLE` · 400 `INVALID_REQUEST` | ✅ | [#157](https://github.com/justgo-valet/makkigo/pull/157), [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `PUT /api/v1/valet-sessions/{sessionId}/fee` | 출차 완료 금액(실제 요금) 수정: `{ fee }`(0~10,000,000원) → 204. 내 업체의 출차 완료 세션 중 **내가 그 업체에 등록한 뒤 만든 세션만**, 아니면 404 `SESSION_NOT_FOUND`. 400 `INVALID_REQUEST` | ✅ | [#241](https://github.com/justgo-valet/makkigo/pull/241), [#347](https://github.com/justgo-valet/makkigo/pull/347) |
| `POST /api/v1/valet-sessions/{sessionId}/scratch` | 기사 행운 스크래치 긁기(2026-12-06): `{ attempt }`(1~20) → 200 `{ scratchId, attempt, outcome, prizeId, symbols, prize: { id, name, imageUrl, valueWon } \| null, canRetry }`. **그 세션을 주차한 기사**(`parked_by_id`)만, 주차 완료 뒤(취소 아님 · 티켓 발급됨) · 고객이 비회원이어도 됨. 이벤트는 `parked_at` 에 진행 중인 기사 이벤트(`audience = AGENT`) 중 업체가 대상인 것. 결과 · 수량 · 하루 장수 · 멱등은 공용 `drawLuckyScratch`(같은 attempt 를 다시 보내면 기록된 결과 그대로). 404 `SESSION_NOT_FOUND`(없거나 내가 주차하지 않음 · 주차 전) · 409 `NOT_ELIGIBLE`(취소 · 티켓 없음 · 기사 이벤트 대상 아님) · `EVENT_ENDED` · `ATTEMPT_MISMATCH`(열리지 않은 시도) · `DAILY_LIMIT`(하루 장수) · `SOLD_OUT` · 400 `INVALID_REQUEST` → [lucky-scratch.md](../planning/lucky-scratch.md#발렛-기사-이벤트) | ✅ 기사 | |
| `GET /api/v1/lucky-scratch/current` | 진행 중인 기사 이벤트 → `{ event: null \| { id, title, startsAt, endsAt, rules, merchantNames, prizes: [{ id, name, imageUrl, valueWon, totalQuantity, remainingQuantity, probabilityPpm }], retryProbabilityPpm, maxRetries, dailyLimit, todayUsed } }`. `rules` 는 유의사항 줄 목록(`{기간}` · `{대상 업체}` · `{하루 장수}` 를 이벤트 값으로 바꿈), `merchantNames` 는 고른 업체 이름(모든 업체면 `null`), `todayUsed` 는 오늘(한국 시간) 내가 새로 긁은 티켓 수, 상품 사진은 `IMAGE_BASE_URL` + `image_key` | ✅ 기사 | |
| `GET /api/v1/lucky-scratch/tickets` | "발렛 티켓" 목록: 최근 14일 동안 **내가 주차를 완료한** 티켓 있는 세션(취소 제외, 주차 시각 최신순 최대 100장) → `{ items: [{ sessionId, status, plateNumber, merchantName, ticketNumber, parkedAt, design, scratch }], events: [{ id, title, endsAt, prizes: [{ id, name, imageUrl, valueWon }] }] }`. `design` 은 그 세션에 고정된 티켓 디자인(앞면). `scratch` 는 기사 이벤트 대상이 아니면 `null`, 대상이면 `{ eventId, status: READY \| DONE \| CLOSED \| LIMIT, results: [{ attempt, outcome, prizeId, symbols }], canScratch, nextAttempt, closedReason: ENDED \| SOLD_OUT \| null }`(LIMIT = 오늘 하루 장수를 다 씀, 저장하지 않고 조회 때 계산) | ✅ 기사 | |
| `GET /api/v1/lucky-scratch/wins` | 내 기사 이벤트 당첨 최신순 50개 → `{ phone, items: [{ scratchId, eventTitle, prize, createdAt, deliveryStatus, session: { id, status, plateNumber, merchantName, ticketNumber } }] }`. `phone` 은 연락받을 `staff.phone`(비어 있으면 `null` — 파트너 앱에는 번호를 바꾸는 API 가 없어 화면은 안내만 함). 지급은 세션이 출차 완료된 뒤 운영팀이 | ✅ 기사 | |
| `POST /api/v1/staff/push-devices` | 파트너 앱 푸시 기기 등록: `{ token, platform: "IOS" \| "ANDROID" }`. 같은 토큰이 있으면 지금 기사로 옮김(고객 기기였어도) → 204. 400 `INVALID_REQUEST` | ✅ | [#171](https://github.com/justgo-valet/makkigo/pull/171) |
| `DELETE /api/v1/staff/push-devices` | 파트너 앱 푸시 기기 삭제: `{ token }` (내 기기만, 204). 로그아웃 때 부름 | ✅ | [#171](https://github.com/justgo-valet/makkigo/pull/171) |
| `PATCH /api/v1/staff/me` | 내 이름 바꾸기 `{ name }`(앞뒤 공백 제거 후 1~20자, 모르는 키 거부) → 204. 업체 관리자 포털 · 슈퍼 어드민의 등록 기사 목록에 보이는 `staff.name`. 400 `INVALID_REQUEST` · 401 | ✅ | |
| `DELETE /api/v1/staff/me` | 기사 탈퇴 → 204 (인증 쿠키 삭제). 소셜 연결 · 로그인 코드 · 푸시 기기 · 기사 알림 · **업체 등록 · 입금 계좌** 삭제, 리프레시 토큰 모두 폐기. 기사 행을 잠그고 내 업체 부스를 `FOR UPDATE`(id 순)로 잡은 뒤, 내가 주차한 차가 진행 중이거나(슈퍼 어드민이 해제한 업체의 차는 빼고) 내가 마지막 기사인 업체에 진행 중 세션이 있으면 409 `ACTIVE_VALET_SESSION` (아무것도 바뀌지 않음) → [policies.md](../planning/policies.md#기사-탈퇴) | ✅ | |

부스 API(`/api/v1/booths/**` — 부스 검색 · 생성 · 등록 요청 · 기사 관리 · 업체 계약 · 부스 정보 · 요금 · 계좌, `booth-image-uploads/presign`)와 `/api/v1/booths/{boothId}/valet-sessions/**` 는 2026-11-30 에 없앴습니다([#347](https://github.com/justgo-valet/makkigo/pull/347)). 세션 API 는 위 `/api/v1/valet-sessions/**` 로 옮겼습니다. GET 이 아닌 `/api/v1` 요청은 auth(로그아웃 · 재발급 · OAuth · 앱 세션)를 빼고 모두 같은 출처만 받습니다(403 `INVALID_ORIGIN`).

업체 관리자용 API(`merchant-booths`, `merchants*`, `merchant-registration-sessions*`, `merchant-image-uploads/presign`, `tickets`, `ticket-image-uploads/*`)는 2026-11-19 에 파트너 앱에서 없앴습니다. 업체 관리자는 티켓 웹, 업체 등록은 슈퍼 어드민이 맡습니다.

## 업체 관리자 포털 (`apps/tickets`)

아이디 · 비밀번호 로그인 → [auth.md](auth.md#아이디--비밀번호-로그인-업체-관리자--슈퍼-어드민). 로그인한 업체 관리자에 **연결된 업체(삭제 제외)** 로만 범위를 정합니다. 비밀번호 변경이 필요한 계정은 아래 API 에서 403 `PASSWORD_CHANGE_REQUIRED`, 업체가 연결되지 않은 계정은 403 `MERCHANT_REQUIRED`. 바꾸는 요청은 모두 같은 출처만 받음(403 `INVALID_ORIGIN`).

| 메서드 · 경로 | 하는 일 |
|---|---|
| `POST /api/v1/auth/login` | `{ loginId, password }` → 204 + 쿠키. 401 틀림 · 429 잠김 · 403 비활성 |
| `GET · POST /api/v1/auth/refresh` | 토큰 재발급. GET 은 `?next=` 로 페이지 이동(같은 앱 경로만) |
| `POST /api/v1/auth/logout` | 이 기기 리프레시 토큰 폐기 + 쿠키 삭제 |
| `POST /api/v1/account/password` | `{ currentPassword, newPassword }` → 204 + 새 쿠키(다른 기기 로그아웃). 현재 비밀번호가 틀리면 **400**(401 이면 공통 클라이언트가 로그인 만료로 처리함). 실패 횟수는 로그인과 같이 셈 |
| `GET /api/v1/valet-sessions` | 내 업체의 발렛 현황(파트너 앱에 있던 업체용 차량 현황을 옮김). 진행 중 · 오늘 출차 완료 모두 `ticketNumber`(그날 티켓 일련번호) 포함 |
| `GET · POST /api/v1/tickets` | 티켓 목록 · 생성 · 새 버전. 이미지 경로는 **같은 업체**의 확정된 업로드만(올린 관리자는 따지지 않음) |
| `POST /api/v1/ticket-image-uploads/presign` · `complete` | 티켓 이미지 업로드(`tickets/staging/` → `tickets/final/`). 다른 업체면 404 |
| `POST /api/v1/merchant/booth-photos/presign` → `POST /api/v1/merchant/booth-photos` | 내 업체 부스 위치 사진(2026-11-30): `booths/staging/merchants/{merchantId}/` 에 직접 POST 뒤 완료 요청 `{ key }` 가 크기 · 형식 · 파일 signature 를 보고 `booths/final/merchants/{merchantId}/` 로 복사 · 행 추가. 최대 5장(409 `TOO_MANY_PHOTOS`) · 장당 5MiB · JPEG · PNG · WebP. 다른 업체의 staging 키는 422 `INVALID_UPLOAD` |
| `PUT /api/v1/merchant/booth-photos` · `DELETE …/booth-photos/{photoId}` | 부스 위치 사진 순서 `{ photoIds }`(다른 업체 사진이 섞이면 409 `PHOTOS_CHANGED`) · 삭제(S3 파일도, 다른 업체 사진은 404 `PHOTO_NOT_FOUND`) |
| `DELETE /api/v1/merchant/agents/{staffId}` | 내 업체 등록 기사 해제(2026-12-01). 슈퍼 어드민 해제와 같은 규칙: 늘 해제(`blocked_at` 기록, 그 업체에 다시 등록 못 함)하고 막는 조건은 `200 { warning }` 으로만 알림. 내 업체에 등록된 기사가 아니면 404 `AGENT_NOT_FOUND`. 화면의 해제 버튼은 `SHOW_AGENT_REMOVAL` 플래그로 숨김 |
| `POST /api/v1/merchant-account-requests` | **로그인 없이** 업체 관리자 계정 요청 `{ merchantId, merchantName, merchantAddress, requesterName, requesterPhone, privacyConsent: true }` → 201. `merchantId` 가 있으면 그 업체(삭제 제외, 없으면 404), `null` 이면 새 업체 이름 · 주소 필수. 연락처는 숫자만 저장. 같은 연락처로 같은 업체에 대기 중인 요청이 있으면 409 `ALREADY_REQUESTED`. IP 당 15분에 20번(429) |

업체 정보 화면에 등록 기사(이름 · 등록일, 읽기 전용, 해제된 기사는 빠짐) · 부스 위치 사진 칸이 있습니다(2026-11-30, 부스 연결 목록 대신. 요금표는 2026-12-09 에 파트너 앱으로 옮김). 쓸 수 있는 업체인지는 `usableMerchantWhere` 로 셈.

화면 `/find-merchant`(로그인 없이 업체 이름 · 주소 검색, 2자 이상, 20개까지, IP 당 15분에 20번) · `/find-merchant/request?merchant=<id>`(계정 요청, 업체가 없으면 업체 등록 요청). 로그인 화면에 "내 업체 찾기" 링크.

## 슈퍼 어드민 (`apps/admin`)

모두 슈퍼 어드민 로그인 필요, 바꾸는 요청은 같은 출처만. 목록은 20개씩.

| 메서드 · 경로 | 하는 일 |
|---|---|
| `POST /api/v1/auth/login` · `GET · POST /api/v1/auth/refresh` · `POST /api/v1/auth/logout` | 업체 관리자 포털과 같은 규칙 |
| `GET /api/v1/kakao-places?query=` | 카카오 로컬 키워드 검색(서버에서 `KAKAO_REST_API_KEY` 로 호출) → 이름 · 주소 · 우편번호 · 좌표 · 전화 · 장소 ID |
| `GET · POST /api/v1/merchants` | 업체 검색(선택 목록용) · 추가. 같은 카카오 장소 ID 는 409 |
| `PUT · DELETE /api/v1/merchants/{id}` | 업체 수정 · 삭제 표시(장소 ID 도 비워 다시 등록 가능) |
| `POST /api/v1/merchant-account-requests/{id}/reject` | 대기 중인 계정 요청 거절. 대기가 아니면 404 `REQUEST_NOT_PENDING` |
| `POST /api/v1/merchants/{id}/photos/presign` → `POST /api/v1/merchants/{id}/photos` | 사진 업로드: `merchants/staging/` 에 직접 POST 뒤 완료 요청이 크기 · 형식 · 파일 signature 를 보고 `merchants/final/{id}/` 로 복사, 행 추가, staging 삭제. **업체당 5장**(업체 행 잠금으로 동시 요청도 막음) |
| `PUT /api/v1/merchants/{id}/photos` · `DELETE …/photos/{photoId}` | 사진 순서 바꾸기 · 삭제(S3 파일도) |
| `POST /api/v1/merchant-admins` | 업체 관리자 계정 만들기 `{ loginId, name, merchantId?, accountRequestId? }` → 임시 비밀번호를 **한 번만** 보여 줌. 같은 아이디는 409. `accountRequestId` 를 주면 같은 트랜잭션에서 그 계정 요청을 발급 완료로 바꾸고 계정을 이어 둠. 요청이 이미 처리됐으면 409 `REQUEST_NOT_PENDING`(계정도 만들지 않음) |
| `PATCH /api/v1/merchant-admins/{id}` | 업체 연결 · 해제 `{ merchantId \| null }` |
| `POST /api/v1/merchant-admins/{id}/password-reset` · `disable` | 임시 비밀번호 재설정(변경 필수 + 모든 기기 로그아웃) · 사용 중지 |
| `DELETE /api/v1/merchants/{id}/agents/{staffId}` | 등록 기사 해제(2026-11-30) → 200 `{ ok, warning }`. 업체 부스를 `FOR UPDATE` 로 잡고, 행을 지우지 않고 `blocked_at` 을 찍음(그 업체에 다시 등록 못 함, 목록에서 숨김). **늘 해제됨** — 막는 조건(`PARKED_SESSION_ACTIVE` · `LAST_AGENT_WITH_ACTIVE_SESSION`)에 걸리면 `warning` 으로만 알림, 아니면 `null`. 이미 해제됨 · 그 업체 기사가 아님 404 `AGENT_NOT_FOUND`. 부스 연결 API(`/api/v1/booths/{boothId}/merchants/{merchantId}`)는 없앰 |
| `POST /api/v1/merchants/{id}/booth-photos/presign` → `POST /api/v1/merchants/{id}/booth-photos` · `PUT` · `DELETE …/booth-photos/{photoId}` | 업체 부스 위치 사진 추가 · 순서 · 삭제. 경로 · 규칙은 업체 관리자 포털과 같음(DB 처리는 `packages/database` 공유 함수) |
| `GET /api/v1/regions?query=` | 업체 수집 지역 찾기: 카카오 주소 검색의 법정동코드 앞 5자리 → `{ region: { code, name } }`. 시군구가 아니면 404 `REGION_NOT_FOUND` |
| `GET /api/v1/industry-categories?parent=` | 상가정보 업종 분류. `parent` 없으면 대분류, 있으면(2자리) 그 중분류. 서비스키가 없으면 503 `PUBLIC_DATA_KEY_MISSING` |
| `POST /api/v1/merchant-import-targets` | 수집 대상 추가 `{ signguCode, signguName, industries: [{ code, name }] }`(중분류 1~50개) |
| `DELETE /api/v1/merchant-import-targets/{id}` | 수집 대상 삭제. 가져온 업체는 남음 |
| `POST /api/v1/car-praises` · `PATCH · DELETE /api/v1/car-praises/{id}` | 차종 칭찬 문구 추가 · 수정 · 삭제 `{ message, brandId, modelId }`(문구 1~60자, 둘 다 `null` 이면 모든 차 공통, `modelId` 는 그 브랜드의 모델이어야 함). 대상이 없거나 어긋나면 400 `TARGET_NOT_FOUND`, 문구가 없으면 404 `CAR_PRAISE_NOT_FOUND` (2026-12-02) |
| `POST /api/v1/merchant-import-targets/{id}/run` | 그 대상 하나를 바로 수집하고 `{ result }`(실패도 200 + `ok: false`, 대상에 저장). 서비스키가 없으면 503. 화면의 "전체 수집" 은 이 API 를 대상마다 차례로 부름(따로 API 없음). 규칙(추가 · 건너뜀 · 삭제 · 되살림 · 대량 삭제 멈춤) → [runbook.md](../operations/runbook.md#업체-수집) |
| `POST /api/v1/lucky-events` · `PATCH · DELETE /api/v1/lucky-events/{id}` | 행운 스크래치 이벤트 만들기 · 고치기 · 지우기 `{ audience: "CUSTOMER" \| "AGENT", title, startsAt, endsAt, merchantScope, merchantIds, retryProbabilityPpm, maxRetries, dailyLimitPerPerson, rulesText }`. 같은 `audience` 에 기간이 겹치면 409 `EVENT_OVERLAP`(동시 저장은 advisory lock 으로 하나씩, 고객 · 기사 이벤트는 겹쳐도 됨), `audience` 를 바꾸거나 시작한 뒤 시작 시각 · 대상 업체 · 한 번 더 설정 · 하루 장수를 바꾸면 409 `EVENT_LOCKED_FIELD`, 상품 확률 합 + 한 번 더 확률 > 100% 면 409 `PROBABILITY_OVER`, 끝난 이벤트 409 `EVENT_ENDED`, 지우기는 시작 전만(아니면 409 `EVENT_STARTED`) → [lucky-scratch.md](../planning/lucky-scratch.md) |
| `POST /api/v1/lucky-events/{id}/prizes` · `PATCH · DELETE /api/v1/lucky-events/{id}/prizes/{prizeId}` · `POST /api/v1/lucky-events/prize-images/presign` | 상품 `{ name, valueWon, totalQuantity, dailyQuantity, probabilityPpm, displayOrder, imageStagingKey }`. 사진은 presign 으로 `merchants/staging/` 에 올린 뒤 그 키를 보내면 검사 · 복사해 `merchants/final/lucky/{id}/` 에 둠(새 사진이 없으면 `null`). 시작한 뒤에는 상품을 더하거나 지울 수 없고(409 `PRIZES_LOCKED`) 확률은 그대로, 수량은 늘리기만(409 `QUANTITY_DECREASE`) |
| `PATCH /api/v1/lucky-events/{id}/winners/{scratchId}` | 당첨 지급 처리 `{ status: "PENDING" \| "SENT" \| "UNREACHABLE" \| "CANCELLED", memo }`. 처리 어드민 · 시각을 함께 기록. 그 발렛이 출차 완료(`COMPLETED`) 전이면 `SENT` 는 409 `SESSION_NOT_COMPLETED`. 화면 `/lucky-events/{id}/winners`(현황 · 상품별 남은 수량 · 당첨자 목록, 지급 상태로 거르기) |

화면: 대시보드(업체 · 업체 관리자 · 등록 기사 · 기사가 있는 업체 · 고객 수, 오늘 · 진행 중 세션, 계정 요청 대기, 최근 세션), 업체(출처 수동/공공데이터 · 업종 · 등록 기사 수, "기사가 있는 업체만" `?linked=1`. 상세에 등록 기사 · 해제, 부스 위치 사진 — 2026-11-30, 요금표는 2026-12-09 에 뺌), 업체 수집, 업체 관리자, 계정 요청(대기/전체, 계정 발급 · 거절. 처리한 요청은 목록을 열 때 30일 지난 것을 지움), 발렛 세션(부스 열 없음), 차종 칭찬 문구(대상 차 필터, 2026-12-02). 부스 화면 · 사이드바 "부스"는 2026-11-30 에 없앰.

## 기반 PR

| PR | 내용 |
|---|---|
| [#9](https://github.com/justgo-valet/makkigo/pull/9) | 발렛 도메인 Prisma 모델 + 마이그레이션 (기사 · 부스 · 업체 · 티켓 · 세션 · 알림) |
| [#10](https://github.com/justgo-valet/makkigo/pull/10) | `database` 패키지 Prisma 클라이언트 export, Postgres adapter |

고객 인증 · 온보딩 API 와 기반 PR 은 모두 dev 에 머지됐습니다 (2026-10-04). #11 · #12 는 쌓인 상태에서 앞 브랜치로 머지되어, 같은 내용을 [#23](https://github.com/justgo-valet/makkigo/pull/23) · [#24](https://github.com/justgo-valet/makkigo/pull/24) 로 dev 에 다시 머지했습니다. 남은 것: #9 정리.

