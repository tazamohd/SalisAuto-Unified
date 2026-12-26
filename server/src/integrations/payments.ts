/** Card payments — a gateway-neutral adapter, Moyasar as the live
 *  implementation, an honest mock, and a refusing default.
 *
 *  What this module promises the routes (`routes/payments.ts`):
 *
 *  - **A card number never reaches this API.** Two ways to pay, both PCI-light:
 *    `hosted` sends the customer to the gateway's own payment page; `token`
 *    takes a token the browser obtained from the gateway's JS with the
 *    *publishable* key. The secret key only ever creates, reads and refunds.
 *  - **The gateway is the source of truth for whether money moved.** A webhook
 *    or a browser redirect only says "go and look": capture always re-reads the
 *    payment from the gateway with the secret key and checks amount and
 *    currency. A forged webhook can therefore at worst make us look.
 *  - **Unconfigured refuses.** With `PAYMENT_GATEWAY` unset, or `moyasar`
 *    selected with a credential missing, every call answers 503 naming the keys
 *    — never a checkout URL that goes nowhere.
 */
import { ulid } from 'ulid'
import { ApiError } from '../http/errors'
import { PAYMENT_KEYS, type IntegrationConfig } from './config'
import { callProvider, ProviderFailure, safeEqual, verifyHmacSignature, type FetchLike } from './http'
import type { IntegrationStatus } from './config'

export type CheckoutMode = 'hosted' | 'token'

export interface CheckoutRequest {
  /** Our `gateway_payments.id`, echoed back in the gateway's metadata. */
  gatewayPaymentId: string
  orgId: string
  mode: CheckoutMode
  amountHalalas: number
  currency: string
  description: string
  /** Required for `token`: the gateway token from the browser. */
  token?: string
}

export interface CheckoutResult {
  providerRef: string
  /** Where to send the browser: the hosted page, or a 3-D Secure challenge.
   *  Null when the gateway settled synchronously (no challenge needed). */
  redirectUrl: string | null
  mock: boolean
}

/** The gateway's authoritative view of a checkout. */
export interface GatewayPaymentView {
  status: 'paid' | 'failed' | 'pending'
  amountHalalas: number
  currency: string
  /** The settled payment's id — what a refund must name. */
  providerPaymentId: string | null
  failureReason: string | null
  /** Our ids, as the gateway echoes them back in metadata. */
  metadata: { gatewayPaymentId?: string; orgId?: string }
  mock: boolean
}

export interface RefundResult {
  refundRef: string
  refundedHalalas: number
  mock: boolean
}

/** A webhook delivery, reduced to what the route needs. */
export interface WebhookEvent {
  eventId: string
  type: string
  /** The gateway id the event is about (a payment id). */
  providerRef: string | null
  /** The gateway id of the hosted invoice the payment belongs to, if any. */
  providerInvoiceRef: string | null
  metadata: { gatewayPaymentId?: string; orgId?: string }
}

export interface PaymentGateway {
  readonly name: string
  readonly configured: boolean
  /** What the browser needs to tokenise a card — never a secret. */
  publicConfig(): { provider: string; publishableKey: string | null; currency: string; mock: boolean }
  createCheckout(request: CheckoutRequest): Promise<CheckoutResult>
  fetchCheckout(mode: CheckoutMode, providerRef: string): Promise<GatewayPaymentView>
  refund(providerPaymentId: string, amountHalalas: number): Promise<RefundResult>
  /** How much of a settled payment the gateway's own record says has been
   *  refunded, or null when the record does not say. How a refund whose reply
   *  was lost is settled. */
  fetchRefundedHalalas(providerPaymentId: string): Promise<number | null>
  /** Verifies a webhook against the exact raw body. False means refuse. */
  verifyWebhook(rawBody: string, headers: Record<string, string | string[] | undefined>): boolean
  parseWebhook(body: unknown): WebhookEvent
}

/** 503 with the missing configuration named — raised as an `ApiError` so the
 *  app's error handler produces the same envelope every unconfigured
 *  integration uses. */
