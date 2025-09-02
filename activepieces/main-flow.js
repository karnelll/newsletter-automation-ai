// Activepieces 메인 플로우 - 뉴스레터 자동화
const RSSCollector = require('./rss-collector');
const LLMSummarizer = require('./llm-summarizer');
const ListmonkAPI = require('./listmonk-api');
const TemplateRenderer = require('../utils/template-renderer');
const AirtableAPI = require('./airtable-api');

class NewsletterFlow {
    constructor(config) {
        this.config = config;
        this.rssCollector = new RSSCollector();
        this.llmSummarizer = new LLMSummarizer(config.openai_api_key);
        this.listmonkAPI = new ListmonkAPI(
            config.listmonk_url,
            config.listmonk_username, 
            config.listmonk_password
        );
        this.templateRenderer = new TemplateRenderer();
        this.airtableAPI = new AirtableAPI(config.airtable_api_key, config.airtable_base_id);
    }

    // 메인 실행 함수
    async execute(trigger) {
        const runId = `run_${Date.now()}`;
        console.log(`🚀 뉴스레터 플로우 시작: ${runId}`);
        
        const startTime = Date.now();
        let runLog = {
            run_date: new Date(),
            trigger_type: trigger.type || 'scheduled',
            status: 'running'
        };

        try {
            // 1. 설정 로드
            console.log('📋 설정 로드 중...');
            const settings = await this.loadSettings();
            
            // 2. 발송 조건 확인
            if (!this.shouldSendToday(settings)) {
                console.log('⏭️ 오늘은 발송하지 않음 (휴일/설정)');
                runLog.status = 'skipped';
                await this.logRun(runLog);
                return { status: 'skipped', reason: '발송 조건 불충족' };
            }

            // 3. RSS 피드 수집
            console.log('📡 RSS 피드 수집 중...');
            const feeds = await this.airtableAPI.getActiveFeeds();
            const { items: rawItems, errors: feedErrors } = await this.rssCollector.collectFeeds(feeds);
            
            runLog.feeds_processed = feeds.length;
            runLog.items_collected = rawItems.length;

            if (rawItems.length === 0) {
                throw new Error('수집된 뉴스 아이템이 없습니다.');
            }

            // 4. 중복 제거 및 필터링
            console.log('🔍 아이템 필터링 및 정렬 중...');
            const filteredItems = this.rssCollector.deduplicateAndSort(rawItems, settings.max_items);
            runLog.items_filtered = filteredItems.length;

            // 5. LLM 요약
            console.log('🤖 LLM 요약 생성 중...');
            const { items: summarizedItems, total_tokens } = await this.llmSummarizer.summarizeBatch(
                filteredItems, 
                settings.prompt_override
            );
            runLog.llm_tokens_used = total_tokens;

            // 6. 전체 TL;DR 생성
            const newsletterTldr = await this.llmSummarizer.generateNewsletterTldr(summarizedItems);

            // 7. 이메일 템플릿 렌더링
            console.log('📧 이메일 템플릿 렌더링 중...');
            const emailContent = this.renderEmailContent(settings, summarizedItems, newsletterTldr);

            // 8. 캠페인 처리
            const campaigns = await this.handleCampaign(settings, emailContent);

            // 9. 캠페인 발송
            console.log('🚀 캠페인 발송 중...');
            const sendResults = await this.sendCampaigns(campaigns);

            // 10. 결과 로깅
            const executionTime = (Date.now() - startTime) / 1000;
            runLog = {
                ...runLog,
                status: 'success',
                execution_time_seconds: executionTime,
                campaign_id: sendResults.map(r => r.campaign_id).join(','),
                preview_html: emailContent.html
            };

            await this.logRun(runLog);
            await this.logCampaigns(sendResults, settings);

            console.log(`✅ 뉴스레터 플로우 완료: ${executionTime}초`);
            
            return {
                status: 'success',
                run_id: runId,
                items_processed: summarizedItems.length,
                campaigns_sent: sendResults.length,
                execution_time: executionTime,
                tokens_used: total_tokens
            };

        } catch (error) {
            console.error('❌ 플로우 실행 실패:', error);
            
            runLog.status = 'failed';
            runLog.error_message = error.message;
            runLog.execution_time_seconds = (Date.now() - startTime) / 1000;
            
            await this.logRun(runLog);
            
            throw error;
        }
    }

    // 설정 로드
    async loadSettings() {
        const config = await this.airtableAPI.getConfig();
        const holidays = await this.airtableAPI.getHolidays();
        
        return {
            ...config,
            holidays: holidays.filter(h => h.active)
        };
    }

