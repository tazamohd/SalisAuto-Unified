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
 *  None is a registered collection, so — as `hr/api.ts` documents — this module
 *  makes the call itself with the bearer token from `getAccessToken`, and
 *  refuses outright in a build with no API rather than pretending.
 */
import { useQuery } from '@tanstack/react-query'
import { API_URL, RepositoryError, getAccessToken, isLive } from '@/data/repository'
import type { PerformanceReviewRow } from '@/data/repository'

type TokenReader = () => string | null | undefined

let readAccessToken: TokenReader = getAccessToken

/** Test seam, as `setHrAccessTokenProvider` is for `hr/api.ts`. */
export function setPerformanceAccessTokenProvider(read: TokenReader): void {
  readAccessToken = read
}

interface ErrorBody {
  error?: { code?: string; message?: string; field?: string; requestId?: string }
}

async function call<TResult>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<TResult> {
  if (!isLive) {
    throw new RepositoryError(
      'unsupported',
      'The fixture build cannot perform this action. Set VITE_API_URL to run against the API.',
    )
  }
  const headers = new Headers({ accept: 'application/json' })
  if (body !== undefined) headers.set('content-type', 'application/json')
  const token = readAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)
  let response: Response
  try {
    response = await fetch(`${API_URL.replace(/\/$/, '')}/${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      credentials: 'include',
    })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }
  const text = await response.text()
  const parsed: unknown = text ? JSON.parse(text) : null
  if (!response.ok) {
    const envelope = (parsed ?? {}) as ErrorBody
    throw new RepositoryError(
      (envelope.error?.code as RepositoryError['code']) ?? 'internal',
      envelope.error?.message ?? `Request failed with status ${response.status}.`,
      { field: envelope.error?.field, status: response.status, requestId: envelope.error?.requestId },
    )
  }
  return parsed as TResult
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
