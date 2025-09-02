const mjml2html = require('mjml');
const Handlebars = require('handlebars');
const fs = require('fs');
const path = require('path');

// Handlebars 헬퍼 등록
Handlebars.registerHelper('index_plus_1', function(value) {
    return parseInt(value) + 1;
});

Handlebars.registerHelper('format_date', function(date, format) {
    const d = new Date(date);
    if (format === 'korean') {
        return d.toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'long', 
            day: 'numeric',
            weekday: 'long'
        });
    }
    return d.toLocaleDateString();
});

class TemplateRenderer {
    constructor() {
        this.templatePath = path.join(__dirname, '../templates/newsletter-template.mjml');
        this.template = null;
        this.loadTemplate();
    }

    loadTemplate() {
        try {
            const templateContent = fs.readFileSync(this.templatePath, 'utf8');
            this.template = Handlebars.compile(templateContent);
        } catch (error) {
            throw new Error(`템플릿 로드 실패: ${error.message}`);
        }
    }

    renderNewsletter(data) {
        if (!this.template) {
            throw new Error('템플릿이 로드되지 않았습니다.');
        }

        // 템플릿 데이터 준비
        const templateData = {
            subject: data.subject,
            preheader: data.preheader,
            current_date: this.formatDate(new Date()),
            intro_md: data.intro_md,
            outro_md: data.outro_md,
            tldr_on: data.tldr_on,
            tldr_summary: data.tldr_summary,
            bullets_on: data.bullets_on,
            news_items: this.processNewsItems(data.news_items),
            UnsubscribeURL: data.unsubscribe_url || '{{UnsubscribeURL}}'
        };

        try {
            // MJML 렌더링
            const mjmlContent = this.template(templateData);
            const { html, errors } = mjml2html(mjmlContent, {
                keepComments: false,
                beautify: true
            });

            if (errors.length > 0) {
                console.warn('MJML 경고:', errors);
            }

            return {
                html: html,
                mjml: mjmlContent,
                errors: errors
            };
        } catch (error) {
            throw new Error(`템플릿 렌더링 실패: ${error.message}`);
        }
    }

    processNewsItems(items) {
        return items.map((item, index) => ({
            ...item,
            index: index,
            published_date: this.formatDate(item.published_date),
            summary_bullets: this.parseBullets(item.summary),
            summary_text: this.extractTldr(item.summary)
        }));
    }

    parseBullets(summary) {
        // "TL;DR: ... \n- bullet1\n- bullet2" 형식에서 불릿 추출
        const lines = summary.split('\n');
        const bullets = [];
        
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('- ')) {
                bullets.push(trimmed.substring(2));
            }
        }
        
        return bullets;
    }

    extractTldr(summary) {
        // TL;DR 부분만 추출
        const tldrMatch = summary.match(/TL;DR:\s*(.+?)(?:\n|$)/);
        return tldrMatch ? tldrMatch[1].trim() : summary.substring(0, 200) + '...';
    }

    formatDate(date) {
        return new Date(date).toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
        });
    }


}

module.exports = TemplateRenderer;
