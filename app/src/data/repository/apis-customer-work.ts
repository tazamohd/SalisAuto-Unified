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

/** Transcribed from the same contract file. */
export interface CustomerCardPayment {
  id: string
  invoiceId: string
  invoiceCode: string
  status:
    | 'initiated'
    | 'paid'
    | 'failed'
    | 'cancelled'
    | 'expired'
    | 'unapplied'
    | 'partially_refunded'
    | 'refunded'
  amountHalalas: number
  currency: string
  redirectUrl: string | null
  receiptCode: string | null
  capturedAt: string | null
  createdAt: string
  mock: boolean
}

export interface CustomerWorkApi {
  list(): Promise<{ cards: CustomerWorkCard[] }>
  /** A fresh approval link for the customer's own estimate; `path` is an
   *  app-relative route including the one-time token. */
  openApproval(jobCardId: string): Promise<{ path: string; expiresAt: string }>
  /** Whether card payment is offered, and the customer's recent payments. */
  cardPayments(): Promise<{ online: { available: boolean; mock: boolean }; rows: CustomerCardPayment[] }>
  /** Opens or resumes a checkout for the whole balance; the amount is the
   *  server's. `redirectUrl` is null when an earlier one was already settled. */
  startCardPayment(invoiceId: string): Promise<{ payment: CustomerCardPayment; redirectUrl: string | null }>
  /** Has the server ask the gateway what happened. */
  confirmCardPayment(paymentId: string): Promise<{ payment: CustomerCardPayment }>
  cancelCardPayment(paymentId: string): Promise<{ payment: CustomerCardPayment }>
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
    async cardPayments() {
      return request(`${root}/customer-app/card-payments`)
    },
    async startCardPayment(invoiceId) {
      return request(`${root}/customer-app/invoices/${encodeURIComponent(invoiceId)}/card-payment`, { method: 'POST' })
    },
    async confirmCardPayment(paymentId) {
      return request(`${root}/customer-app/card-payments/${encodeURIComponent(paymentId)}/confirm`, { method: 'POST' })
    },
    async cancelCardPayment(paymentId) {
      return request(`${root}/customer-app/card-payments/${encodeURIComponent(paymentId)}/cancel`, { method: 'POST' })
    },
  }
}

export const customerWorkApi: CustomerWorkApi | null = API_URL ? createCustomerWorkApi(API_URL) : null
