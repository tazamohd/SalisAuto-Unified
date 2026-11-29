/** The `PaymentRail` port (register rows G-16 and G-35): money a payer sends
 *  us through a regulated rail — a fleet paying its statement by SADAD or
 *  mada (F3), a policyholder paying the deductible by mada or Apple Pay (I4).
 *
 *  Our own interface. No rail is contracted: no biller id, endpoint, field
 *  name or signing scheme exists in this tree, and none is guessed. Asking
 *  for a rail raises `GovAccessNotConfigured` with the screen's own wording;
 *  the routes answer 503 in both languages and nothing is recorded as paid.
 *  A bank transfer is not a rail: the fleet submits a notice and finance
 *  confirms it against the bank. Open questions:
 *  `docs/gov-access/payer-payment-rails.md`.
 */
import { FLEET_FLOW_MESSAGES, INSURANCE_FLOW_MESSAGES } from '@salis/contract'
import { GovAccessNotConfigured } from './document-verifier'

export const PAYMENT_RAILS_INTEGRATION = 'payer_payment_rails'
export const PAYMENT_RAILS_DOC = 'docs/gov-access/payer-payment-rails.md'
export const PAYMENT_RAILS_PORT = 'PaymentRail'

export type PaymentRailId = 'sadad' | 'mada' | 'apple_pay'

/** Why the money is being collected; picks the refusal's wording. */
export type PaymentRailPurpose = 'fleet_statement' | 'insurance_deductible'

export interface PaymentRailRequest {
  rail: PaymentRailId
  purpose: PaymentRailPurpose
  /** The server's amount in halalas, never a figure from the client. */
  amountHalalas: number
  /** Our document the money is for (a statement or a claim). */
  reference: string
}

export interface PaymentRailSession {
  redirectUrl: string | null
  billReference: string | null
  providerReference: string
}

export interface PaymentRail {
  start(request: PaymentRailRequest): Promise<PaymentRailSession>
}

export function paymentRailNotConfigured(purpose: PaymentRailPurpose): GovAccessNotConfigured {
  const message = purpose === 'fleet_statement' ? FLEET_FLOW_MESSAGES.paymentRailNotConfigured : INSURANCE_FLOW_MESSAGES.deductiblePaymentNotConfigured
  return new GovAccessNotConfigured({
    integration: PAYMENT_RAILS_INTEGRATION,
    doc: PAYMENT_RAILS_DOC,
    port: PAYMENT_RAILS_PORT,
    messageEn: message.en,
    messageAr: message.ar,
  })
}

/** The configured rail, or the explicit refusal. None is configured. */
export function paymentRail(_rail: PaymentRailId, purpose: PaymentRailPurpose): PaymentRail {
  throw paymentRailNotConfigured(purpose)
}
