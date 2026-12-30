/** BOARD-029: the reviews page. Imported directly by the lazy screen that needs
 *  it, not through `repository.ts`, so it stays out of the entry chunk. Live
 *  only: the demo build stores no replies and no calls, and invents none. */
import type { ReviewCall, ReviewCaller, ReviewFilter, ReviewList } from '@contract'
import { API_URL } from './active'
import { apiUrl, request } from './http'

export interface ReviewsApi {
  list(query: { filter: ReviewFilter; page: number }): Promise<ReviewList>
  /** Who the call about this review can be given to. */
  callers(id: string): Promise<{ rows: ReviewCaller[] }>
  /** Gives the call about a review to one person, due today. */
  assignCall(id: string, assigneeId: string): Promise<ReviewCall>
  /** Saves a reply in the customer's own messages, where they read it in their app. */
  reply(id: string, body: string): Promise<{ body: string; authorName: string; createdAt: string | null }>
}

export function createReviewsApi(baseUrl: string): ReviewsApi {
  const root = `${baseUrl.replace(/\/$/, '')}/crm`
  return {
    async list({ filter, page }) {
      const url = apiUrl(`${root}/reviews`)
      url.searchParams.set('filter', filter)
      url.searchParams.set('page', String(page))
      return request<ReviewList>(url.toString())
    },
    async callers(id) {
      return request(`${root}/reviews/${encodeURIComponent(id)}/callers`)
    },
    async assignCall(id, assigneeId) {
      return request<ReviewCall>(`${root}/reviews/${encodeURIComponent(id)}/call`, {
        method: 'POST',
        body: JSON.stringify({ assigneeId }),
      })
    },
    async reply(id, body) {
      return request(`${root}/portal-messages`, { method: 'POST', body: JSON.stringify({ feedbackId: id, body }) })
    },
  }
}

export const reviewsApi: ReviewsApi | null = API_URL ? /* @__PURE__ */ createReviewsApi(API_URL) : null
