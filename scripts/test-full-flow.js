// 전체 플로우 테스트 스크립트
require('dotenv').config();
const RSSCollector = require('../activepieces/rss-collector');
const LLMSummarizer = require('../activepieces/llm-summarizer');
const TemplateRenderer = require('../utils/template-renderer');
const AirtableAPI = require('../activepieces/airtable-api');
const ListmonkAPI = require('../activepieces/listmonk-api');

async function testFullFlow() {
    console.log('🧪 전체 플로우 테스트 시작\n');

    try {
        // 1. 환경변수 확인
        console.log('1️⃣ 환경변수 확인...');
        const requiredEnvs = [
            'AIRTABLE_API_KEY', 'AIRTABLE_BASE_ID',
            'LISTMONK_URL', 'LISTMONK_USERNAME', 'LISTMONK_PASSWORD',
            'OPENAI_API_KEY'
        ];
        
        const missing = requiredEnvs.filter(env => !process.env[env]);
        if (missing.length > 0) {
            throw new Error(`필수 환경변수 누락: ${missing.join(', ')}`);
        }
        console.log('✅ 환경변수 확인 완료\n');

        // 2. Airtable 연결 테스트
        console.log('2️⃣ Airtable 연결 테스트...');
        const airtable = new AirtableAPI(process.env.AIRTABLE_API_KEY, process.env.AIRTABLE_BASE_ID);
        const config = await airtable.getConfig();
        const feeds = await airtable.getActiveFeeds();
        console.log(`✅ 설정 로드: ${Object.keys(config).length}개 항목`);
        console.log(`✅ 활성 피드: ${feeds.length}개\n`);

        // 3. RSS 수집 테스트
        console.log('3️⃣ RSS 수집 테스트...');
        const rssCollector = new RSSCollector();
        const { items: rawItems, errors } = await rssCollector.collectFeeds(feeds.slice(0, 2)); // 처음 2개만 테스트
        console.log(`✅ 수집된 아이템: ${rawItems.length}개`);
        if (errors.length > 0) {
            console.warn(`⚠️ 피드 에러: ${errors.length}개`);
        }

        if (rawItems.length === 0) {
            throw new Error('수집된 아이템이 없습니다.');
        }

        // 4. 중복 제거 및 필터링
        console.log('4️⃣ 아이템 필터링...');
        const filteredItems = rssCollector.deduplicateAndSort(rawItems, 3); // 테스트용 3개만
        console.log(`✅ 필터링 후: ${filteredItems.length}개\n`);

        // 5. LLM 요약 테스트
        console.log('5️⃣ LLM 요약 테스트...');
        const llmSummarizer = new LLMSummarizer(process.env.OPENAI_API_KEY);
        const { items: summarizedItems, total_tokens } = await llmSummarizer.summarizeBatch(filteredItems);
        console.log(`✅ 요약 완료: ${summarizedItems.length}개, 토큰: ${total_tokens}개`);
        
        // 요약 결과 샘플 출력
        if (summarizedItems.length > 0) {
            console.log('\n📋 요약 샘플:');
            console.log(`제목: ${summarizedItems[0].title}`);
            console.log(`요약: ${summarizedItems[0].summary.substring(0, 200)}...\n`);
        }

        // 6. 전체 TL;DR 생성
        console.log('6️⃣ 뉴스레터 TL;DR 생성...');
        const newsletterTldr = await llmSummarizer.generateNewsletterTldr(summarizedItems);
        console.log(`✅ TL;DR: ${newsletterTldr}\n`);

        // 7. 템플릿 렌더링 테스트
        console.log('7️⃣ 템플릿 렌더링 테스트...');
        const templateRenderer = new TemplateRenderer();
        const emailContent = templateRenderer.renderNewsletter({
            subject: config.subject_a,
            preheader: config.preheader,
            intro_md: config.intro_md,
            outro_md: config.outro_md,
            tldr_on: config.tldr_on,
            tldr_summary: newsletterTldr,
            bullets_on: config.bullets_on,
            news_items: summarizedItems
        });
        
        console.log(`✅ HTML 생성: ${emailContent.html.length} 문자`);
        if (emailContent.errors.length > 0) {
            console.warn(`⚠️ MJML 경고: ${emailContent.errors.length}개`);
        }

        // 8. Listmonk 연결 테스트
        console.log('8️⃣ Listmonk 연결 테스트...');
        const listmonk = new ListmonkAPI(
            process.env.LISTMONK_URL,
            process.env.LISTMONK_USERNAME,
            process.env.LISTMONK_PASSWORD
        );
        
        const connected = await listmonk.testConnection();
        if (!connected) {
            throw new Error('Listmonk 연결 실패');
        }

        const lists = await listmonk.getLists();
        console.log(`✅ Listmonk 연결 성공, 리스트: ${lists.length}개\n`);

        // 9. 미리보기 생성 (실제 발송 없이)
        console.log('9️⃣ 미리보기 생성...');
        const preview = await listmonk.generatePreview(emailContent.html);
        console.log(`✅ 미리보기 생성: ${preview.preview_url}`);

        // 임시 캠페인 정리
        setTimeout(async () => {
            await listmonk.deleteTempCampaign(preview.campaign_id);
        }, 10000);

        // 10. 테스트 결과 요약
        console.log('\n🎉 전체 플로우 테스트 성공!');
        console.log('='.repeat(50));
        console.log(`📊 테스트 결과 요약:`);
        console.log(`- 피드 수집: ${feeds.length}개 중 ${rawItems.length}개 아이템`);
        console.log(`- 필터링: ${filteredItems.length}개 선택`);
        console.log(`- LLM 요약: ${total_tokens} 토큰 사용`);
        console.log(`- 템플릿: ${emailContent.html.length} 문자 HTML 생성`);
        console.log(`- 미리보기: ${preview.preview_url}`);
        console.log('='.repeat(50));

        return {
            status: 'success',
            summary: {
                feeds_count: feeds.length,
                items_collected: rawItems.length,
                items_filtered: filteredItems.length,
                tokens_used: total_tokens,
                html_size: emailContent.html.length,
                preview_url: preview.preview_url
            }
        };

    } catch (error) {
        console.error('\n❌ 테스트 실패:', error.message);
        console.error('스택 트레이스:', error.stack);
        
        return {
            status: 'failed',
            error: error.message
        };
    }
}

