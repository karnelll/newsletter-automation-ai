# 🤖 AI 뉴스레터 자동화 시스템

**Activepieces(로우코드) + Airtable(노코드) + Listmonk + AWS SES**를 활용한 완전 자동화된 뉴스레터 시스템입니다.

## ✨ 주요 기능

- 🕐 **자동 스케줄링**: 매일 오전 7:30 자동 발송 (시간/요일 커스터마이징 가능)
- 📡 **RSS 수집**: 다중 피드 병렬 수집 및 중복 제거
- 🤖 **AI 요약**: OpenAI GPT를 활용한 한국어 뉴스 요약
- 📧 **반응형 이메일**: MJML 기반 모바일 최적화 템플릿
- 📝 **간편 설정**: 제목, 시간, 콘텐츠를 대시보드에서 쉽게 관리
- 📊 **노코드 대시보드**: Airtable로 모든 설정 관리
- 💰 **저비용 운영**: 월 수만원으로 수천명 발송 가능

## 🏗️ 아키텍처

```
[Airtable 대시보드] → [Activepieces 자동화] → [Listmonk] → [AWS SES] → [구독자]
      (노코드)           (로우코드)          (발송관리)    (SMTP)     (이메일)
```

## 🚀 빠른 시작

### 1. 사전 준비
- Docker & Docker Compose 설치
- AWS 계정 (SES 설정용)
- Airtable 계정
- OpenAI API 키 (또는 다른 LLM)
- 도메인 (이메일 발송용)

### 2. 설치 및 실행
```bash
# 1. 저장소 클론
git clone <your-repo> newsletter-automation
cd newsletter-automation

# 2. 환경 설정
cp env.example .env
# .env 파일을 열어서 API 키들 입력

# 3. 시스템 시작
chmod +x *.sh
./deploy.sh
```

### 3. 접속 정보
- **Listmonk**: http://localhost:9000 (admin/admin123!)
- **Activepieces**: http://localhost:8080

## 📋 상세 설정 가이드

### AWS SES 설정
1. [AWS SES 설정 가이드](docs/aws-ses-setup.md) 참조
2. 도메인 인증 및 SMTP 자격증명 생성
3. 샌드박스 모드 해제 신청

### Airtable 베이스 생성
1. 새 베이스 생성
2. [base-structure.json](airtable/base-structure.json) 구조 참조
3. [initial-data.json](airtable/initial-data.json) 초기 데이터 입력
4. Interfaces 페이지 생성 ([설정 가이드](airtable/interfaces-config.md))

### Activepieces 플로우 설정
1. http://localhost:8080 접속
2. 새 프로젝트 생성
3. 웹훅 트리거 생성
4. [main-flow.js](activepieces/main-flow.js) 코드 임포트
5. 환경변수 설정

## 🎛️ 운영 방법

### 일상 운영 (Airtable 대시보드)
- **스케줄 변경**: Schedule 페이지에서 시간/요일 조정
- **콘텐츠 설정**: Content 페이지에서 제목/내용 수정
- **피드 관리**: Feeds 페이지에서 추가/제거/가중치 조정
- **즉시 발송**: Overview 페이지 "지금 발송" 버튼
- **미리보기**: Preview 페이지에서 실시간 확인

### 고급 설정
- **제목 설정**: 매력적인 제목으로 오픈율 향상
- **휴일 관리**: Holidays 테이블에서 발송 제외일 설정
- **LLM 프롬프트**: 요약 스타일 커스터마이징
- **템플릿 수정**: MJML 파일 직접 편집

## 📊 모니터링

### 실시간 모니터링
```bash
# 시스템 상태 확인
./health-check.sh

# 실시간 로그
docker-compose logs -f

# 성능 모니터링
docker stats
```

### 주요 지표
- **발송 성공률**: 95% 이상 유지
- **오픈율**: 20-30% 목표
- **구독 해지율**: 2% 미만 유지
- **시스템 응답시간**: 30초 이내

## 🔧 문제 해결

### 자주 발생하는 문제
1. **이메일 발송 실패**: [AWS SES 설정](docs/aws-ses-setup.md) 확인
2. **RSS 수집 실패**: 피드 URL 유효성 검사
3. **LLM 요약 실패**: API 키 및 사용량 한도 확인
4. **템플릿 오류**: MJML 문법 검증

자세한 문제 해결은 [운영 가이드](docs/operations-guide.md)를 참조하세요.

## 📈 확장 계획

### 단계별 확장
1. **개인 (1-50명)**: 현재 구성으로 충분
2. **팀 (50-500명)**: Redis 캐싱, 모니터링 강화
3. **조직 (500-5000명)**: 로드밸런싱, 다중 인스턴스
4. **엔터프라이즈 (5000명+)**: 클러스터링, CDN 적용

### 기능 로드맵
- [ ] 개인화 추천 시스템
- [ ] 소셜 미디어 연동
- [ ] 고급 분석 대시보드
- [ ] 모바일 앱 연동
- [ ] 다국어 지원

## 💰 비용 분석

### 월간 운영비 (1000명 기준)
- **AWS SES**: ~$1 (월 30,000통)
- **서버**: $10-50 (VPS/클라우드)
- **OpenAI API**: $5-15 (일 8개 기사 요약)
- **Airtable**: $20 (Pro 플랜)
- **총합**: **$36-86/월**

### 기존 솔루션 대비 절약
- Mailchimp: $299/월 (1000명) → **80% 절약**
- ConvertKit: $119/월 (1000명) → **70% 절약**

## 🤝 기여하기

1. Fork this repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 라이선스

이 프로젝트는 MIT 라이선스 하에 배포됩니다. [LICENSE](LICENSE) 파일을 참조하세요.

## 📞 지원

- 📧 이메일: support@yourcompany.com
- 💬 디스코드: [커뮤니티 링크]
- 📚 문서: [상세 가이드](docs/)
- 🐛 버그 리포트: [GitHub Issues]

---

**Made with ❤️ for the newsletter automation community**
