# 📁 프로젝트 구조

```
newsletter-automation/
├── 📄 README.md                    # 프로젝트 개요 및 빠른 시작
├── 📄 docker-compose.yml           # Docker 인프라 정의
├── 📄 package.json                 # Node.js 의존성
├── 📄 .env.example                 # 환경변수 템플릿
├── 📄 deployment-checklist.md      # 배포 체크리스트
├── 🚀 deploy.sh                    # 운영 배포 스크립트
├── 🚀 start.sh                     # 빠른 시작 스크립트
├── 🚀 dev-setup.sh                 # 개발 환경 설정
├── 🚀 health-check.sh              # 헬스 체크 스크립트
├── 🚀 collect-logs.sh              # 로그 수집 스크립트
│
├── 📁 docs/                        # 문서
│   ├── 📄 aws-ses-setup.md         # AWS SES 설정 가이드
│   └── 📄 operations-guide.md      # 운영 가이드
│
├── 📁 listmonk/                    # Listmonk 설정
│   └── 📄 config.toml              # Listmonk 설정 파일
│
├── 📁 airtable/                    # Airtable 구성
│   ├── 📄 base-structure.json      # 베이스 구조 정의
│   ├── 📄 initial-data.json        # 초기 데이터
│   └── 📄 interfaces-config.md     # Interfaces 설정 가이드
│
├── 📁 activepieces/                # Activepieces 플로우
│   ├── 📄 main-flow.js             # 메인 자동화 플로우
│   ├── 📄 rss-collector.js         # RSS 수집 모듈
│   ├── 📄 llm-summarizer.js        # LLM 요약 모듈
│   ├── 📄 listmonk-api.js          # Listmonk API 연동
│   └── 📄 airtable-api.js          # Airtable API 연동
│
├── 📁 templates/                   # 이메일 템플릿
│   └── 📄 newsletter-template.mjml # MJML 뉴스레터 템플릿
│
├── 📁 utils/                       # 유틸리티
│   └── 📄 template-renderer.js     # 템플릿 렌더링 엔진
│
└── 📁 scripts/                     # 테스트 및 유틸리티 스크립트
    └── 📄 test-full-flow.js        # 전체 플로우 테스트
```

## 🔧 파일별 역할

### 핵심 설정 파일
- **docker-compose.yml**: 전체 인프라 정의 (PostgreSQL, Listmonk, Activepieces, Redis)
- **listmonk/config.toml**: Listmonk 설정 (SMTP, 데이터베이스, 보안)
- **.env**: 환경변수 (API 키, 자격증명)

### Airtable 구성
- **base-structure.json**: 테이블 스키마 정의
- **initial-data.json**: 초기 데이터 (설정, 피드, 휴일)
- **interfaces-config.md**: 대시보드 UI 구성 가이드

### Activepieces 모듈
- **main-flow.js**: 전체 오케스트레이션 로직
- **rss-collector.js**: RSS 피드 수집 및 정제
- **llm-summarizer.js**: AI 요약 생성
- **listmonk-api.js**: 이메일 발송 API
- **airtable-api.js**: 설정 및 로그 관리

### 템플릿 시스템
- **newsletter-template.mjml**: 반응형 이메일 템플릿
- **template-renderer.js**: 템플릿 엔진 (Handlebars + MJML)

### 운영 스크립트
- **deploy.sh**: 운영 환경 자동 배포
- **dev-setup.sh**: 개발 환경 구성
- **health-check.sh**: 시스템 상태 모니터링
- **collect-logs.sh**: 문제 해결용 로그 수집

## 🚀 개발 워크플로우

### 1. 로컬 개발
```bash
# 개발 환경 설정
./dev-setup.sh

# 개발 서버 시작
npm run dev

# 개별 컴포넌트 테스트
npm run test-feeds
npm run test-template
```

### 2. 기능 개발
```bash
# 새 기능 브랜치
git checkout -b feature/new-feature

# 개발 및 테스트
node scripts/test-full-flow.js

# 커밋 및 푸시
git add .
git commit -m "feat: 새 기능 추가"
git push origin feature/new-feature
```

### 3. 배포
```bash
# 운영 환경 배포
./deploy.sh

# 상태 확인
./health-check.sh

# 실시간 모니터링
docker-compose logs -f
```

## 📊 모니터링 포인트

### 시스템 메트릭
- CPU/메모리 사용률
- 디스크 사용량
- 네트워크 연결 상태
- Docker 컨테이너 상태

### 비즈니스 메트릭
- 일일 발송 성공률
- 이메일 오픈율/클릭률
- RSS 피드 수집 성공률
- LLM API 사용량 및 비용

### 알림 설정 권장사항
- 발송 실패 시 즉시 알림
- 시스템 다운 시 알림
- 일일 리포트 (성공/실패 요약)
- 주간 성과 리포트

## 🔐 보안 고려사항

### 민감정보 관리
- `.env` 파일은 절대 git에 커밋하지 않음
- API 키는 정기적으로 로테이션
- 데이터베이스 비밀번호 강화
- Docker 컨테이너 정기 업데이트

### 접근 제어
- Listmonk 관리자 비밀번호 변경
- Airtable 베이스 권한 관리
- Activepieces 프로젝트 권한 설정
- AWS SES IAM 정책 최소 권한 원칙

## 🚀 확장 가이드

### 성능 확장
```yaml
# docker-compose.yml에 리소스 제한 추가
services:
  listmonk:
    deploy:
      resources:
        limits:
          cpus: '1.0'
          memory: 1G
      replicas: 2  # 로드밸런싱 시
```

### 기능 확장
- 다국어 지원: 템플릿 다국어화
- 개인화: 구독자별 관심사 태그
- 분석: Google Analytics 연동
- 소셜: Twitter/LinkedIn 자동 포스팅
