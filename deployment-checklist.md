# 🚀 배포 체크리스트

## Day 1: 인프라 구성

### ✅ 사전 준비
- [ ] Docker Desktop 설치 및 실행 확인
- [ ] AWS 계정 생성 및 SES 접근 권한 확인
- [ ] 도메인 보유 및 DNS 관리 권한 확인
- [ ] Airtable 계정 생성
- [ ] OpenAI API 키 발급

### ✅ 환경 설정
- [ ] 프로젝트 디렉토리 생성
- [ ] `env.example` → `.env` 복사 및 설정값 입력
- [ ] `docker-compose.yml` 설정 확인

### ✅ 인프라 시작
```bash
# 실행 명령어
./deploy.sh

# 확인 명령어  
./health-check.sh
```

### ✅ 서비스 접속 확인
- [ ] Listmonk: http://localhost:9000 (admin/admin123!)
- [ ] Activepieces: http://localhost:8080
- [ ] PostgreSQL 연결 확인

## Day 2: AWS SES 및 도메인 설정

### ✅ AWS SES 설정
- [ ] SES 콘솔에서 도메인 추가
- [ ] DNS에 SPF 레코드 추가: `"v=spf1 include:amazonses.com ~all"`
- [ ] DNS에 DKIM 레코드 3개 추가 (SES에서 제공)
- [ ] 도메인 인증 완료 확인 (24시간 소요)
- [ ] SMTP 자격증명 생성
- [ ] 샌드박스 모드 해제 신청

### ✅ Listmonk SMTP 설정
- [ ] `listmonk/config.toml`에 SES SMTP 정보 입력
- [ ] Listmonk 재시작: `docker-compose restart listmonk`
- [ ] 테스트 이메일 발송 확인

### ✅ 도메인 워밍업
- [ ] 소량 테스트 발송 (10-20통)
- [ ] 바운스/컴플레인 모니터링
- [ ] 점진적 발송량 증가

## Day 3: Airtable 대시보드 구성

### ✅ Airtable 베이스 생성
- [ ] 새 베이스 생성: "Newsletter Automation"
- [ ] 테이블 구조 생성 (config, feeds, campaigns, runs, holidays)
- [ ] 초기 데이터 입력 ([initial-data.json](airtable/initial-data.json) 참조)

### ✅ Interfaces 페이지 생성
- [ ] Overview: 메인 대시보드
- [ ] Schedule: 스케줄 관리
- [ ] Content: 콘텐츠 설정
- [ ] Feeds: 피드 관리
- [ ] A/B Testing: A/B 테스트
- [ ] Preview: 미리보기
- [ ] Logs: 로그 및 분석

### ✅ Automation 설정
- [ ] config 변경 → 웹훅 트리거
- [ ] 버튼 액션 → 웹훅 호출
- [ ] 매일 07:00 → 정시 발송 트리거

## Day 4: Activepieces 플로우 구성

### ✅ 프로젝트 설정
- [ ] Activepieces 접속 및 프로젝트 생성
- [ ] 환경변수 설정 (API 키들)
- [ ] 웹훅 엔드포인트 생성

### ✅ 플로우 구현
- [ ] 스케줄 트리거 (CRON: 0 30 7 * * 1-5)
- [ ] 웹훅 트리거 (수동 액션용)
- [ ] Code 스텝: RSS 수집 모듈
- [ ] Code 스텝: LLM 요약 모듈
- [ ] Code 스텝: 템플릿 렌더링
- [ ] HTTP 스텝: Listmonk API 호출
- [ ] Code 스텝: 결과 로깅

### ✅ 테스트 실행
```bash
# 개별 컴포넌트 테스트
node scripts/test-full-flow.js rss
node scripts/test-full-flow.js llm
node scripts/test-full-flow.js template

# 전체 플로우 테스트
node scripts/test-full-flow.js full
```

## Day 5-7: 파일럿 테스트

### ✅ 내부 테스트 (20-50명)
- [ ] 테스트 구독자 그룹 생성
- [ ] 수동 발송으로 첫 테스트
- [ ] 이메일 렌더링 확인 (Gmail, Outlook, 모바일)
- [ ] 링크 동작 확인
- [ ] 구독 해지 링크 확인

### ✅ 피드백 수집
- [ ] 내용 품질 평가
- [ ] 발송 시간 적절성
- [ ] 템플릿 디자인 개선점
- [ ] 요약 길이/톤 조정

### ✅ 튜닝 및 최적화
- [ ] LLM 프롬프트 개선
- [ ] 피드 가중치 조정
- [ ] A/B 테스트 제목 최적화
- [ ] 템플릿 디자인 개선

## Day 8-14: 점진적 확장

### ✅ 구독자 확장
- [ ] 50명 → 100명 → 500명 단계적 증가
- [ ] 발송 성공률 모니터링 (95% 이상 유지)
- [ ] 오픈율/클릭률 추적
- [ ] 구독 해지율 관리 (2% 미만)

### ✅ 운영 안정화
- [ ] 자동 백업 설정
- [ ] 모니터링 알림 설정
- [ ] 장애 대응 매뉴얼 작성
- [ ] 정기 점검 일정 수립

## 🚨 체크포인트

### 필수 확인사항
1. **이메일 전달성**: SPF/DKIM 인증 완료
2. **법적 준수**: 수신거부 링크, 개인정보 처리방침
3. **성능**: 발송 시간 30초 이내
4. **안정성**: 3일 연속 무장애 발송

### 성공 기준
- ✅ 매일 정시 자동 발송
- ✅ 95% 이상 발송 성공률
- ✅ 20% 이상 이메일 오픈율
- ✅ 운영자 만족도 (대시보드 사용성)

## 🆘 비상 대응

### 발송 실패 시
```bash
# 1. 즉시 상태 확인
./health-check.sh

# 2. 로그 확인
docker-compose logs listmonk | tail -50

# 3. 수동 발송
# Airtable → Overview → "지금 발송" 버튼

# 4. 에러 해결 후 재시도
docker-compose restart
```

### 시스템 복구
```bash
# 데이터 백업에서 복구
docker-compose down
# 백업 파일 복원
docker-compose up -d
```
