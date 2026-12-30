/** Presentation shared between a collection and a bespoke route, so the two
 *  cannot present the same row two ways. */
import { averageRating } from '@salis/contract'
import * as s from '../db/schema'
import { meta } from '../present'

/* ── BLK-013 pack U: staff scheduling & reviews ── */

/** `510` → `'08:30'`; `1800` (06:00 the next day) → `'06:00'`. The row's
 *  `overnight` flag says which day. */
export function minuteLabel(minute: number): string {
  const m = ((minute % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** One performance review as the wire carries it — shared by the collection and
 *  the bespoke `routes/performance-reviews.ts`, so `/mine` and the management
 *  list cannot present the same row two ways. */
export function presentPerformanceReview(row: typeof s.performanceReviews.$inferSelect) {
  const ratings = (row.ratings ?? {}) as Record<string, number>
  return {
    ...meta(row),
    employeeId: row.employeeId,
    employeeName: row.employeeName,
    reviewerId: row.reviewerId,
    reviewerName: row.reviewerName,
    periodStart: String(row.periodStart),
    periodEnd: String(row.periodEnd),
    ratings,
    averageRating: averageRating(ratings),
    comments: row.comments ?? null,
    employeeComment: row.employeeComment ?? null,
    status: row.status,
    submittedAt: row.submittedAt ? new Date(row.submittedAt as string | Date).toISOString() : null,
    acknowledgedAt: row.acknowledgedAt ? new Date(row.acknowledgedAt as string | Date).toISOString() : null,
  }
}

/* ── end pack U ── */