    // 오늘 발송 여부 확인
    shouldSendToday(settings) {
        const now = new Date();
        const today = now.getDay(); // 0=일요일, 1=월요일, ...
        
        // 일시정지 확인
        if (settings.pause_today) {
            return false;
        }

        // 요일 확인
        const dayFields = [
            'days_sunday', 'days_monday', 'days_tuesday', 'days_wednesday',
            'days_thursday', 'days_friday', 'days_saturday'
        ];
        
        if (!settings[dayFields[today]]) {
            return false;
        }

        // 휴일 확인
        if (settings.skip_holidays) {
            const todayStr = now.toISOString().split('T')[0];
            const isHoliday = settings.holidays.some(h => 
                h.date === todayStr && h.active
            );
            
            if (isHoliday) {
                return false;
            }
        }

        return true;
    }

    // 이메일 콘텐츠 렌더링
    renderEmailContent(settings, items, tldr) {
        const templateData = {
            subject: settings.subject,
            preheader: settings.preheader,
            intro_md: settings.intro_md,
            outro_md: settings.outro_md,
            tldr_on: settings.tldr_on,
            tldr_summary: tldr,
            bullets_on: settings.bullets_on,
            news_items: items
        };

        return this.templateRenderer.renderNewsletter(templateData);
    }

    // 단일 캠페인 처리
    async handleCampaign(settings, emailContent) {
        // 단일 캠페인 모드
        return [{
            subject: settings.subject,
            content: emailContent
        }];
    }

    // 캠페인 발송
    async sendCampaigns(campaigns) {
        const results = [];
        const lists = await this.listmonkAPI.getLists();
        const defaultListId = lists.find(list => list.type === 'public')?.id;

        if (!defaultListId) {
            throw new Error('발송할 리스트가 없습니다.');
        }

        for (const campaign of campaigns) {
            try {
                const campaignName = `Newsletter_${new Date().toISOString().split('T')[0]}`;
                
                // 캠페인 생성
                const createdCampaign = await this.listmonkAPI.createCampaign({
                    name: campaignName,
                    subject: campaign.subject,
                    list_ids: [defaultListId],
                    html_content: campaign.content.html,
                    tags: ['newsletter', 'automated']
                });

                // 즉시 발송 또는 예약
                await this.listmonkAPI.sendCampaign(createdCampaign.id);

                results.push({
                    campaign_id: createdCampaign.id,
                    subject: campaign.subject,
                    status: 'sent'
                });

            } catch (error) {
                console.error(`캠페인 발송 실패:`, error);
                results.push({
                    subject: campaign.subject,
                    status: 'failed',
                    error: error.message
                });
            }
        }

        return results;
    }

    // 실행 로그 기록
    async logRun(runData) {
        try {
            await this.airtableAPI.createRun(runData);
        } catch (error) {
            console.error('실행 로그 기록 실패:', error);
        }
    }

    // 캠페인 로그 기록
    async logCampaigns(sendResults, settings) {
        try {
            for (const result of sendResults) {
                await this.airtableAPI.createCampaign({
                    campaign_id: result.campaign_id,
                    subject: result.subject,
                    variant: result.variant,
                    scheduled_date: new Date().toISOString().split('T')[0],
                    scheduled_time: settings.send_time,
                    sent_at: new Date(),
                    status: result.status
                });
            }
        } catch (error) {
            console.error('캠페인 로그 기록 실패:', error);
        }
    }

    // 수동 트리거 처리
    async handleManualTrigger(action, params = {}) {
        switch (action) {
            case 'send_now':
                return await this.execute({ type: 'manual' });
                
            case 'preview':
                return await this.generatePreview(params.date);
                
            case 'test_email':
                return await this.sendTestEmail(params.email);
                
            case 'test_feeds':
                return await this.testFeeds(params.feed_ids);
                
            default:
                throw new Error(`알 수 없는 액션: ${action}`);
        }
    }

