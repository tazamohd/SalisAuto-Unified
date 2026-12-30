/** BOARD-030: the campaigns page. Imported directly by the lazy screen that
 *  needs it, not through `repository.ts`, so it stays out of the entry chunk.
 *  Live only: the demo build sends nothing and invents no figures. */
import type { CampaignAudience, CampaignAudienceCount, CampaignOverview, CampaignSchedule, CampaignScheduled } from '@contract'
import type { CampaignAutomation } from '@contract/rules/campaigns'
import { API_URL } from './active'
import { apiUrl, request } from './http'

export interface CampaignsApi {
  overview(): Promise<CampaignOverview>
  audience(audience: CampaignAudience): Promise<CampaignAudienceCount>
  /** Saves the campaign with its time; the server's own job sends it. */
  schedule(campaign: CampaignSchedule): Promise<CampaignScheduled>
  cancel(id: string): Promise<void>
  automate(kind: CampaignAutomation, enabled: boolean): Promise<unknown>
}

export function createCampaignsApi(baseUrl: string): CampaignsApi {
  const root = `${baseUrl.replace(/\/$/, '')}/crm`
  return {
    async overview() {
      return request<CampaignOverview>(`${root}/campaign-overview`)
    },
    async audience({ groups, make }) {
      const url = apiUrl(`${root}/campaign-audience`)
      url.searchParams.set('groups', groups.join(','))
      if (make && groups.includes('make')) url.searchParams.set('make', make)
      return request<CampaignAudienceCount>(url.toString())
    },
    async schedule(campaign) {
      return request<CampaignScheduled>(`${root}/campaign-sends`, { method: 'POST', body: JSON.stringify(campaign) })
    },
    async cancel(id) {
      await request(`${root}/campaign-sends/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: '{}' })
    },
    async automate(kind, enabled) {
      return request(`${root}/campaign-automations/${kind}`, { method: 'PUT', body: JSON.stringify({ enabled }) })
    },
  }
}

export const campaignsApi: CampaignsApi | null = API_URL ? /* @__PURE__ */ createCampaignsApi(API_URL) : null