// 개별 컴포넌트 테스트 함수들
async function testRSSOnly() {
    console.log('📡 RSS 수집만 테스트...');
    
    const testFeeds = [
        {
            name: 'GeekNews',
            url: 'https://news.hada.io/rss',
            active: true,
            weight: 1,
            tags: ['tech']
        }
    ];

    const collector = new RSSCollector();
    const result = await collector.collectFeeds(testFeeds);
    
    console.log(`결과: ${result.items.length}개 아이템 수집`);
    if (result.items.length > 0) {
        console.log('샘플:', result.items[0].title);
    }
}

async function testLLMOnly() {
    console.log('🤖 LLM 요약만 테스트...');
    
    const testItem = {
        title: 'OpenAI GPT-4 Turbo 출시',
        content: 'OpenAI가 새로운 GPT-4 Turbo 모델을 발표했습니다. 이 모델은 기존보다 빠르고 저렴하며, 더 긴 컨텍스트를 지원합니다.',
        link: 'https://example.com/news'
    };

    const summarizer = new LLMSummarizer(process.env.OPENAI_API_KEY);
    const result = await summarizer.summarizeItem(testItem);
    
    console.log('요약 결과:');
    console.log(result.summary);
}

async function testTemplateOnly() {
    console.log('📧 템플릿 렌더링만 테스트...');
    
    const testData = {
        subject: '테스트 뉴스레터',
        preheader: '테스트 프리헤더',
        intro_md: '안녕하세요! 테스트입니다.',
        outro_md: '좋은 하루 되세요!',
        tldr_on: true,
        tldr_summary: '오늘은 AI 관련 뉴스가 많았습니다.',
        bullets_on: true,
        news_items: [
            {
                title: '테스트 뉴스 1',
                source: '테스트 소스',
                published_date: new Date(),
                summary: 'TL;DR: 테스트 요약\n- 포인트 1\n- 포인트 2',
                clean_link: 'https://example.com'
            }
        ]
    };

    const renderer = new TemplateRenderer();
    const result = renderer.renderNewsletter(testData);
    
    console.log(`HTML 생성: ${result.html.length} 문자`);
    console.log(`MJML 에러: ${result.errors.length}개`);
}

// CLI 실행
if (require.main === module) {
    const command = process.argv[2];
    
    switch (command) {
        case 'full':
            testFullFlow();
            break;
        case 'rss':
            testRSSOnly();
            break;
        case 'llm':
            testLLMOnly();
            break;
        case 'template':
            testTemplateOnly();
            break;
        default:
            console.log('사용법: node test-full-flow.js [full|rss|llm|template]');
            testFullFlow(); // 기본값
    }
}

module.exports = { testFullFlow, testRSSOnly, testLLMOnly, testTemplateOnly };
