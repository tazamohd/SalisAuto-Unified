/** The performance-review actions and the employee's own reviews (BLK-013,
 *  pack U).
 *
 *  Drafting a review is a plain collection write (`useCreate` / `useUpdate` on
 *  `performanceReviews`). Three calls are not, because they are an action on a
 *  document or a read authorised by *who you are* rather than by a module grant:
 *
 *   - `POST /performance-reviews/:id/submit` — freezes a draft. The reviewer,
 *     or HR holding `performance:a`. The server refuses it until every active
 *     criterion is rated.
 *   - `POST /performance-reviews/:id/acknowledge` — the employee reviewed, and
 *     nobody else, records that they have read it (optionally with a comment).
 *   - `GET /performance-reviews/mine` — the reviews about the signed-in person
 *     that have been submitted, with the criterion labels (the employee holds
 *     no `hr:v` to read the catalogue). Never a draft.
 *
 *  None is a registered collection, so — as `hr/api.ts` documents — each is
 *  sent with `apiCall`, through the same `request()` and bearer token the
 *  collections use, and refused outright in a build with no API rather than
 *  pretending.
 */
import { useQuery } from '@tanstack/react-query'
import { RepositoryError, isLive } from '@/data/repository'
import { apiCall } from '@/data/api-call'
import type { PerformanceReviewRow } from '@/data/repository'

async function call<TResult>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<TResult> {
  if (!isLive) {
    throw new RepositoryError(
      'unsupported',
      'The fixture build cannot perform this action. Set VITE_API_URL to run against the API.',
    )
  }
  return apiCall<TResult>(method, path, { body })
}

/** A criterion as `/mine` names it — including retired ones, which an older
 *  review was rated against. */
export interface MyReviewCriterion {
  code: string
  label: string
  labelAr: string | null
  active: boolean
}

export interface MyReviews {
  rows: PerformanceReviewRow[]
  criteria: MyReviewCriterion[]
}

export function submitReview(id: string): Promise<PerformanceReviewRow> {
  return call('POST', `performance-reviews/${encodeURIComponent(id)}/submit`, {})
}

export function acknowledgeReview(id: string, employeeComment?: string): Promise<PerformanceReviewRow> {
  return call(
    'POST',
    `performance-reviews/${encodeURIComponent(id)}/acknowledge`,
    employeeComment ? { employeeComment } : {},
  )
}

export function listMyReviews(): Promise<MyReviews> {
  return call('GET', 'performance-reviews/mine')
}

/** The signed-in person's own reviews. Keyed under `performanceReviews`, so
 *  invalidating that collection after a submit or an acknowledgement refreshes
 *  this too. Disabled without an API: there is no one to be reviewed. */
export function useMyReviews(enabled = true) {
  return useQuery<MyReviews, RepositoryError>({
    queryKey: ['performanceReviews', 'mine'],
    queryFn: listMyReviews,
    enabled: isLive && enabled,
  })
}
