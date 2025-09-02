#!/bin/bash

echo "🚀 뉴스레터 자동화 시스템 배포 스크립트"
echo "=========================================="

# 환경 확인
check_requirements() {
    echo "📋 필수 요구사항 확인 중..."
    
    # Docker 확인
    if ! command -v docker &> /dev/null; then
        echo "❌ Docker가 설치되지 않았습니다."
        exit 1
    fi
    
    # Docker Compose 확인
    if ! command -v docker-compose &> /dev/null; then
        echo "❌ Docker Compose가 설치되지 않았습니다."
        exit 1
    fi
    
    # .env 파일 확인
    if [ ! -f .env ]; then
        echo "❌ .env 파일이 없습니다. env.example을 복사해서 설정하세요."
        exit 1
    fi
    
    echo "✅ 필수 요구사항 확인 완료"
}

# 인프라 배포
deploy_infrastructure() {
    echo "🐳 Docker 인프라 배포 중..."
    
    # 기존 컨테이너 정리
    echo "🧹 기존 컨테이너 정리..."
    docker-compose down -v 2>/dev/null || true
    
    # 새 컨테이너 시작
    echo "🚀 새 컨테이너 시작..."
    docker-compose up -d
    
    # 서비스 대기
    echo "⏳ 서비스 시작 대기 중..."
    sleep 45
    
    # 상태 확인
    echo "🔍 서비스 상태 확인..."
    docker-compose ps
}

# Listmonk 초기 설정
setup_listmonk() {
    echo "📧 Listmonk 초기 설정 중..."
    
    # Listmonk 접속 대기
    max_attempts=30
    attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s http://localhost:9000/api/health > /dev/null; then
            echo "✅ Listmonk 접속 성공"
            break
        fi
        echo "⏳ Listmonk 시작 대기 중... ($attempt/$max_attempts)"
        sleep 5
        ((attempt++))
    done
    
    if [ $attempt -gt $max_attempts ]; then
        echo "❌ Listmonk 시작 실패"
        exit 1
    fi
    
    # 기본 리스트 생성 (API 호출)
    echo "📋 기본 구독자 리스트 생성..."
    curl -s -X POST http://localhost:9000/api/lists \
        -u admin:admin123! \
        -H "Content-Type: application/json" \
        -d '{
            "name": "Daily Newsletter",
            "type": "public",
            "optin": "single",
            "tags": ["newsletter", "daily"]
        }' > /dev/null
    
    echo "✅ Listmonk 설정 완료"
}

# Activepieces 설정 확인
setup_activepieces() {
    echo "⚙️ Activepieces 설정 확인 중..."
    
    # Activepieces 접속 대기
    max_attempts=20
    attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s http://localhost:8080 > /dev/null; then
            echo "✅ Activepieces 접속 성공"
            break
        fi
        echo "⏳ Activepieces 시작 대기 중... ($attempt/$max_attempts)"
        sleep 5
        ((attempt++))
    done
    
    if [ $attempt -gt $max_attempts ]; then
        echo "❌ Activepieces 시작 실패"
        exit 1
    fi
    
    echo "✅ Activepieces 설정 완료"
}

# 테스트 실행
run_tests() {
    echo "🧪 시스템 테스트 실행 중..."
    
    # Node.js 의존성 설치
    if [ ! -d "node_modules" ]; then
        echo "📦 Node.js 의존성 설치 중..."
        npm install
    fi
    
    # 환경변수 로드 및 테스트 실행
    echo "🔍 연결 테스트..."
    node scripts/test-full-flow.js
    
    if [ $? -eq 0 ]; then
        echo "✅ 모든 테스트 통과"
    else
        echo "❌ 테스트 실패 - 로그를 확인하세요"
        exit 1
    fi
}

# 배포 후 정보 출력
show_deployment_info() {
    echo ""
    echo "🎉 배포 완료!"
    echo "=========================================="
    echo "📊 접속 정보:"
    echo "- Listmonk (뉴스레터 관리): http://localhost:9000"
    echo "  └ 계정: admin / admin123!"
    echo "- Activepieces (자동화): http://localhost:8080"
    echo ""
    echo "📋 다음 단계:"
    echo "1. AWS SES 설정 및 도메인 인증"
    echo "2. Airtable 베이스 생성 및 데이터 입력"
    echo "3. Activepieces에서 플로우 임포트"
    echo "4. 테스트 발송으로 검증"
    echo ""
    echo "🔧 관리 명령어:"
    echo "- 로그 확인: docker-compose logs -f"
    echo "- 재시작: docker-compose restart"
    echo "- 중지: docker-compose down"
    echo "- 완전 삭제: docker-compose down -v"
    echo ""
}

# 메인 실행
main() {
    check_requirements
    deploy_infrastructure
    setup_listmonk
    setup_activepieces
    run_tests
    show_deployment_info
}

# 스크립트 실행
if [ "$1" = "--skip-tests" ]; then
    check_requirements
    deploy_infrastructure
    setup_listmonk
    setup_activepieces
    show_deployment_info
else
    main
fi
