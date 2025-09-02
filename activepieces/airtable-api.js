// Airtable API 연동 모듈
const Airtable = require('airtable');

class AirtableAPI {
    constructor(apiKey, baseId) {
        this.base = new Airtable({ apiKey }).base(baseId);
    }

    // 설정 조회 (config 테이블의 첫 번째 레코드)
    async getConfig() {
        try {
            const records = await this.base('config').select({
                maxRecords: 1
            }).firstPage();

            if (records.length === 0) {
                throw new Error('config 테이블에 설정이 없습니다.');
            }

            const config = records[0].fields;
            console.log('📋 설정 로드 완료');
            
            return {
                send_time: config.send_time || '07:30',
                timezone: config.timezone || 'Asia/Seoul',
                days_monday: config.days_monday || false,
                days_tuesday: config.days_tuesday || false,
                days_wednesday: config.days_wednesday || false,
                days_thursday: config.days_thursday || false,
                days_friday: config.days_friday || false,
                days_saturday: config.days_saturday || false,
                days_sunday: config.days_sunday || false,
                skip_holidays: config.skip_holidays || true,
                pause_today: config.pause_today || false,
                max_items: config.max_items || 8,
                subject: config.subject || '📰 오늘의 핵심 뉴스 요약',
                preheader: config.preheader || '',
                intro_md: config.intro_md || '',
                outro_md: config.outro_md || '',
                tldr_on: config.tldr_on !== false,
                bullets_on: config.bullets_on !== false,
                prompt_override: config.prompt_override || null,
                feeds_view: config.feeds_view || 'active'
            };
        } catch (error) {
            throw new Error(`설정 조회 실패: ${error.message}`);
        }
    }

    // 활성 피드 목록 조회
    async getActiveFeeds() {
        try {
            const records = await this.base('feeds').select({
                filterByFormula: '{active} = TRUE()',
                sort: [{ field: 'weight', direction: 'desc' }]
            }).all();

            const feeds = records.map(record => ({
                id: record.id,
                name: record.fields.name,
                url: record.fields.url,
                active: record.fields.active,
                weight: record.fields.weight || 1,
                tags: record.fields.tags || []
            }));

            console.log(`📡 활성 피드 ${feeds.length}개 로드`);
            return feeds;
        } catch (error) {
            throw new Error(`피드 조회 실패: ${error.message}`);
        }
    }

    // 휴일 목록 조회
    async getHolidays() {
        try {
            const records = await this.base('holidays').select({
                filterByFormula: '{active} = TRUE()'
            }).all();

            return records.map(record => ({
                id: record.id,
                date: record.fields.date,
                name: record.fields.name,
                type: record.fields.type,
                active: record.fields.active
            }));
        } catch (error) {
            console.warn('휴일 조회 실패:', error.message);
            return []; // 휴일 조회 실패해도 계속 진행
        }
    }

    // 실행 로그 생성
    async createRun(runData) {
        try {
            const record = await this.base('runs').create([
                {
                    fields: {
                        run_date: runData.run_date.toISOString(),
                        trigger_type: runData.trigger_type,
                        status: runData.status,
                        feeds_processed: runData.feeds_processed || 0,
                        items_collected: runData.items_collected || 0,
                        items_filtered: runData.items_filtered || 0,
                        llm_tokens_used: runData.llm_tokens_used || 0,
                        execution_time_seconds: runData.execution_time_seconds || 0,
                        error_message: runData.error_message || '',
                        campaign_id: runData.campaign_id || '',
                        preview_html: runData.preview_html || ''
                    }
                }
            ]);

            console.log('📝 실행 로그 기록 완료');
            return record[0];
        } catch (error) {
            console.error('실행 로그 기록 실패:', error);
        }
    }

    // 캠페인 로그 생성
    async createCampaign(campaignData) {
        try {
            const record = await this.base('campaigns').create([
                {
                    fields: {
                        campaign_id: campaignData.campaign_id,
                        subject: campaignData.subject,
                        scheduled_date: campaignData.scheduled_date,
                        scheduled_time: campaignData.scheduled_time,
                        sent_at: campaignData.sent_at.toISOString(),
                        status: campaignData.status,
                        subscriber_count: campaignData.subscriber_count || 0,
                        items_count: campaignData.items_count || 0
                    }
                }
            ]);

            return record[0];
        } catch (error) {
            console.error('캠페인 로그 기록 실패:', error);
        }
    }

    // 피드 상태 업데이트
    async updateFeed(feedId, updateData) {
        try {
            await this.base('feeds').update([
                {
                    id: feedId,
                    fields: {
                        last_fetched: updateData.last_fetched?.toISOString(),
                        last_item_count: updateData.last_item_count,
                        error_count: updateData.error_count,
                        last_error: updateData.last_error
                    }
                }
            ]);
        } catch (error) {
            throw new Error(`피드 업데이트 실패: ${error.message}`);
        }
    }

    // 캠페인 통계 업데이트 (주기적으로 실행)
    async updateCampaignStats(campaignId, stats) {
        try {
            // campaigns 테이블에서 해당 캠페인 찾기
            const records = await this.base('campaigns').select({
                filterByFormula: `{campaign_id} = "${campaignId}"`
            }).firstPage();

            if (records.length > 0) {
                await this.base('campaigns').update([
                    {
                        id: records[0].id,
                        fields: {
                            open_rate: stats.open_rate / 100, // 퍼센트를 소수로
                            click_rate: stats.click_rate / 100,
                            unsubscribe_count: stats.unsubscribes,
                            bounce_count: stats.bounces
                        }
                    }
                ]);
                
                console.log(`📊 캠페인 통계 업데이트: ${campaignId}`);
            }
        } catch (error) {
            console.error('캠페인 통계 업데이트 실패:', error);
        }
    }

    // 설정 변경 감지 및 동기화
    async syncConfigChanges() {
        try {
            const config = await this.getConfig();
            console.log('🔄 설정 동기화 완료');
            return config;
        } catch (error) {
            console.error('설정 동기화 실패:', error);
            throw error;
        }
    }
}

module.exports = AirtableAPI;
