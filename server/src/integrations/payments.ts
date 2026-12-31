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
 *  - **Unconfigured refuses.** With `PAYMENT_GATEWAY` unset, or a workshop that
 *    has not connected its own account, every call answers 503 — never a
 *    checkout URL that goes nowhere.
 *
 *  There is no deployment-wide Moyasar account: `PAYMENT_GATEWAY` is the
 *  deployment's switch, and each workshop's gateway is built from its own
 *  sealed keys (`modules/payments/card-account.service.ts`).
 */
import { createHash } from 'node:crypto'
import { ulid } from 'ulid'
import { ApiError } from '../http/errors'
import type { Tx } from '../db/tenant'
import { PAYMENT_KEYS, type IntegrationConfig } from './config'
import { callProvider, ProviderFailure, safeEqual, type FetchLike } from './http'
import type { IntegrationStatus } from './config'

/** How long a hosted payment page stays payable. */
export const CHECKOUT_PAGE_TTL_MS = 24 * 60 * 60_000

export type CheckoutMode = 'hosted' | 'token'

/** Fixed for ever: changing it would give an attempt already sent a new id. */
const GIVEN_ID_NAMESPACE = Buffer.from('7c2f7f0b5d0e4a86a3b9d3c1f4e85a17', 'hex')

/** The UUID (RFC 9562, version 5) of a payment attempt, derived from its
 *  `gateway_payments.id`. That id is a ULID, not a UUID, but it is the primary
 *  key across every organization, never reused, and committed before the
 *  gateway is called: so the UUID is as good as stored, and can be worked out
 *  again after a crash. */
