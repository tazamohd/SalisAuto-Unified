/** The workshop's side of the insurer claim flow: hand a repair case to a
 *  linked insurer and read back what the insurer decided
 *  (`server/src/partner/insurer/workshop-routes.ts`, module `insurance`).
 *
 *  Live only, like every repair-case lifecycle API: sending a file is a server
 *  transition under RLS, the policyholder's recorded consent and the link
 *  state, and a mock that "sent" one would be the fake completion this seam
 *  refuses. Null without `VITE_API_URL`; the screens say so. */
import type {
  InsurerHandoverOptions,
  InsurerReviewForWorkshop,
  InsurerReviewList,
  InsurerReviewsForCase,
} from '@contract'
import { request } from './http'

export type {
  InsurerHandoverOptions,
  InsurerReviewDetailForWorkshop,
  InsurerReviewList,
  InsurerReviewListItem,
  InsurerReviewsForCase,
  InsurerUnsentCase,
} from '@contract'

export interface InsurerWorkshopApi {
  /** Every file with an insurer, plus the cases at review not yet sent. */
  list(): Promise<InsurerReviewList>
  /** The active insurer links a case can be sent to. */
  insurers(): Promise<InsurerHandoverOptions>
  /** What each insurer decided on one case. */
  reviews(caseId: string): Promise<InsurerReviewsForCase>
  /** Sends the case; the server re-checks stage, consent and link. */
  send(caseId: string, insurerPartnerId: string): Promise<InsurerReviewForWorkshop>
}

export function createInsurerWorkshopApi(baseUrl: string): InsurerWorkshopApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<InsurerReviewList>(`${root}/insurer-reviews`)
    },
    async insurers() {
      return request<InsurerHandoverOptions>(`${root}/insurer-reviews/insurers`)
    },
    async reviews(caseId) {
      return request<InsurerReviewsForCase>(`${root}/repair-cases/${encodeURIComponent(caseId)}/insurer-reviews`)
    },
    async send(caseId, insurerPartnerId) {
      return request<InsurerReviewForWorkshop>(`${root}/repair-cases/${encodeURIComponent(caseId)}/send-to-insurer`, {
        method: 'POST',
        body: JSON.stringify({ insurerPartnerId }),
      })
    },
  }
}
