import { request } from './http'
import { API_URL } from './active'

/* ── Phase 7 · the customer's work cards ──
 * `GET /customer-app/work`, transcribed from `packages/contract/src/entities/
 * customer-work.ts`. Every figure is the server's; the browser never adds or
 * subtracts halalas. */
export interface CustomerWorkInvoice {
  id: string
  code: string
  status: string
  totalHalalas: number
  paidHalalas: number
  balanceHalalas: number
}

export interface CustomerWorkCard {
  jobCardId: string
  code: string
  vehicleLabel: string
  stage: string
  approval: { estimateId: string; estimateCode: string; linkExpiresAt: string } | null
  pickup: {
    state: 'not_applicable' | 'not_issued' | 'issued' | 'expired' | 'used'
    code: string | null
    expiresAt: string | null
    usedAt: string | null
    reason: 'awaiting_payment' | 'awaiting_pass' | null
  }
  invoices: CustomerWorkInvoice[]
}

export interface CustomerWorkApi {
  list(): Promise<{ cards: CustomerWorkCard[] }>
  /** A fresh approval link for the customer's own estimate; `path` is an
   *  app-relative route including the one-time token. */
  openApproval(jobCardId: string): Promise<{ path: string; expiresAt: string }>
  /** Always refused today (no provider); the error carries both languages. */
  payOnline(invoiceId: string): Promise<{ redirectUrl: string }>
}

export function createCustomerWorkApi(baseUrl: string): CustomerWorkApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<{ cards: CustomerWorkCard[] }>(`${root}/customer-app/work`)
    },
    async openApproval(jobCardId) {
      return request<{ path: string; expiresAt: string }>(
        `${root}/customer-app/work/${encodeURIComponent(jobCardId)}/approval-link`,
        { method: 'POST' },
      )
    },
    async payOnline(invoiceId) {
      return request<{ redirectUrl: string }>(
        `${root}/customer-app/invoices/${encodeURIComponent(invoiceId)}/pay-online`,
        { method: 'POST' },
      )
    },
  }
}

export const customerWorkApi: CustomerWorkApi | null = API_URL ? createCustomerWorkApi(API_URL) : null
