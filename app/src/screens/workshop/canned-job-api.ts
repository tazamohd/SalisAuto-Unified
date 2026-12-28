/** Canned Jobs — the catalog write path (build-order item 5).
 *
 *  Same reasoning as `./inspection-api.ts`: creating and updating a canned
 *  job replace every line and reprice the bundle, an operation the generic
 *  collection route refuses on purpose (`POST /canned-jobs` 400s — see
 *  `packages/contract/src/entities/cannedJob.ts`), so this module calls the
 *  bespoke routes directly, carrying the same bearer token
 *  `data/repository.ts` attaches to every collection request.
 *
 *  Applying a package *to* an estimate needs none of this: it is a plain
 *  `PATCH /estimates/:id` with the merged `lines` array, which the estimate
 *  is already writable through — `useUpdate('estimates')` from
 *  `data/useCollection.ts` is the right tool for that, not a function here.
 */
import { RepositoryError, isLive } from '@/data/repository'
import { apiCall } from '@/data/api-call'
import type { CannedJobRow } from '@/data/repository'

export interface CannedJobLineInput {
  description: string
  descriptionAr?: string
  kind: 'part' | 'labour'
  qty: number
  unitPriceHalalas: number
  partSku?: string
}

export interface CannedJobLineRow {
  id: string
  description: string
  descriptionAr?: string | null
  kind: string
  qty: number
  /** Null for a role the prices are hidden from. */
  unitPriceHalalas: number | null
  partSku?: string | null
  sort: number
}

/** Whether a line came with its price. Copying one that did not would write
 *  the missing price into the estimate as zero. */
export const isPriced = <T extends { unitPriceHalalas: number | null }>(line: T): line is T & { unitPriceHalalas: number } =>
  line.unitPriceHalalas !== null

/** A package as a list names it: with its price, for a role that is given one. */
export function cannedJobLabel(
  job: { name: string; nameAr: string | null; priceHalalas: number | null },
  rtl: boolean,
): string {
  const name = (rtl && job.nameAr) || job.name
  return job.priceHalalas === null ? name : `${name} · \u2066${(job.priceHalalas / 100).toFixed(2)} SAR\u2069`
}

export interface CannedJobInput {
  name: string
  nameAr?: string
  category?: string
  description?: string
  lines: CannedJobLineInput[]
}

function unsupportedError(action: string): RepositoryError {
  return new RepositoryError(
    'unsupported',
    `The fixture repository cannot ${action}. Set VITE_API_URL to run against the API.`
  )
}

function post<TResult>(path: string, body: unknown): Promise<TResult> {
  if (!isLive) return Promise.reject(unsupportedError('save a canned job'))
  return apiCall<TResult>('POST', path, { body })
}

function patch<TResult>(path: string, body: unknown): Promise<TResult> {
  if (!isLive) return Promise.reject(unsupportedError('save a canned job'))
  return apiCall<TResult>('PATCH', path, { body })
}

function get<TResult>(path: string): Promise<TResult> {
  if (!isLive) return Promise.reject(unsupportedError('load a canned job'))
  return apiCall<TResult>('GET', path)
}

/** `POST /canned-jobs`. Gated on `estimates:c` server-side — whoever can
 *  raise an estimate maintains the packages that get copied onto one. */
export function createCannedJob(input: CannedJobInput): Promise<CannedJobRow> {
  return post('canned-jobs', input)
}

/** `PATCH /canned-jobs/:id`. A `lines` array replaces every existing line
 *  and reprices the package; other fields may be sent alone. */
export function updateCannedJob(id: string, input: Partial<CannedJobInput> & { active?: boolean }): Promise<CannedJobRow> {
  return patch(`canned-jobs/${encodeURIComponent(id)}`, input)
}

/** `GET /canned-jobs/:id/lines` — the bundle's line items, the same shape
 *  `fetchEstimateLines` returns, so turning one into estimate lines is a
 *  field rename. */
export function fetchCannedJobLines(id: string): Promise<{ rows: CannedJobLineRow[] }> {
  return get(`canned-jobs/${encodeURIComponent(id)}/lines`)
}