export class PaymentsUnavailable extends ApiError {
  readonly requires: readonly string[]
  constructor(requires: readonly string[]) {
    super(
      'external_dependency_unavailable',
      'The payment gateway is not configured in this deployment. ' +
        `Set PAYMENT_GATEWAY=moyasar and ${requires.join(', ')}, then restart the API. ` +
        'No checkout was opened and nothing was charged or refunded.',
    )
    this.name = 'PaymentsUnavailable'
    this.requires = requires
  }
}

export function unconfiguredGateway(requires: readonly string[] = PAYMENT_KEYS): PaymentGateway {
  const refuse = async (): Promise<never> => {
    throw new PaymentsUnavailable(requires)
  }
  return {
    name: 'unconfigured',
    configured: false,
    publicConfig: () => {
      throw new PaymentsUnavailable(requires)
    },
    createCheckout: refuse,
    fetchCheckout: refuse,
    refund: refuse,
    fetchRefundedHalalas: refuse,
    verifyWebhook: () => false,
    parseWebhook: () => {
      throw new PaymentsUnavailable(requires)
    },
  }
}

/** True only when the gateway certainly did not act: it answered with a
 *  refusal, or the request was never sent. A timeout, a dropped or unreadable
 *  reply and a 5xx are all "unknown", and an unknown outcome must never be
 *  recorded as a failure — that is what sends money twice. */
export function isDefiniteRefusal(error: unknown): boolean {
  if (error instanceof ProviderFailure) {
    const status = error.upstreamStatus
    return status !== null && status >= 400 && status < 500 && status !== 408 && status !== 409
  }
  return error instanceof PaymentsUnavailable || (error instanceof ApiError && error.code === 'bad_request')
}

/** The mock marks invoices paid with no card charged, so an environment with
 *  real customers must not start on it. */
export function assertPaymentGatewayAllowed(gateway: PaymentGateway, appEnv: string): void {
  if (gateway.name === 'mock' && (appEnv === 'production' || appEnv === 'delivery')) {
    throw new Error(`The mock payment gateway cannot run with APP_ENV=${appEnv}. Set PAYMENT_GATEWAY to a real provider or leave it unset.`)
  }
}

/** Development / test gateway. A checkout is paid in full the moment it is
 *  confirmed, a refund always succeeds, and every result says `mock: true`.
 *  It accepts no webhooks — there is no provider to send one. */
export function mockGateway(currency = 'SAR'): PaymentGateway {
  const checkouts = new Map<string, { amountHalalas: number; currency: string; metadata: WebhookEvent['metadata'] }>()
  const refunded = new Map<string, number>()
  return {
    name: 'mock',
    configured: false,
    publicConfig: () => ({ provider: 'mock', publishableKey: null, currency, mock: true }),
    async createCheckout(request) {
      const providerRef = `mock_${request.mode}_${ulid()}`
      checkouts.set(providerRef, {
        amountHalalas: request.amountHalalas,
        currency: request.currency,
        metadata: { gatewayPaymentId: request.gatewayPaymentId, orgId: request.orgId },
      })
      return { providerRef, redirectUrl: `mock://checkout/${providerRef}`, mock: true }
    },
    async fetchCheckout(_mode, providerRef) {
      const known = checkouts.get(providerRef)
      if (!known) {
        return {
          status: 'failed',
          amountHalalas: 0,
          currency,
          providerPaymentId: null,
          failureReason: 'unknown mock checkout',
          metadata: {},
          mock: true,
        }
      }
      return {
        status: 'paid',
        amountHalalas: known.amountHalalas,
        currency: known.currency,
        providerPaymentId: `${providerRef}_pay`,
        failureReason: null,
        metadata: known.metadata,
        mock: true,
      }
    },
    async refund(id, amountHalalas) {
      refunded.set(id, (refunded.get(id) ?? 0) + amountHalalas)
      return { refundRef: `mock_refund_${ulid()}`, refundedHalalas: amountHalalas, mock: true }
    },
    async fetchRefundedHalalas(id) {
      return refunded.get(id) ?? 0
    },
    verifyWebhook: () => false,
    parseWebhook: () => {
      throw new ApiError('bad_request', 'The mock gateway accepts no webhooks.')
    },
  }
}

/* ------------------------------------------------------------------ Moyasar */

interface MoyasarPayment {
  id: string
  status: string
  amount: number
  currency: string
  refunded?: number
  invoice_id?: string | null
  metadata?: Record<string, string> | null
  source?: { type?: string; message?: string | null; transaction_url?: string | null } | null
}

