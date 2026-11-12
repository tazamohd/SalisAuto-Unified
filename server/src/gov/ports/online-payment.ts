/** The `OnlinePayment` port (Phase 7, register row G-16).
 *
 *  A **port** is our own interface, not a provider's. What a charge request is
 *  and what comes back are decided here, so the day a payment provider is
 *  contracted the change is one adapter, not a rewrite of the route or the
 *  customer's screen.
 *
 *  No provider is configured: no adapter is registered, no endpoint is
 *  guessed, and no code path returns a `paid` result without a source behind
 *  it. Asking for a charge raises `GovAccessNotConfigured`, which the route
 *  turns into a 503 with the message in both languages. The open questions
 *  live in `docs/gov-access/online-payment.md`.
 */
import { ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import { GovAccessNotConfigured } from './document-verifier'

export const ONLINE_PAYMENT_INTEGRATION = 'online_payment'
export const ONLINE_PAYMENT_DOC = 'docs/gov-access/online-payment.md'
export const ONLINE_PAYMENT_PORT = 'OnlinePaymentProvider'

/** What we would ask a provider for: one invoice's open balance, in halalas. */
export interface OnlineChargeRequest {
  invoiceId: string
  invoiceCode: string
  customerId: string
  /** The amount to collect, in halalas — the server's balance, never a
   *  figure from the browser. */
  amountHalalas: number
}

/** Where the customer completes the payment. */
export interface OnlineChargeSession {
  redirectUrl: string
  providerReference: string
}

export interface OnlinePaymentProvider {
  createCharge(request: OnlineChargeRequest): Promise<OnlineChargeSession>
}

/** The explicit refusal: nobody has been asked and nothing was invented. */
export function onlinePaymentNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: ONLINE_PAYMENT_INTEGRATION,
    doc: ONLINE_PAYMENT_DOC,
    port: ONLINE_PAYMENT_PORT,
    messageEn: ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE.en,
    messageAr: ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE.ar,
  })
}

/** The configured provider, or the explicit refusal. No provider exists. */
export function onlinePaymentProvider(): OnlinePaymentProvider {
  throw onlinePaymentNotConfigured()
}
