// Listmonk API 연동 모듈
const axios = require('axios');

class ListmonkAPI {
    constructor(baseUrl, username, password) {
        this.baseUrl = baseUrl.replace(/\/$/, ''); // 끝 슬래시 제거
        this.auth = {
            username: username,
            password: password
        };
        
        this.client = axios.create({
            baseURL: this.baseUrl,
            auth: this.auth,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
    }

    // 구독자 목록 조회
    async getSubscribers(listId = null) {
        try {
            const params = listId ? { list_id: listId } : {};
            const response = await this.client.get('/api/subscribers', { params });
            return response.data.data;
        } catch (error) {
            throw new Error(`구독자 조회 실패: ${error.response?.data?.message || error.message}`);
        }
    }

    // 리스트 조회
    async getLists() {
        try {
            const response = await this.client.get('/api/lists');
            return response.data.data;
        } catch (error) {
            throw new Error(`리스트 조회 실패: ${error.response?.data?.message || error.message}`);
        }
    }

    // 템플릿 조회
    async getTemplates() {
        try {
            const response = await this.client.get('/api/templates');
            return response.data.data;
        } catch (error) {
            throw new Error(`템플릿 조회 실패: ${error.response?.data?.message || error.message}`);
        }
    }

    // 캠페인 생성
    async createCampaign(campaignData) {
        try {
            console.log('📧 Listmonk 캠페인 생성 중...');
            
            const payload = {
                name: campaignData.name,
                subject: campaignData.subject,
                lists: campaignData.list_ids,
                type: 'regular',
                content_type: 'html',
                body: campaignData.html_content,
                headers: [
                    {
                        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
                    }
                ],
                tags: campaignData.tags || ['newsletter', 'automated']
            };

            const response = await this.client.post('/api/campaigns', payload);
            const campaign = response.data.data;
            
            console.log(`✅ 캠페인 생성 완료: ID ${campaign.id}`);
            return campaign;
        } catch (error) {
            console.error('캠페인 생성 실패:', error.response?.data);
            throw new Error(`캠페인 생성 실패: ${error.response?.data?.message || error.message}`);
        }
    }

    // 캠페인 발송
    async sendCampaign(campaignId) {
        try {
            console.log(`🚀 캠페인 발송 시작: ID ${campaignId}`);
            
            const response = await this.client.put(`/api/campaigns/${campaignId}/status`, {
                status: 'running'
            });
            
            console.log(`✅ 캠페인 발송 완료: ID ${campaignId}`);
            return response.data.data;
        } catch (error) {
            throw new Error(`캠페인 발송 실패: ${error.response?.data?.message || error.message}`);
        }
    }

    // 캠페인 상태 조회
    async getCampaignStatus(campaignId) {
        try {
            const response = await this.client.get(`/api/campaigns/${campaignId}`);
            return response.data.data;
        } catch (error) {
            throw new Error(`캠페인 상태 조회 실패: ${error.response?.data?.message || error.message}`);
        }
    }

    // 캠페인 통계 조회
    async getCampaignStats(campaignId) {
        try {
            const response = await this.client.get(`/api/campaigns/${campaignId}/stats`);
            return response.data.data;
        } catch (error) {
            console.warn(`캠페인 통계 조회 실패: ${error.message}`);
            return null;
        }
    }

    // 테스트 이메일 발송
    async sendTestEmail(campaignId, emails) {
        try {
            console.log(`🧪 테스트 이메일 발송: ${emails.join(', ')}`);
            
            const response = await this.client.post(`/api/campaigns/${campaignId}/test`, {
                subscribers: emails
            });
            
            console.log('✅ 테스트 이메일 발송 완료');
            return response.data;
        } catch (error) {
            throw new Error(`테스트 이메일 발송 실패: ${error.response?.data?.message || error.message}`);
        }
    }

    // 미리보기 HTML 생성 (캠페인 생성 없이)
    async generatePreview(htmlContent, templateId = null) {
        try {
            // 임시 캠페인 생성 (draft 상태)
            const lists = await this.getLists();
            const defaultListId = lists.find(list => list.type === 'public')?.id || lists[0]?.id;
            
            if (!defaultListId) {
                throw new Error('사용 가능한 리스트가 없습니다.');
            }

            const tempCampaign = await this.createCampaign({
                name: `Preview_${Date.now()}`,
                subject: '미리보기',
                list_ids: [defaultListId],
                html_content: htmlContent,
                tags: ['preview', 'temp']
            });

            // 미리보기 URL 생성
            const previewUrl = `${this.baseUrl}/campaigns/${tempCampaign.id}/preview`;
            
            return {
                campaign_id: tempCampaign.id,
                preview_url: previewUrl,
                html_content: htmlContent
            };
        } catch (error) {
            throw new Error(`미리보기 생성 실패: ${error.message}`);
        }
    }

    // 임시 캠페인 삭제 (미리보기용)
    async deleteTempCampaign(campaignId) {
        try {
            await this.client.delete(`/api/campaigns/${campaignId}`);
            console.log(`🗑️ 임시 캠페인 삭제: ID ${campaignId}`);
        } catch (error) {
            console.warn(`임시 캠페인 삭제 실패: ${error.message}`);
        }
    }

    // A/B 테스트 캠페인 생성
    async createABCampaign(campaignDataA, campaignDataB, splitRatio = 50) {
        try {
            // 구독자 목록을 A/B로 분할
            const subscribers = await this.getSubscribers();
            const { groupA, groupB } = this.splitSubscribers(subscribers, splitRatio);

            // A 그룹 캠페인
            const campaignA = await this.createCampaign({
                ...campaignDataA,
                name: `${campaignDataA.name}_A`,
                tags: [...(campaignDataA.tags || []), 'ab_test', 'variant_a']
            });

            // B 그룹 캠페인  
            const campaignB = await this.createCampaign({
                ...campaignDataB,
                name: `${campaignDataB.name}_B`,
                tags: [...(campaignDataB.tags || []), 'ab_test', 'variant_b']
            });

            return {
                campaign_a: campaignA,
                campaign_b: campaignB,
                split_ratio: splitRatio,
                group_a_count: groupA.length,
                group_b_count: groupB.length
            };
        } catch (error) {
            throw new Error(`A/B 캠페인 생성 실패: ${error.message}`);
        }
    }

    // 구독자 A/B 분할
    splitSubscribers(subscribers, ratioA = 50) {
        const shuffled = [...subscribers].sort(() => Math.random() - 0.5);
        const splitIndex = Math.floor(shuffled.length * ratioA / 100);
        
        return {
            groupA: shuffled.slice(0, splitIndex),
            groupB: shuffled.slice(splitIndex)
        };
    }

    // 연결 테스트
    async testConnection() {
        try {
            const response = await this.client.get('/api/health');
            console.log('✅ Listmonk 연결 성공');
            return true;
        } catch (error) {
            console.error('❌ Listmonk 연결 실패:', error.message);
            return false;
        }
    }

    // 발송 통계 수집
    async collectSendingStats(campaignIds) {
        const stats = [];
        
        for (const campaignId of campaignIds) {
            try {
                const campaign = await this.getCampaignStatus(campaignId);
                const campaignStats = await this.getCampaignStats(campaignId);
                
                stats.push({
                    campaign_id: campaignId,
                    name: campaign.name,
                    subject: campaign.subject,
                    status: campaign.status,
                    created_at: campaign.created_at,
                    sent_at: campaign.sent_at,
                    subscriber_count: campaign.lists?.reduce((sum, list) => sum + list.subscriber_count, 0) || 0,
                    ...campaignStats
                });
            } catch (error) {
                console.warn(`캠페인 ${campaignId} 통계 수집 실패:`, error.message);
            }
        }
        
        return stats;
    }
}

module.exports = ListmonkAPI;
