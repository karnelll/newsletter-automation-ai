# 뉴스레터 자동화 시스템 운영 가이드

## 🚀 빠른 시작

### 1. 초기 배포
```bash
# 저장소 클론
git clone <your-repo-url> newsletter-automation
cd newsletter-automation

# 환경 설정
cp env.example .env
# .env 파일 편집 (AWS SES, Airtable, OpenAI API 키 입력)

# 배포 실행
chmod +x deploy.sh start.sh
./deploy.sh
```

### 2. 접속 및 확인
- **Listmonk**: http://localhost:9000 (admin/admin123!)
- **Activepieces**: http://localhost:8080
- **상태 확인**: `docker-compose ps`

## 📊 일상 운영

### 대시보드 사용법 (Airtable)

#### 📅 발송 스케줄 변경
```
1. Airtable → Schedule 페이지
2. send_time 수정 (예: "08:00")
3. 요일 체크박스 조정
4. 저장 → 자동 반영
```

#### 📰 콘텐츠 설정 조정
```
1. Content 페이지
2. 제목 및 프리헤더 설정
3. 인트로/아웃트로 메시지 수정
4. TL;DR/불릿 포인트 on/off
5. LLM 프롬프트 커스터마이징
```

#### 🔗 피드 관리
```
1. Feeds 페이지
2. 새 피드 추가: URL, 가중치, 태그 설정
3. 기존 피드: active 체크박스로 on/off
4. 가중치 조정으로 우선순위 변경
```



### 수동 액션

#### 즉시 발송
```
1. Overview 페이지
2. "🚀 지금 발송" 버튼 클릭
3. 확인 후 발송 진행
```

#### 미리보기 생성
```
1. Preview 페이지
2. "🔄 새 미리보기 생성" 버튼
3. 생성된 HTML 확인
```

#### 테스트 이메일
```
1. Content 페이지
2. "📧 테스트 이메일 발송" 버튼
3. 이메일 주소 입력 후 발송
```

## 🔧 기술 운영

### 로그 모니터링
```bash
# 전체 로그
docker-compose logs -f

# 특정 서비스 로그
docker-compose logs -f listmonk
docker-compose logs -f activepieces

# 에러만 필터링
docker-compose logs | grep -i error
```

### 백업
```bash
# 데이터베이스 백업
docker exec newsletter_postgres pg_dump -U listmonk listmonk > backup_$(date +%Y%m%d).sql

# 볼륨 백업
docker run --rm -v newsletter-automation_postgres_data:/data -v $(pwd):/backup alpine tar czf /backup/postgres_backup_$(date +%Y%m%d).tar.gz /data
```

### 복원
```bash
# 데이터베이스 복원
docker exec -i newsletter_postgres psql -U listmonk listmonk < backup_20240115.sql

# 볼륨 복원
docker run --rm -v newsletter-automation_postgres_data:/data -v $(pwd):/backup alpine tar xzf /backup/postgres_backup_20240115.tar.gz -C /
```

### 성능 모니터링
```bash
# 리소스 사용량
docker stats

# 디스크 사용량
docker system df

# 컨테이너 상태
docker-compose ps
```

## 🚨 문제 해결

### 일반적인 문제들

#### 1. Listmonk 접속 불가
```bash
# 컨테이너 상태 확인
docker-compose ps listmonk

# 로그 확인
docker-compose logs listmonk

# 재시작
docker-compose restart listmonk
```

#### 2. 이메일 발송 실패
```bash
# SES 설정 확인
# 1. AWS SES 콘솔에서 도메인 인증 상태 확인
# 2. 발송 한도 확인
# 3. .env 파일의 SMTP 자격증명 확인

# Listmonk SMTP 설정 확인
# config.toml 파일의 [smtp] 섹션 점검
```

#### 3. RSS 수집 실패
```bash
# 개별 피드 테스트
node scripts/test-full-flow.js rss

# 피드 URL 직접 확인
curl -I "https://news.hada.io/rss"
```

#### 4. LLM 요약 실패
```bash
# API 키 확인
echo $OPENAI_API_KEY

# 토큰 사용량 확인
# OpenAI 대시보드에서 usage 모니터링

# 대체 모델 사용
# .env에서 OPENAI_MODEL=gpt-3.5-turbo 설정
```

### 성능 최적화

#### 메모리 사용량 줄이기
```yaml
# docker-compose.yml에 리소스 제한 추가
services:
  listmonk:
    deploy:
      resources:
        limits:
          memory: 512M
        reservations:
          memory: 256M
```

#### 데이터베이스 최적화
```sql
-- PostgreSQL 성능 튜닝
-- docker exec -it newsletter_postgres psql -U listmonk listmonk

-- 인덱스 확인
\di

-- 테이블 크기 확인
SELECT schemaname,tablename,pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size 
FROM pg_tables WHERE schemaname='public';

-- 오래된 캠페인 정리 (30일 이상)
DELETE FROM campaigns WHERE created_at < NOW() - INTERVAL '30 days';
```

## 📈 확장 계획

### 구독자 수 증가 대응
```
- 100명 미만: 현재 설정 그대로
- 100-1000명: AWS SES 발송 한도 증가 신청
- 1000-5000명: Redis 캐싱 추가, DB 최적화
- 5000명 이상: 로드밸런서, 다중 인스턴스 고려
```

### 기능 확장
```
1. 개인화: 구독자별 관심사 태그 기반 필터링
2. 분석: Google Analytics, 오픈/클릭 히트맵
3. 소셜: 자동 SNS 포스팅 연동
4. AI: 감정 분석, 트렌드 예측
```

## 🔐 보안 체크리스트

### 필수 보안 설정
- [ ] .env 파일 권한 600으로 설정
- [ ] 데이터베이스 비밀번호 강화
- [ ] Listmonk 관리자 비밀번호 변경
- [ ] AWS SES 자격증명 정기 로테이션
- [ ] Docker 컨테이너 정기 업데이트
- [ ] 백업 자동화 설정
- [ ] 모니터링 알림 설정

### 정기 점검 (월 1회)
- [ ] 도메인 인증 상태 확인
- [ ] 발송 통계 리뷰
- [ ] 구독 해지율 모니터링
- [ ] 피드 품질 검토
- [ ] 시스템 리소스 사용량 확인
- [ ] 보안 패치 적용

## 📞 지원 및 문의

### 로그 수집 (문제 발생 시)
```bash
# 전체 시스템 로그 수집
./collect-logs.sh

# 특정 기간 로그
docker-compose logs --since="2024-01-15T00:00:00" --until="2024-01-15T23:59:59"
```

### 유용한 명령어
```bash
# 시스템 상태 체크
./health-check.sh

# 캐시 정리
docker system prune -f

# 설정 백업
cp .env .env.backup.$(date +%Y%m%d)
```
