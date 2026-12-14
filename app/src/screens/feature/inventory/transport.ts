import { API_URL } from '@/data/repository'
import { apiCall, type ApiCallOptions, type ApiMethod } from '@/data/api-call'
import type { BranchStockResponse } from '@contract'
import { type MovementType, type MovementRow } from './ledger'

/* ═══════════════════════════════════════════════════ talking to the endpoint */

export interface MovementInput {
  type: MovementType
  qty: number
  ref?: string
  reason?: string
  toBranchId?: string
  /** A transfer's source shelf (contract `movementCreate`): a branch id, or
   *  `null` for stock not yet allocated to any branch. Omitted, the server
   *  uses the caller's own branch. */
  fromBranchId?: string | null
  /** Draw a consumption down against a held reservation (contract `movementCreate`). */
  fromReservation?: boolean
  /** What one unit is worth, in halalas, stated on the movement itself
   *  (contract `movementCreate`). The server accepts it only on a receipt, a
   *  return or an upward count. */
  unitCostHalalas?: number
}

/** The body `POST`/`DELETE /inventory/:id/reservation` takes (contract
 *  `reservationBody`). A reservation is a hold on `parts.reserved`, not a ledger
 *  entry — it never appears as a movement type, so it has its own endpoint and
 *  its own input. */
export interface ReservationInput {
  qty: number
  ref?: string
  reason?: string
}

/** The stock-movement and reservation endpoints, as a seam a test can
 *  substitute. */
export interface MovementApi {
  list(partRef: string): Promise<MovementRow[]>
  /** `idempotencyKey` is what makes a retried receipt safe: the server replays
   *  the first result instead of receiving the stock twice. */
  record(partRef: string, input: MovementInput, idempotencyKey: string): Promise<MovementRow[]>
  /** Hold stock against `parts.reserved`. The server takes the row lock and
   *  refuses a hold larger than what is on hand (`checkReservation`). */
  reserve(partRef: string, input: ReservationInput): Promise<void>
  /** Give a held reservation back. The server refuses a release larger than the
   *  hold (`checkReservationRelease`). */
  release(partRef: string, input: ReservationInput): Promise<void>
}

/** Why the ledger cannot be reached, or null when it can.
 *
 *  `VITE_API_URL` unset means the app is reading the design fixtures: there is
 *  no server to ask, no ledger to read, and the fixture repository refuses
 *  writes by design rather than pretending they landed. Saying that plainly is
 *  the honest state — better than a disabled button with no reason, and far
 *  better than a form that appears to save. The sentence is user wording, a
 *  catalogue key callers pass through `t()`. */
export function movementUnavailableReason(): string | null {
  if (!API_URL) {
    return "Stock movements are kept on the workshop's server, which this build is not connected to."
  }
  return null
}

/** The movement endpoints are actions on a part rather than collection CRUD
 *  (`/inventory/:id/movement` is not a sub-collection), so they are named by
 *  their path and sent with `apiCall` — the same `request()`, bearer token and
 *  error envelope every collection request uses. */
function movementFetch<TResult>(method: ApiMethod, path: string, options: ApiCallOptions = {}): Promise<TResult> {
  return apiCall<TResult>(method, path, options)
}

/** The live transport, or null when `movementUnavailableReason` has something
 *  to say — so a caller cannot accidentally fire a request that cannot work. */
export function httpMovementApi(): MovementApi | null {
  if (movementUnavailableReason()) return null
  return {
    async list(partRef) {
      const body = await movementFetch<{ rows?: MovementRow[] }>(
        'GET',
        `/inventory/${encodeURIComponent(partRef)}/movements`
      )
      return body?.rows ?? []
    },
    async record(partRef, input, idempotencyKey) {
      await movementFetch('POST', `/inventory/${encodeURIComponent(partRef)}/movement`, {
        idempotencyKey,
        body: input,
      })
      return this.list(partRef)
    },
    async reserve(partRef, input) {
      await movementFetch('POST', `/inventory/${encodeURIComponent(partRef)}/reservation`, { body: input })
    },
    async release(partRef, input) {
      await movementFetch('DELETE', `/inventory/${encodeURIComponent(partRef)}/reservation`, { body: input })
    },
  }
}

/* ═══════════════════════════════════════════════ the cross-branch stock view */

export interface BranchStockFilter {
  q?: string
  low?: boolean
  limit?: number
  offset?: number
}

/** `GET /inventory/branch-stock` (2030-XBS): every branch's quantity of every
 *  part in the organization, quantities only. */
export interface BranchStockApi {
  list(filter: BranchStockFilter): Promise<BranchStockResponse>
}

export function httpBranchStockApi(): BranchStockApi | null {
  if (movementUnavailableReason()) return null
  return {
    async list(filter) {
      const params = new URLSearchParams()
      if (filter.q?.trim()) params.set('q', filter.q.trim())
      if (filter.low) params.set('low', 'true')
      if (filter.limit !== undefined) params.set('limit', String(filter.limit))
      if (filter.offset !== undefined) params.set('offset', String(filter.offset))
      const search = params.toString()
      return movementFetch<BranchStockResponse>('GET', `/inventory/branch-stock${search ? `?${search}` : ''}`)
    },
  }
}
