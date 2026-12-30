import { request } from './http'
import { API_URL } from './active'

/* ── Card payments staff have to act on ──
 * Transcribed from `packages/contract/src/entities/card-payments.ts`. */
export interface CardRefundAttention {
  _id: string
  gatewayPaymentId: string
  amountHalalas: number
  status: 'processing' | 'refunded'
  creditNote: boolean
  createdAt: string
}

export interface UnappliedCardPayment {
  _id: string
  invoiceId: string
  invoiceCode: string
  customerName: string
  amountHalalas: number
  capturedHalalas: number | null
  currency: string
  failureReason: string | null
  createdAt: string
  mock: boolean
  refund: CardRefundAttention | null
}

export interface UnconfirmedCardCharge {
  _id: string
  invoiceId: string
  invoiceCode: string
  customerName: string
  amountHalalas: number
  currency: string
  createdAt: string
  mock: boolean
}

export interface CardPaymentsApi {
  attention(): Promise<{
    available: boolean
    payments: UnappliedCardPayment[]
    refunds: CardRefundAttention[]
    unconfirmed: UnconfirmedCardCharge[]
  }>
  apply(paymentId: string): Promise<unknown>
  refundUnapplied(paymentId: string, idempotencyKey: string): Promise<unknown>
  resolveRefund(refundId: string): Promise<{ outcome: 'refunded' | 'not_refunded' | 'unknown' }>
}

export function createCardPaymentsApi(baseUrl: string): CardPaymentsApi {
  const root = baseUrl.replace(/\/$/, '')
  const post = <T>(path: string, idempotencyKey?: string) =>
    request<T>(`${root}${path}`, { method: 'POST', body: '{}', idempotencyKey })
  return {
    attention: () => request(`${root}/gateway-payments/attention`),
    apply: (id) => post(`/gateway-payments/${encodeURIComponent(id)}/apply`),
    refundUnapplied: (id, key) => post(`/gateway-payments/${encodeURIComponent(id)}/refund-unapplied`, key),
    resolveRefund: (id) => post(`/gateway-refunds/${encodeURIComponent(id)}/resolve`),
  }
}

export const cardPaymentsApi: CardPaymentsApi | null = API_URL ? /* @__PURE__ */ createCardPaymentsApi(API_URL) : null
