#!/bin/bash

echo "🏥 뉴스레터 시스템 헬스 체크"
echo "==============================="

# 색상 정의
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 체크 함수
check_service() {
    local service_name=$1
    local url=$2
    local expected_status=$3
    
    echo -n "🔍 $service_name 체크... "
    
    if curl -s --max-time 10 "$url" > /dev/null; then
        echo -e "${GREEN}✅ 정상${NC}"
        return 0
    else
        echo -e "${RED}❌ 실패${NC}"
        return 1
    fi
}

# Docker 상태 확인
echo "🐳 Docker 컨테이너 상태:"
docker-compose ps

echo ""

# 서비스별 헬스 체크
health_status=0

# PostgreSQL 확인
echo -n "🗄️ PostgreSQL... "
if docker exec newsletter_postgres pg_isready -U listmonk > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 정상${NC}"
else
    echo -e "${RED}❌ 실패${NC}"
    health_status=1
fi

# Redis 확인
echo -n "🔴 Redis... "
if docker exec newsletter_redis redis-cli ping | grep -q PONG; then
    echo -e "${GREEN}✅ 정상${NC}"
else
    echo -e "${RED}❌ 실패${NC}"
    health_status=1
fi

# Listmonk 확인
if check_service "Listmonk" "http://localhost:9000/api/health" 200; then
    # 추가 Listmonk 정보
    echo "  📧 구독자 수: $(curl -s -u admin:admin123! http://localhost:9000/api/subscribers | jq '.data.total // 0')"
    echo "  📋 리스트 수: $(curl -s -u admin:admin123! http://localhost:9000/api/lists | jq '.data | length')"
else
    health_status=1
fi

# Activepieces 확인
if check_service "Activepieces" "http://localhost:8080" 200; then
    echo "  ⚙️ 자동화 플랫폼 정상 동작"
else
    health_status=1
fi

echo ""

# 디스크 사용량 확인
echo "💾 디스크 사용량:"
docker system df

echo ""

# 메모리 사용량 확인
echo "🧠 메모리 사용량:"
docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}"

echo ""

# 최근 로그 에러 확인
echo "📋 최근 에러 로그 (최근 1시간):"
error_count=$(docker-compose logs --since="1h" 2>&1 | grep -i error | wc -l)
if [ $error_count -gt 0 ]; then
    echo -e "${YELLOW}⚠️ ${error_count}개 에러 발견${NC}"
    docker-compose logs --since="1h" 2>&1 | grep -i error | tail -5
else
    echo -e "${GREEN}✅ 에러 없음${NC}"
fi

echo ""

# 네트워크 연결성 확인
echo "🌐 외부 연결성 확인:"

# Airtable API
echo -n "📊 Airtable API... "
if curl -s --max-time 10 "https://api.airtable.com/v0/meta/bases" -H "Authorization: Bearer ${AIRTABLE_API_KEY}" > /dev/null; then
    echo -e "${GREEN}✅ 정상${NC}"
else
    echo -e "${RED}❌ 실패${NC}"
    health_status=1
fi

# OpenAI API
echo -n "🤖 OpenAI API... "
if curl -s --max-time 10 "https://api.openai.com/v1/models" -H "Authorization: Bearer ${OPENAI_API_KEY}" > /dev/null; then
    echo -e "${GREEN}✅ 정상${NC}"
else
    echo -e "${RED}❌ 실패${NC}"
    health_status=1
fi

# AWS SES (SMTP 포트)
echo -n "📧 AWS SES SMTP... "
if timeout 5 bash -c "</dev/tcp/email-smtp.ap-northeast-2.amazonaws.com/587" 2>/dev/null; then
    echo -e "${GREEN}✅ 연결 가능${NC}"
else
    echo -e "${RED}❌ 연결 실패${NC}"
    health_status=1
fi

echo ""

# 전체 상태 요약
if [ $health_status -eq 0 ]; then
    echo -e "${GREEN}🎉 모든 서비스가 정상 동작 중입니다!${NC}"
else
    echo -e "${RED}⚠️ 일부 서비스에 문제가 있습니다. 로그를 확인하세요.${NC}"
fi

echo ""
echo "🔧 유용한 명령어:"
echo "- 전체 로그: docker-compose logs -f"
echo "- 재시작: docker-compose restart"
echo "- 테스트 실행: node scripts/test-full-flow.js"
echo "- 피드 테스트: node scripts/test-full-flow.js rss"

exit $health_status