    // 미리보기 생성
    async generatePreview(targetDate = null) {
        console.log('👁️ 미리보기 생성 중...');
        
        const settings = await this.loadSettings();
        const feeds = await this.airtableAPI.getActiveFeeds();
        
        // 특정 날짜의 아이템 시뮬레이션 (개발/테스트용)
        const { items } = await this.rssCollector.collectFeeds(feeds);
        const filteredItems = this.rssCollector.deduplicateAndSort(items, settings.max_items);
        const { items: summarizedItems } = await this.llmSummarizer.summarizeBatch(filteredItems);
        const tldr = await this.llmSummarizer.generateNewsletterTldr(summarizedItems);
        
        const emailContent = this.renderEmailContent(settings, summarizedItems, tldr);
        const preview = await this.listmonkAPI.generatePreview(emailContent.html);
        
        return {
            status: 'preview_generated',
            preview_url: preview.preview_url,
            items_count: summarizedItems.length,
            html_content: emailContent.html
        };
    }

    // 테스트 이메일 발송
    async sendTestEmail(email) {
        console.log(`🧪 테스트 이메일 발송: ${email}`);
        
        const preview = await this.generatePreview();
        await this.listmonkAPI.sendTestEmail(preview.campaign_id, [email]);
        
        // 임시 캠페인 정리
        setTimeout(() => {
            this.listmonkAPI.deleteTempCampaign(preview.campaign_id);
        }, 5000);
        
        return {
            status: 'test_sent',
            email: email
        };
    }

    // 피드 테스트
    async testFeeds(feedIds = null) {
        console.log('🔧 피드 테스트 중...');
        
        const feeds = await this.airtableAPI.getActiveFeeds();
        const testFeeds = feedIds ? 
            feeds.filter(f => feedIds.includes(f.id)) : 
            feeds;

        const results = [];
        
        for (const feed of testFeeds) {
            try {
                const result = await this.rssCollector.collectSingleFeed(feed);
                results.push({
                    feed_id: feed.id,
                    feed_name: feed.name,
                    status: 'success',
                    items_count: result.items.length,
                    last_item_date: result.items[0]?.published_date || null
                });
            } catch (error) {
                results.push({
                    feed_id: feed.id,
                    feed_name: feed.name,
                    status: 'failed',
                    error: error.message
                });
            }
        }

        // 결과를 Airtable에 업데이트
        await this.updateFeedStatus(results);

        return {
            status: 'feeds_tested',
            results: results
        };
    }

    // 피드 상태 업데이트
    async updateFeedStatus(testResults) {
        for (const result of testResults) {
            try {
                await this.airtableAPI.updateFeed(result.feed_id, {
                    last_fetched: new Date(),
                    last_item_count: result.items_count || 0,
                    error_count: result.status === 'failed' ? 1 : 0,
                    last_error: result.error || null
                });
            } catch (error) {
                console.warn(`피드 상태 업데이트 실패 (${result.feed_id}):`, error);
            }
        }
    }
}

// Activepieces 트리거 함수들
module.exports = {
    // 정시 발송 트리거 (CRON)
    scheduledTrigger: async (trigger) => {
        const flow = new NewsletterFlow({
            openai_api_key: process.env.OPENAI_API_KEY,
            listmonk_url: process.env.LISTMONK_URL,
            listmonk_username: process.env.LISTMONK_USERNAME,
            listmonk_password: process.env.LISTMONK_PASSWORD,
            airtable_api_key: process.env.AIRTABLE_API_KEY,
            airtable_base_id: process.env.AIRTABLE_BASE_ID
        });

        return await flow.execute({ type: 'scheduled' });
    },

    // 웹훅 트리거 (수동 액션)
    webhookTrigger: async (trigger) => {
        const { action, ...params } = trigger.body;
        
        const flow = new NewsletterFlow({
            openai_api_key: process.env.OPENAI_API_KEY,
            listmonk_url: process.env.LISTMONK_URL,
            listmonk_username: process.env.LISTMONK_USERNAME,
            listmonk_password: process.env.LISTMONK_PASSWORD,
            airtable_api_key: process.env.AIRTABLE_API_KEY,
            airtable_base_id: process.env.AIRTABLE_BASE_ID
        });

        return await flow.handleManualTrigger(action, params);
    },

    // 테스트 트리거
    testTrigger: async (trigger) => {
        console.log('🧪 테스트 모드로 실행');
        
        const flow = new NewsletterFlow({
            openai_api_key: process.env.OPENAI_API_KEY,
            listmonk_url: process.env.LISTMONK_URL,
            listmonk_username: process.env.LISTMONK_USERNAME,
            listmonk_password: process.env.LISTMONK_PASSWORD,
            airtable_api_key: process.env.AIRTABLE_API_KEY,
            airtable_base_id: process.env.AIRTABLE_BASE_ID
        });

        // 테스트용 미리보기만 생성
        return await flow.generatePreview();
    }
};
