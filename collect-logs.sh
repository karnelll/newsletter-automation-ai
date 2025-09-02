#!/bin/bash

# 로그 수집 스크립트
echo "📋 시스템 로그 수집 중..."

# 타임스탬프 생성
timestamp=$(date +"%Y%m%d_%H%M%S")
log_dir="logs_${timestamp}"
mkdir -p "$log_dir"

echo "📁 로그 디렉토리: $log_dir"

# Docker 상태 정보
echo "🐳 Docker 상태 수집 중..."
docker-compose ps > "$log_dir/docker_status.txt"
docker system df > "$log_dir/docker_disk_usage.txt"
docker stats --no-stream > "$log_dir/docker_stats.txt"

# 서비스별 로그 수집
echo "📄 서비스 로그 수집 중..."
docker-compose logs --tail=1000 postgres > "$log_dir/postgres.log" 2>&1
docker-compose logs --tail=1000 listmonk > "$log_dir/listmonk.log" 2>&1
docker-compose logs --tail=1000 activepieces > "$log_dir/activepieces.log" 2>&1
docker-compose logs --tail=1000 redis > "$log_dir/redis.log" 2>&1

# 최근 에러 로그만 추출
echo "🚨 에러 로그 추출 중..."
docker-compose logs --since="24h" 2>&1 | grep -i error > "$log_dir/recent_errors.log"

# 시스템 정보
echo "💻 시스템 정보 수집 중..."
uname -a > "$log_dir/system_info.txt"
df -h > "$log_dir/disk_usage.txt"
free -h > "$log_dir/memory_usage.txt"

# 네트워크 연결 테스트
echo "🌐 네트워크 테스트 중..."
{
    echo "=== Airtable API 테스트 ==="
    curl -s -I "https://api.airtable.com/v0/meta/bases" -H "Authorization: Bearer ${AIRTABLE_API_KEY}"
    echo ""
    
    echo "=== OpenAI API 테스트 ==="
    curl -s -I "https://api.openai.com/v1/models" -H "Authorization: Bearer ${OPENAI_API_KEY}"
    echo ""
    
    echo "=== AWS SES SMTP 테스트 ==="
    timeout 5 bash -c "</dev/tcp/email-smtp.ap-northeast-2.amazonaws.com/587" && echo "SMTP 연결 성공" || echo "SMTP 연결 실패"
    echo ""
} > "$log_dir/network_tests.txt" 2>&1

# 설정 파일 백업 (민감정보 제외)
echo "⚙️ 설정 파일 백업 중..."
cp docker-compose.yml "$log_dir/"
cp listmonk/config.toml "$log_dir/"
# .env 파일은 민감정보 제거 후 백업
grep -v "API_KEY\|PASSWORD\|SECRET" .env > "$log_dir/env_sanitized.txt" 2>/dev/null || echo "# .env 파일 없음" > "$log_dir/env_sanitized.txt"

# 압축 파일 생성
echo "🗜️ 로그 압축 중..."
tar -czf "newsletter_logs_${timestamp}.tar.gz" "$log_dir"

# 임시 디렉토리 정리
rm -rf "$log_dir"

echo "✅ 로그 수집 완료: newsletter_logs_${timestamp}.tar.gz"
echo ""
echo "📧 문제 신고 시 이 파일을 첨부해주세요."
echo "⚠️ 민감정보는 제거되었지만, 공유 전 한번 더 확인하세요."
