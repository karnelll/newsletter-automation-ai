# AWS SES 설정 가이드

## 1. AWS SES 콘솔 접속
1. AWS 콘솔 → SES (Simple Email Service)
2. 리전: **ap-northeast-2 (서울)** 선택

## 2. 도메인 인증 설정
```bash
# 1. SES 콘솔에서 "Verified identities" → "Create identity"
# 2. Identity type: Domain
# 3. Domain: yourdomain.com 입력
# 4. DKIM 서명 활성화: ✅ 체크
```

## 3. DNS 레코드 추가 (도메인 관리 업체에서)
```
# SPF 레코드 (TXT)
Name: yourdomain.com
Value: "v=spf1 include:amazonses.com ~all"

# DKIM 레코드 (CNAME) - SES에서 제공하는 3개 값
Name: [SES에서 제공하는 DKIM 선택자]._domainkey.yourdomain.com
Value: [SES에서 제공하는 DKIM 값]

# DMARC 레코드 (TXT) - 선택사항
Name: _dmarc.yourdomain.com
Value: "v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain.com"
```

## 4. SMTP 자격증명 생성
```bash
# SES 콘솔에서 "SMTP settings" → "Create SMTP credentials"
# 사용자명과 비밀번호를 .env 파일에 저장
```

## 5. 샌드박스 모드 해제 신청
```
# Production Access 요청
# - 예상 발송량: 일 1,000통
# - 사용 목적: 뉴스레터 발송
# - 수신거부 처리: Listmonk 자동 처리
# - 바운스/컴플레인 처리: CloudWatch 모니터링
```

## 6. 설정 확인 스크립트
```python
# test-ses.py
import boto3
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

def test_ses_connection():
    client = boto3.client('ses', region_name='ap-northeast-2')
    
    # 인증된 도메인 확인
    response = client.list_verified_email_addresses()
    print("인증된 이메일:", response['VerifiedEmailAddresses'])
    
    # 발송 한도 확인
    quota = client.get_send_quota()
    print(f"24시간 한도: {quota['Max24HourSend']}")
    print(f"초당 한도: {quota['MaxSendRate']}")

if __name__ == "__main__":
    test_ses_connection()
```
