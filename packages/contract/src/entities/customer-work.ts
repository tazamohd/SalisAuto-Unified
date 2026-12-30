/** The customer's own view of work on their car (Phase 7, customer side).
 *
 *  One card per open job card, read for the signed-in customer only. Every
 *  figure on it is the server's: the invoice balance is `total − paid −
 *  credit applied` computed in SQL-fed code on the server, and the browser
 *  never adds or subtracts money. The gate-pass code is shown only while the
 *  pass is spendable, and when it is not issued the card says why in a
 *  closed set of reasons the screen translates.
 *
 *  Paying online is a card checkout on the account of the invoice's branch
 *  (`/customer-app/card-payments`). With none ready the server refuses
 *  with `ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE` and records nothing.
 */
import { z } from 'zod'
import { ulid } from '../primitives'
import type { LocalizedMessage } from './document-verification'
import type { JobStage } from './jobCard'

/** The estimate waiting on this customer, with an open approval link. */
export interface CustomerWorkApproval {
  estimateId: string
  estimateCode: string
  /** When the open link stops working; a fresh one is minted on demand. */
  linkExpiresAt: string
  /** What the answer is about, in the order the estimate lists it. */
  items: CustomerWorkItem[]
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
  /** Late now, by the one rule (`isInvoiceOverdue`) on the workshop's own day. */
  overdue: boolean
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

/** A stage the job has reached. `finishedAt` is null while the job is in it,
 *  and for a stage nobody recorded leaving. */
export interface CustomerWorkStage {
  stage: JobStage
  startedAt: string | null
  finishedAt: string | null
}

/** A piece of work by its name on the estimate. */
export interface CustomerWorkItem {
  description: string
  descriptionAr: string | null
}

/** One photo of a finding the advisor released. The bytes are
 *  `GET /inspection-media/:id/file`. */
export interface CustomerWorkPhoto {
  id: string
  item: string
  itemAr: string | null
}

/** `GET /customer-app/work/:jobCardId` — one job, followed by its owner. It
 *  holds only what the workshop has released to them: no staff note, no cost,
 *  no reason a line was declined and no finding an advisor has not released. */
export interface CustomerWorkTracking {
  jobCardId: string
  code: string
  vehicleLabel: string
  plate: string | null
  stage: JobStage
  /** The time the customer was told, and the job timer's live estimate. */
  promisedAt: string | null
  etaAt: string | null
  etaPaused: boolean
  /** `phone` is the branch's own line, never a member of staff's. */
  branch: { name: string; nameAr: string | null; phone: string | null } | null
  /** Null once the car has left the bay. */
  bay: { name: string; nameAr: string | null } | null
  advisor: { name: string } | null
  /** Whoever the repair is assigned to. Null until someone is. */
  technician: { name: string } | null
  stages: CustomerWorkStage[]
  checkIn: { odometerKm: number | null; fuelEighths: number | null }
  /** Released findings only, so a zero here never means "nothing was found". */
  inspection: { releasedFindings: number; criticalFindings: number; photos: CustomerWorkPhoto[] }
  /** The estimates agreed on this job, VAT included. Null when there are none. */
  approved: { totalHalalas: number; work: CustomerWorkItem[] } | null
  /** The estimate waiting on the customer now. */
  waiting: { estimateCode: string; totalHalalas: number; sentAt: string; items: CustomerWorkItem[] } | null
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
  /** `invoiceIds` are the unpaid invoices whose own branch takes cards now:
   *  the branches of one workshop can differ. */
  online: { available: boolean; mock: boolean; invoiceIds: string[] }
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
