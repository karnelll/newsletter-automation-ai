// LLM 요약 모듈
const OpenAI = require('openai');

class LLMSummarizer {
    constructor(apiKey, model = 'gpt-3.5-turbo') {
        this.client = new OpenAI({ apiKey });
        this.model = model;
        this.defaultPrompt = this.getDefaultPrompt();
    }

    getDefaultPrompt() {
        return `역할: 뉴스 요약 전문가
목표: 한국어 독자를 위한 간결하고 정확한 뉴스 요약

입력: 뉴스 기사 원문 텍스트
출력 형식:
TL;DR: [핵심 내용을 한 문장으로 요약]
- [핵심 포인트 1]
- [핵심 포인트 2]  
- [핵심 포인트 3]
- [핵심 포인트 4]
- [핵심 포인트 5]

규칙:
1. TL;DR은 반드시 한 문장으로 작성
2. 불릿 포인트는 5-8개, 각각 한 줄로 작성
3. 수치, 날짜, 고유명사는 정확히 유지
4. 과장이나 추측 금지, 사실만 전달
5. 링크나 이미지 설명 제외
6. 한국어 맞춤법 준수

예시:
TL;DR: 애플이 새로운 AI 칩셋을 발표하며 2024년 하반기 출시 예정이라고 밝혔다.
- 애플 M4 칩은 기존 대비 40% 빠른 AI 처리 성능 제공
- 신경망 엔진이 38 TOPS 연산 능력으로 업그레이드
- MacBook Pro와 iPad Pro에 우선 적용 예정
- 가격은 기존 모델과 동일하게 유지
- 개발자 베타는 6월부터 시작`;
    }

    // 단일 아이템 요약
    async summarizeItem(item, customPrompt = null) {
        try {
            const prompt = customPrompt || this.defaultPrompt;
            const content = this.prepareContent(item);
            
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    {
                        role: 'system',
                        content: prompt
                    },
                    {
                        role: 'user', 
                        content: `제목: ${item.title}\n\n내용:\n${content}`
                    }
                ],
                max_tokens: 500,
                temperature: 0.3
            });

            const summary = response.choices[0].message.content.trim();
            
            return {
                ...item,
                summary: summary,
                llm_tokens: response.usage.total_tokens,
                llm_model: this.model
            };
        } catch (error) {
            console.error(`요약 실패 (${item.title}):`, error.message);
            
            // 요약 실패 시 원본 일부 사용
            return {
                ...item,
                summary: this.createFallbackSummary(item),
                llm_tokens: 0,
                llm_error: error.message
            };
        }
    }

    // 배치 요약 (여러 아이템을 한 번에)
    async summarizeBatch(items, customPrompt = null) {
        console.log(`🤖 ${items.length}개 아이템 LLM 요약 시작...`);
        
        const promises = items.map(item => 
            this.summarizeItem(item, customPrompt)
        );
        
        const results = await Promise.allSettled(promises);
        
        const summarized = [];
        let totalTokens = 0;
        
        results.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                summarized.push(result.value);
                totalTokens += result.value.llm_tokens || 0;
            } else {
                console.error(`아이템 ${index} 요약 실패:`, result.reason);
                // 실패한 아이템도 fallback으로 포함
                summarized.push({
                    ...items[index],
                    summary: this.createFallbackSummary(items[index]),
                    llm_tokens: 0,
                    llm_error: result.reason.message
                });
            }
        });

        console.log(`✅ 요약 완료: ${summarized.length}개, 토큰 사용: ${totalTokens}`);
        
        return {
            items: summarized,
            total_tokens: totalTokens,
            success_count: summarized.filter(item => !item.llm_error).length,
            error_count: summarized.filter(item => item.llm_error).length
        };
    }

    // 전체 뉴스레터 TL;DR 생성
    async generateNewsletterTldr(items) {
        try {
            const headlines = items.map(item => `- ${item.title}`).join('\n');
            
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    {
                        role: 'system',
                        content: `오늘의 뉴스 헤드라인들을 보고 전체적인 흐름을 한 문장으로 요약해주세요. 
                        구체적인 사실보다는 전반적인 트렌드나 주요 이슈를 중심으로 작성하세요.`
                    },
                    {
                        role: 'user',
                        content: `오늘의 주요 뉴스:\n${headlines}`
                    }
                ],
                max_tokens: 100,
                temperature: 0.5
            });

            return response.choices[0].message.content.trim();
        } catch (error) {
            console.error('뉴스레터 TL;DR 생성 실패:', error);
            return `오늘 ${items.length}개의 주요 뉴스를 전해드립니다.`;
        }
    }

    // 콘텐츠 전처리
    prepareContent(item) {
        let content = item.content || '';
        
        // 길이 제한 (토큰 절약)
        if (content.length > 1500) {
            content = content.substring(0, 1500) + '...';
        }
        
        return content;
    }

    // LLM 실패 시 대체 요약 생성
    createFallbackSummary(item) {
        const content = item.content || '';
        const sentences = content.split(/[.!?]/).filter(s => s.trim().length > 10);
        
        // 첫 2-3 문장으로 간단 요약
        const summary = sentences.slice(0, 3).join('. ').trim();
        
        return `TL;DR: ${item.title}\n- ${summary || '상세 내용은 원문을 참조하세요.'}`;
    }

    // 텍스트 정제
    cleanText(text) {
        if (!text) return '';
        
        return text
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, '&') 
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&#39;/g, "'")
            .replace(/\s+/g, ' ')
            .trim();
    }

    // URL 정제
    cleanUrl(url) {
        try {
            // 상대 URL 처리
            if (url.startsWith('/')) {
                return url; // 상대 URL은 그대로 (나중에 base URL과 결합)
            }
            
            const urlObj = new URL(url);
            return urlObj.toString();
        } catch (error) {
            return url;
        }
    }
}

module.exports = LLMSummarizer;
