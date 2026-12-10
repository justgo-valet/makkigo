# 운영 방법

"이럴 땐 이렇게" 모음입니다. 자원 이름 · ID 는 [infrastructure.md](infrastructure.md) 를 봅니다.

## 서버 접속

SSH 대신 **SSM 세션 관리자**를 씁니다 (키 파일 · 22번 포트 불필요).

AWS 콘솔(서울) → EC2 → 인스턴스 `i-0b8a5131b7af49a02` 선택 → **연결** → **Session Manager** → 연결

```bash
sudo -i                       # 컨테이너는 root 로 다룸
docker ps                     # 컨테이너 상태
```

| 컨테이너 | 내용 |
|---|---|
| `makkigo-caddy-1` | HTTPS 프록시 |
| `makkigo-users-1` | 고객 앱 |
| `makkigo-valetagents-1` | 파트너 앱 |
| `makkigo-merchant-upload-cleanup-1` | 업체 이미지 cleanup hourly runner (파트너 앱과 같은 이미지) |
| `makkigo-agent-notification-sync-1` | 기사 알림 자동 전환 runner, 1분마다 (파트너 앱과 같은 이미지) |
| `makkigo-users-jobs-1` | 고객 앱 정기 정리 작업 (curl 이미지, 매시간 내부 API 호출) → [정기 정리 작업](#정기-정리-작업) |
| `makkigo-postgres-1` | DB |

## 배포 · 되돌리기

| 하고 싶은 것 | 방법 |
|---|---|
| dev 를 서버에 올리기 | `dev → main` PR 을 **merge commit** 으로 머지 → Actions "배포" 자동 실행 |
| 이전 버전으로 되돌리기 | GitHub → Actions → **배포** → Run workflow (branch `main`) → `image_tag` 에 `sha-<커밋 7자리>` |
| 지금 올라간 버전 확인 | 서버에서 `docker inspect makkigo-users-1 --format '{{.Config.Image}}'` |

- `dev → main` 을 **스쿼시로 머지하면 안 됩니다.** 이력이 갈라져 다음 반영 때 충돌합니다.
- 되돌려도 **DB 마이그레이션은 되돌아가지 않습니다.** 옛 코드가 새 DB 구조에서 동작하는지 확인하고 되돌립니다.
- 업체 이미지 cleanup 이 들어가기 전 이미지로 되돌리면 배포가 `makkigo-merchant-upload-cleanup-1` 을 내리고 띄우지 않습니다. runner 가 든 버전을 다시 배포하면 돌아옵니다. 되돌린 상태에서 손으로 `docker compose up -d` 를 하면 이 컨테이너가 다시 떠서 재시작을 반복합니다.
- 기사 알림 자동 전환이 들어가기 전 이미지로 되돌리면 배포가 `makkigo-agent-notification-sync-1` 도 띄우지 않습니다(위 cleanup 과 같음).
- 배포 결과 로그는 Actions 의 "EC2 배포" 단계에 출력됩니다.

### 슈퍼 어드민 콘솔이 들어가는 배포 (마이그레이션 `20261119090000_super_admin_console`)

- **배포 전에 백업**: 이 마이그레이션은 업체와 예전 업체 관리자의 연결(`merchants.admin_id`), `ticket_image_uploads.staff_id`, 업체 등록 세션 두 테이블을 지웁니다. 아래 "DB 백업" 으로 전체 덤프를 먼저 받아 둡니다. 되살릴 길은 덤프뿐입니다.
- **태그로 되돌릴 수 없음**: 이 배포 뒤 옛 이미지 태그로 되돌리면 옛 코드가 지운 칸 · 테이블을 찾다가 업체 관리자 · 티켓 · 업체 등록 쪽이 오류입니다. 또 compose 가 `makkigo-admin:<태그>` 를 요구하므로 admin 이미지가 없는 옛 태그는 받기(pull)부터 실패합니다. 문제가 생기면 고쳐서 앞으로 배포합니다.
- **짧은 오류 구간**: `deploy.sh` 는 옛 컨테이너가 떠 있는 동안 마이그레이션을 돌립니다. 새 컨테이너로 바뀌기 전까지 옛 tickets · 파트너 앱의 업체 관리자 화면과 정리 runner 가 오류를 낼 수 있습니다. 고객 앱 · 기사의 부스 업무는 영향이 없습니다.
- **배포 뒤**: 쓰지 않게 된 SSM 값 삭제([deployment.md](../architecture/deployment.md#슈퍼-어드민-배포-2026-11-19)).

### 기사 업체 직접 등록 배포 (마이그레이션 `20261130090000_merchant_booth_expand` → `20261201090000_merchant_booth_contract`)

- **두 번에 나눠 배포**: 확장 마이그레이션과 앱 변경([#346](https://github.com/justgo-valet/makkigo/pull/346) ~ [#349](https://github.com/justgo-valet/makkigo/pull/349))을 먼저 main 에 내보내고, 축소 마이그레이션은 **그다음 배포**로 따로 내보냅니다. `deploy.sh` 가 옛 컨테이너가 떠 있는 동안 마이그레이션을 돌리므로, 축소 때 떠 있는 컨테이너가 지울 칸을 읽지 않아야 합니다.
- **배포 전에 백업**: 확장 마이그레이션이 옛 부스 · 기사 소속 · 업체 연결 · 요금 · 계좌 행을 지우고, 부스와 엮인 진행 중 세션을 취소로 바꿉니다(테스트 데이터뿐이라 정리하기로 함, decisions 2026-11-30).
- **태그로 되돌릴 수 없음**: 축소 뒤 옛 이미지로 되돌리면 옛 코드가 지운 칸 · 표를 찾다가 파트너 앱 · 고객 앱이 오류입니다. 고쳐서 앞으로 배포합니다.
- **배포 뒤**: 슈퍼 어드민 · 업체 관리자 포털에서 부스 위치 사진을 한 장 올렸다 지워 봅니다(로컬에서 실제 S3 업로드를 확인하지 못함). 파트너 앱의 SSM `KAKAO_MAP_APP_KEY` 는 더 읽지 않습니다. 지우는 것은 운영 작업입니다.

## 로그 보기 · 재시작

```bash
docker logs -f --tail 200 makkigo-users-1      # 고객 앱 로그 (Ctrl+C 로 나옴)
docker logs --since 1h makkigo-caddy-1         # 최근 1시간 프록시 로그
docker restart makkigo-users-1                 # 한 컨테이너 재시작
```

서버의 로그는 컨테이너마다 10MB × 5개(앱 컨테이너는 Docker 로컬 캐시 20MB × 5개)까지만 남습니다.
앱 컨테이너(users · valetagents · tickets · admin · 정기 작업) 로그는 CloudWatch Logs 에도 갑니다 → [운영 로그 보기](#운영-로그-보기)

## 운영 로그 보기

앱 로그는 CloudWatch Logs 로그 그룹 `/makkigo/prod/app` 에 모입니다. 스트림 이름은 컨테이너 이름(`makkigo-users-1` 등)입니다.
caddy · postgres · landing 은 보내지 않고 서버에만 남깁니다.

### 처음 켤 때 순서 (한 번만)

1. 로컬에서 관리자 권한으로 `EC2_INSTANCE_ID=i-0b8a5131b7af49a02 deploy/aws/setup-iam.sh` 실행.
   로그 그룹(보관 14일), EC2 역할의 쓰기 권한, 읽기 전용 사용자 `makkigo-log-reader` 를 만듭니다.
2. 그 **다음에** `docker-compose.prod.yml` 의 CloudWatch 설정이 들어간 버전을 배포합니다.
   순서가 바뀌면 Docker 가 로그를 보낼 권한이 없어 앱 컨테이너가 뜨지 않습니다.
3. 배포 뒤 CloudWatch 콘솔 → 로그 그룹 `/makkigo/prod/app` 에 `makkigo-users-1` 스트림이 생겼는지 확인.

### 무료로 두기

- 무료 구간은 매달 수집 5GB · 보관 5GB 입니다. 오류 위주 로그라 이 안에 들어갑니다.
- 넘지 않게 **AWS Budgets 에서 월 1달러 예산 알림**을 하나 만들어 둡니다(예산 2개까지 무료).
- Logs Insights 는 훑은 양만큼 요금이 붙어 읽기 전용 사용자에게 주지 않았습니다. 콘솔에서 쓸 때도 기간을 좁혀 씁니다.

### 보안

- 앱 오류 로그는 `error` 객체를 그대로 찍어서 **전화번호 · 차량 번호 같은 개인정보가 섞일 수 있습니다.** 그래서
  - 보관은 14일만 합니다.
  - 서버(EC2 역할)는 스트림 만들기 · 쓰기만 할 수 있습니다. 로그 지우기 · 보관 기간 바꾸기 · 다른 로그 그룹 만들기는 못 합니다(서버가 털려도 이미 보낸 로그는 남음).
  - 읽기 사용자 `makkigo-log-reader` 는 이 로그 그룹 읽기만 됩니다(HTTPS · 서울 리전 요청만). 쓰기 · 지우기 · 다른 AWS 자원 · 콘솔 로그인은 안 됩니다.
  - 새 로그를 넣을 때 좌표 · 전화번호 · 차량 번호 · 토큰을 찍지 않습니다. 식별은 세션 · 업체 ID 로 합니다.
- 저장 암호화는 CloudWatch 기본 암호화를 씁니다(KMS 고객 관리 키는 월 1달러라 쓰지 않음).

### Claude 세션에서 보기

1. IAM → 사용자 `makkigo-log-reader` → 보안 자격 증명 → 액세스 키 만들기.
2. 키는 **화면에서 바로** Claude 클라우드 환경 설정(세션 제목 줄의 환경 메뉴 → Edit → 환경 변수)에 넣습니다:
   `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION=ap-northeast-2`.
   파일 · 채팅 · 저장소 · 메신저에 남기지 않습니다.
3. 환경의 네트워크 허용 목록에는 `logs.ap-northeast-2.amazonaws.com` 하나만 둡니다.
4. 90일마다 새 키를 만들어 바꾸고 옛 키는 지웁니다. 오래 안 쓸 때는 키를 **비활성화**해 둡니다.
5. 키가 새었다고 의심되면 바로 키를 삭제합니다. 이 키로는 로그 읽기 말고 할 수 있는 것이 없습니다.

예 — 최근 3시간 도착 알림 예상 시각 결과:

```bash
aws logs filter-log-events --log-group-name /makkigo/prod/app \
  --log-stream-names makkigo-users-1 \
  --start-time $(( ($(date +%s) - 3*3600) * 1000 )) \
  --filter-pattern '"Arrival ETA"' --query 'events[].message' --output text
```

`outcome` 이 `ESTIMATED` 가 아니면 예상 시각이 '미정'입니다:
`NO_LOCATION`(앱이 위치를 안 보냄: 앱 밖 브라우저 · OS 위치 권한 거부 · 위치 조회 실패 · '동의 안 하고 보내기'),
`NO_LOCATION_CONSENT`(위치는 왔지만 동의 기록 없음), `MERCHANT_COORDINATES_NOT_FOUND`(업체 주소로 좌표를 못 찾음),
`NO_ROUTE`(길찾기가 경로를 못 냄, `kakaoResultCode` 참고), `KAKAO_ERROR`(카카오 API 오류 · 시간 초과, 바로 앞 `Failed to estimate arrival time` 줄 참고).

## 환경변수 바꾸기

1. AWS 콘솔 → Systems Manager → **Parameter Store** → `/makkigo/prod/...` 값 수정
2. 지금 버전으로 **다시 배포** (위 "되돌리기"와 같은 방법, `image_tag` 에 현재 태그)
   - 배포 때 `load-env.sh` 가 SSM 값을 새로 읽습니다. 컨테이너 재시작만으로는 반영되지 않습니다.

새 변수를 추가할 때는 코드 · `.env.production.example` · [infrastructure.md](infrastructure.md) 목록도 함께 고칩니다.

## 정기 정리 작업

`users-jobs` 컨테이너가 **한 시간마다** 고객 앱 내부 API(`POST /api/internal/maintenance`)를 불러 아래 네 가지 정리와 업체 좌표 채우기를 차례로 처리합니다. 하나가 실패해도 나머지는 돕니다.

| 작업 | 지우는 것 | 남기는 것 |
|---|---|---|
| 탈퇴 회원 개인정보 | 탈퇴 30일이 지난 회원의 휴대폰 번호, 차량 정보, 고객 알림 내역(차량 번호가 들어 있음), 로그인 코드 · 리프레시 토큰 | 회원 행(탈퇴 표시), 동의 기록(5년), 발렛 이용 기록(5년, 차량 번호 포함) |
| 가입 미완료 회원 | 소셜 로그인만 하고 필수 약관에 한 번도 동의하지 않은 채 30일이 지난 회원(행을 지워 소셜 계정 · 토큰 · 푸시 기기가 함께 지워짐). 애플 회원은 애플 토큰도 철회 | 발렛 이용 기록이 있는 회원 |
| 로그인 기록 | 만료된 고객 리프레시 토큰, 폐기된 지 하루 지난 리프레시 토큰, 만료된 1회용 로그인 코드 | 쓸 수 있는 토큰 |
| 위치 이용 기록 | 만든 지 6개월 지난 위치 이용 사실 확인자료 | 6개월 안의 기록 |

**업체 좌표 채우기**(2026-12-06): 고객이 고를 수 있는 업체(등록 기사 1명 이상) 중 좌표가 빈 곳을 한 번에 최대 20곳, 카카오 주소 검색으로 찾아 채웁니다(무작위로 골라 못 찾는 주소가 나머지를 막지 않음). 좌표가 없으면 지도 화면에 안 보이고 예상 도착 시각도 미정이라, `remaining` 이 줄지 않으면 그 업체 주소를 슈퍼 어드민에서 고치거나 좌표를 직접 넣습니다.

탈퇴 즉시 지우는 것(소셜 연결 · 푸시 기기 · 위치 이용 기록)은 탈퇴 API 가 처리합니다. 파트너 앱 토큰은 이 작업에 포함되지 않습니다.

- 켜기: SSM `/makkigo/prod/users/USERS_INTERNAL_JOB_TOKEN` 에 `openssl rand -hex 32` 값을 넣고 다시 배포. 값이 없으면 컨테이너는 건너뛰었다는 로그만 남깁니다.
- 결과 보기: `docker logs --since 24h makkigo-users-jobs-1` → `{"ok":true,"withdrawnUsers":{"purged":N,"remaining":0},"incompleteSignups":{"purged":N,"remaining":0},"expiredAuthRecords":{...},"oldLocationUseLogs":N,"merchantCoordinates":{"filled":N,"notFound":N,"remaining":N}}`. 실패하면 `"ok":false` 와 `maintenance failed`, 실패한 작업은 `null`
- 지울 대상 수만 보기(지우지 않음):
  ```bash
  docker exec makkigo-users-jobs-1 sh -c 'curl -sS -X POST -H "Authorization: Bearer $USERS_INTERNAL_JOB_TOKEN" -d "{\"dryRun\":true}" http://users:3001/api/internal/maintenance'
  ```
- 내부 API 는 외부에서 막혀 있습니다 (Caddy 가 `app.makkigo.com/api/internal/*` 를 403).

## 업체 수집

슈퍼 어드민 → **업체 수집** 화면에서 시군구 · 업종(상가정보 중분류)을 지정하면, 공공데이터포털 "소상공인시장진흥공단_상가(상권)정보" 에서 그 범위의 업체를 가져와 업체 목록에 바로 넣습니다. 고객 앱 검색에는 바로 보이지만, 기사가 그 업체에 등록하기 전에는 고객이 고를 수 없습니다(도착 알림 불가).

- 대상 추가: "수집 대상 추가" → 지역에 `서울 강남구` 처럼 입력하고 찾기(카카오 주소 검색 법정동코드 앞 5자리) → 찾은 이름 · 코드를 확인 → 대분류를 고르고 중분류 체크 → 추가. 업종 목록은 서비스키(`PUBLIC_DATA_SERVICE_KEY`)가 있어야 뜹니다
- **구가 있는 시(수원 · 성남 · 고양 · 용인 · 청주 · 천안 · 전주 · 포항 · 창원 · 안양 · 안산 등)는 구 단위로 추가**합니다(`수원시 장안구`). 시 이름만 넣으면 시 코드(예: 41110)로 잡혀 상가정보에서 업체가 0건으로 올 수 있습니다
- 수집은 **손으로만** 합니다(정기 실행 없음): 대상 줄의 "지금 수집", 또는 화면 위쪽 "전체 수집"(확인 뒤 브라우저가 대상마다 차례로 수집, "전체 수집 중 (i/n)"). 도는 동안 이 화면의 수집 버튼은 모두 꺼지고, 끝날 때까지 화면을 닫지 않습니다. 대상 삭제는 그 대상 수집만 없애고 가져온 업체는 남김
- 한 번 수집에서 하는 일
  1. 대상의 업종마다 `storeListInDong`(`divId=signguCd`) 를 1000건씩, 빈 쪽이 올 때까지 받음. 서로 다른 상가업소번호가 전체 건수보다 적으면(쪽 번호를 무시하는 응답 등) **실패로 끝내고 아무것도 바꾸지 않음**. 연결 실패 · 시간 초과 · 일일 호출 한도 초과도 같은 실패라 지우는 일이 없음
  2. 상가업소번호(`public_data_id`)가 이미 있는 업소는 건너뜀(어드민이 고친 값은 덮어쓰지 않음). 어드민이 지운 업체는 되살리지 않고, **이 대상의 수집이 지웠던 업체가 다시 나타나면 되살림**
  3. 주소가 없는 업소, 이름(공백 · 대소문자 무시)이 같은 업체가 50m 안에 있는 업소는 건너뜀
  4. 나머지를 추가: 이름 = 상호명 + 지점명(100자까지), 주소 = 도로명(없으면 지번, 200자까지), 우편번호 · 좌표 · 업종(소분류 이름)은 API 값
  5. 이 대상이 가져온 업체 중 이번 결과에 없는 것은 **등록 기사(해제 · 탈퇴 제외) · 업체 관리자 · 발렛 이력 · 대기 중 계정 요청이 하나도 없을 때만** 삭제 표시. 있으면 남기고 "연결돼 남김" 으로 셈. 지울 업체가 **20곳과 이 대상의 살아 있는 업체 20% 중 큰 값을 넘으면** API 이상으로 보고 아무것도 쓰지 않고 실패로 끝냄
  6. 결과 요약(받음 · 추가 · 이미 있음 · 근처 같은 이름 · 주소 없음 · 삭제 · 되살림 · 연결돼 남김)을 대상에 저장. 성공일 때만 마지막 수집 시각을 바꿈
- 실패 메시지 예: "서비스키 … 설정되지 않았습니다"(SSM 값 없음), "응답이 JSON 이 아닙니다: SERVICE_KEY_IS_NOT_REGISTERED_ERROR"(키 승인 전이거나 Encoding/Decoding 혼동), "전체 N건 중 M건만"(API 쪽 문제, 잠시 뒤 다시 수집), "연결하지 못했습니다(시간 초과 등)", "… 곳을 지워야 해서 … 멈췄습니다"(실제로 많이 폐업했으면 대상을 업종별로 나눠 다시 돌리거나 개발자에게 문의). 오류 메시지에 서비스키는 `***` 로 가려짐

## 업체 이미지 cleanup

2026-11-19 부터 업체 사진은 슈퍼 어드민이 올리고 등록 세션 테이블이 없어, cleanup 은 **티켓 이미지만** 처리합니다(경로 · 토큰 · `MERCHANT_UPLOAD_CLEANUP_ENABLED` 는 그대로). 남은 `merchants/staging/*` 는 S3 수명 주기 규칙으로 지웁니다 → [infrastructure.md](infrastructure.md#업체-사진-staging-수명-주기).

티켓 이미지 cleanup은 만료된 RESERVED 행을 24시간 유예 후 staging에서 지우고 행을 제거합니다.
COMPLETE 행은 presigned POST 재사용 기간이 지난 뒤 staging 삭제 성공까지 재시도합니다. `tickets/final/*`은 이 cleanup
경로에서 삭제하지 않으므로 과거 발급 티켓의 immutable 자산은 유지됩니다. dry-run 응답의
`eligibleCount`로 대상 수를 확인합니다.

### 배포 전 필수 gate

1. 실제 운영 on-call 담당자와 `MERCHANT_UPLOAD_CLEANUP_ALERT_WEBHOOK_URL` 수신 채널 기록
2. isolated staging에서 presigned POST, conditional copy, delete, IAM prefix deny, CORS 검증
3. Caddy 설정 반영 후 다음 명령 모두 성공

```bash
cd /opt/makkigo/deploy
export IMAGE_TAG=<현재 이미지 태그> ENV_DIR=/opt/makkigo/env
docker compose -f docker-compose.prod.yml exec -T caddy \
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose -f docker-compose.prod.yml exec -T caddy \
  caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
# 외부 valet origin의 internal path는 403이어야 함
curl -i -X POST https://valet.makkigo.com/api/internal/merchant-uploads/cleanup
# 서버가 healthy인 상태에서만; --no-deps는 서버를 시작하지 않음
docker compose -f docker-compose.prod.yml run --rm --no-deps merchant-upload-cleanup \
  node apps/valetagents/scripts/merchant-upload-cleanup-runner.mjs --once --dry-run
```

dry-run은 cleanup이 disabled여도 200이어야 하며 DB claim/write와 S3 삭제를 하지 않습니다.
세션도 닫지 않으므로, 아직 닫히지 않은 만료 세션의 사진은 dry-run의 `eligibleCount`에 잡히지
않습니다. 같은 명령에서 `--dry-run`을 `--execute`로 바꾸면 disabled 상태에서 503/non-zero여야
합니다. 두 옵션을 함께 주면 서버에 묻지 않고 거절하므로 이 확인이 되지 않습니다.

배포(`deploy.sh`)도 같은 dry-run을 돌립니다. cleanup이 꺼져 있으면 실패해도 경고만 남기고 배포를
끝내므로, `MERCHANT_UPLOAD_CLEANUP_TOKEN`(32바이트 이상)을 SSM에 넣기 전에는 배포 로그에
`dry-run failed; continuing because cleanup is disabled`가 남습니다. 켜져 있을 때는 dry-run이나
runner heartbeat 확인이 실패하면 배포가 실패합니다.

### Enable

1. `/makkigo/prod/valetagents/MERCHANT_UPLOAD_CLEANUP_ENABLED=true`를 SSM에 저장
2. `./load-env.sh`
3. `docker compose -f docker-compose.prod.yml up -d --force-recreate valetagents merchant-upload-cleanup`
4. 두 컨테이너 health, runner enabled heartbeat, 새 `lastSuccessfulSweepAt`, backlog 감소 확인

처음 켠 직후에는 만료 세션이 닫히면서 `eligibleCount`가 먼저 늘어난 뒤 줄어듭니다. runner는 밀린
건이 있으면 한 번 깨어났을 때 100건씩 최대 20번까지 이어서 처리하고, 묶음마다 heartbeat를 남깁니다.

단순 `docker restart`는 env_file을 다시 읽지 않으므로 인정하지 않습니다. webhook은 세 가지를
보냅니다: `cleanup-age-breach`(oldest eligible age 48시간 초과), `cleanup-delete-failure`(S3 삭제
실패 건수), `cleanup-failure`(요청 자체 실패). 이 셋과 heartbeat 75분 누락 때 지정 on-call이 실제
webhook/플랫폼 경보를 받는지 staging에서 주입 검증합니다.

### Disable / rollback

1. 필요하면 runner를 즉시 stop
2. SSM 값을 `false`로 저장 → `./load-env.sh`
3. `docker compose ... up -d --force-recreate valetagents merchant-upload-cleanup`
4. server execute가 503, disabled heartbeat가 기록되고 성공 sweep 시간이 증가하지 않음을 확인
5. `docker compose -f docker-compose.prod.yml stop merchant-upload-cleanup`
6. stopped+disabled 상태에서도 one-off dry-run 200 확인

schema와 tombstone은 삭제하지 않습니다. IAM/CORS나 object integrity가 의심되면 signing/runner를
비활성화하되 업체 onboarding guard와 pending read 화면은 유지합니다.

## 슈퍼 어드민 계정

계정 만들기 · 비밀번호 바꾸기는 보안상 스크립트 · 화면을 두지 않습니다(2026-11-23 스크립트 삭제). 운영 계정은 `makkigo_admin` 하나이고(`admins` 테이블), 꼭 필요하면 DB 권한이 있는 담당자가 직접 처리합니다. 비밀번호는 `packages/auth` 의 `hashPassword` 형식으로 저장됩니다.

## 기사 등록 해제

승인 없이 등록한 기사가 그 업체 사람이 아니거나 문제를 일으키면 슈퍼 어드민이 해제합니다.

1. 슈퍼 어드민 → 업체 → 그 업체 상세의 **등록 기사**에서 기사 줄의 해제 → 확인
2. 해제는 늘 됩니다. 기사 행을 지우지 않고 해제 시각을 남겨, 그 기사는 이 업체에 **다시 등록할 수 없고** 알림도 받지 않습니다. 목록에서는 사라집니다
3. 해제 뒤 경고가 뜨면 현장을 확인합니다
   - "주차한 차가 진행 중"(`PARKED_SESSION_ACTIVE`): 그 기사가 주차한 차의 고객 화면에서 계좌가 숨겨지고 현장 문의 안내가 뜹니다. 현장 기사가 결제를 안내해야 합니다
   - "마지막 기사"(`LAST_AGENT_WITH_ACTIVE_SESSION`): 그 업체에 처리할 기사가 없는데 진행 중 세션이 있습니다. 새 기사가 등록하기 전까지 고객은 이 업체를 고를 수 없습니다
4. 해제를 되돌리는 화면은 없습니다. 꼭 필요하면 DB 권한이 있는 담당자가 `booth_agents.blocked_at` 을 비웁니다
- 같은 사람이 탈퇴 뒤 다시 가입하면 새 기사이라 다시 등록할 수 있습니다(알고 둔 한계 → [open-questions.md](../planning/open-questions.md))

## 앱 심사용 스토어

기사는 스토어 50m 안에서만 등록할 수 있어서(`registerMerchant`), App Store · Google Play 심사자는 일반 스토어에 등록하지 못합니다. 심사 전에 슈퍼 어드민에서 스토어를 하나 만들어 **앱 심사용 스토어**를 체크하고 티켓 디자인을 넣습니다.

- 체크한 스토어는 위치 확인 없이 어디서나 등록됩니다.
- 기사 앱 검색에서는 이름을 띄어쓰기 · 대소문자까지 똑같이 입력해야만 나옵니다. 리뷰 노트에 그 이름을 적습니다.
- 좌표는 비워 둡니다. 좌표가 없으면 고객 앱 지도에 나오지 않고, 좌표 채우기 정기 작업도 심사용 스토어는 건너뜁니다. 고객 앱 이름 검색에는 나옵니다.

## 업체 관리자 계정 발급

1. 슈퍼 어드민 → 업체: 카카오 장소 검색으로 업체를 추가하고 상세 주소 · 사진을 채움
2. (기사 연결은 따로 하지 않음) 기사가 파트너 앱에서 업체를 검색해 바로 등록함. 부스 위치 사진은 슈퍼 어드민 업체 상세나 업체 관리자 포털에서 정하고, 발렛 요금은 기사가 업체 등록 때 · 설정에서 정함
3. 업체 관리자 → 새 계정(아이디 · 이름 · 업체). 화면에 **한 번만** 보이는 임시 비밀번호를 업체에 전달
4. 업체 관리자는 `tickets.makkigo.com` 에서 로그인하고 비밀번호를 바꾼 뒤 티켓을 만듦
5. 비밀번호를 잊으면 슈퍼 어드민이 재설정(임시 비밀번호 다시 발급, 모든 기기 로그아웃). 5번 틀리면 15분 잠기고, 재설정하면 잠금도 풀림

### 계정 요청 처리

업체 관리자는 `tickets.makkigo.com` 로그인 화면의 **내 업체 찾기**에서 로그인 없이 업체를 검색하고, 찾은 업체로 계정을 요청하거나 없으면 업체 등록을 요청합니다. 요청은 슈퍼 어드민 → **계정 요청**(대시보드 "계정 요청 대기")에 쌓입니다.

1. 요청한 분에게 연락해 그 업체 사람인지 확인(사업자등록증 등)
2. 새 업체 요청이면 "업체 추가"(새 탭)로 카카오 장소 검색해 업체를 먼저 만듦
3. 그 줄의 **계정 발급** → 이름은 요청한 분으로 채워져 있음. 아이디를 정하고, 찾은 업체 요청이면 업체도 채워져 있음(새 업체면 방금 만든 업체를 찾아 고름) → 만들기. 요청은 자동으로 "발급 완료"가 되고 발급한 계정이 이어짐
4. 임시 비밀번호는 요청한 연락처로 직접 알려 줌(문자 · 전화). 시스템이 보내지 않음
5. 확인이 안 되면 **거절**. 요청한 분에게는 따로 알려 줌
- 처리한 요청은 30일 뒤 지워집니다(개인정보 보관 기간, 동의 문구와 같음)

## 운영 DB 접속

DB 포트(5432)는 인터넷에 열려 있지 않습니다(서버의 `127.0.0.1` 에만 열림, 보안 그룹에도 규칙 없음).
접속은 **SSM 포트 포워딩**(내 컴퓨터에서) 또는 **서버 안**에서 합니다. 두 방법 모두 AWS CloudTrail 에 접속 기록이 남습니다.
사용자 · 비밀번호는 SSM `/makkigo/prod/postgres/` 에 있습니다.

### 내 컴퓨터에서 (SSM 포트 포워딩)

한 번만: AWS CLI 와 [Session Manager 플러그인](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-install-plugin.html) 설치, 본인 IAM 계정에 이 인스턴스의 `ssm:StartSession` 권한.

```bash
aws ssm start-session --target i-0b8a5131b7af49a02 \
  --document-name AWS-StartPortForwardingSession \
  --parameters '{"portNumber":["5432"],"localPortNumber":["15432"]}'
```

이 터미널을 연 채로 다른 터미널이나 DBeaver 에서 `localhost:15432` 로 접속합니다. 끝나면 Ctrl+C 로 터널을 닫습니다.

```bash
psql "postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@localhost:15432/<POSTGRES_DB>"
```

### 서버 안에서

Session Manager 로 서버에 들어가(위 "서버 접속") 실행합니다. 비밀번호를 칠 필요가 없습니다.

```bash
sudo docker exec -it $(sudo docker ps --format '{{.Names}}' | grep postgres) sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

### 데이터를 직접 고쳐야 할 때

**운영 데이터를 직접 고치지 않습니다.** 구조 변경은 마이그레이션 파일로 합니다 → [database.md](../architecture/database.md)
어쩔 수 없이 고칠 때는:

1. 먼저 [DB 백업](#db-백업--복구)을 받습니다(자동 백업 없음).
2. 트랜잭션 안에서 하고, 영향 받은 행을 `SELECT` 로 확인한 뒤에만 커밋합니다.

```sql
BEGIN;
-- 변경 쿼리
-- SELECT 로 결과 확인
COMMIT;   -- 이상하면 ROLLBACK;
```

- `location_use_logs`(위치 이용 · 제공 사실 확인자료)는 직접 지우거나 고치지 않습니다. 정기 작업과 동의 철회 때만 자동으로 지워집니다.
- 개인정보(전화번호 · 차량 번호)를 조회한 결과를 채팅 · 메신저 · 이슈에 붙이지 않습니다.

## DB 백업 · 복구

자동 백업은 **아직 없습니다** ([open-questions.md](../planning/open-questions.md)). 큰 작업 전에는 손으로 백업합니다.

```bash
# 서버에서 — 백업
docker exec makkigo-postgres-1 sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > /opt/makkigo/backup-$(date +%F).dump

# 복구 (기존 데이터를 덮어씀 — 주의)
docker exec -i makkigo-postgres-1 sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < /opt/makkigo/backup-YYYY-MM-DD.dump
```

백업 파일은 서버 디스크에 있으므로, 서버가 망가지면 같이 사라집니다. 중요한 백업은 로컬로 옮겨 둡니다.

## 이미지(로고 · 차량) 바꾸기

1. S3 `makkigo-prod-image-apne2` 의 같은 키로 업로드 (`aws s3 cp ... --profile makkigo`)
2. 같은 키로 덮어썼으면 CloudFront `E37YXLP0UK5UIL` 에서 **무효화**(`/brands/*` 등) — 안 하면 최대 1일 옛 이미지가 보임

새 브랜드 · 모델은 DB(`car_brands`, `car_models`)에 경로를 추가해야 화면에 나옵니다 (`packages/database/prisma/init/init.sql`). 브랜드는 `display_order` 도 넣고, 순서를 바꿀 때는 이 값만 고칩니다.

## 부스 위치 사진 업로드 오류 복구

부스 위치 사진은 2026-11-30 부터 슈퍼 어드민 · 업체 관리자 포털이 올립니다(`booths/staging/merchants/{merchantId}/` → `booths/final/merchants/{merchantId}/`). admin · tickets 로그에 `Failed to delete rejected booth photo`(사진 행을 넣지 못해 복사본을 지우다 실패), `Failed to delete booth staging photo`, `Failed to delete booth photo`(행을 지운 뒤 파일 삭제 실패) 중 하나가 남으면, 로그에 키가 없으므로 그 업체의 `booths/final/merchants/{merchantId}/` 를 나열해 `booth_photos.path` 에 **없는** 키만 하나씩 지웁니다. DB 연결이나 조회에 실패하면 S3 객체를 그대로 둡니다.

`booths/final/*` 전체에 lifecycle 만료나 일괄 삭제를 설정하지 않습니다. 등록되지 않은 staging 객체는
S3 lifecycle 규칙이 하루 뒤 지웁니다.

옛 파트너 앱이 올린 부스 사진(`booths/final/` 아래 `merchants/` 가 아닌 키)은 2026-11-30 마이그레이션이 DB 행만 지웠고 파일은 남아 있습니다. 운영 버킷이라 지울지는 경로를 확인한 뒤 정합니다.

## 문제가 생겼을 때

| 증상 | 확인 순서 |
|---|---|
| 사이트가 안 열림 | ① `curl https://app.makkigo.com/api/health` ② 서버 `docker ps` 에서 컨테이너가 `healthy` 인지 ③ 해당 컨테이너 로그 ④ 디스크 `df -h`, 메모리 `free -h` |
| 배포가 실패 | Actions 로그에서 실패 단계 확인. "AWS 역할" 단계면 OIDC 신뢰 조건, "EC2 배포" 단계면 출력된 서버 로그(이미지 받기 · 마이그레이션). 서버 로그 없이 `ipc messaging received timeout` 만 나오면 디스크가 찬 것 (SSM 에이전트가 작업 파일을 못 씀) |
| 로그인이 안 됨 | ① SSM 의 소셜 키 값 ② 각 개발자 콘솔의 **콜백 주소**가 운영 주소로 등록됐는지 ③ 앱 로그 |
| 고객 앱(SDK) 로그인이 안 됨 | ① `docker logs --since <시각> makkigo-users-1 2>&1 \| grep -E "Native social login rejected\|Failed to complete native social login\|Auth configuration error"` — `rejected` 는 제공자가 토큰을 거절(401, 카카오는 `KAKAO_APP_ID` 와 토큰의 `app_id` 가 다를 때 포함), `Auth configuration error` 는 SSM 값 누락, 그 밖은 제공자 응답 오류 · 5초 시간 초과 ② 이 로그가 **없으면** 서버까지 오지 않은 것 — 앱 SDK 단계 실패. 카카오는 개발자 콘솔 플랫폼의 iOS 번들 ID · Android 패키지 + **키 해시**(Play 앱 서명 키 포함) 확인 ③ 앱(Flutter) 로그 |
| 인증서 오류 | ① Route 53 A 레코드가 `13.209.92.174` 인지 ② 보안 그룹 80 · 443 이 열려 있는지 ③ `docker logs makkigo-caddy-1` |
| DB 접속 안 됨 (로컬) | 포트 포워딩 터미널이 열려 있는지, 본인 IAM 에 `ssm:StartSession` 권한이 있는지 → [운영 DB 접속](#운영-db-접속). 보안 그룹에 5432 규칙을 다시 만들지 않습니다 |
| 디스크가 참 | `df -h /` · `docker system df` 확인 후 `docker image prune -a` (실행 중이 아닌 이미지 삭제). 배포가 이번 태그가 아닌 `makkigo-*` 이미지를 지우므로 평소엔 쌓이지 않음 |

## 처음부터 다시 구성하기

서버를 새로 만들어야 하면 [deployment.md 의 "처음 한 번"](../architecture/deployment.md#처음-한-번-aws--github-준비) 순서를 따릅니다 (`deploy/aws/setup-iam.sh` → `bootstrap-server.sh` → GHCR 토큰 → GitHub Secrets → 배포). 새 서버로 옮길 때는 **DB 백업을 먼저** 떠서 새 서버에 복구합니다.