interface MoyasarInvoice {
  id: string
  status: string
  amount: number
  currency: string
  url?: string
  metadata?: Record<string, string> | null
  payments?: MoyasarPayment[]
}

function metadataOf(raw: Record<string, string> | null | undefined): WebhookEvent['metadata'] {
  return {
    gatewayPaymentId: raw?.gateway_payment_id ?? undefined,
    orgId: raw?.org_id ?? undefined,
  }
}

function headerValue(headers: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const value = headers[name]
  return Array.isArray(value) ? value[0] : value
}

/** Moyasar (https://docs.moyasar.com). Amounts are already in the smallest
 *  currency unit, which for SAR is the halala — no conversion anywhere. */
export function moyasarGateway(config: IntegrationConfig, fetchImpl: FetchLike = fetch): PaymentGateway {
  const base = config.MOYASAR_API_BASE.replace(/\/+$/, '')
  const authorization = `Basic ${Buffer.from(`${config.MOYASAR_SECRET_KEY}:`).toString('base64')}`
  const call = <T>(method: 'GET' | 'POST', path: string, body?: unknown) =>
    callProvider<T>('Moyasar', { method, url: `${base}${path}`, headers: { authorization }, body }, fetchImpl)

  const metadataFor = (request: CheckoutRequest) => ({
    gateway_payment_id: request.gatewayPaymentId,
    org_id: request.orgId,
  })

  const viewOfPayment = (payment: MoyasarPayment): GatewayPaymentView => ({
    /* `captured` is what an authorize-then-capture account reports once
     * settled; this API never authorizes without capturing, but reading it as
     * paid is correct either way. */
    status:
      payment.status === 'paid' || payment.status === 'captured'
        ? 'paid'
        : payment.status === 'failed' || payment.status === 'voided'
          ? 'failed'
          : 'pending',
    amountHalalas: payment.amount,
    currency: payment.currency,
    providerPaymentId: payment.id,
    failureReason: payment.status === 'failed' ? (payment.source?.message ?? 'declined') : null,
    metadata: metadataOf(payment.metadata),
    mock: false,
  })

  return {
    name: 'moyasar',
    configured: true,
    publicConfig: () => ({
      provider: 'moyasar',
      publishableKey: config.MOYASAR_PUBLISHABLE_KEY,
      currency: config.PAYMENT_CURRENCY,
      mock: false,
    }),

    async createCheckout(request) {
      if (request.mode === 'hosted') {
        const { body } = await call<MoyasarInvoice>('POST', '/invoices', {
          amount: request.amountHalalas,
          currency: request.currency,
          description: request.description,
          callback_url: config.PAYMENT_CALLBACK_URL,
          metadata: metadataFor(request),
        })
        if (!body?.id || !body.url) {
          throw new ApiError('external_dependency_unavailable', 'Moyasar did not return a checkout page.')
        }
        return { providerRef: body.id, redirectUrl: body.url, mock: false }
      }
      if (!request.token) throw new ApiError('bad_request', 'A tokenised card is required.', { field: 'token' })
      const { body } = await call<MoyasarPayment>('POST', '/payments', {
        amount: request.amountHalalas,
        currency: request.currency,
        description: request.description,
        callback_url: config.PAYMENT_CALLBACK_URL,
        source: { type: 'token', token: request.token },
        metadata: metadataFor(request),
      })
      if (!body?.id) throw new ApiError('external_dependency_unavailable', 'Moyasar did not return a payment.')
      return { providerRef: body.id, redirectUrl: body.source?.transaction_url ?? null, mock: false }
    },

    async fetchCheckout(mode, providerRef) {
      if (mode === 'token') {
        const { body } = await call<MoyasarPayment>('GET', `/payments/${encodeURIComponent(providerRef)}`)
        return viewOfPayment(body)
      }
      const { body } = await call<MoyasarInvoice>('GET', `/invoices/${encodeURIComponent(providerRef)}`)
      const settled = body.payments?.find((p) => p.status === 'paid' || p.status === 'captured')
      if (settled) return { ...viewOfPayment(settled), metadata: metadataOf(body.metadata) }
      return {
        status: body.status === 'paid' ? 'paid' : body.status === 'failed' || body.status === 'expired' ? 'failed' : 'pending',
        amountHalalas: body.amount,
        currency: body.currency,
        providerPaymentId: null,
        failureReason: body.status === 'expired' ? 'checkout expired' : body.status === 'failed' ? 'declined' : null,
        metadata: metadataOf(body.metadata),
        mock: false,
      }
    },

    async refund(providerPaymentId, amountHalalas) {
      const { body } = await call<MoyasarPayment>('POST', `/payments/${encodeURIComponent(providerPaymentId)}/refund`, {
        amount: amountHalalas,
      })
      return { refundRef: body.id, refundedHalalas: amountHalalas, mock: false }
    },

    async fetchRefundedHalalas(providerPaymentId) {
      const { body } = await call<MoyasarPayment>('GET', `/payments/${encodeURIComponent(providerPaymentId)}`)
      return typeof body?.refunded === 'number' ? body.refunded : null
    },

    verifyWebhook(rawBody, headers) {
      if (config.MOYASAR_WEBHOOK_VERIFY === 'secret_token') {
        /* Moyasar's native scheme: the dashboard-configured secret is echoed in
         * the body. Weaker than a signature (it does not bind the body), which
         * is why capture re-reads the payment from the API regardless. */
        try {
          const token = (JSON.parse(rawBody) as { secret_token?: unknown }).secret_token
          return typeof token === 'string' && safeEqual(token, config.MOYASAR_WEBHOOK_SECRET)
        } catch {
          return false
        }
      }
      return verifyHmacSignature(config.MOYASAR_WEBHOOK_SECRET, rawBody, headerValue(headers, 'x-moyasar-signature'))
    },

    parseWebhook(body) {
      const event = body as { id?: unknown; type?: unknown; data?: MoyasarPayment }
      if (typeof event.id !== 'string' || typeof event.type !== 'string' || !event.data) {
        throw new ApiError('bad_request', 'Unrecognised webhook payload.')
      }
      return {
        eventId: event.id,
        type: event.type,
        providerRef: typeof event.data.id === 'string' ? event.data.id : null,
        providerInvoiceRef: event.data.invoice_id ?? null,
        metadata: metadataOf(event.data.metadata),
      }
    },
  }
}

