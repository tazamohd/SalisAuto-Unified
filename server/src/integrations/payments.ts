/** The payment tokeniser — adapter interface, an honest mock, and nothing that
 *  fakes a saved card (BLK-013, customer app wallet).
 *
 *  Saving a card is a two-party act. The customer types the card into the
 *  payment provider's own hosted field, the provider keeps the card and returns
 *  a one-time session token, and this server exchanges that session token for a
 *  durable, opaque token reference it can store. No card number, CVV, expiry or
 *  cardholder name ever reaches this process — which is why nothing in this
 *  interface has a parameter for one.
 *
 *  There is no provider configured in any environment this code has run in.
 *  So, in the obd/messaging idiom: the unconfigured default *refuses* with a
 *  503 naming the settings that are missing, the mock is explicit and flags
 *  every response `mock: true`, and there is deliberately no `live` value —
 *  a live provider needs an adapter this repository does not ship, so even a
 *  populated URL and key stay unconfigured rather than faked.
 */
import type { IntegrationStatus } from './obd'
import type { IntegrationConfig } from './config'

export interface TokeniseRequest {
  /** The provider's one-time token for the card the customer just entered. */
  sessionToken: string
  /** Whose card it is, for the provider's own records. */
  customerId: string
}

export interface TokeniseResult {
  /** Which provider holds the card. */
  provider: string
  /** The durable, opaque reference to the card at the provider. */
  tokenRef: string
  /** As the provider reports the card, or null when it reports none. Never
   *  customer input. */
  brand: string | null
  last4: string | null
  /** True when this came from the mock tokeniser, never a real provider. */
  mock: boolean
}

export interface DetachResult {
  /** True when the provider confirmed it deleted the card. */
  detached: boolean
  mock: boolean
}

/** The adapter every tokeniser implements. A live implementation would call the
 *  provider's API; the shape is fixed here so the route never changes when one
 *  arrives. */
export interface PaymentTokeniser {
  readonly name: string
  readonly configured: boolean
  tokenise(request: TokeniseRequest): Promise<TokeniseResult>
  detach(tokenRef: string): Promise<DetachResult>
}

export class PaymentTokeniserUnavailable extends Error {
  readonly requires: readonly string[]
  readonly detail: string
  constructor(requires: readonly string[]) {
    super('The payment tokeniser is not configured in this deployment.')
    this.name = 'PaymentTokeniserUnavailable'
    this.requires = requires
    this.detail =
      `Set ${requires.join(', ')} and deploy a tokeniser adapter, then set PAYMENT_TOKENISER_TRANSPORT. ` +
      'Until then no payment method can be saved and this endpoint will keep refusing.'
  }
}

export const PAYMENT_TOKENISER_REQUIRES = ['PAYMENT_TOKENISER_URL', 'PAYMENT_TOKENISER_KEY'] as const

/** The default. Refuses rather than pretending a card was saved. */
export const unconfiguredPaymentTokeniser: PaymentTokeniser = {
  name: 'unconfigured',
  configured: false,
  async tokenise() {
    throw new PaymentTokeniserUnavailable(PAYMENT_TOKENISER_REQUIRES)
  },
  async detach() {
    throw new PaymentTokeniserUnavailable(PAYMENT_TOKENISER_REQUIRES)
  },
}

/** A short, digit-free fingerprint of the session token, so the mock returns
 *  the same reference for the same session (idempotent) without echoing the
 *  session token itself. Letters only, so it can never look like a card
 *  number whatever the input was. */
function letterHash(input: string): string {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  let out = ''
  for (let i = 0; i < 12; i += 1) {
    out += String.fromCharCode(97 + (h % 26))
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0
  }
  return out
}

/** Development / test transport. Deterministic, and every response is flagged
 *  `mock: true`. It holds no card and reports no brand or last four — inventing
 *  a "Visa 4242" would be exactly the fabricated card detail this seam exists
 *  to keep off the screen. */
export const mockPaymentTokeniser: PaymentTokeniser = {
  name: 'mock',
  configured: false,
  async tokenise(request) {
    return {
      provider: 'mock',
      tokenRef: `mock_ref_${letterHash(`${request.customerId}:${request.sessionToken}`)}`,
      brand: null,
      last4: null,
      mock: true,
    }
  },
  async detach() {
    return { detached: true, mock: true }
  },
}

export function paymentTokeniserFor(config: IntegrationConfig): PaymentTokeniser {
  switch (config.PAYMENT_TOKENISER_TRANSPORT) {
    case 'mock':
      return mockPaymentTokeniser
    default:
      return unconfiguredPaymentTokeniser
  }
}

export function paymentTokeniserStatus(config: IntegrationConfig, tokeniser: PaymentTokeniser): IntegrationStatus {
  return {
    id: 'payments',
    configured: config.paymentTokeniserConfigured,
    requires: PAYMENT_TOKENISER_REQUIRES,
    state:
      tokeniser.name === 'mock'
        ? 'mock transport: token references are deterministic and flagged mock, no provider holds a card'
        : 'unconfigured: saving a payment method refuses with 503 until a tokeniser is deployed',
    dependency: 'card tokenisation provider (e.g. a PCI DSS Level 1 gateway with hosted fields)',
  }
}
