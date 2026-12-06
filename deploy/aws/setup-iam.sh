#!/usr/bin/env bash
set -euo pipefail

REGION="${AWS_REGION:-ap-northeast-2}"
REPO="${GITHUB_REPO:-justgo-valet/makkigo}"
OIDC_SUB_PREFIX="${OIDC_SUB_PREFIX:-repo:justgo-valet@318992933/makkigo@1370744926}"
INSTANCE_ID="${EC2_INSTANCE_ID:?EC2_INSTANCE_ID 가 필요합니다 (예: i-0b8a5131b7af49a02)}"
DEPLOY_ROLE="${DEPLOY_ROLE:-makkigo-github-deploy}"
EC2_ROLE="${EC2_ROLE:-makkigo-prod-ec2}"
IMAGE_BUCKET="${IMAGE_BUCKET:-makkigo-prod-image-apne2}"
APP_LOG_GROUP="${APP_LOG_GROUP:-/makkigo/prod/app}"
# 앱 오류 로그에 전화번호 · 차량 번호가 섞일 수 있어 짧게 둔다. 무료 구간(보관 5GB) 안에 두는 데도 도움이 됨
APP_LOG_RETENTION_DAYS="${APP_LOG_RETENTION_DAYS:-14}"
LOG_READER_USER="${LOG_READER_USER:-makkigo-log-reader}"

ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
OIDC_HOST="token.actions.githubusercontent.com"
OIDC_ARN="arn:aws:iam::${ACCOUNT_ID}:oidc-provider/${OIDC_HOST}"
INSTANCE_ARN="arn:aws:ec2:${REGION}:${ACCOUNT_ID}:instance/${INSTANCE_ID}"
PARAM_ARN="arn:aws:ssm:${REGION}:${ACCOUNT_ID}:parameter/makkigo/prod/*"
APP_LOG_GROUP_ARN="arn:aws:logs:${REGION}:${ACCOUNT_ID}:log-group:${APP_LOG_GROUP}"

echo "계정 ${ACCOUNT_ID}, 리전 ${REGION}, 저장소 ${REPO}, 인스턴스 ${INSTANCE_ID}"

echo "== 1. GitHub OIDC 공급자"
if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN" >/dev/null 2>&1; then
  echo "이미 있음"
else
  aws iam create-open-id-connect-provider \
    --url "https://${OIDC_HOST}" \
    --client-id-list sts.amazonaws.com \
    --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1 1c58a3a8518e8759bf075b76b750d4f2df264fcd >/dev/null
  echo "만듦"
fi

echo "== 2. 배포용 역할 ${DEPLOY_ROLE} (main 브랜치 Actions 만)"
cat >/tmp/deploy-trust.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "${OIDC_ARN}" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "${OIDC_HOST}:aud": "sts.amazonaws.com",
        "${OIDC_HOST}:sub": "${OIDC_SUB_PREFIX}:ref:refs/heads/main"
      }
    }
  }]
}
JSON
cat >/tmp/deploy-policy.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "ssm:SendCommand",
      "Resource": [
        "${INSTANCE_ARN}",
        "arn:aws:ssm:${REGION}::document/AWS-RunShellScript"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations"],
      "Resource": "*"
    }
  ]
}
JSON
if aws iam get-role --role-name "$DEPLOY_ROLE" >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name "$DEPLOY_ROLE" --policy-document file:///tmp/deploy-trust.json
  echo "이미 있음 — 신뢰 정책 갱신"
else
  aws iam create-role --role-name "$DEPLOY_ROLE" --assume-role-policy-document file:///tmp/deploy-trust.json >/dev/null
  echo "만듦"
fi
aws iam put-role-policy --role-name "$DEPLOY_ROLE" --policy-name ssm-deploy --policy-document file:///tmp/deploy-policy.json

echo "== 3. EC2 역할 (SSM 연결 + /makkigo/prod/* 읽기 + 업체 · 티켓 · 부스 이미지 S3)"
cat >/tmp/ec2-params-policy.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["ssm:GetParametersByPath", "ssm:GetParameters", "ssm:GetParameter"],
    "Resource": ["${PARAM_ARN}", "arn:aws:ssm:${REGION}:${ACCOUNT_ID}:parameter/makkigo/prod"]
  }]
}
JSON
cat >/tmp/ec2-merchant-images-policy.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
    "Resource": [
      "arn:aws:s3:::${IMAGE_BUCKET}/merchants/staging/*",
      "arn:aws:s3:::${IMAGE_BUCKET}/merchants/final/*",
      "arn:aws:s3:::${IMAGE_BUCKET}/tickets/staging/*",
      "arn:aws:s3:::${IMAGE_BUCKET}/tickets/final/*"
    ]
  }, {
    "Effect": "Allow",
    "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
    "Resource": [
      "arn:aws:s3:::${IMAGE_BUCKET}/booths/staging/*",
      "arn:aws:s3:::${IMAGE_BUCKET}/booths/final/*"
    ]
  }]
}
JSON
PROFILE_ARN="$(aws ec2 describe-instances --region "$REGION" --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].IamInstanceProfile.Arn' --output text)"
if [[ "$PROFILE_ARN" != "None" ]]; then
  PROFILE_NAME="${PROFILE_ARN##*/}"
  EC2_ROLE="$(aws iam get-instance-profile --instance-profile-name "$PROFILE_NAME" \
    --query 'InstanceProfile.Roles[0].RoleName' --output text)"
  echo "인스턴스에 이미 역할이 있음: ${EC2_ROLE} — 여기에 권한 추가"
