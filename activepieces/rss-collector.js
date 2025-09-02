// RSS 수집 및 정제 모듈
const Parser = require('rss-parser');
const cheerio = require('cheerio');
const { URL } = require('url');

class RSSCollector {
    constructor() {
        this.parser = new Parser({
            timeout: 10000,
            headers: {
                'User-Agent': 'Newsletter-Bot/1.0'
            }
        });
    }

    // 여러 RSS 피드 병렬 수집
    async collectFeeds(feeds) {
        console.log(`📡 ${feeds.length}개 피드 수집 시작...`);
        
        const promises = feeds
            .filter(feed => feed.active)
            .map(feed => this.collectSingleFeed(feed));
        
        const results = await Promise.allSettled(promises);
        
        const collected = [];
        const errors = [];
        
        results.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                collected.push(...result.value.items);
            } else {
                errors.push({
                    feed: feeds[index],
                    error: result.reason.message
                });
            }
        });

        console.log(`✅ 수집 완료: ${collected.length}개 아이템, ${errors.length}개 에러`);
        
        return {
            items: collected,
            errors: errors
        };
    }

    // 단일 RSS 피드 수집
    async collectSingleFeed(feed) {
        try {
            console.log(`🔍 피드 수집 중: ${feed.name}`);
            
            const feedData = await this.parser.parseURL(feed.url);
            const items = [];

            for (const item of feedData.items.slice(0, 20)) { // 최근 20개만
                const processedItem = await this.processItem(item, feed);
                if (processedItem) {
                    items.push(processedItem);
                }
            }

            return {
                feed: feed,
                items: items,
                success: true
            };
        } catch (error) {
            console.error(`❌ 피드 수집 실패 (${feed.name}):`, error.message);
            throw error;
        }
    }

    // 개별 아이템 처리
    async processItem(item, feed) {
        try {
            // 기본 정보 추출
            const title = this.cleanText(item.title);
            const link = this.cleanUrl(item.link);
            const publishedDate = new Date(item.pubDate || item.isoDate);
            
            // 24시간 이내 아이템만 필터링
            const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
            if (publishedDate < oneDayAgo) {
                return null;
            }

            // HTML 콘텐츠 정제
            const cleanContent = this.cleanHtmlContent(
                item.content || item.description || item.summary || ''
            );

            return {
                id: this.generateItemId(link),
                title: title,
                link: link,
                clean_link: this.removeTrackingParams(link),
                published_date: publishedDate,
                content: cleanContent,
                source: feed.name,
                source_weight: feed.weight,
                tags: feed.tags || [],
                raw_item: item
            };
        } catch (error) {
            console.error(`아이템 처리 실패:`, error);
            return null;
        }
    }

    // HTML 콘텐츠 정제
    cleanHtmlContent(html) {
        if (!html) return '';
        
        try {
            const $ = cheerio.load(html);
            
            // 불필요한 태그 제거
            $('script, style, noscript, iframe, embed, object').remove();
            $('img').remove(); // 이미지 제거 (텍스트만 추출)
            
            // 링크는 유지하되 텍스트만 추출
            $('a').each(function() {
                $(this).replaceWith($(this).text());
            });
            
            // 텍스트 추출 및 정제
            let text = $.text();
            
            // 공백 정리
            text = text
                .replace(/\s+/g, ' ') // 연속 공백 하나로
                .replace(/\n\s*\n/g, '\n') // 연속 줄바꿈 정리
                .trim();
            
            // 길이 제한 (LLM 토큰 절약)
            if (text.length > 2000) {
                text = text.substring(0, 2000) + '...';
            }
            
            return text;
        } catch (error) {
            console.error('HTML 정제 실패:', error);
            return html.substring(0, 500); // 실패 시 원본의 일부만
        }
    }

    // URL 추적 파라미터 제거
    removeTrackingParams(url) {
        try {
            const urlObj = new URL(url);
            const trackingParams = [
                'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
                'gclid', 'fbclid', 'msclkid', '_ga', 'mc_cid', 'mc_eid'
            ];
            
            trackingParams.forEach(param => {
                urlObj.searchParams.delete(param);
            });
            
            return urlObj.toString();
        } catch (error) {
            return url; // URL 파싱 실패 시 원본 반환
        }
    }

    // 텍스트 정제 (제목 등)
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

    // 아이템 고유 ID 생성 (중복 제거용)
    generateItemId(url) {
        // URL 기반 간단한 해시
        let hash = 0;
        for (let i = 0; i < url.length; i++) {
            const char = url.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(36);
    }

    // 중복 제거 및 우선순위 정렬
    deduplicateAndSort(items, maxItems = 8) {
        // URL 기반 중복 제거
        const uniqueItems = [];
        const seenUrls = new Set();
        
        for (const item of items) {
            const cleanUrl = this.removeTrackingParams(item.link);
            if (!seenUrls.has(cleanUrl)) {
                seenUrls.add(cleanUrl);
                uniqueItems.push(item);
            }
        }
        
        // 가중치 × 시간 기반 정렬
        const sortedItems = uniqueItems.sort((a, b) => {
            const scoreA = this.calculateItemScore(a);
            const scoreB = this.calculateItemScore(b);
            return scoreB - scoreA;
        });
        
        return sortedItems.slice(0, maxItems);
    }

    // 아이템 점수 계산 (가중치 + 시간)
    calculateItemScore(item) {
        const weight = item.source_weight || 1;
        const hoursSincePublished = (Date.now() - item.published_date.getTime()) / (1000 * 60 * 60);
        
        // 최근일수록 높은 점수, 가중치 적용
        const timeScore = Math.max(0, 24 - hoursSincePublished) / 24;
        return weight * timeScore;
    }
}

module.exports = RSSCollector;
