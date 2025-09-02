#!/bin/bash

echo "🛠️ 개발 환경 설정 스크립트"
echo "=========================="

# Node.js 버전 확인
check_nodejs() {
    echo "📦 Node.js 버전 확인..."
    
    if ! command -v node &> /dev/null; then
        echo "❌ Node.js가 설치되지 않았습니다."
        echo "💡 Node.js 18+ 설치 후 다시 실행하세요."
        exit 1
    fi
    
    node_version=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$node_version" -lt 18 ]; then
        echo "❌ Node.js 18 이상이 필요합니다. 현재: $(node -v)"
        exit 1
    fi
    
    echo "✅ Node.js $(node -v) 확인 완료"
}

# 의존성 설치
install_dependencies() {
    echo "📦 의존성 설치 중..."
    
    if [ ! -f package.json ]; then
        echo "❌ package.json 파일이 없습니다."
        exit 1
    fi
    
    npm install
    
    if [ $? -eq 0 ]; then
        echo "✅ 의존성 설치 완료"
    else
        echo "❌ 의존성 설치 실패"
        exit 1
    fi
}

# 환경변수 설정
setup_environment() {
    echo "⚙️ 환경변수 설정..."
    
    if [ ! -f .env ]; then
        echo "📄 .env 파일 생성 중..."
        cp env.example .env
        echo "✅ .env 파일이 생성되었습니다."
        echo "🔧 .env 파일을 편집해서 API 키들을 입력하세요:"
        echo "   - AIRTABLE_API_KEY"
        echo "   - AIRTABLE_BASE_ID" 
        echo "   - OPENAI_API_KEY"
        echo "   - AWS SES 정보"
        echo ""
        read -p "설정을 완료했으면 Enter를 누르세요..."
    else
        echo "✅ .env 파일이 이미 존재합니다."
    fi
}

# 개발용 스크립트 실행 권한 설정
setup_scripts() {
    echo "🔧 스크립트 실행 권한 설정..."
    
    chmod +x *.sh
    chmod +x scripts/*.js 2>/dev/null || true
    
    echo "✅ 스크립트 권한 설정 완료"
}

# 개발 서버 시작
start_dev_services() {
    echo "🚀 개발용 서비스 시작..."
    
    # Docker 서비스만 시작 (Activepieces는 로컬에서 개발)
    docker-compose up -d postgres redis listmonk
    
    echo "⏳ 서비스 시작 대기..."
    sleep 30
    
    # 상태 확인
    if curl -s http://localhost:9000/api/health > /dev/null; then
        echo "✅ Listmonk 시작 완료"
    else
        echo "❌ Listmonk 시작 실패"
        docker-compose logs listmonk
        exit 1
    fi
}

# 개발용 테스트 실행
run_dev_tests() {
    echo "🧪 개발 테스트 실행..."
    
    # 환경변수 로드
    source .env
    
    # 기본 연결 테스트
    echo "🔍 기본 연결 테스트..."
    node -e "
        const { testRSSOnly } = require('./scripts/test-full-flow.js');
        testRSSOnly().then(() => console.log('✅ RSS 테스트 성공')).catch(e => {
            console.error('❌ RSS 테스트 실패:', e.message);
            process.exit(1);
        });
    "
    
    echo "✅ 개발 환경 준비 완료!"
}

# VS Code 설정 생성
create_vscode_config() {
    echo "💻 VS Code 설정 생성..."
    
    mkdir -p .vscode
    
    # launch.json (디버깅 설정)
    cat > .vscode/launch.json << 'EOF'
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Test Full Flow",
            "type": "node",
            "request": "launch",
            "program": "${workspaceFolder}/scripts/test-full-flow.js",
            "args": ["full"],
            "env": {
                "NODE_ENV": "development"
            },
            "console": "integratedTerminal",
            "envFile": "${workspaceFolder}/.env"
        },
        {
            "name": "Test RSS Only", 
            "type": "node",
            "request": "launch",
            "program": "${workspaceFolder}/scripts/test-full-flow.js",
            "args": ["rss"],
            "envFile": "${workspaceFolder}/.env"
        }
    ]
}
EOF

    # settings.json
    cat > .vscode/settings.json << 'EOF'
{
    "files.exclude": {
        "node_modules": true,
        "*.log": true,
        "logs_*": true
    },
    "search.exclude": {
        "node_modules": true,
        "*.log": true
    },
    "editor.formatOnSave": true,
    "editor.defaultFormatter": "esbenp.prettier-vscode"
}
EOF

    # extensions.json (추천 확장)
    cat > .vscode/extensions.json << 'EOF'
{
    "recommendations": [
        "esbenp.prettier-vscode",
        "ms-vscode.vscode-json",
        "bradlc.vscode-tailwindcss",
        "formulahendry.auto-rename-tag"
    ]
}
EOF

    echo "✅ VS Code 설정 생성 완료"
}

# 메인 실행
main() {
    check_nodejs
    setup_environment
    install_dependencies
    setup_scripts
    create_vscode_config
    start_dev_services
    run_dev_tests
    
    echo ""
    echo "🎉 개발 환경 설정 완료!"
    echo "========================"
    echo "📊 접속 정보:"
    echo "- Listmonk: http://localhost:9000 (admin/admin123!)"
    echo "- PostgreSQL: localhost:5432 (listmonk/listmonk_password_2024)"
    echo ""
    echo "🔧 개발 명령어:"
    echo "- 전체 테스트: npm run test"
    echo "- RSS 테스트: node scripts/test-full-flow.js rss"
    echo "- 템플릿 테스트: node scripts/test-full-flow.js template"
    echo "- 개발 서버: npm run dev"
    echo ""
    echo "📝 다음 단계:"
    echo "1. .env 파일에 실제 API 키 입력"
    echo "2. Airtable 베이스 생성"
    echo "3. AWS SES 설정"
    echo "4. Activepieces 플로우 구성"
}

# 옵션 처리
case "$1" in
    "--minimal")
        check_nodejs
        install_dependencies
        setup_scripts
        echo "✅ 최소 설정 완료"
        ;;
    "--test-only")
        source .env
        run_dev_tests
        ;;
    *)
        main
        ;;
esac
