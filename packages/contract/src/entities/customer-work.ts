/** The customer's own view of work on their car (Phase 7, customer side).
 *
 *  One card per open job card, read for the signed-in customer only. Every
 *  figure on it is the server's: the invoice balance is `total − paid −
 *  credit applied` computed in SQL-fed code on the server, and the browser
 *  never adds or subtracts money. The gate-pass code is shown only while the
 *  pass is spendable, and when it is not issued the card says why in a
 *  closed set of reasons the screen translates.
 *
 *  Paying online is a card checkout on the deployment's payment gateway
 *  (`/customer-app/card-payments`). With none configured the server refuses
 *  with `ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE` and records nothing.
 */
import { z } from 'zod'
import { ulid } from '../primitives'
import type { LocalizedMessage } from './document-verification'

/** The estimate waiting on this customer, with an open approval link. */
export interface CustomerWorkApproval {
  estimateId: string
  estimateCode: string
  /** When the open link stops working; a fresh one is minted on demand. */
  linkExpiresAt: string
}

/** Where the gate pass stands. `not_issued` carries a reason so the card can
 *  say plainly what the customer is waiting for. */
export const customerPickupState = z.enum(['not_applicable', 'not_issued', 'issued', 'expired', 'used'])
export type CustomerPickupState = z.infer<typeof customerPickupState>

export const customerPickupReason = z.enum(['awaiting_payment', 'awaiting_pass'])
export type CustomerPickupReason = z.infer<typeof customerPickupReason>

export interface CustomerWorkPickup {
  state: CustomerPickupState
  /** The code the guard scans. Present only when `state` is `issued`. */
  code: string | null
  expiresAt: string | null
  usedAt: string | null
  /** Present only when `state` is `not_issued`. */
  reason: CustomerPickupReason | null
}

export interface CustomerWorkInvoice {
  id: string
  code: string
  status: string
  totalHalalas: number
  paidHalalas: number
  /** Server-computed, never below zero. */
  balanceHalalas: number
}

export interface CustomerWorkCard {
  jobCardId: string
  code: string
  vehicleLabel: string
  stage: string
  approval: CustomerWorkApproval | null
  pickup: CustomerWorkPickup
  invoices: CustomerWorkInvoice[]
}

export interface CustomerWorkResponse {
  cards: CustomerWorkCard[]
}

/** `POST /customer-app/work/:jobCardId/approval-link` — the customer opens
 *  the approval page for their own estimate. `path` is app-relative. */
export interface CustomerApprovalLinkResponse {
  path: string
  expiresAt: string
}

/** `initiated` is still open at the gateway; `unapplied` is money taken that
 *  the invoice could not accept, waiting for the workshop to refund it. */
export type CustomerCardPaymentStatus =
  | 'initiated'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'expired'
  | 'unapplied'
  | 'partially_refunded'
  | 'refunded'

export interface CustomerCardPayment {
  id: string
  invoiceId: string
  invoiceCode: string
  status: CustomerCardPaymentStatus
  amountHalalas: number
  currency: string
  /** The gateway's page, while the payment is still open. */
  redirectUrl: string | null
  receiptCode: string | null
  capturedAt: string | null
  createdAt: string
  /** True on a test gateway: no card was charged. */
  mock: boolean
}

/** `GET /customer-app/card-payments`. */
export interface CustomerCardPaymentsResponse {
  online: { available: boolean; mock: boolean }
  rows: CustomerCardPayment[]
}

/** `POST /customer-app/invoices/:id/card-payment`. `redirectUrl` is null when
 *  an earlier checkout turned out to be settled already. */
export interface CustomerCardCheckoutResponse {
  payment: CustomerCardPayment
  redirectUrl: string | null
}

export interface CustomerCardPaymentResponse {
  payment: CustomerCardPayment
}

/** Params for the customer's write routes. */
export const customerWorkParams = z.object({ id: ulid }).strict()

/** The wording both sides render when no payment gateway is configured. */
export const ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE: LocalizedMessage = {
  en: 'Online payment is not available yet. Please pay at the workshop; your invoice balance is shown above.',
  ar: 'الدفع عبر الإنترنت غير متاح بعد. يرجى السداد في الورشة، ورصيد فاتورتك ظاهر أعلاه.',
}
