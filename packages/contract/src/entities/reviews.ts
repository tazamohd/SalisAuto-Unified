/** The reviews page (BOARD-029): what customers said, what the workshop
 *  answered, and who is to call an unhappy one. */
import { z } from 'zod'
import { ulid } from '../primitives'
import type { ReviewTopicCount } from '../rules/reviews'

export const reviewFilter = z.enum(['needs-reply', 'low', 'all'])
export type ReviewFilter = z.infer<typeof reviewFilter>

export const reviewListQuery = z.object({
  filter: reviewFilter.default('needs-reply'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})

/** `POST /crm/reviews/:id/call`: the title, the date and the kind of task are
 *  the server's. */
export const reviewCallAssign = z.object({ assigneeId: ulid }).strict()
export type ReviewCallAssign = z.infer<typeof reviewCallAssign>

export interface ReviewCall {
  assignedTo: string
  dueDate: string | null
  done: boolean
}

export interface ReviewItem {
  id: string
  rating: number
  comment: string | null
  customerName: string | null
  /** For WhatsApp. Null for a caller who may not read customers. */
  phone: string | null
  jobCardId: string | null
  jobCode: string | null
  vehicle: string | null
  createdAt: string
  /** The latest answer staff sent, as the customer reads it in their app. */
  reply: { body: string; authorName: string; sentAt: string } | null
  /** A draft answer. Null when the review names no customer to answer. */
  suggestedReply: string | null
  call: ReviewCall | null
}

export interface ReviewList {
  rows: ReviewItem[]
  page: { page: number; pageSize: number; total: number }
  /** Every review, whatever the filter. */
  all: number
  /** The newest low review, whatever the filter and the page. */
  latestLow: ReviewItem | null
}

/** Someone a call can be given to. */
export interface ReviewCaller {
  id: string
  name: string
  role: string
}

/** `GET /crm/reports/feedback-summary`: the last `REVIEW_SUMMARY_DAYS` days. */
export interface ReviewSummary {
  reviews: number
  withComment: number
  /** Whole tenths; null when nobody left a review. */
  avgRatingTenths: number | null
  distribution: { rating: number; count: number }[]
  /** Of the customers whose work was finished in the period, the share who
   *  rated it, in whole percent; null when no work was finished. */
  ratedCustomersPct: number | null
  topic: ReviewTopicCount | null
}
