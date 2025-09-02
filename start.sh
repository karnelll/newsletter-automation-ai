#!/bin/bash

echo "🚀 뉴스레터 자동화 시스템 시작 중..."

# 환경변수 파일 확인
if [ ! -f .env ]; then
    echo "⚠️  .env 파일이 없습니다. env.example을 복사해서 .env를 만들고 설정을 입력하세요."
    cp env.example .env
    echo "📝 .env 파일이 생성되었습니다. 설정을 입력한 후 다시 실행하세요."
    exit 1
fi

# Docker 컨테이너 시작
echo "🐳 Docker 컨테이너 시작 중..."
docker-compose up -d

# 서비스 상태 확인
echo "⏳ 서비스 시작 대기 중..."
sleep 30

echo "🔍 서비스 상태 확인 중..."
docker-compose ps

echo ""
echo "✅ 시스템이 시작되었습니다!"
echo ""
echo "📊 접속 정보:"
echo "- Listmonk (뉴스레터 관리): http://localhost:9000"
echo "  └ 계정: admin / admin123!"
echo "- Activepieces (자동화): http://localhost:8080"
echo ""
echo "🔧 다음 단계:"
echo "1. AWS SES 설정 및 도메인 인증"
echo "2. Airtable 베이스 생성"
echo "3. Activepieces 플로우 구성"
echo ""
