# 행운 스크래치 — 구현 요구사항

> 2026-11-29 정리. 구현을 맡는 사람(또는 Claude)이 이 문서 하나로 시작할 수 있게 쓴 **최종 요구사항**입니다.
> 결정한 이유는 [decisions.md](../decisions.md) 2026-11-26 ~ 27 줄, 슬롯으로 검토하던 기록은 [slot-event.md](slot-event.md)(참고용).
> 화면 시안: [docs/design/mocks/lucky-scratch-mock.html](../design/mocks/lucky-scratch-mock.html)(브라우저로 열기 → 시안 "D 긁기"). 같은 내용의 공유 링크 https://claude.ai/artifact/3o9QxKDKcYGGZ7auD16PSM

## 한눈에

- 회원이 발렛 **티켓을 받으면(주차 완료)** 그 티켓 **뒷면**에 금박 칸 3개가 생기고, 긁어서 **같은 그림 3개**가 나오면 상품에 당첨됩니다.
- 가끔 **"한 번 더"** 3개가 나오면 같은 뒷면에 새 금박이 다시 덮여 한 번 더 긁습니다.
- **앞면은 업체가 꾸민 디자인 그대로**입니다. 뒷면은 마끼고가 만든 카드입니다.
- 결과는 **처음 긁을 때 서버가 정합니다.** 화면은 결과를 보여 주기만 합니다.
- 상품 · 확률 · 수량 · 기간은 **슈퍼 어드민**이 이벤트마다 정하고, 상품은 **운영팀이 직접** 보냅니다.
- **발렛 기사도 긁습니다**: 기사가 주차를 완료한 티켓을 파트너 앱 "발렛 티켓" 메뉴에서 긁습니다. 고객 이벤트와 **따로 만든 기사 이벤트**(상품 · 확률 · 기간 · 하루 장수가 따로)로 정합니다 → [발렛 기사 이벤트](#발렛-기사-이벤트).

## 용어

| 말 | 뜻 |
|---|---|
| 이벤트 | 기간이 정해진 행운 스크래치 한 회차. **대상(`audience`)이 고객(`CUSTOMER`) 또는 발렛 기사(`AGENT`)** 이고, 대상마다 동시에 진행하는 이벤트는 하나(고객 · 기사 이벤트는 기간이 겹쳐도 됨) |
| 긁는 칸 | 티켓 뒷면의 금박 3칸 한 벌 |
| 시도 | 긁는 칸 한 벌을 긁는 것. 티켓마다 1번, "한 번 더" 가 나오면 같은 티켓에 시도가 이어짐(2, 3 …) |
| 결과 | `WIN`(당첨) · `RETRY`(한 번 더) · `LOSE`(꽝) |

## 범위

**이번에 만드는 것**: 고객 앱 티켓 뒷면 긁기 · 당첨 후 번호 확인 · 경품 안내 · 유의사항 · 내 당첨 내역 · 홈 진입 표시, 슈퍼 어드민 이벤트 · 상품 · 당첨자 관리, 업체 편집기 안내 문구.

**이번에 하지 않는 것**: 이벤트 푸시(광고성 수신 동의가 필요 → 2차), 기프티콘 자동 발송 API, 비회원 긁기, 티켓 모양 통일, 휴대폰 본인인증, iOS 진동(앱 브리지 필요 → 2차).

## 규칙 (서버)

### 긁을 수 있는 티켓

다음을 모두 만족하는 발렛 세션의 티켓에 긁는 칸이 생깁니다.

1. 회원 세션(`valet_sessions.user_id` 있음)이고, 회원이 탈퇴하지 않았음.
2. 스토어에서 주차함(스토어 없이 주차한 차는 대상 아님). 스토어에 티켓 디자인이 없으면 스토어 이름 · 차량 번호를 적은 기본 티켓에 긁는 칸이 생김.
3. `parked_at` 이 진행 중인 이벤트 기간(`starts_at` ≤ `parked_at` < `ends_at`) 안.
4. 업체가 이벤트 대상(`ALL` 이거나 `SELECTED` 목록에 있음).
5. **같은 회원 · 같은 업체 · 같은 날(한국 시간 0시 기준) 중 가장 먼저 주차된 세션** — 그날 그 업체의 두 번째 티켓부터는 칸이 없음.
6. 취소된 세션이 아님.

자격은 저장하지 않고 조회할 때 계산합니다(세션 기록이 바뀌어도 어긋나지 않게). 날짜 계산은 티켓 일련번호와 같은 한국 시간 기준을 씁니다.

### 결과 정하기

- 처음 긁을 때(`POST …/scratch`) 트랜잭션 안에서 정하고 기록합니다.
- `crypto.randomInt(0, 1_000_000)` 로 난수 하나를 뽑아, 상품들의 `probability_ppm` 을 순서대로 쌓은 구간 → 그다음 이벤트의 `retry_probability_ppm` 구간 → 나머지는 꽝.
- 상품 확률 합 + 한 번 더 확률 ≤ 1,000,000 (어드민 저장 때 검사).
- 고른 상품이 **총 수량이나 오늘(한국 시간) 수량을 다 썼으면 꽝** — 다른 상품으로 넘기지 않습니다(공개한 확률과 실제가 같게).
- 수량 초과 방지: 상품 행을 `SELECT … FOR UPDATE` 로 잠그고 지금까지 당첨 수를 센 뒤 기록.
- 같은 시도를 두 번 보내도 한 번만 기록: `UNIQUE(event_id, valet_session_id, attempt)`(고객 · 기사 이벤트가 같은 티켓을 각자 긁으므로 이벤트까지 묶음). 이미 있으면 그 결과를 그대로 돌려줌.
- 결과와 함께 **보여 줄 그림 3개(`symbols`)도 서버가 정해 저장**합니다(다시 열어도 같은 그림).
  - `WIN`: 그 상품 그림 3개. `RETRY`: "한 번 더" 그림 3개.
  - `LOSE`: 상품 그림 · "한 번 더" · 꽝용 그림(차 · 티켓 · 핸들 · P) 중 섞되 **3개가 같으면 안 됨**. "거의 당첨"(같은 상품 2개 + 다른 그림)은 꽝의 **20% 이하**.

### 한 번 더

- `RETRY` 가 나오면 같은 티켓에 다음 시도가 생깁니다. 티켓당 최대 `max_retries` = **3번 고정**(어드민에서 고르지 않음, 마지막 시도에서 한 번 더가 뽑히면 꽝).
- 시도마다 독립으로 뽑으므로 티켓 한 장에서 상품이 나올 확률은 `상품 확률 × (1 + r + r² + r³)`(r = 한 번 더 확률). 어드민 상세에 함께 보여 줍니다.
- 한 번 더는 수량 제한이 없고 상품 비용이 들지 않습니다.

### 당첨 뒤

- **휴대폰 번호 확인**: 번호를 인증하지 않으므로 당첨 안내에서 번호 전체를 보여 주고 "내 번호가 맞아요" 를 받아 `phone_confirmed_at` 에 기록합니다. "번호 바꾸기" 는 기존 `PATCH /api/v1/users/me/phone-number` 를 씁니다. 확인 없이 닫으면 내 당첨 내역에 "번호 확인 전" 으로 남습니다.
- 당첨자 번호는 `users.phone` 에서 읽습니다(복사해 두지 않음).
- **지급 조건**: 그 발렛 세션이 **출차 완료(`COMPLETED`)된 뒤에만** 운영팀이 보냅니다(기사와 짠 가짜 주차 방지). 어드민 당첨자 목록에 세션 상태 · 업체 · 주차한 기사를 같이 보여 줍니다.
- 지급 상태: `PENDING`(연락 대기) → `SENT`(보냄) / `UNREACHABLE`(연락 안 됨) / `CANCELLED`(취소). 처리한 어드민 · 시각 · 메모를 남깁니다.
- 가액 **5만 원 초과** 상품은 당첨 안내 · 유의사항에 제세공과금(22%) 문구. 주민등록번호 · 배송지는 앱에서 받지 않고 운영팀이 따로 받습니다.

### 이벤트 시작 전에 주차한 티켓

- 진행 중 이벤트의 대상 업체인데 그 이벤트가 **주차 뒤에** 시작돼 칸이 없는 티켓은 안내만 보여 줍니다. 고객 앱: 이용 중인 티켓 아래 "행운 스크래치 시작 전에 주차한 티켓이라 긁는 칸이 없어요. 다음 발렛부터 긁을 수 있어요." 파트너 앱: 목록 표시 "시작 전 주차" · 상세 안내 문구.

### 끝 · 소진

- 이벤트가 끝나면 긁지 않은 칸은 사라집니다(뒷면에 "이벤트가 끝났어요").
- 모든 상품을 다 쓰면 그 뒤 티켓에는 칸을 만들지 않고 "상품이 모두 나갔어요".

## 발렛 기사 이벤트

> 2026-12-06 사용자 결정: 기사도 긁되, 고객 이벤트와 **상품 · 확률을 따로** 두고 슈퍼 어드민에서 고객 · 기사 설정을 따로 정한다.

- **어떤 티켓**: 기사가 **주차를 완료한**(그 세션을 주차한 기사 = 그 기사) 티켓. 고객과 같이 **주차 완료 뒤**부터 긁을 수 있습니다. 고객이 비회원이어도, 스토어에 티켓 디자인이 없어도(기본 티켓) 기사는 긁을 수 있습니다.
- **어떤 이벤트**: 주차 시각이 진행 중인 **기사 이벤트**(`audience = AGENT`) 기간 안이고 업체가 대상일 때. 고객 이벤트와 결과 · 상품 · 수량이 섞이지 않습니다(같은 티켓에 고객 긁기 · 기사 긁기가 각각 있을 수 있음).
- **하루 장수**: 기사 한 명이 하루(한국 시간)에 긁을 수 있는 티켓 수 `daily_limit_per_person`(어드민 기본 10장). 넘는 티켓은 칸이 생기지 않습니다. 가짜 주차로 칸을 늘리는 것을 막는 장치입니다. 고객 쪽은 "같은 업체 하루 1장" 규칙이 이미 있어 보통 비워 둡니다.
- **결과 · 한 번 더 · 수량 · 그림**: 고객과 같은 규칙(서버가 처음 긁을 때 정함, 상품 소진이면 꽝).
- **지급**: 고객과 같이 그 세션이 **출차 완료(`COMPLETED`)된 뒤에만** 운영팀이 보냅니다. 연락처는 `staff.phone`. 비어 있으면 당첨 안내 · 내 당첨 내역에서 바로 등록하고, 설정 "휴대폰 번호" 에서도 등록 · 변경(`PATCH /api/v1/staff/me/phone-number`, 인증 없음).
- **기록**: `lucky_scratches.staff_id` 에 기사, `user_id` 는 비움.
- **파트너 앱(`apps/valetagents`)**: 메뉴에 **"발렛 티켓"** — 내가 주차한 세션의 티켓 목록(오늘 · 최근), 긁을 수 있는 티켓에 "긁기" 표시, 누르면 고객 앱과 같은 뒷면 긁기 카드. 이벤트가 진행 중이면 목록 위에 가는 띠 하나만 둡니다: "🎁 행운 스크래치 진행 중 · 12.31까지 · 오늘 3/10장"(하루 장수가 있을 때) + 오른쪽 "이벤트 안내 ›" → `/lucky-scratch`. 이벤트가 없으면 띠도 없습니다. 티켓 뒷면 아래 "경품 안내 · 유의사항 · 내 당첨 내역" 은 `/lucky-scratch?tab=prizes|rules|wins` 로 갑니다. 긁어서 당첨되면 당첨 안내(연락받을 번호 등록 · 변경)는 티켓 화면에서 바로 엽니다.
- **파트너 앱 "행운 스크래치" `/lucky-scratch`**: 메뉴 "발렛 티켓" 바로 뒤. 위에 이벤트 요약(이름 · "12.31까지" · "같은 그림 3개가 나오면 당첨!" · 하루 장수가 있으면 "오늘 n/m장", 없으면 "지금 진행 중인 행운 스크래치가 없어요."), 아래 세그먼트 탭 **경품 · 내 당첨 · 유의사항**(`?tab=prizes|wins|rules`, 없으면 이벤트가 있을 때 경품 · 없을 때 내 당첨). 내 당첨 탭에서 연락받을 번호를 등록 · 변경합니다. 유의사항은 기사용 기본 문안 + 상품 · 확률.

## 고객 앱 (`apps/users`)

### 티켓 화면 `/ticket`

- **이용 중인 티켓**과 **지난 티켓 크게 보기 창** 모두에서, 긁을 수 있는 티켓은 뒤집기 카드로 보여 줍니다(이벤트가 끝나기 전까지).
- **앞면**: 지금처럼 `TicketRenderer`(업체 디자인). 앞면은 누르면 뒤집힙니다.
- **뒷면**: 앞면과 같은 크기 · 모양을 **좌우로 뒤집은 모양**(오른쪽 홈 → 왼쪽 홈, 위아래 홈 74% → 26%. 둥근 사각형 · 아래 양쪽 홈은 그대로). 내용은 위에서부터:
  - `MAKKIGO`(작은 글자) · **행운 스크래치**(제목, 로고 노란색 `#F5C518`) · "같은 그림 3개가 나오면 당첨!"
  - 이번 상품 칩(상품 사진 + 이름, 가로 티켓은 생략)
  - **금박 3칸**(세로 티켓 3:4, 가로 티켓 1:1, 칸 사이 간격 3cqw)
  - "손가락으로 문질러 긁어 보세요" · `No. 000007 · 12.31까지`
  - 바탕은 마끼고 남색 그러데이션(`#1d4c9a → #0e3366 → #0a2450`), 오른쪽 홈 티켓은 칸이 홈에 걸리지 않게 좌우 여백 16%
- **뒤집기**: CSS 3D(`rotateY(180deg)`, 0.7초). 티켓 아래 버튼 "↻ 뒤집어서 긁기"(앞면일 때 노란 버튼) / "↻ 앞면 보기".
- **뒷면 알림 신호**: 긁을 칸이 있는 티켓을 처음 볼 때 한 번, 티켓이 살짝 들썩이고(rotateY −26° → 0 → −15° → 0) 뒤로 금빛이 비칩니다.
- **바로 뒷면으로**: 홈 "긁기" 표시 · 앱 안 안내에서 들어오면 뒷면이 열린 채로 시작.
- 티켓 아래 상태 줄: 앞면 "티켓 뒷면에 행운 스크래치가 있어요" / 뒷면 "같은 그림 3개가 나오면 당첨!" / 긁는 중 "계속 긁어 보세요" / 두 칸이 같으면 "마지막 칸만 맞으면 당첨!"(한 번 더면 "마지막 칸만 맞으면 한 번 더!") / 결과 문구.
- 뒷면에 "한 번에 벗기기" 글자 버튼(손으로 긁기 어려운 사람용).
- 티켓 화면은 티켓 보기 · 긁기에 집중합니다. 경품 · 당첨 내역 · 유의사항은 [행운 스크래치 화면](#행운-스크래치-화면-lucky-scratch)으로 옮겼습니다. 이벤트가 진행 중일 때만 제목 아래 가는 띠 "🎁 행운 스크래치 진행 중 · 12.31까지" + 오른쪽 "이벤트 안내 ›"(누르면 `/lucky-scratch`). 이벤트가 없으면 띠도 없습니다.
- 긁어서 당첨되면 당첨 안내 시트(번호 확인 · 바꾸기)는 티켓 화면에서 그대로 엽니다.

### 행운 스크래치 화면 `/lucky-scratch`

- 진입: 티켓 화면의 띠 "이벤트 안내 ›", 마이페이지 "발렛 이용" 의 **"행운 스크래치"** 줄(이벤트가 없어도 늘 보임 — 지난 당첨 내역 확인용).
- 위: 이벤트가 진행 중이면 이벤트 이름 · "12.31까지" · "같은 그림 3개가 나오면 당첨!", 없으면 "지금 진행 중인 행운 스크래치가 없어요".
- 아래: 세그먼트 탭 **경품 · 내 당첨 · 유의사항**(`?tab=prizes|wins|rules`, 주소에 없으면 이벤트가 있을 때 경품 · 없을 때 내 당첨). 탭은 `role="tablist"` · 좌우 화살표로 옮겨 다닙니다. 탭을 바꾸면 주소의 `tab` 만 바꾸고 기록은 쌓지 않습니다.
- 탭 내용은 아래 [시트](#시트-기존-bottomsheet) 표의 경품 안내 · 내 당첨 내역 · 이벤트 유의사항과 같습니다(시트가 아니라 화면 안에). 내 당첨의 "번호 확인 전 ›" 은 당첨 안내 시트를 엽니다.

### 긁기

- 칸마다 `<canvas>` 금박을 올리고 `globalCompositeOperation = 'destination-out'` 로 지웁니다(선 굵기 22px, 둥근 끝). 새 의존성 없음.
- `touch-action: none` · `setPointerCapture` 로 긁는 동안 화면이 스크롤되지 않게.
- **처음 손대는 순간** `POST …/scratch` 를 부르고, 받은 `symbols` 를 금박 아래에 그립니다(응답 전에는 금박만).
- 칸의 **50% 이상**을 긁으면 그 칸 금박이 0.3초에 걸쳐 사라집니다(투명 픽셀 비율은 11픽셀 간격 표본으로 계산, 8번 움직일 때마다 확인).
- 두 칸이 열렸고 같은 상품(또는 한 번 더)이면 남은 칸 테두리가 노랗게 달아오릅니다.
- 긁을 때 금가루 입자 · 짧은 진동(`navigator.vibrate`, 없으면 무시).
- 다시 그릴 때(시트 열기 등) 금박 canvas 를 버리지 말고 옮겨 붙여 긁은 자국을 지킵니다.
- 금박은 기기 픽셀 비율(최대 3)에 맞춰 그리고, 가운데 "?" 와 아래 "긁어 보세요".

### 결과 연출

- `WIN`: 칸 위에 "당첨!" 도장 + 노란 빛줄기, 칸 가운데서 꽃가루가 터짐, 진동 `[60, 40, 140]` → 1.7초 뒤 **당첨 안내 시트**.
- `RETRY`: "한 번 더! 새 칸이 다시 덮여요" → 1.5초 뒤 같은 뒷면에 새 금박이 커지며 덮임.
- `LOSE`: "아쉬워요. 다음 티켓에서 또 만나요".
- **동작 줄이기** 설정이면 뒤집기 · 들썩임 · 빛줄기 · 꽃가루 · 금가루를 끄고 바로 바뀝니다.

### 시트 (기존 `BottomSheet`)

당첨 안내 · 번호 바꾸기는 시트로 엽니다. 경품 안내 · 이벤트 유의사항 · 내 당첨 내역은 이제 `/lucky-scratch` 의 탭(경품 · 유의사항 · 내 당첨)에 같은 내용으로 보여 줍니다.

| 시트 | 내용 |
|---|---|
| 당첨 안내 | "축하해요! {상품} 당첨" · "운영팀이 7일 안에 아래 번호로 연락드려요." · 상품 사진(뒤로 빛줄기) · 연락받을 휴대폰 번호 **전체** · "휴대폰 번호는 따로 인증하지 않아요. 내 번호가 맞는지 꼭 확인해 주세요. 틀린 번호로 보낸 상품은 다시 보내 드리기 어려워요." · (5만 원 초과) 제세공과금 안내 · 버튼 **내 번호가 맞아요** / **번호 바꾸기**(회색 테두리) |
| 번호 바꾸기 | "당첨 연락과 발렛 알림을 이 번호로 받아요. 마이페이지의 번호도 함께 바뀌어요." · 휴대폰 번호 입력 · 저장하기 / 취소 → 저장하면 당첨 안내로 돌아와 새 번호를 보여 줌 |
| 경품 안내 | 상품마다 사진 · 이름 · "○원 상당 · 총 ○개 · ○개 남음" · "당첨 확률 ○%", 마지막 줄 "한 번 더 — 같은 티켓에서 바로 한 번 더 긁어요 · 확률 ○%" |
| 이벤트 유의사항 | 어드민이 쓴 이벤트 유의사항(아래 기본 문안) + 상품 · 확률 표 |
| 내 당첨 내역 | 당첨 목록(상품 · 시각 · 상태). 번호 확인 전이면 "번호 확인 전 ›" 을 눌러 당첨 안내를 다시 엶 |

유의사항 기본 문안(어드민이 고칠 수 있게):
- 기간: {시작} ~ {끝}
- 마끼고 회원이 기간 중 {대상 업체}에서 발렛 티켓을 받을 때(주차 완료)마다 티켓 뒷면에 긁는 칸을 드려요. 같은 업체는 하루 1장만 긁을 수 있어요.
- "한 번 더" 가 나오면 같은 티켓에서 바로 한 번 더 긁어요.
- 상품별 수량과 당첨 확률은 경품 안내에 있어요. 상품이 모두 나가면 이벤트가 일찍 끝날 수 있어요.
- 당첨되면 운영팀이 마이페이지에 등록된 휴대폰 번호로 7일 안에 연락드리고, 상품은 그 발렛 이용이 출차 완료된 뒤 {지급 기한} 안에 보내 드려요. 휴대폰 번호는 따로 인증하지 않으니 미리 확인해 주세요. 틀린 번호로 보낸 상품은 다시 보내 드리기 어려워요.
- 5만 원이 넘는 상품은 제세공과금(22%)이 있어요.
- 긁지 않은 칸은 이벤트가 끝나면 사라져요.
- Apple은 이 이벤트의 후원사가 아니며 이벤트와 관련이 없어요.
- 문의: {문의처}

### 홈 · 진입

- 홈 높이를 늘리지 않습니다(2026-11-22 "홈은 스크롤 없게").
- 긁지 않은 칸이 있으면 기존 **"발렛 티켓" 카드**에 노란 배지 **"긁기"**, 설명을 "티켓 뒷면에 긁는 칸이 기다리고 있어요" 로 바꾸고 노란 테두리. 누르면 `/ticket` 뒷면부터.
- 앱 안 안내: 긁을 칸이 새로 생긴 티켓마다 한 번, 홈에서 시트 "티켓 뒷면에 행운 스크래치가 있어요 · 같은 그림 3개면 당첨 · {끝 날짜}까지" + **티켓 긁으러 가기** / 확인.
- 기존 주차 완료 **푸시 문구는 바꾸지 않습니다**(이벤트 문구가 들어가면 광고성 정보가 됨).

### 비회원 · 이미지 저장

- 비회원 화면(`/guest`)에서는 긁을 수 없습니다. 그 업체에 고객 이벤트가 진행 중이면 위쪽 앱 배너가 "행운 스크래치는 앱에서만 할 수 있어요" · "가입하고 티켓을 긁어 경품을 받아 보세요 · {끝 날짜}까지" + **가입하기**(스토어 링크)로 바뀌어 가입을 권합니다. 앱 안 웹뷰에서는 배너가 없습니다.
- 지금 비회원 티켓은 가입한 뒤에도 긁을 수 없으므로, 문구는 "이 티켓" 이 아니라 앞으로 앱으로 이용할 때를 말합니다.
- 비회원 티켓 이미지 저장은 앞면만.

## 업체 편집기 (`apps/tickets`)

- 티켓 편집 오른쪽 패널(`TicketInspector`)에 안내 상자 하나: **마끼고 행운 스크래치** — "이벤트 기간에는 고객 앱에서 티켓 **뒷면**에 마끼고가 만든 긁는 칸이 들어가요. 앞면 디자인은 바뀌거나 가려지지 않아요." 저장 형식은 바꾸지 않습니다.

## 슈퍼 어드민 (`apps/admin`)

- **메뉴**: 왼쪽 메뉴 "행운 스크래치" 아래 소메뉴 **이벤트 목록**(`/lucky-events`, 상세 · 이벤트별 당첨자 포함) · **이벤트 만들기**(`/lucky-events/new`) · **당첨자 · 지급**(`/lucky-winners`, 모든 이벤트). 소메뉴는 늘 펼쳐 두지 않고, 이 화면들에 있을 때만 펼쳐진다(위 항목을 눌러 접고 펼 수 있음).
- **이벤트 목록 · 만들기 · 고치기**: **누가 긁나요(고객 / 발렛 기사 — 만든 뒤 못 바꿈)**, 이름, 기간, 대상 업체(모든 업체 / 고른 업체 — 업체 검색으로 고름), "한 번 더" 확률(설명: 긁은 결과가 한 번 더일 확률, 나오면 같은 티켓을 다시 긁음), 한 사람당 하루 최대 장수(기사 기본 10, 고객은 비움), 유의사항(대상별 기본 문안이 채워진 글), 지급 기한 문구, 문의처. **같은 대상**에 기간이 겹치는 이벤트는 저장하지 않음(고객 · 기사 이벤트는 함께 진행 가능). **시작 시각은 지금 이후만** 저장. **이벤트는 상품과 함께 만듦**: 만들기 화면의 "상품" 칸에서 상품(사진 · 수량 · 확률)을 1~10개 더해야 저장되고(`POST /api/v1/lucky-events` 본문 `{ event, prizes }`), 화면에 긁을 때마다의 확률(상품 합계 · 한 번 더 · 꽝)과 티켓 한 장 당첨 확률을 바로 보여 줌. 시작 전 이벤트도 **마지막 상품은 지울 수 없음**(수정만). 예전에 상품 없이 만든 이벤트는 상세에 "상품이 없으면 모두 꽝" 경고.
- **상품**(이벤트 안): 이름, 사진, 가액(원), 총 수량, 하루 수량(비우면 제한 없음), 당첨 확률(%, 소수 넷째 자리까지 → ppm 저장), 순서. 확률 합 + 한 번 더 확률 ≤ 100% 검사. 가액 5만 원 초과면 제세공과금 경고.
- **상품 사진 크기**: 어드민이 고른 사진을 올리기 전에 브라우저에서 **512×512 정사각형**에 그림 전체가 보이게 맞춰(남는 곳은 투명) WebP 로 저장합니다(WebP 를 못 만드는 브라우저는 PNG). 긴 변이 240px 미만이면 받지 않고, 원본은 JPEG · PNG · WebP 5MB 이하. 고르면 맞춘 그림을 바로 미리 보여 줍니다. 배경이 투명한 PNG 를 권합니다.
- 사진은 업체 사진과 같은 방식(staging → 저장 때 검사 · 복사). staging 은 수명 주기 규칙이 걸린 `merchants/staging/`, 최종 위치는 EC2 역할 · CloudFront 가 이미 허용하는 `merchants/final/lucky/{eventId}/`(이벤트와 함께 만들 때는 아직 id 가 없어 `merchants/final/lucky/new-{uuid}/`, 인프라 변경 없음).
- 2단계 구현: 화면 `/lucky-events`(목록) · `/lucky-events/new` · `/lucky-events/{id}`(상품 · 설정), 규칙은 `apps/admin/server/luckyEvent/luckyEventRules.ts`.
- **시작한 뒤에는** 확률 · 대상 업체 · 한 번 더 설정 · 하루 장수를 바꿀 수 없고 수량만 늘릴 수 있음(참여 중인 회원에게 공정하게). 단, **상품 없이 시작된 이벤트는 첫 상품을 진행 중에도 더할 수 있음**(모두 꽝인 상태를 바로잡게). 끝난 이벤트는 읽기만.
- **당첨자**: 이벤트별 목록 — 당첨 시각, 상품, 회원 휴대폰(전체), 번호 확인 여부, 발렛 세션 상태 · 업체 · 주차한 기사 · 주차/출차 시각, 지급 상태, 메모. **출차 완료 전 세션은 "보냄" 으로 바꿀 수 없음**. 상태 변경은 처리 어드민 · 시각과 함께 기록.
- **현황**: 긁은 회원 수, 시도 수, 결과별 수, 상품별 남은 수량(오늘 · 전체).
- 당첨자 · 현황 구현: 화면 `/lucky-events/{id}/winners`(시작한 이벤트 상세에서 "당첨자 · 현황"), 지급 처리 `PATCH /api/v1/lucky-events/{id}/winners/{scratchId}`. 기사 이벤트는 회원 대신 기사 이름 · 휴대폰을 보여 줌. **모든 이벤트 당첨자** `/lucky-winners`: 같은 표에 이벤트 이름 · 대상 칸을 더해 최근 당첨 먼저, 지급 상태로 거름.

## 데이터 (1단계에서 반영됨 — 실제는 `packages/database/prisma/models/lucky-scratch.prisma`)

```prisma
enum LuckyAudience { CUSTOMER AGENT }
enum LuckyScratchOutcome { WIN RETRY LOSE }
enum LuckyMerchantScope { ALL SELECTED }
enum LuckyDeliveryStatus { PENDING SENT UNREACHABLE CANCELLED }

model LuckyEvent {
    id                  Int                @id @default(autoincrement())
    audience            LuckyAudience      @default(CUSTOMER)   // 고객 / 발렛 기사 이벤트
    title               String
    startsAt            DateTime           @map("starts_at") @db.Timestamptz(3)
    endsAt              DateTime           @map("ends_at") @db.Timestamptz(3)
    merchantScope       LuckyMerchantScope @map("merchant_scope")
    retryProbabilityPpm Int                @default(0) @map("retry_probability_ppm")
    maxRetries          Int                @default(3) @map("max_retries")
    dailyLimitPerPerson Int?               @map("daily_limit_per_person")   // 한 사람 하루 최대 장수
    rulesText           String             @map("rules_text")
    createdByAdminId    Int                @map("created_by_admin_id")
    createdAt           DateTime           @default(now()) @map("created_at") @db.Timestamptz(3)
    updatedAt           DateTime           @updatedAt @map("updated_at") @db.Timestamptz(3)
    deletedAt           DateTime?          @map("deleted_at") @db.Timestamptz(3)
    // relations: merchants LuckyEventMerchant[], prizes LuckyPrize[], scratches LuckyScratch[]
    @@index([audience, startsAt, endsAt])
    @@map("lucky_events")
}

model LuckyEventMerchant {   // merchantScope = SELECTED 일 때
    eventId    Int @map("event_id")
    merchantId Int @map("merchant_id")
    @@id([eventId, merchantId])
    @@map("lucky_event_merchants")
}

model LuckyPrize {
    id             Int      @id @default(autoincrement())
    eventId        Int      @map("event_id")
    name           String
    imageKey       String   @map("image_key")
    valueWon       Int      @map("value_won")
    totalQuantity  Int      @map("total_quantity")
    dailyQuantity  Int?     @map("daily_quantity")
    probabilityPpm Int      @map("probability_ppm")   // 1,000,000 = 100%
    displayOrder   Int      @map("display_order")
    @@index([eventId])
    @@map("lucky_prizes")
}

model LuckyScratch {
    id               Int                  @id @default(autoincrement())
    eventId          Int                  @map("event_id")
    valetSessionId   Int                  @map("valet_session_id")
    userId           Int?                 @map("user_id")    // 고객 이벤트
    staffId          Int?                 @map("staff_id")   // 기사 이벤트
    attempt          Int                  // 1, 한 번 더면 2, 3 …
    outcome          LuckyScratchOutcome
    prizeId          Int?                 @map("prize_id")
    symbols          String[]             // 보여 줄 그림 3개(상품 id · "retry" · 꽝용 그림 이름)
    createdAt        DateTime             @default(now()) @map("created_at") @db.Timestamptz(3)
    phoneConfirmedAt DateTime?            @map("phone_confirmed_at") @db.Timestamptz(3)
    deliveryStatus   LuckyDeliveryStatus? @map("delivery_status")   // WIN 일 때만, 처음은 PENDING
    deliveryHandledAt DateTime?           @map("delivery_handled_at") @db.Timestamptz(3)
    deliveryHandledByAdminId Int?         @map("delivery_handled_by_admin_id")
    deliveryMemo     String?              @map("delivery_memo")
    @@unique([eventId, valetSessionId, attempt])
    @@index([eventId, outcome, createdAt])
    @@index([userId, createdAt])
    @@index([staffId, createdAt])
    @@index([prizeId, createdAt])
    @@map("lucky_scratches")
}
```

- 회원 · 기사 행이 지워져도 당첨 기록은 남기고(`user_id` · `staff_id` → `SET NULL`), 지급 전 탈퇴면 어드민이 `CANCELLED` 로 바꿉니다.
- 마이그레이션: `20261204090000_add_lucky_scratch`(1단계에서 만듦, 실제 스키마는 `packages/database/prisma/models/lucky-scratch.prisma`). 표 설명은 [database.md](../architecture/database.md#행운-스크래치-20261204090000_add_lucky_scratch).

## API 초안 (고객 앱, 요청 · 응답 형식은 `apps/users/libs/luckyScratch/contracts/`)

| 메서드 · 경로 | 하는 일 |
|---|---|
| `GET /api/v1/lucky-scratch/current` | 진행 중 이벤트: 이름 · 기간 · 대상 업체(고른 업체면 이름 목록) · 상품(이름 · 사진 주소 · 가액 · 총 수량 · 남은 수량 · 확률 %) · 한 번 더 확률 · 유의사항 글. 없으면 `{ event: null }` |
| 티켓 조회(`apps/users/server/valet/getTickets.ts`) | 티켓마다 `scratch: { status: "NONE" \| "READY" \| "DONE", attempts: [{ attempt, outcome, symbols, prize? }], canScratch, nextAttempt }` 를 더함 |
| `POST /api/v1/valet-sessions/{id}/scratch` | 요청 `{ attempt }`. 결과 `{ attempt, outcome, symbols, prize: { id, name, imageUrl, valueWon } \| null, scratchId, canRetry }`. 같은 attempt 를 다시 보내면 기록된 결과를 그대로(200). 오류: 404 `SESSION_NOT_FOUND`(내 세션 아님 포함), 409 `NOT_ELIGIBLE` · `EVENT_ENDED` · `ATTEMPT_MISMATCH` · `RETRY_LIMIT` |
| `GET /api/v1/lucky-scratch/wins` | 내 당첨 내역: `[{ scratchId, prize, createdAt, phoneConfirmed, deliveryStatus }]` |
| `POST /api/v1/lucky-scratch/{scratchId}/phone-confirmation` | 내 당첨의 번호 확인 → 204. 내 것이 아니면 404 |

- 오류 응답은 기존 규칙대로 `{ message, code }`. 로그인 필요(회원 영역).
- 슈퍼 어드민 API 는 `apps/admin/app/api/v1/lucky-events/…` 아래에 기존 어드민 규칙대로.
- [api.md](../architecture/api.md) 표에 더합니다.

## 출시 전 확인 (코드 밖)

| 항목 | 할 일 |
|---|---|
| 변호사 | 게임산업진흥법 제28조 제3호(경품으로 사행성 조장 금지)에 걸리는지, 무료 판촉 추첨으로 볼 수 있는지 → [legal/README.md](../legal/README.md) |
| 개인정보 | 당첨자 휴대폰 번호를 경품 연락 · 발송에 쓰는 목적을 처리방침에 추가 |
| 제세공과금 | 5만 원 초과 상품의 원천징수 절차(운영팀) |
| 스토어 | Apple 5.3.1 · 5.3.2(개발사 주최, 앱 안 공식 규칙, Apple 후원 아님 문구), 연령 등급 설문은 돈 · 재화를 걸지 않는 경품 추첨으로 답함, 심사 메모 + 긁을 칸이 있는 테스트 계정. Google Play 로열티 프로그램 조건(앱 안 약관 · 확률 공개 · 당첨자 수 · 마감일 · 지급일) |
| 문구 | "복권" · "카지노" · "JACKPOT" 같은 말을 쓰지 않음. 이름은 "행운 스크래치" |

## 수용 기준

- [ ] 같은 회원 · 같은 업체 · 같은 날 두 번째 티켓에는 긁는 칸이 없다.
- [ ] 이벤트 기간 밖, 대상 업체가 아닌 곳, 비회원, 티켓 없는 세션에는 칸이 없다.
- [ ] 첫 긁기 요청에서만 결과가 정해지고, 같은 attempt 를 다시 보내면 같은 결과가 온다(동시에 두 번 보내도 기록은 하나).
- [ ] 총 · 하루 수량을 넘겨 당첨되지 않는다(동시 요청 테스트 포함). 다 쓴 상품을 뽑으면 꽝.
- [ ] 확률 경계값: 0, 상품 구간 끝, 한 번 더 구간 끝, 1,000,000 직전이 의도한 결과로 간다(난수를 주입해 테스트).
- [ ] 한 번 더는 같은 티켓에서 `max_retries` 까지만.
- [ ] 꽝 그림 3개가 모두 같은 경우가 없고, "거의 당첨" 비율이 꽝의 20% 이하.
- [ ] 다시 열어도 같은 그림이 보인다.
- [ ] 당첨 안내에서 번호 확인 · 바꾸기가 되고, 확인 기록이 남는다. 확인 전이면 내 당첨 내역에서 다시 열린다.
- [ ] 출차 완료 전 세션의 당첨은 어드민에서 "보냄" 으로 바꿀 수 없다.
- [ ] 티켓 모양 4종(둥근 사각형 · 오른쪽 홈 · 아래 양쪽 홈 · 위아래 홈)에서 뒷면이 좌우로 뒤집힌 모양이고 칸이 홈에 걸리지 않는다.
- [ ] iOS · Android 앱 웹뷰에서 긁는 동안 화면이 스크롤되지 않고, 50% 긁으면 칸이 열린다.
- [ ] 동작 줄이기 설정에서 애니메이션 없이 동작한다. 키보드(뒤집기 · 한 번에 벗기기)와 화면 읽기(결과를 `role="status"` 로 알림)가 된다.
- [ ] 홈 높이가 이벤트 전과 같다(작은 화면 `short` · `compact` 포함).
- [ ] 기존 테스트 · lint · typecheck 통과.

## 작업 순서 (PR 나누기)

[api.md](../architecture/api.md) 규칙대로 **1 API = 1 PR**, dev 대상, Conventional Commits.

1. `feat(database)`: `lucky_*` 테이블 · enum · 마이그레이션
2. `feat(admin)`: 이벤트 · 상품 관리(목록 · 만들기 · 고치기, 상품 사진 업로드, 확률 · 기간 검사)
3. `feat(users)`: 자격 · 결과 서비스 + `POST /api/v1/valet-sessions/{id}/scratch`(단위 · 통합 테스트: 자격, 확률 경계, 수량, 동시성, 한 번 더, 멱등)
4. `feat(users)`: `GET /api/v1/lucky-scratch/current`
5. `feat(users)`: 티켓 조회에 긁는 칸 상태 추가
6. `feat(users)`: 티켓 뒤집기 · 긁는 카드 화면(이용 중 티켓 · 지난 티켓 창) + 경품 안내 · 유의사항 시트
7. `feat(users)`: `GET /api/v1/lucky-scratch/wins` + 내 당첨 내역 시트
8. `feat(users)`: `POST …/phone-confirmation` + 당첨 안내 · 번호 바꾸기 시트
9. `feat(users)`: 홈 "발렛 티켓" 카드 "긁기" 배지 · 앱 안 안내 시트
10. `feat(admin)`: 당첨자 목록 · 지급 상태 · 현황
11. `feat(tickets)`: 편집기 안내 상자
11-1. `feat(valetagents)`: 기사 긁기 API(자격: 내가 주차 · 하루 장수) + 메뉴 "발렛 티켓" · 긁기 · 내 당첨 내역(어드민의 고객 / 기사 이벤트 구분은 2단계에 반영됨)
12. `docs`: [screens.md](../design/screens.md) · [api.md](../architecture/api.md) · [database.md](../architecture/database.md) · [decisions.md](../decisions.md)

시안 파일의 긁기 코드(`paintFoil` · `attachFoil` · `cleared` · `setupScratch` · `revealCell`)와 뒤집기 CSS(`.flip-wrap` · `.flip-inner` · `.face`)를 참고해 React 컴포넌트로 옮기면 됩니다.

## 열린 질문 (정하기 전까지는 괄호 안 기본값으로 진행)

- 비회원에게 가입 권유를 티켓 뒷면에도 보일지(지금은 위쪽 앱 배너만).
- 당첨 뒤 연락이 닿지 않을 때 기한과 취소(운영팀이 14일 뒤 `UNREACHABLE` → 취소 여부는 운영 판단).
- 지급 기한 문구(유의사항의 {지급 기한}, 예: 출차 완료 뒤 14일 안).
- 첫 이벤트 값: 기간 · 상품 · 수량 · 확률 · 한 번 더 확률.
- 휴대폰 본인인증(이번에는 번호 확인으로 대신).
- 이벤트 푸시와 광고성 수신 동의(2차).