else
  cat >/tmp/ec2-trust.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "ec2.amazonaws.com" },
    "Action": "sts:AssumeRole"
  }]
}
JSON
  aws iam get-role --role-name "$EC2_ROLE" >/dev/null 2>&1 ||
    aws iam create-role --role-name "$EC2_ROLE" --assume-role-policy-document file:///tmp/ec2-trust.json >/dev/null
  aws iam get-instance-profile --instance-profile-name "$EC2_ROLE" >/dev/null 2>&1 || {
    aws iam create-instance-profile --instance-profile-name "$EC2_ROLE" >/dev/null
    aws iam add-role-to-instance-profile --instance-profile-name "$EC2_ROLE" --role-name "$EC2_ROLE"
    sleep 10
  }
  aws ec2 associate-iam-instance-profile --region "$REGION" --instance-id "$INSTANCE_ID" \
    --iam-instance-profile "Name=${EC2_ROLE}" >/dev/null
  echo "역할 ${EC2_ROLE} 만들어 인스턴스에 연결"
fi
aws iam attach-role-policy --role-name "$EC2_ROLE" --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
aws iam put-role-policy --role-name "$EC2_ROLE" --policy-name makkigo-prod-params --policy-document file:///tmp/ec2-params-policy.json
aws iam put-role-policy --role-name "$EC2_ROLE" --policy-name makkigo-prod-merchant-images --policy-document file:///tmp/ec2-merchant-images-policy.json

echo "== 4. 앱 로그 그룹 ${APP_LOG_GROUP} (보관 ${APP_LOG_RETENTION_DAYS}일) + EC2 역할 쓰기 권한"
# 로그 그룹은 여기서만 만든다. EC2 역할에는 스트림 만들기 · 쓰기만 주고 그룹 만들기 · 지우기 · 보관 기간 바꾸기는 주지 않는다
# (서버가 털려도 이미 보낸 로그를 지우거나 다른 로그 그룹을 만들 수 없게).
if aws logs describe-log-groups --region "$REGION" --log-group-name-prefix "$APP_LOG_GROUP" \
  --query "logGroups[?logGroupName=='${APP_LOG_GROUP}'] | length(@)" --output text | grep -qx 1; then
  echo "이미 있음"
else
  aws logs create-log-group --region "$REGION" --log-group-name "$APP_LOG_GROUP"
  echo "만듦"
fi
aws logs put-retention-policy --region "$REGION" --log-group-name "$APP_LOG_GROUP" \
  --retention-in-days "$APP_LOG_RETENTION_DAYS"
cat >/tmp/ec2-app-logs-policy.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["logs:CreateLogStream", "logs:PutLogEvents"],
    "Resource": "${APP_LOG_GROUP_ARN}:log-stream:*"
  }]
}
JSON
aws iam put-role-policy --role-name "$EC2_ROLE" --policy-name makkigo-prod-app-logs --policy-document file:///tmp/ec2-app-logs-policy.json

echo "== 5. 로그 읽기 전용 사용자 ${LOG_READER_USER} (액세스 키는 만들지 않음)"
# 이 앱 로그 그룹 읽기만 허용한다. 쓰기 · 지우기 · 다른 로그 그룹 · Logs Insights(훑은 양만큼 과금)는 없음.
# HTTPS 가 아닌 요청과 서울 리전 밖 요청은 거부한다. 콘솔 로그인 비밀번호도 만들지 않는다.
cat >/tmp/log-reader-policy.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["logs:FilterLogEvents", "logs:GetLogEvents", "logs:DescribeLogStreams"],
    "Resource": ["${APP_LOG_GROUP_ARN}", "${APP_LOG_GROUP_ARN}:*"],
    "Condition": {
      "Bool": { "aws:SecureTransport": "true" },
      "StringEquals": { "aws:RequestedRegion": "${REGION}" }
    }
  }]
}
JSON
if aws iam get-user --user-name "$LOG_READER_USER" >/dev/null 2>&1; then
  echo "이미 있음 — 정책만 갱신"
else
  aws iam create-user --user-name "$LOG_READER_USER" >/dev/null
  echo "만듦"
fi
aws iam put-user-policy --user-name "$LOG_READER_USER" --policy-name read-app-logs --policy-document file:///tmp/log-reader-policy.json
echo "액세스 키는 콘솔(IAM > 사용자 > ${LOG_READER_USER} > 보안 자격 증명)에서 만들고, 화면에서 바로 Claude 환경 설정에 넣는다."
echo "키를 파일 · 채팅 · 저장소에 남기지 않는다. 90일마다 새로 만들고 옛 키는 지운다 → docs/operations/runbook.md#운영-로그-보기"

echo
echo "완료. GitHub Secrets 에 넣을 값:"
echo "  AWS_DEPLOY_ROLE_ARN = $(aws iam get-role --role-name "$DEPLOY_ROLE" --query Role.Arn --output text)"
echo "  EC2_INSTANCE_ID     = ${INSTANCE_ID}"