export function paymentGatewayFor(config: IntegrationConfig, fetchImpl: FetchLike = fetch): PaymentGateway {
  switch (config.PAYMENT_GATEWAY) {
    case 'mock':
      return mockGateway(config.PAYMENT_CURRENCY)
    case 'moyasar':
      return config.paymentsConfigured
        ? moyasarGateway(config, fetchImpl)
        : unconfiguredGateway(config.missing.payments)
    default:
      return unconfiguredGateway()
  }
}

export function paymentsStatus(config: IntegrationConfig, gateway: PaymentGateway): IntegrationStatus {
  return {
    id: 'payments',
    configured: gateway.configured,
    requires: PAYMENT_KEYS,
    state:
      gateway.name === 'moyasar'
        ? 'live: Moyasar hosted checkout and tokenised cards; webhooks verified, captures re-read from the API'
        : gateway.name === 'mock'
          ? 'mock gateway: checkouts are paid on confirm, flagged mock, no card is charged'
          : config.PAYMENT_GATEWAY === 'moyasar'
            ? `unconfigured: PAYMENT_GATEWAY=moyasar but ${config.missing.payments.join(', ')} missing; checkout refuses with 503`
            : 'unconfigured: checkout and refunds refuse with 503 until a gateway is configured',
    dependency: 'card payment gateway (Moyasar)',
  }
}

/* ---------------------------------------------------- card tokeniser (wallet)
 *
 *  The payment tokeniser — adapter interface, an honest mock, and nothing that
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
    id: 'payment_tokeniser',
    configured: config.paymentTokeniserConfigured,
    requires: PAYMENT_TOKENISER_REQUIRES,
    state:
      tokeniser.name === 'mock'
        ? 'mock transport: token references are deterministic and flagged mock, no provider holds a card'
        : 'unconfigured: saving a payment method refuses with 503 until a tokeniser is deployed',
    dependency: 'card tokenisation provider (e.g. a PCI DSS Level 1 gateway with hosted fields)',
  }
}