export function givenIdFor(gatewayPaymentId: string): string {
  const bytes = createHash('sha1').update(GIVEN_ID_NAMESPACE).update(gatewayPaymentId).digest().subarray(0, 16)
  bytes[6] = (bytes[6]! & 0x0f) | 0x50
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  return bytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

export interface CheckoutRequest {
  /** Our `gateway_payments.id`, echoed back in the gateway's metadata. */
  gatewayPaymentId: string
  /** `givenIdFor(gatewayPaymentId)`: the UUID the gateway knows this attempt
   *  by. The same on every send, so a resend cannot charge twice. */
  givenId: string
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
  /** `reversed`: money was taken and has all gone back (a void, or a refund
   *  made at the gateway). Not a failure, and nothing to record. */
  status: 'paid' | 'failed' | 'pending' | 'reversed'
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
  /** Set on a `webhook_verification` event: the code the account owner enters
   *  in the gateway's dashboard before the webhook receives anything. */
  verificationCode?: string
}

export interface PaymentGateway {
  readonly name: string
  readonly configured: boolean
  /** Which of the workshop's gateway accounts this is. A payment can only be
   *  read or refunded by the account that took it. */
  readonly accountRef?: string | null
  /** Run inside the transaction that opens a checkout: refuses when the
   *  workshop's card payment has changed since this gateway was built. */
  assertStillOffered?(tx: Tx): Promise<void>
  /** Run first inside the transaction that writes a refund: refuses when the
   *  keys changed since this gateway was built, and holds them until commit. */
  assertAccountUnchanged?(tx: Tx): Promise<void>
  /** What the browser needs to tokenise a card — never a secret. */
  publicConfig(): { provider: string; publishableKey: string | null; currency: string; mock: boolean }
  createCheckout(request: CheckoutRequest): Promise<CheckoutResult>
  fetchCheckout(mode: CheckoutMode, providerRef: string): Promise<GatewayPaymentView>
  /** The token charge the gateway holds under an attempt's `givenId`, for a
   *  charge whose reply was lost. Null only when the gateway answers that it
   *  holds none; anything less certain throws. */
  findTokenCharge?(givenId: string): Promise<{ providerRef: string; view: GatewayPaymentView } | null>
  refund(providerPaymentId: string, amountHalalas: number): Promise<RefundResult>
  /** How much of a settled payment the gateway's own record says has been
   *  refunded, or null when the record does not say. How a refund whose reply
   *  was lost is settled. */
  fetchRefundedHalalas(providerPaymentId: string): Promise<number | null>
  /** Verifies a webhook body. False means refuse. */
  verifyWebhook(rawBody: string): boolean
  parseWebhook(body: unknown): WebhookEvent
}

export const CARD_PAYMENT_UNAVAILABLE_MESSAGE = {
  en: 'Card payment is not set up for this branch. No checkout was opened and nothing was charged or refunded.',
  ar: 'الدفع بالبطاقة غير مُفعّل لهذا الفرع. لم تُفتح أي عملية دفع ولم يُخصم أو يُسترد أي مبلغ.',
}

/** 503 in both languages — raised as an `ApiError` so the app's error handler
 *  produces the same envelope every unconfigured integration uses. */
export class PaymentsUnavailable extends ApiError {
  constructor(messages: { en: string; ar: string } = CARD_PAYMENT_UNAVAILABLE_MESSAGE) {
    super('external_dependency_unavailable', messages.en, { messages })
    this.name = 'PaymentsUnavailable'
  }
}

export function unconfiguredGateway(messages?: { en: string; ar: string }): PaymentGateway {
  const refuse = async (): Promise<never> => {
    throw new PaymentsUnavailable(messages)
  }
  return {
    name: 'unconfigured',
    configured: false,
    publicConfig: () => {
      throw new PaymentsUnavailable(messages)
    },
    createCheckout: refuse,
    fetchCheckout: refuse,
    refund: refuse,
    fetchRefundedHalalas: refuse,
    verifyWebhook: () => false,
    parseWebhook: () => {
      throw new PaymentsUnavailable(messages)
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

/** For a refund of money already taken. A 401, 403 or 404 means these keys
 *  cannot see the payment, not that it was not refunded: the refund stays
 *  unsettled until the right keys answer. */
export function isDefiniteRefundRefusal(error: unknown): boolean {
  if (error instanceof ProviderFailure && [401, 403, 404].includes(error.upstreamStatus ?? 0)) return false
  return isDefiniteRefusal(error)
}

/** The mock marks invoices paid with no card charged, so an environment with
 *  real customers must not start on it. */
export function assertPaymentGatewayAllowed(gateway: { name: string }, appEnv: string): void {
  if (gateway.name === 'mock' && (appEnv === 'production' || appEnv === 'delivery')) {
    throw new Error(`The mock payment gateway cannot run with APP_ENV=${appEnv}. Set PAYMENT_GATEWAY to a real provider or leave it unset.`)
  }
}

/** Moyasar's error type for a `given_id` that already names a payment. */
const USED_GIVEN_ID = 'used_given_id'

function isUsedGivenId(error: unknown): boolean {
  if (!(error instanceof ProviderFailure)) return false
  const upstream = error.detail?.upstream as { type?: unknown } | null | undefined
  return upstream?.type === USED_GIVEN_ID
}

/** Development / test gateway. A checkout is paid in full the moment it is
 *  confirmed, a refund always succeeds, and every result says `mock: true`.
 *  It accepts no webhooks — there is no provider to send one. */
export function mockGateway(currency = 'SAR'): PaymentGateway {
  const checkouts = new Map<string, { amountHalalas: number; currency: string; metadata: WebhookEvent['metadata'] }>()
  /** Token charges by `givenId`: as at Moyasar, a resend makes no second one. */
  const charges = new Map<string, string>()
  const refunded = new Map<string, number>()
  return {
    name: 'mock',
    configured: false,
    publicConfig: () => ({ provider: 'mock', publishableKey: null, currency, mock: true }),
    async createCheckout(request) {
      const charged = request.mode === 'token' ? charges.get(request.givenId) : undefined
      if (charged) {
        const made = checkouts.get(charged)
        if (made?.amountHalalas !== request.amountHalalas || made.currency !== request.currency) {
          throw new ProviderFailure('mock', 'The mock gateway refused a reused given_id.', 400, { type: USED_GIVEN_ID })
        }
        return { providerRef: charged, redirectUrl: `mock://checkout/${charged}`, mock: true }
      }
      const providerRef = `mock_${request.mode}_${ulid()}`
      if (request.mode === 'token') charges.set(request.givenId, providerRef)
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

/** One workshop's own Moyasar keys. Never logged, returned or recorded. */
export interface MoyasarKeys {
  secretKey: string
  publishableKey: string
  webhookSecret: string
}

export interface MoyasarSettings {
  apiBase: string
  /** Where the payer's browser comes back to. */
  returnUrl: string
  currency: string
}

/** What a payment holds for us. `captured` is what an authorize-then-capture
 *  account reports once settled. A refund made at Moyasar leaves what is still
 *  held; all of it gone back (or voided) is `reversed`, never `failed`. */
function outcomeOfPayment(payment: MoyasarPayment): { status: GatewayPaymentView['status']; heldHalalas: number } {
  const held = payment.amount - (payment.refunded ?? 0)
  switch (payment.status) {
    case 'paid':
    case 'captured':
    case 'refunded':
      return held > 0 ? { status: 'paid', heldHalalas: held } : { status: 'reversed', heldHalalas: 0 }
    case 'voided':
      return { status: 'reversed', heldHalalas: 0 }
    case 'failed':
    case 'expired':
      return { status: 'failed', heldHalalas: payment.amount }
    default:
      return { status: 'pending', heldHalalas: payment.amount }
  }
}

/** The wait before a token charge is sent again. */
const RESEND_DELAY_MS = 300

/** No complete answer (a timeout, a dropped connection), or a 5xx. */
function isWorthResending(error: ProviderFailure): boolean {
  return error.upstreamStatus === null || error.upstreamStatus >= 500
}

function outcomeOfInvoice(status: string): GatewayPaymentView['status'] {
  switch (status) {
    case 'failed':
    case 'expired':
    case 'canceled':
      return 'failed'
    case 'refunded':
    case 'voided':
      return 'reversed'
    default:
      /* `initiated`, `on_hold`, and `paid` with no payment listed yet. */
      return 'pending'
  }
}

/** Moyasar (https://docs.moyasar.com). Amounts are already in the smallest
 *  currency unit, which for SAR is the halala — no conversion anywhere. Which
 *  cards and wallets the hosted page offers is set in the workshop's own
 *  Moyasar account. */
export function moyasarGateway(
  keys: MoyasarKeys,
  settings: MoyasarSettings,
  fetchImpl: FetchLike = fetch,
): PaymentGateway {
  const base = settings.apiBase.replace(/\/+$/, '')
  const authorization = `Basic ${Buffer.from(`${keys.secretKey}:`).toString('base64')}`
  const call = <T>(method: 'GET' | 'POST', path: string, body?: unknown) =>
    callProvider<T>('Moyasar', { method, url: `${base}${path}`, headers: { authorization }, body }, fetchImpl)

  const metadataFor = (request: CheckoutRequest) => ({
    gateway_payment_id: request.gatewayPaymentId,
    org_id: request.orgId,
  })

  const viewOfPayment = (payment: MoyasarPayment): GatewayPaymentView => {
    const { status, heldHalalas } = outcomeOfPayment(payment)
    return {
      status,
      amountHalalas: heldHalalas,
      currency: payment.currency,
      providerPaymentId: payment.id,
      failureReason: payment.status === 'failed' ? (payment.source?.message ?? 'declined') : null,
      metadata: metadataOf(payment.metadata),
      mock: false,
    }
  }

  /** Sends a token charge, and once more when the first answer was lost or a
   *  5xx: the cases in which Moyasar says to resend with the same `given_id`,
   *  which returns the payment already made rather than making another. A
   *  refusal of the resend says nothing about the first send, so the outcome
   *  stays unknown and the first error is the one reported. */
  const chargeToken = async (request: CheckoutRequest): Promise<MoyasarPayment> => {
    const send = async () => {
      const { body } = await call<MoyasarPayment>('POST', '/payments', {
        given_id: request.givenId,
        amount: request.amountHalalas,
        currency: request.currency,
        description: request.description,
        callback_url: settings.returnUrl,
        source: { type: 'token', token: request.token },
        metadata: metadataFor(request),
      })
      return body
    }
    try {
      return await send()
    } catch (error) {
      if (isUsedGivenId(error)) return paymentAlreadyMade(request)
      if (!(error instanceof ProviderFailure) || !isWorthResending(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, RESEND_DELAY_MS))
      return send().catch((second: unknown) => {
        if (isUsedGivenId(second)) return paymentAlreadyMade(request)
        throw error
      })
    }
  }

  /** The payment a `used_given_id` refusal is about. A payment under this id
   *  exists, so whatever goes wrong here is an unknown outcome, never a
   *  refusal that would free the invoice for a second charge. */
  const paymentAlreadyMade = async (request: CheckoutRequest): Promise<MoyasarPayment> => {
    const found = await call<MoyasarPayment>('GET', `/payments/${request.givenId}`).catch(() => null)
    const payment = found?.body
    const ours = metadataOf(payment?.metadata)
    if (
      payment?.id &&
      ours.gatewayPaymentId === request.gatewayPaymentId &&
      ours.orgId === request.orgId &&
      payment.amount === request.amountHalalas &&
      payment.currency?.toUpperCase() === request.currency.toUpperCase()
    ) {
      return payment
    }
    throw new ProviderFailure('Moyasar', 'Moyasar already holds a payment for this attempt, and it could not be confirmed.', null)
  }

  return {
    name: 'moyasar',
    configured: true,
    publicConfig: () => ({
      provider: 'moyasar',
      publishableKey: keys.publishableKey,
      currency: settings.currency,
      mock: false,
    }),

    async createCheckout(request) {
      if (request.mode === 'hosted') {
        /* No `given_id`: Moyasar documents it for payments, not invoices, and
         * opening an invoice charges nobody.
         * For an invoice `callback_url` is a server notification, not a
         * redirect: `success_url` and `back_url` bring the payer back. */
        const { body } = await call<MoyasarInvoice>('POST', '/invoices', {
          amount: request.amountHalalas,
          currency: request.currency,
          description: request.description,
          success_url: settings.returnUrl,
          back_url: settings.returnUrl,
          expired_at: new Date(Date.now() + CHECKOUT_PAGE_TTL_MS).toISOString(),
          metadata: metadataFor(request),
        })
        if (!body?.id || !body.url) {
          throw new ApiError('external_dependency_unavailable', 'Moyasar did not return a checkout page.')
        }
        return { providerRef: body.id, redirectUrl: body.url, mock: false }
      }
      if (!request.token) throw new ApiError('bad_request', 'A tokenised card is required.', { field: 'token' })
      const body = await chargeToken(request)
      if (!body?.id) throw new ApiError('external_dependency_unavailable', 'Moyasar did not return a payment.')
      return { providerRef: body.id, redirectUrl: body.source?.transaction_url ?? null, mock: false }
    },

    /* docs.moyasar.com/api/idempotency: a payment made with a `given_id` has
     * that id, so the attempt is read like any payment. A 404 is the only
     * answer that says there is none. */
    async findTokenCharge(givenId) {
      try {
        const { body } = await call<MoyasarPayment>('GET', `/payments/${encodeURIComponent(givenId)}`)
        if (!body?.id) throw new ProviderFailure('Moyasar', 'Moyasar answered without a payment.', null)
        return { providerRef: body.id, view: viewOfPayment(body) }
      } catch (error) {
        if (error instanceof ProviderFailure && error.upstreamStatus === 404) return null
        throw error
      }
    },
    async fetchCheckout(mode, providerRef) {
      if (mode === 'token') {
        const { body } = await call<MoyasarPayment>('GET', `/payments/${encodeURIComponent(providerRef)}`)
        return viewOfPayment(body)
      }
      const { body } = await call<MoyasarInvoice>('GET', `/invoices/${encodeURIComponent(providerRef)}`)
      const metadata = metadataOf(body.metadata)
      const attempts = body.payments ?? []
      const views = attempts.map(viewOfPayment)
      /* Money held beats everything; an attempt still undecided beats a
       * reversed one, and both beat what the invoice itself says. */
      const decisive =
        views.find((v) => v.status === 'paid') ??
        views.find((v) => v.status === 'pending') ??
        views.find((v) => v.status === 'reversed')
      if (decisive) return { ...decisive, metadata }
      const status = outcomeOfInvoice(body.status)
      return {
        status,
        amountHalalas: body.amount,
        currency: body.currency,
        providerPaymentId: null,
        failureReason: status !== 'failed' ? null : body.status === 'expired' ? 'checkout expired' : 'declined',
        metadata,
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

    /* Moyasar's documented scheme: the secret set on the webhook is echoed in
     * the body's `secret_token`. It does not bind the body, which is why a
     * capture always re-reads the payment from the API. */
    verifyWebhook(rawBody) {
      try {
        const token = (JSON.parse(rawBody) as { secret_token?: unknown }).secret_token
        return typeof token === 'string' && safeEqual(token, keys.webhookSecret)
      } catch {
        return false
      }
    },

    parseWebhook(body) {
      const event = body as { id?: unknown; type?: unknown; data?: MoyasarPayment & { verification_code?: unknown } }
      if (typeof event.id !== 'string' || typeof event.type !== 'string' || !event.data) {
        throw new ApiError('bad_request', 'Unrecognised webhook payload.')
      }
      const code = event.data.verification_code
      return {
        eventId: event.id,
        type: event.type,
        providerRef: typeof event.data.id === 'string' ? event.data.id : null,
        providerInvoiceRef: event.data.invoice_id ?? null,
        metadata: metadataOf(event.data.metadata),
        ...(event.type === 'webhook_verification' && typeof code === 'string' && /^\d{4,12}$/.test(code)
          ? { verificationCode: code }
          : {}),
      }
    },
  }
}

/** Proves a secret key is accepted, moving nothing. */
export async function pingMoyasar(secretKey: string, apiBase: string, fetchImpl: FetchLike = fetch): Promise<void> {
  const authorization = `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`
  await callProvider(
    'Moyasar',
    { method: 'GET', url: `${apiBase.replace(/\/+$/, '')}/payments`, headers: { authorization } },
    fetchImpl,
  )
}

/** Where a request finds the gateway it must use: one of its workshop's own. */
export interface WorkshopGateways {
  /** The deployment's switch. */
  readonly name: string
  /** For a payment already opened: the account it was opened with, whether or
   *  not that account still takes new ones. The unconfigured gateway when its
   *  keys cannot be used. */
  forAccount(orgId: string, accountRef: string | null): Promise<PaymentGateway>
  /** Every account whose keys can be used, the closed ones included. */
  allAccounts(orgId: string): Promise<PaymentGateway[]>
  /** For a new checkout: the account the branch is linked to. Throws when the
   *  branch does not take card payment; no other account is tried. */
  forBranch(orgId: string, branchId: string): Promise<PaymentGateway>
}

/** One gateway for every workshop: the mock, the unconfigured default, and the
 *  fakes the tests inject. */
export function fixedGateways(gateway: PaymentGateway): WorkshopGateways {
  return {
    name: gateway.name,
    forAccount: async () => gateway,
    allAccounts: async () => (gateway.name === 'unconfigured' ? [] : [gateway]),
    forBranch: async () => {
      gateway.publicConfig()
      return gateway
    },
  }
}

export function paymentsStatus(config: IntegrationConfig, gateway: { name: string }): IntegrationStatus {
  return {
    id: 'payments',
    /* A deployment switch takes no payment by itself: whether card payment is
     * on is each workshop's own, shown in the Integration Center. */
    configured: false,
    requires: PAYMENT_KEYS,
    state:
      gateway.name === 'moyasar'
        ? config.paymentsConfigured
          ? 'per workshop: each workshop connects its own Moyasar accounts in the Integration Center'
          : `unconfigured: PAYMENT_GATEWAY=moyasar but ${config.missing.payments.join(', ')} missing; checkout refuses with 503`
        : gateway.name === 'mock'
          ? 'mock gateway: checkouts are paid on confirm, flagged mock, no card is charged'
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
