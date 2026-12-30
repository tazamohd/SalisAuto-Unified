/** Promotions and discount codes (MM-11 · N32) — the client half of
 *  `server/src/routes/promotions.ts`.
 *
 *  The catalogue is served by a bespoke route rather than the generic
 *  collection router, for the same reason the loyalty programme is: the cap is
 *  a database invariant guarded by a trigger, so "list the codes" and "how many
 *  of them are left" are one read and must never drift apart. The server sends
 *  `redeemedCount` and `redemptionsRemaining` together for that reason.
 *
 *  **Money is halalas everywhere on this seam.** `value` is basis points for a
 *  `percent` code and halalas for a `fixed` one — the server decides which from
 *  `kind`, and `valueLabel` is the already-formatted reading of it, so no screen
 *  has to know which unit a bare number is in.
 */
import { API_URL } from './active'
import { request } from './http'
import { RepositoryError } from './types'

export { RepositoryError }

export type DiscountCodeKind = 'percent' | 'fixed'
export type DiscountCodeStatus = 'active' | 'paused'

export interface DiscountCodeView {
  _id: string
  id: string
  code: string
  label: string
  labelAr: string | null
  kind: DiscountCodeKind
  value: number
  valueLabel: string
  status: DiscountCodeStatus
  maxDiscountHalalas: number | null
  minSubtotalHalalas: number | null
  startsAt: string | null
  endsAt: string | null
  maxRedemptions: number | null
  maxPerCustomer: number | null
  redeemedCount: number
  redemptionsRemaining: number | null
  notes: string | null
}

export interface DiscountCodeRedemptionView {
  id: string
  discountCodeId: string
  code: string
  customerId: string | null
  customerName: string | null
  estimateId: string | null
  estimateCode: string | null
  invoiceId: string | null
  invoiceCode: string | null
  discountHalalas: number
  redeemedAt: string
  releasedAt: string | null
}

export interface DiscountQuote {
  code: DiscountCodeView
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  totalHalalas: number
  remaining: {
    redeemedCount: number
    maxRedemptions: number | null
    redemptionsRemaining: number | null
    customerRedemptionCount: number
    maxPerCustomer: number | null
    customerRedemptionsRemaining: number | null
  }
}

export interface DiscountCodeInput {
  code: string
  label: string
  kind: DiscountCodeKind
  value: number
  maxDiscountHalalas?: number | null
  minSubtotalHalalas?: number | null
  startsAt?: string | null
  endsAt?: string | null
  maxRedemptions?: number | null
  maxPerCustomer?: number | null
  notes?: string | null
}

export interface DiscountCodesApi {
  list(): Promise<{ rows: DiscountCodeView[] }>
  create(input: DiscountCodeInput): Promise<{ row: DiscountCodeView }>
  update(id: string, input: Partial<DiscountCodeInput> & { status?: DiscountCodeStatus }): Promise<{ row: DiscountCodeView }>
  validate(input: { code: string; subtotalHalalas: number; customerId?: string }): Promise<DiscountQuote>
  redemptions(id: string): Promise<{ rows: DiscountCodeRedemptionView[] }>
  /** Apply to a document. The customer comes from the document, never from
   *  here: a client that could name a different customer would be choosing
   *  which per-customer cap to spend. */
  applyToEstimate(estimateId: string, code: string): Promise<AppliedDiscount>
  releaseFromEstimate(estimateId: string): Promise<AppliedDiscount>
  applyToInvoice(invoiceId: string, code: string): Promise<AppliedDiscount>
  releaseFromInvoice(invoiceId: string): Promise<AppliedDiscount>
}

export interface AppliedDiscount {
  estimateId?: string
  invoiceId?: string
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  totalHalalas: number
  row?: DiscountCodeView
}

export function createDiscountCodesApi(baseUrl: string): DiscountCodesApi {
  const root = baseUrl.replace(/\/$/, '')
  const at = (path: string) => `${root}/discount-codes${path}`
  const json = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })
  return {
    async list() {
      return request<{ rows: DiscountCodeView[] }>(at(''))
    },
    async create(input) {
      return request<{ row: DiscountCodeView }>(at(''), json(input))
    },
    async update(id, input) {
      return request<{ row: DiscountCodeView }>(at(`/${encodeURIComponent(id)}`), {
        method: 'PATCH',
        body: JSON.stringify(input),
      })
    },
    async validate(input) {
      return request<DiscountQuote>(at('/validate'), json(input))
    },
    async redemptions(id) {
      return request<{ rows: DiscountCodeRedemptionView[] }>(at(`/${encodeURIComponent(id)}/redemptions`))
    },
    async applyToEstimate(estimateId, code) {
      return request<AppliedDiscount>(`${root}/estimates/${encodeURIComponent(estimateId)}/apply-discount-code`, json({ code }))
    },
    async releaseFromEstimate(estimateId) {
      return request<AppliedDiscount>(`${root}/estimates/${encodeURIComponent(estimateId)}/apply-discount-code`, {
        method: 'DELETE',
      })
    },
    async applyToInvoice(invoiceId, code) {
      return request<AppliedDiscount>(`${root}/invoices/${encodeURIComponent(invoiceId)}/apply-discount-code`, json({ code }))
    },
    async releaseFromInvoice(invoiceId) {
      return request<AppliedDiscount>(`${root}/invoices/${encodeURIComponent(invoiceId)}/apply-discount-code`, {
        method: 'DELETE',
      })
    },
  }
}

export const discountCodesApi: DiscountCodesApi | null = API_URL ? /* @__PURE__ */ createDiscountCodesApi(API_URL) : null