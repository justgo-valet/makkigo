# 모바일 앱 (Flutter)

웹(Next.js)을 Flutter 웹뷰로 감싼 앱입니다. 소셜 로그인은 **고객 앱**은 앱이 카카오 · 구글 · 애플 SDK 로 로그인하고 받은 토큰을 서버가 확인하며(decisions 2026-10-19), **파트너 앱**은 앱이 로그인 페이지를 시스템 브라우저 창으로 열고 Next.js 서버가 OAuth 로 처리합니다. 푸시는 Flutter 네이티브가 맡습니다. → [auth.md](auth.md)

## 앱

저장소: **[makkigo-mobile](https://github.com/justgo-valet/makkigo-mobile)** (Flutter pub workspace)

| 앱 | 폴더 | 앱 ID (iOS 번들 ID = Android 패키지명) | 이름 | 담당 |
|---|---|---|---|---|
| 고객 앱 | `apps/users` | `com.makkigo.user` | 마끼고 | 태균 |
| 기사 · 업체 관리자 앱 | `apps/valetagents` | `com.makkigo.valetagent` | 마끼고 파트너 | 지상님 |

두 앱이 같은 로그인 창 열기 · 웹뷰 브리지 · 푸시 토큰 코드를 쓰므로 `packages/` 에 공통으로 둡니다.

앱 ID 는 스토어에 올린 뒤 바꿀 수 없습니다. 로그인 후 앱으로 돌아오는 주소도 이 ID 를 씁니다 (`com.makkigo.user://auth` · `com.makkigo.valetagent://auth`).

웹과 **다른 저장소**에 둡니다. 스토어 버전 · 빌드 · CI 가 서버(release-please 서버 버전 하나)와 섞이지 않게 하기 위해서입니다. 대신 웹 ↔ 앱 사이 규칙(브리지 메시지, 로그인 전달)은 이 문서에 적고, 바꿀 때는 두 저장소 PR 을 서로 링크합니다.

## 웹뷰 규칙

| 항목 | 규칙 |
|---|---|
| 여는 주소 | 빌드 때 `--dart-define=WEB_BASE_URL=...` (기본값 `http://localhost:3000`) |
| 같은 호스트 · 포트 | 웹뷰 안에서 이동 |
| 허용한 다른 출처 | 웹뷰 안에서 이동. 파트너 앱만 업체 관리자 포털(`--dart-define=MERCHANT_PORTAL_URL=...`, 기본값 `https://tickets.makkigo.com`). 브리지 · 푸시 메시지는 여전히 `WEB_BASE_URL` 출처에서만 받음(포털에는 `makkigo:back` 도 보내지 않음). Android 뒤로 가기는 포털 `/` · `/login` 도 홈으로 봄 — 세션에 따라 둘이 서로 리다이렉트해 웹 뒤로 가기가 돌기만 하기 때문. 포털의 QR 저장 · 인쇄는 웹뷰에서 안 되므로 앱 안에서는 컴퓨터 브라우저로 안내 |
| 다른 호스트, `tel:` 등 | 외부 브라우저 · 앱으로 열기 |
| 뒤로 가기 (Android) | 먼저 웹에 `makkigo:back` 을 보내 웹이 막으면 끝 → [브리지](#웹--앱-브리지). 아니면 홈(쿼리 · 해시 없는 `/`)은 웹 기록이 있어도 **"앱을 종료하시겠습니까?"** 시트, 그 밖의 화면은 웹 기록이 있으면 웹 뒤로 · 없으면 같은 시트. "종료하기"를 눌러야 종료 (mobile #38). 종료를 묻기 직전에 웹에 `makkigo:exit-confirm` 을 보내 웹이 막으면 웹의 디자인 시스템 시트가 묻고 "종료하기"에서 `exitApp` 을 보냄 — 앱 시트는 Android 시스템 글꼴을 못 써서 웹 화면과 글꼴이 다름. 막지 않는 웹(파트너 앱)은 앱 시트 (mobile #70) |
| 기록 덮어쓰기 | Android 앱은 페이지가 시작한 이동(링크 · `location.assign` · `location.replace`)을 막고 `loadUrl` 로 다시 열어서(webview_flutter) **`location.replace` 도 기록이 쌓임**. 기록을 덮어써야 하면 Next `router.replace`(소프트 이동)를 씀 |
| 화면 방향 | 세로 고정 |
| 안전영역 | 고객 · 파트너 앱 같음. 웹뷰가 상태바 · 홈 인디케이터 뒤까지 채움(edge-to-edge). 상태바 · 내비게이션 바는 투명하고 반투명 막(scrim · 글라스)도 없어 웹 화면 색이 그대로 비침. 위아래 여백은 웹이 CSS 변수 `--safe-area-inset-top/bottom/left/right` 로 둠 — `env(safe-area-inset-*)` 를 직접 쓰지 않음(Android 웹뷰는 기기마다 0 이거나 앱 여백과 겹침) → [브리지](#웹--앱-브리지) |
| 키보드 | 입력창이 있는 바텀 시트는 키보드 위로 올라옴. **고객 앱은 iOS · Android 모두 웹뷰를 줄이지 않고**(Android 는 셸 `keepAndroidWebViewSizeOnKeyboard`, [mobile #41](https://github.com/justgo-valet/makkigo-mobile/pull/41)), 웹이 `visualViewport` 로 가려진 높이를 재서(`useKeyboardInset`) 공통 `Sheet` 와 온보딩 아래 버튼만 올림 — 메인 레이아웃은 움직이지 않음. **파트너 앱 Android 는 아직 웹뷰를 키보드만큼 줄임**(viewport `interactiveWidget: resizes-content` 로 레이아웃이 줄어듦). iOS 까지 줄이면 웹이 키보드 높이를 두 번 빼 시트가 두 배로 올라감. 키보드로 올라간 시트는 상태바 아래까지만 커짐. **입력창 글자는 16px 이상**(`text-base`) — 더 작으면 iOS 가 포커스 때 화면을 확대함 |
| 지원 기기 | iOS 는 **iPhone 만** (iPad 스크린샷 · 심사 부담 없음) |
| HTTP | 운영은 HTTPS 만. 개발용 HTTP 는 Android 디버그 빌드와 iOS 로컬 네트워크만 허용 |

## 웹 ↔ 앱 브리지

웹뷰에 `MakkigoApp` JavaScript 채널이 있습니다. 웹은 `window.MakkigoApp` 이 있으면 앱 안이라고 판단합니다.

| 방향 | 메시지 | 앱이 하는 일 |
|---|---|---|
| 웹 → 앱 | `{"type":"nativeLogin","provider":"kakao"\|"google"\|"apple"}` | 각 사 SDK 로 로그인하고 `window` 에 `makkigo:native-login` 이벤트로 돌려줌 (`detail: { provider, status: "success"\|"cancelled"\|"failed", accessToken?, idToken?, authorizationCode? }`). 카카오는 카카오톡이 있으면 카카오톡, 없으면 카카오계정 · 구글은 계정 선택 · 애플은 iOS 시트. 웹은 받은 값을 `POST /api/v1/auth/oauth/{provider}/native` 로 보냄. 시간 제한 없음(다른 앱에 다녀옴) → [auth.md](auth.md#흐름) |
| 웹 → 앱 | `{"type":"openAuthSession","url":"…","returnUrl":"…"}` (둘 다 절대 주소. **파트너 앱이 지금 쓰는 로그인 방식**, 고객 웹은 예전 방식이라 지금 안 씀) | ① `url` 이 웹뷰와 같은 출처인지 확인 ② `url` 을 시스템 브라우저 창으로 열고 `com.makkigo.user://` (파트너 앱 `com.makkigo.valetagent://`) 복귀를 기다림 ③ 복귀 주소의 쿼리(`code` 또는 `error`)를 `returnUrl` 에 그대로 붙여 웹뷰에서 엶. 사용자가 창을 닫으면 `error=cancelled`, 그 밖의 실패는 `error=failed` 를 붙임 → [auth.md](auth.md#흐름) |
| 웹 → 앱 | `{"type":"requestPushToken"}` | 알림 권한을 묻고 FCM 토큰을 받아 `window` 에 `makkigo:push-token` 이벤트로 돌려줌 (`detail: { token, platform, permission }`, 권한 거부면 `token: null` · `permission: "denied"`). 토큰이 바뀌면 같은 이벤트를 다시 보냄. 한 번 요청받은 뒤로는 앱이 **다시 화면에 나올 때마다** 권한 창 없이 현재 권한으로 같은 이벤트를 보냄 → [푸시](#푸시) |
| 앱 → 웹 | `makkigo:back` 이벤트 (취소 가능, `detail` 없음) | Android 뒤로 가기를 누르면 먼저 보냄. 웹이 `preventDefault()` 하면 앱은 아무것도 하지 않고(열린 시트 닫기 등은 웹이), 아니면 [뒤로 가기](#웹뷰-규칙) 규칙대로. 고객 앱은 시트 · 대화상자가 열려 있으면 맨 위의 것만 닫고(`AppBackHandler`, 닫을 수 없는 약관 동의 시트는 그대로), 업체 찾기 지도의 핀 카드 · 다 올린 목록을 닫거나 내림. 파트너 앱은 헤더 메뉴(사이드바) · 출차 요청 전 출차 확인 창이 열려 있을 때 막고 닫음 (mobile #38) |
| 앱 → 웹 | `makkigo:exit-confirm` 이벤트 (취소 가능, `detail` 없음) | 앱이 종료를 묻기 직전에 보냄. 웹이 `preventDefault()` 하면 앱 시트를 띄우지 않고 웹이 "앱을 종료하시겠습니까?" 시트로 물음(고객 앱 `AppBackHandler`). 막지 않으면 앱 시트 (mobile #70) |
| 웹 → 앱 | `{"type":"exitApp"}` | 앱을 종료함(`SystemNavigator.pop`). 앱이 `makkigo:exit-confirm` 을 웹에 맡긴 뒤에만 따르고, 새 페이지가 열리면 잊음 (mobile #70) |
| 앱 → 웹 | `makkigo:push-received` 이벤트 (`detail` 없음) | 앱을 보고 있을 때 푸시가 오면 알림을 띄우고 이 이벤트를 보냄. 웹은 보고 있는 화면의 데이터를 바로 다시 받음 (`useRefreshOnAppPush`) → [푸시](#푸시) |
| 웹 → 앱 | `{"type":"requestLocation"}` | 위치 권한을 묻고 현재 위치를 한 번 받아(최대 10초) `window` 에 `makkigo:location` 이벤트로 돌려줌 (`detail: { latitude, longitude, permission }`, 권한 거부면 좌표 `null` · `"denied"`, 위치를 못 받으면 좌표 `null` · `"granted"`). 위치기반서비스 동의 회원이 도착 알림을 보낼 때만 보내고, 웹은 15초 안에 이벤트가 없으면 위치 없이 보냄 (mobile #7) → [policies.md](../planning/policies.md#위치정보) |
| 웹 → 앱 | `{"type":"setStatusBarStyle","style":"light"\|"dark"}` | 상태바 글자색을 바꿈 (`light` 흰 글자 · `dark` 검은 글자). 페이지를 새로 열면 `dark` 로 되돌리므로 어두운 화면(고객 · 기사 로그인)이 켜질 때 `light`, 벗어날 때 `dark` 를 보냄 (mobile #9) |
| 앱 → 웹 | CSS 변수 `--safe-area-inset-top/bottom/left/right` | 페이지가 뜰 때와 화면 크기 · 키보드가 바뀔 때 `document.documentElement` 인라인 스타일에 px 로 넣음. 아래 여백은 키보드 높이만큼 줄인 값(키보드가 떠 있으면 보통 0 — 내비게이션 바 · 홈 인디케이터가 키보드에 가려짐). 브라우저에서는 `env(safe-area-inset-*)` 값이 되도록 `@makkigo/ui` 전역 CSS 에 기본값이 있음. Android 웹뷰의 `env()` 는 믿을 수 없어 앱이 넣어 준다 |
| 웹 → 앱 | `{"type":"openNotificationSettings"}` | 이 앱의 OS 알림 설정 화면을 엶 (`app_settings`). 켜고 돌아오면 토큰 이벤트가 다시 옴 |
| 웹 → 앱 | `{"type":"queryInstalledApps","schemes":["supertoss","kakaobank",…]}` | 스킴마다 열 수 있는지 확인해 `window` 에 `makkigo:installed-apps` 이벤트로 돌려줌 (`detail: { schemes }`, 열 수 있는 스킴만). 출차 화면 **입금하기**가 설치된 은행 앱만 보여줄 때 씀. 은행 목록 · 스킴 · 송금 주소는 웹 `features/valet/bankApps.ts` 가 정하고, 은행 앱은 웹이 스킴 주소(`supertoss://send?…`)로 이동하면 앱이 외부 앱으로 엶. 앱은 물어볼 스킴을 Android `<queries>` · iOS `LSApplicationQueriesSchemes` 에 미리 등록해야 하므로 **스킴을 더하면 앱 PR 도 함께** 낸다 (웹은 5초 안에 이벤트가 없으면 빈 목록으로 봄) |
| 웹 → 앱 | `{"type":"setAuthenticated","authenticated":true|false}` | 보호·온보딩 경계는 `true`, 로그인 화면은 `false`를 보냄. 앱은 알림 목적지를 인증 완료 전까지 보관하고 `true` 뒤에만 안전한 웹 경로를 엶 |
| 웹 → 앱 | `{"type":"requestLocation"}` (파트너 앱, 2026-12-09) | 받자마자 `makkigo:location-start` 를 보내고, 권한을 물은 뒤 고객 앱과 같은 이벤트에 오차 반경(m)을 더해 돌려줌 (`detail: { latitude, longitude, accuracy, permission }`, 정확도 높음 · 최대 10초). `permission` 은 `granted` · `denied` · `reduced`(iOS 정확한 위치 꺼짐 · Android 대략적 위치만 허용, 좌표 없음). 업체 등록 버튼을 누를 때 보내고, 웹은 5초 안에 `location-start` 가 없으면 옛 앱으로 보고 업데이트 안내, 시작 뒤에는 60초까지 기다림(권한 창을 읽는 시간). 앱 밖 브라우저는 `navigator.geolocation` 을 씀 → [policies.md](../planning/policies.md#위치정보) |
| 웹 → 앱 | `{"type":"queryInputSupport"}` (파트너 앱) | 아래 글자 · 음성 입력을 받는 앱이면 `makkigo:input-support` 이벤트로 바로 답함(`detail` 없음). 웹은 답이 와야 차량 추가의 **카메라로 읽기 · 말로 입력** 버튼을 보여 줌 — 업데이트 전 앱 · 브라우저는 답이 없어 버튼이 없음 |
| 웹 → 앱 | `{"type":"scanText"}` (파트너 앱) | 카메라 화면을 열어 사진 한 장을 찍고 기기 안에서 글자를 읽어(iOS Vision 한국어 · iOS 16 이상, Android ML Kit 한국어) `makkigo:text-scan` 이벤트로 돌려줌 (`detail: { status: "success"\|"cancelled"\|"denied"\|"failed", lines }`). 사진은 기기 안에서 읽은 뒤 지우고 어디로도 보내지 않음. 가이드 네모 근처(가로 가운데 90% · 세로 가운데 60%) 줄만 넘기고, 없으면 모든 줄. 촬영 가이드는 화면 가로 90% · 가로세로 비율 3:1(2026-12-04 확대, 모바일 앱 업데이트 필요). 번호판 번호를 고르는 규칙은 웹(`features/valet/plateText.ts`)이 정함 |
| 웹 → 앱 | `{"type":"startSpeech"}` · `{"type":"stopSpeech"}` (파트너 앱) | 한국어 음성 인식을 시작 · 멈추고 `makkigo:speech` 이벤트로 알려 줌 (`detail: { status: "listening"\|"partial"\|"final"\|"denied"\|"failed", text }`). 15초까지 듣고 3초 조용하면 끝남. OS 음성 인식(iOS Apple, Android 보통 Google)을 써서 말소리가 그 회사 서버로 갈 수 있음(Android 는 보통 인터넷 필요). 말을 번호로 바꾸는 규칙은 웹이 정함 |
| 웹 → 앱 | `{"type":"openAppSettings"}` (파트너 앱) | 이 앱의 OS 설정 화면을 엶. 카메라 · 마이크 권한이 꺼져 있을 때 차량 추가의 **설정 열기** |

**앱은 주소를 만들지 않습니다.** API 경로 · 로그인 뒤 이동 · 회원 규칙은 웹이 정합니다. 앱 업데이트는 이 표의 메시지 형식, 복귀 스킴, **소셜 로그인 SDK · 설정값**(제공자 추가 포함)을 바꿀 때 필요합니다 (decisions 2026-10-19).

메시지를 추가 · 변경할 때는 makkigo 와 makkigo-mobile PR 을 서로 링크합니다.

## 푸시

Firebase 프로젝트 **`makkigo-3d555`** 하나에 고객 앱 · 파트너 앱을 각각 앱으로 등록합니다 (애널리틱스 끔). iOS 는 Firebase 콘솔에 APNs 인증 키(.p8, 팀 단위라 두 앱 공용)를 올려 둡니다.

| 단계 | 하는 곳 |
|---|---|
| 회원이 로그인해 메인 영역에 들어오면 웹이 `requestPushToken` 을 보냄 → 그때 OS 알림 권한 팝업 | 웹 `useAppPushRegistration` (`MemberGate`) |
| 앱이 다시 화면에 나오면(홈 · 설정 앱에서 복귀) 현재 권한을 확인해 토큰 이벤트를 다시 보냄. `token: null`(설정에서 알림 끔)이면 웹이 이 기기 등록을 지움 → 다음 알림부터 알림톡 대상 | 앱 `didChangeAppLifecycleState`, 웹 `useAppPushRegistration` |
| `permission: "denied"` 면 메인 · 마이페이지 상단에 **"알림이 꺼져 있어요 [설정 열기]"** 배너. 켜고 돌아오면 사라짐. iOS APNs 실패(`token: null` · `granted`)엔 안 띄움 | 웹 `PushPermissionBanner` (`usePushPermission` 상태) |
| 받은 토큰을 `POST /api/v1/push-devices` 로 등록, 로그아웃 때 `DELETE` | 웹 (등록한 토큰은 기기 `localStorage` 에 기억) |
| 발송: 기기 토큰으로 FCM 발송 → 없는 토큰 삭제 → 알림 내역(`notifications`) 기록 | 서버 `@makkigo/push` 의 `sendUserNotification` |
| 알림 데이터 `link`(웹 경로)를 누르면 그 화면을 웹뷰로 엶 | 앱 |
| 앱을 보고 있을 때 온 푸시는 `makkigo:push-received` 로 웹에 알림 → 웹이 진행 중 세션 등 보고 있는 데이터를 바로 다시 받음. 알림을 꺼 둔 회원 · 브라우저는 5초 폴링으로 반영 | 앱 `onForegroundMessage`, 웹 `useRefreshOnAppPush` (`MemberGate`) |

파트너 앱은 온보딩을 마친(업체를 하나 이상 등록한) `VALET_AGENT`에게만 최초 권한을 요청합니다. 아직 업체를 등록하지 않은 기사는 요청하지 않습니다. OS 권한과 기사의 업무 알림 설정(`staff.notifications_enabled`)은 독립적입니다. 서버는 `staff.notifications_enabled` 가 켜져 있고 해제되지 않은 업체 등록(삭제되지 않은 업체)이 하나라도 있는 기사에게만 푸시를 보냅니다(`packages/push/src/staff-notification.ts`, 2026-11-30).

기사 기기 등록은 앱 설치가 생성한 32바이트 난수의 해시로 한 행에 고정됩니다. 서버는 원문 설치 비밀값을 저장하지 않습니다. 토큰 회전·응답 유실 재시도·계정 전환은 같은 설치 행을 갱신하고, 로그아웃과 세션 만료 정리는 설치 비밀값 또는 서명된 HttpOnly 기기 권한으로만 수행합니다. 원시 FCM 토큰은 정리 권한으로 사용하지 않습니다.

기사 업무 알림은 `link: "/"`를 포함합니다. 링크 없는 이전 알림도 앱에서 `/`로 처리하며 외부 origin과 위험 스킴은 앱 탐색 정책에서 거부합니다.

- 푸시를 못 보내면(미동의 · 기기 없음 · 발송 실패) 알림 내역의 채널을 비워 둡니다. 회원에게는 알림톡 대체를 두지 않습니다(알림톡은 비회원 주차 완료 안내에만 씀 → [policies.md](../planning/policies.md#알림)).
- Android 알림 채널: `makkigo_default` (중요도 높음).
- 음성 알림음: 아래 알림은 `sound` 를 지정해 보내고(`packages/push/src/fcm.ts` 의 소리 표), OS가 앱에 든 소리 파일을 알림 소리로 재생합니다. 그래서 무음 · 진동 · 방해금지 설정을 그대로 따릅니다. 나머지 알림은 기본 알림음입니다.

  | 알림 | 받는 앱 | 음성 | `sound` | Android 채널 | iOS 소리 파일 |
  |---|---|---|---|---|---|
  | 도착 예정 | 기사 | 차량이 곧 도착합니다 | `valet-arrival` | `makkigo_valet_arrival` | `valet_arrival.caf` |
  | 출차 요청 (회원 · 비회원) | 기사 | 출차 요청이 왔습니다 | `valet-pickup` | `makkigo_valet_pickup` | `valet_pickup.caf` |
  | 출차 완료 | 고객 | 차량이 준비되었습니다 | `user-pickup-completed` | `makkigo_user_pickup_completed` | `user_pickup_completed.caf` |

  채널 · 소리 파일은 makkigo-mobile 앱에 들어 있어서 소리를 바꾸거나 추가하려면 앱을 먼저 배포합니다. 이 채널 · 파일이 없는 예전 앱은 기본 알림음으로 울립니다. Android 는 만든 채널의 소리를 바꿀 수 없으므로 소리를 바꾸려면 새 채널 id 를 씁니다.
- 로컬 테스트 발송: `node --env-file=apps/users/.env.development.local packages/push/scripts/send-test.mjs <토큰> [경로]`

## 빌드 · 서명

- Android 운영 서명: `apps/users/android/key.properties` 가 있으면 그 키로, 없으면 디버그 키로 서명합니다. 키 파일(`*.jks`)과 `key.properties` 는 커밋하지 않습니다.
- Play Console 은 **개인 계정**이라 앱마다 **테스터 12명 이상 · 14일 비공개 테스트** 후에 프로덕션 액세스를 신청할 수 있습니다. 10/31 출시를 맞추려면 10/7 까지 비공개 테스트를 시작해야 했습니다. 시작 여부와 출시일 영향은 [open-questions.md](../planning/open-questions.md#개발) 에서 추적합니다.

실행 · 빌드 명령은 makkigo-mobile 의 [apps/users/README.md](https://github.com/justgo-valet/makkigo-mobile/blob/dev/apps/users/README.md).
