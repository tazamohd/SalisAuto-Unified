/** SMS and WhatsApp — Unifonic or Twilio as the live providers, SMSGate as the
 *  test gateway, an honest mock, and a refusing default. Two consumers ride
 *  this module:
 *
 *   - **Campaign dispatch** (`routes/crm.ts`), through `MessagingTransport`.
 *   - **One-time codes** (sign-in, registration, estimate approval), through
 *     `SmsSender`, which `auth/otp.ts`'s `live` transport delivers with.
 *
 *  Every live send goes through `MessageLedger` first. That is where the
 *  per-number rate limit lives (`MESSAGING_PER_NUMBER_PER_HOUR`, across OTP
 *  and campaigns together) and where delivery reports land. A number is never
 *  stored — only its SHA-256 and a masked form.
 *
 *  The unconfigured default refuses with a 503 naming the credentials that
 *  are missing, the same envelope `estimate-otp.ts` and `obd.ts` use; the mock
 *  never claims a recipient was reached — `reach`/`opens`/`clicks` on a
 *  campaign stay whatever they already were.
 *   - **Single messages** — marketing-automation runs and appointment
 *     reminders (`routes/marketing-automation.ts`,
 *     `routes/appointment-reminders.ts`) — as `kind: 'message'` dispatches
 *     through the same transport. A result is an acceptance, never a
 *     delivery; delivery reports land in the ledger.
 */
import { createHash } from 'node:crypto'
import { and, eq, gt, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { ResendTooSoon } from '../auth/otp'
import type { Database } from '../db/client'
import { messageDeliveries } from '../db/schema'
import { ApiError } from '../http/errors'
import { MESSAGING_KEYS, WHATSAPP_KEYS, smsKeysFor, type IntegrationConfig } from './config'
import { callProvider, type FetchLike } from './http'
import type { IntegrationStatus } from './config'
import { renderOtpSms, whatsappLanguage, type Locale, type OtpPurpose } from './templates'

export type MessagingChannel = 'sms' | 'whatsapp'

/** A campaign send: one request asking the provider to send a whole campaign.
 *  `kind` is optional so the original campaign call shape is unchanged. */
export interface CampaignDispatch {
  kind?: 'campaign'
  campaignId: string
  campaignName: string
  channel: MessagingChannel
  /** Numbers to send to. A live dispatch needs them — this deployment
   *  resolves no audience for a campaign on its own. The mock ignores them. */
  recipients?: string[]
  /** The SMS body, or the single variable of the WhatsApp campaign template. */
  message?: string
  locale?: Locale
}

// ── BLK-013 wave 2 · pack AG ──
/** One message to one recipient — an automation-rule run or an appointment
 *  reminder. Added beside the campaign shape rather than in place of it, so
 *  the campaign path and its tests are untouched.
 *
 *  `reference` names the record the message is for (`appointment_reminder`,
 *  `automation_run`) so a live adapter can correlate a provider callback with
 *  it. A result is still only an acceptance: nothing in this deployment
 *  observes a delivery, and no caller may record one. */
export interface DirectMessageDispatch {
  kind: 'message'
  channel: MessagingChannel
  /** The recipient's phone number, as stored on the customer. */
  to: string
  body: string
  reference: { entity: string; id: string }
}

export type MessagingDispatch = CampaignDispatch | DirectMessageDispatch

/** One appointment reminder to one customer (BLK-013 wave 2, pack AC). The
 *  recipient is the customer's phone on record, resolved by the route; the
 *  transport is asked to send it and answers only whether it accepted it. */
export interface ReminderDispatch {
  appointmentId: string
  channel: MessagingChannel
  to: string
  /** The booking the reminder is about, as the customer booked it. */
  scheduledDate: string
  timeLabel: string
}

export interface MessagingResult {
  dispatchedAt: string
  /** True when this came from the mock transport, never a real provider. */
  mock: boolean
  /** Messages the provider accepted for delivery — accepted, not delivered. */
  accepted?: number
  /** Recipients refused before reaching the provider (invalid number, over
   *  the per-number budget) or refused by it. */
  refused?: number
}

/** The adapter every campaign transport implements. */
export interface MessagingTransport {
  readonly name: string
  readonly configured: boolean
  dispatch(message: MessagingDispatch): Promise<MessagingResult>
  /** Sends one appointment reminder. Optional so an existing transport that
   *  predates reminders keeps compiling; a transport without it is treated as
   *  unable to send one, the same as an unconfigured transport. */
  remind?(message: ReminderDispatch): Promise<MessagingResult>
}

export class MessagingUnavailable extends Error {
  readonly requires: readonly string[]
  readonly detail: string
  constructor(requires: readonly string[], what = 'The messaging provider') {
    super(`${what} is not configured in this deployment.`)
    this.name = 'MessagingUnavailable'
    this.requires = requires
    const transport = requires.some((key) => key.startsWith('SMSGATE_'))
      ? 'smsgate'
      : requires.some((key) => key.startsWith('TWILIO_'))
        ? 'twilio'
        : 'unifonic'
    this.detail =
      `Set MESSAGING_TRANSPORT=${transport} and ${requires.join(', ')}, then restart the API. ` +
      'Until then nothing is sent — no campaign, automation run or reminder — and this endpoint will keep refusing.'
  }
}

/** A number has had its hourly allowance. Extends `ResendTooSoon` so every
 *  OTP route's existing 429 + `retry-after` handling applies unchanged. */
export class RecipientRateLimited extends ResendTooSoon {
  constructor(retryAfterSeconds: number) {
    super(retryAfterSeconds)
    this.name = 'RecipientRateLimited'
    this.message = `This number has reached its message limit. Try again in ${retryAfterSeconds}s.`
  }
}

/** What an unconfigured deployment lacks, for a route that must refuse on a
 *  transport with no reminder support. */
export const MESSAGING_REQUIRES: readonly string[] = MESSAGING_KEYS

/** The default. Refuses rather than pretending a message went out. */
export const unconfiguredMessagingTransport: MessagingTransport = {
  name: 'unconfigured',
  configured: false,
  async dispatch() {
    throw new MessagingUnavailable(MESSAGING_KEYS)
  },
  async remind() {
    throw new MessagingUnavailable(MESSAGING_KEYS)
  },
}

/** Development / test transport. Deterministic, and every response is flagged
 *  `mock: true`. It talks to no provider and says so. */
export const mockMessagingTransport: MessagingTransport = {
  name: 'mock',
  configured: false,
  async dispatch() {
    return { dispatchedAt: new Date().toISOString(), mock: true }
  },
  async remind() {
    return { dispatchedAt: new Date().toISOString(), mock: true }
  },
}

/* ------------------------------------------------------------- numbers */

/** Normalises a Saudi-first phone number to international digits
 *  (`9665XXXXXXXX`), or returns null for something that is not a number.
 *  Local forms (`05…`, `5…`) are read as Saudi; anything with a country code
 *  is kept as given. */
export function normalizeMsisdn(raw: string): string | null {
  let digits = raw.trim().replace(/[\s\-().]/g, '')
  if (digits.startsWith('+')) digits = digits.slice(1)
  else if (digits.startsWith('00')) digits = digits.slice(2)
  if (!/^\d+$/.test(digits)) return null
  if (/^05\d{8}$/.test(digits)) digits = `966${digits.slice(1)}`
  else if (/^5\d{8}$/.test(digits)) digits = `966${digits}`
  return /^\d{8,15}$/.test(digits) ? digits : null
}

export function recipientHash(normalized: string): string {
  return createHash('sha256').update(normalized.toLowerCase()).digest('hex')
}

export function maskRecipient(value: string): string {
  if (value.includes('@')) {
    const [local = '', domain = ''] = value.split('@')
    return `${local.slice(0, 1)}***@${domain}`
  }
  return value.length <= 4 ? '***' : `${'*'.repeat(value.length - 3)}${value.slice(-3)}`
}

/* -------------------------------------------------------------- ledger */

export interface MessageLedger {
  /** Records a message about to be sent, or throws `RecipientRateLimited`.
   *  `recipient` must already be normalised. */
  reserve(input: {
    channel: 'sms' | 'whatsapp' | 'email'
    purpose: string
    recipient: string
    provider: string
    campaignId?: string | null
  }): Promise<string>
  markSent(id: string, providerMessageId: string | null): Promise<void>
  markFailed(id: string, error: string): Promise<void>
  /** Applies a provider delivery report; returns whether a row matched. */
  applyReport(provider: string, providerMessageId: string, status: 'sent' | 'delivered' | 'failed', error?: string): Promise<boolean>
}

export function createMessageLedger(db: Database, perNumberPerHour: number): MessageLedger {
  return {
    async reserve(input) {
      const hash = recipientHash(input.recipient)
      return db.transaction(async (tx) => {
        /* Serialises the count-then-insert per number, so two concurrent sends
         * to one number cannot both squeeze under the budget. */
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${hash}))`)
        const since = new Date(Date.now() - 3600_000)
        /* **This count is deliberately not scoped to a tenant.** The budget
         * protects the recipient, who is one person however many workshops hold
         * their number, and `message_deliveries` carries no org_id to scope by
         * (drizzle/0065). Two consequences that read like bugs and are not:
         * a send from another organization consumes this organization's budget
         * for a customer both of them serve, and a `RecipientRateLimited`
         * therefore reveals that *someone* messaged that number within the hour
         * — not who. Scoping it per organization would restore isolation and
         * defeat the throttle, since n tenants would then get n budgets against
         * one phone. */
        const recent = await tx
          .select({ createdAt: messageDeliveries.createdAt })
          .from(messageDeliveries)
          .where(and(eq(messageDeliveries.recipientHash, hash), gt(messageDeliveries.createdAt, since)))
          .orderBy(messageDeliveries.createdAt)
        if (recent.length >= perNumberPerHour) {
          const oldest = recent[0]?.createdAt.getTime() ?? Date.now()
          throw new RecipientRateLimited(Math.max(1, Math.ceil((oldest + 3600_000 - Date.now()) / 1000)))
        }
        const id = ulid()
        await tx.insert(messageDeliveries).values({
          id,
          channel: input.channel,
          purpose: input.purpose,
          recipientHash: hash,
          recipientMasked: maskRecipient(input.recipient),
          provider: input.provider,
          campaignId: input.campaignId ?? null,
        })
        return id
      })
    },
    async markSent(id, providerMessageId) {
      await db
        .update(messageDeliveries)
        .set({ status: 'sent', providerMessageId, updatedAt: new Date() })
        .where(eq(messageDeliveries.id, id))
    },
    async markFailed(id, error) {
      await db
        .update(messageDeliveries)
        .set({ status: 'failed', error: error.slice(0, 500), updatedAt: new Date() })
        .where(eq(messageDeliveries.id, id))
    },
    async applyReport(provider, providerMessageId, status, error) {
      const updated = await db
        .update(messageDeliveries)
        .set({
          status,
          updatedAt: new Date(),
          ...(status === 'delivered' ? { deliveredAt: new Date() } : {}),
          ...(error ? { error: error.slice(0, 500) } : {}),
        })
        .where(
          and(
            eq(messageDeliveries.provider, provider),
            eq(messageDeliveries.providerMessageId, providerMessageId),
            /* A late `sent` must not overwrite `delivered`. */
            status === 'sent' ? eq(messageDeliveries.status, 'queued') : sql`true`,
          ),
        )
        .returning({ id: messageDeliveries.id })
      return updated.length > 0
    },
  }
}

/* ------------------------------------------------------------ Unifonic */

/** What an SMS provider client does — the shape the OTP sender and the
 *  campaign transport are written against. `provider` names the gateway a
 *  ledger row is attributed to (absent means Unifonic). `whatsapp` says
 *  whether `sendWhatsAppTemplate` can work; every WhatsApp path checks it. */
export interface UnifonicClient {
  readonly provider?: 'unifonic' | 'twilio' | 'smsgate'
  sendSms(to: string, body: string): Promise<{ messageId: string | null }>
  sendWhatsAppTemplate(to: string, template: string, locale: Locale, params: string[]): Promise<{ messageId: string | null }>
  readonly whatsapp: boolean
}
export type SmsClient = UnifonicClient

interface UnifonicSmsResponse {
  success?: boolean | string
  message?: string
  errorCode?: string
  data?: { MessageID?: number | string; Status?: string }
}

/** Unifonic's REST SMS API and its WhatsApp Business API.
 *  https://docs.unifonic.com */
export function unifonicClient(config: IntegrationConfig, fetchImpl: FetchLike = fetch): UnifonicClient {
  const smsBase = config.MESSAGING_PROVIDER_URL.replace(/\/+$/, '')
  const waBase = config.WHATSAPP_PROVIDER_URL.replace(/\/+$/, '')
  return {
    provider: 'unifonic',
    whatsapp: config.whatsappConfigured,
    async sendSms(to, body) {
      const form = new URLSearchParams({
        AppSid: config.MESSAGING_PROVIDER_TOKEN,
        SenderID: config.MESSAGING_SENDER_ID,
        Recipient: to,
        Body: body,
        responseType: 'JSON',
      })
      const { body: response } = await callProvider<UnifonicSmsResponse>(
        'Unifonic',
        { method: 'POST', url: `${smsBase}/rest/SMS/messages`, body: form },
        fetchImpl,
      )
      /* Unifonic answers 200 with `success: false` for a business refusal
       * (bad sender, no balance); that is a failure, not a send. */
      if (response?.success !== true && response?.success !== 'true') {
        throw new ApiError('external_dependency_unavailable', `Unifonic refused the message (${response?.errorCode ?? 'unknown'}).`, {
          detail: { provider: 'unifonic', upstream: response },
        })
      }
      const id = response.data?.MessageID
      return { messageId: id === undefined || id === null ? null : String(id) }
    },
    async sendWhatsAppTemplate(to, template, locale, params) {
      if (!config.whatsappConfigured) {
        throw new MessagingUnavailable(config.missing.whatsapp.length ? config.missing.whatsapp : WHATSAPP_KEYS, 'WhatsApp')
      }
      const { body } = await callProvider<{ messageId?: string; id?: string }>(
        'Unifonic WhatsApp',
        {
          method: 'POST',
          url: `${waBase}/v1/messages`,
          headers: { PublicId: config.WHATSAPP_PUBLIC_ID, Secret: config.WHATSAPP_SECRET },
          body: {
            recipient: { contact: `+${to}`, channel: 'whatsapp' },
            content: {
              type: 'template',
              name: template,
              language: { code: whatsappLanguage(locale) },
              components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) }],
            },
          },
        },
        fetchImpl,
      )
      return { messageId: body?.messageId ?? body?.id ?? null }
    },
  }
}

/* --------------------------------------------------------------- Twilio */

interface TwilioMessageResponse {
  sid?: string
  status?: string
  code?: number
  message?: string
}

/** Twilio Programmable Messaging — `POST /2010-04-01/Accounts/{AccountSid}/
 *  Messages.json`, HTTP Basic auth (account SID : auth token), form-encoded
 *  `To` / `From` / `Body`. https://www.twilio.com/docs/messaging/api/message-resource
 *
 *  The server still generates, hashes and checks every code itself; Twilio
 *  only carries the text, so the OTP rules are the same as on Unifonic.
 *
 *  SMS only: `whatsapp` is false, so a WhatsApp pick refuses with 503 and
 *  `GET /auth/providers` reports WhatsApp as unavailable. There is no
 *  delivery-report webhook yet, so a send stops at `sent` in the ledger. A
 *  trial account's own limits (verified recipients only) come back as
 *  Twilio's refusal — a 503, never a simulated delivery. */
export function twilioClient(config: IntegrationConfig, fetchImpl: FetchLike = fetch): SmsClient {
  const base = config.TWILIO_API_BASE.replace(/\/+$/, '')
  const sid = config.TWILIO_ACCOUNT_SID.trim()
  const authorization = `Basic ${Buffer.from(`${sid}:${config.TWILIO_AUTH_TOKEN.trim()}`).toString('base64')}`
  return {
    provider: 'twilio',
    whatsapp: false,
    async sendSms(to, body) {
      /* `to` arrives normalised without the plus (`9665…`); Twilio wants E.164. */
      const form = new URLSearchParams({ To: `+${to}`, From: config.TWILIO_FROM.trim(), Body: body })
      const { body: response } = await callProvider<TwilioMessageResponse>(
        'Twilio',
        {
          method: 'POST',
          url: `${base}/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
          headers: { authorization },
          body: form,
        },
        fetchImpl,
      )
      /* Twilio answers 201 with the message `sid`. A 2xx without one is not a
       * send we can name, so nothing is recorded as sent. */
      if (!response?.sid) {
        throw new ApiError('external_dependency_unavailable', 'Twilio answered without a message SID. No message is recorded as sent.', {
          detail: { provider: 'twilio', upstream: response },
        })
      }
      return { messageId: response.sid }
    },
    async sendWhatsAppTemplate() {
      throw new MessagingUnavailable(WHATSAPP_KEYS, 'WhatsApp through the Twilio SMS adapter')
    },
  }
}

/* -------------------------------------------------------------- SMSGate */

interface SmsgateMessageResponse {
  id?: string
}

/** SMSGate — the open-source test gateway (github.com/android-sms-gateway,
 *  Apache-2.0). A self-hosted server hands each request to the SMSGate app on
 *  a team Android phone, which texts from its own SIM, so a code reaches a real
 *  handset while no provider account exists.
 *
 *  `POST /api/3rdparty/v1/messages`, HTTP Basic auth (the login the app
 *  generates when the phone registers with the server), JSON `phoneNumbers`
 *  (E.164, with the plus) and `textMessage.text`. It answers 202 with the
 *  message `id`; a 400 or 401 is its refusal and becomes a 503 here, never a
 *  simulated send. https://docs.sms-gate.app/integration/api/
 *
 *  SMS only, like Twilio: `whatsapp` is false. A private SIM has no approved
 *  sender name behind it, which is why this is a test stand-in and every status
 *  surface says so. */
export function smsgateClient(config: IntegrationConfig, fetchImpl: FetchLike = fetch): SmsClient {
  const base = config.SMSGATE_API_BASE.replace(/\/+$/, '')
  const authorization = `Basic ${Buffer.from(`${config.SMSGATE_USERNAME.trim()}:${config.SMSGATE_PASSWORD.trim()}`).toString('base64')}`
  return {
    provider: 'smsgate',
    whatsapp: false,
    async sendSms(to, body) {
      const { body: response } = await callProvider<SmsgateMessageResponse>('SMSGate', {
        method: 'POST',
        url: `${base}/api/3rdparty/v1/messages`,
        headers: { authorization },
        body: { phoneNumbers: [`+${to}`], textMessage: { text: body } },
      }, fetchImpl)
      /* A 2xx without an id is not a send we can name, so nothing is recorded
       * as sent — the same rule the Twilio adapter applies to its message SID. */
      if (!response?.id) {
        throw new ApiError('external_dependency_unavailable', 'SMSGate answered without a message id. No message is recorded as sent.', {
          detail: { provider: 'smsgate', upstream: response },
        })
      }
      return { messageId: response.id }
    },
    async sendWhatsAppTemplate() {
      throw new MessagingUnavailable(WHATSAPP_KEYS, 'WhatsApp through the SMSGate test gateway')
    },
  }
}

/* ----------------------------------------------------------- OTP sender */

/** What the OTP transport needs from messaging: one code to one number. */
export interface SmsSender {
  readonly provider: string
  /** The channel a code goes out on when the caller does not choose. */
  readonly channel: MessagingChannel
  /** Whether WhatsApp credentials are present, so a code can be sent there
   *  when the person picks it. */
  readonly whatsapp: boolean
  /** `via` is the person's choice; absent, `channel` applies. Choosing
   *  WhatsApp with no WhatsApp credentials throws `MessagingUnavailable`
   *  naming them — it never quietly sends an SMS the person did not ask for. */
  sendOtp(input: {
    to: string
    code: string
    purpose: OtpPurpose
    locale: Locale
    ttlMinutes: number
    via?: MessagingChannel
  }): Promise<void>
  /** An informational SMS — an approval-link reminder — through the same
   *  ledger (and so the same per-number budget) as the codes. Always plain SMS,
   *  even when codes go by WhatsApp: a free-text WhatsApp message outside a
   *  customer-initiated session needs a pre-approved template, and the only
   *  OTP template takes a code, not a sentence. */
  sendText(input: { to: string; body: string; purpose: string }): Promise<void>
}

export function createSmsSender(
  config: IntegrationConfig,
  client: UnifonicClient,
  ledger: MessageLedger,
): SmsSender {
  const fallback: MessagingChannel = config.OTP_SMS_CHANNEL === 'whatsapp' && client.whatsapp ? 'whatsapp' : 'sms'
  const provider = client.provider ?? 'unifonic'
  return {
    provider,
    channel: fallback,
    whatsapp: client.whatsapp,
    async sendOtp({ to, code, purpose, locale, ttlMinutes, via }) {
      const channel = via ?? fallback
      if (channel === 'whatsapp' && !client.whatsapp) {
        throw new MessagingUnavailable(config.missing.whatsapp.length ? config.missing.whatsapp : WHATSAPP_KEYS, 'WhatsApp')
      }
      const recipient = normalizeMsisdn(to)
      if (!recipient) throw new ApiError('bad_request', 'That is not a phone number a code can be sent to.', { field: 'destination' })
      const id = await ledger.reserve({ channel, purpose: purpose === 'approval' ? 'approval' : 'otp', recipient, provider })
      try {
        const sent =
          channel === 'whatsapp'
            ? await client.sendWhatsAppTemplate(recipient, config.WHATSAPP_OTP_TEMPLATE, locale, [code])
            : await client.sendSms(recipient, renderOtpSms(purpose, locale, code, ttlMinutes))
        await ledger.markSent(id, sent.messageId)
      } catch (error) {
        await ledger.markFailed(id, error instanceof Error ? error.message : String(error))
        throw error
      }
    },
    async sendText({ to, body, purpose }) {
      const recipient = normalizeMsisdn(to)
      if (!recipient) throw new ApiError('bad_request', 'That is not a phone number a message can be sent to.', { field: 'destination' })
      if (!body.trim()) throw new ApiError('bad_request', 'The message is empty.', { field: 'body' })
      const id = await ledger.reserve({ channel: 'sms', purpose: purpose.slice(0, 24), recipient, provider })
      try {
        const sent = await client.sendSms(recipient, body.trim())
        await ledger.markSent(id, sent.messageId)
      } catch (error) {
        await ledger.markFailed(id, error instanceof Error ? error.message : String(error))
        throw error
      }
    },
  }
}

/* ----------------------------------------------------- campaign transport */

/** Live campaign dispatch: one provider call per recipient, each through the
 *  ledger. A refused recipient (bad number, over budget, provider refusal) is
 *  counted, not thrown — one bad number must not abort the other ninety-nine,
 *  and the caller is told exactly how many went. */
export function unifonicMessagingTransport(
  config: IntegrationConfig,
  client: UnifonicClient,
  ledger: MessageLedger,
): MessagingTransport {
  const provider = client.provider ?? 'unifonic'
  /** One message to one number — an automation run or a reminder. Unlike a
   *  campaign, a refusal is thrown rather than counted: the caller records the
   *  outcome of exactly this message. */
  async function sendOne(message: DirectMessageDispatch): Promise<MessagingResult> {
    const recipient = normalizeMsisdn(message.to)
    if (!recipient) throw new ApiError('bad_request', 'That is not a phone number a message can be sent to.', { field: 'to' })
    if (!message.body.trim()) throw new ApiError('bad_request', 'The message is empty.', { field: 'body' })
    if (message.channel === 'whatsapp' && !client.whatsapp) {
      throw new MessagingUnavailable(config.missing.whatsapp.length ? config.missing.whatsapp : WHATSAPP_KEYS, 'WhatsApp')
    }
    const id = await ledger.reserve({
      channel: message.channel,
      purpose: message.reference.entity.slice(0, 24),
      recipient,
      provider,
    })
    try {
      const sent =
        message.channel === 'whatsapp'
          ? await client.sendWhatsAppTemplate(recipient, config.WHATSAPP_CAMPAIGN_TEMPLATE, config.MESSAGING_DEFAULT_LOCALE, [
              message.body.trim(),
            ])
          : await client.sendSms(recipient, message.body.trim())
      await ledger.markSent(id, sent.messageId)
    } catch (error) {
      await ledger.markFailed(id, error instanceof Error ? error.message : String(error))
      throw error
    }
    return { dispatchedAt: new Date().toISOString(), mock: false, accepted: 1, refused: 0 }
  }

  return {
    name: provider,
    configured: true,
    async dispatch(message) {
      if (message.kind === 'message') return sendOne(message)
      const recipients = message.recipients ?? []
      if (recipients.length === 0) {
        throw new ApiError('bad_request', 'A live dispatch needs at least one recipient number.', { field: 'recipients' })
      }
      if (message.channel === 'sms' && !message.message?.trim()) {
        throw new ApiError('bad_request', 'An SMS campaign needs the message to send.', { field: 'message' })
      }
      if (message.channel === 'whatsapp' && !client.whatsapp) {
        throw new MessagingUnavailable(config.missing.whatsapp.length ? config.missing.whatsapp : WHATSAPP_KEYS, 'WhatsApp')
      }
      const locale = message.locale ?? config.MESSAGING_DEFAULT_LOCALE
      let accepted = 0
      let refused = 0
      for (const raw of recipients) {
        const recipient = normalizeMsisdn(raw)
        if (!recipient) {
          refused += 1
          continue
        }
        let id: string
        try {
          id = await ledger.reserve({
            channel: message.channel,
            purpose: 'campaign',
            recipient,
            provider,
            campaignId: message.campaignId,
          })
        } catch (error) {
          if (error instanceof RecipientRateLimited) {
            refused += 1
            continue
          }
          throw error
        }
        try {
          const sent =
            message.channel === 'whatsapp'
              ? await client.sendWhatsAppTemplate(recipient, config.WHATSAPP_CAMPAIGN_TEMPLATE, locale, [
                  message.message?.trim() || message.campaignName,
                ])
              : await client.sendSms(recipient, (message.message ?? '').trim())
          await ledger.markSent(id, sent.messageId)
          accepted += 1
        } catch (error) {
          await ledger.markFailed(id, error instanceof Error ? error.message : String(error))
          refused += 1
        }
      }
      return { dispatchedAt: new Date().toISOString(), mock: false, accepted, refused }
    },
  }
}

export function messagingTransportFor(
  config: IntegrationConfig,
  live?: { client: UnifonicClient; ledger: MessageLedger },
): MessagingTransport {
  switch (config.MESSAGING_TRANSPORT) {
    case 'mock':
      return mockMessagingTransport
    case 'unifonic':
    case 'twilio':
    case 'smsgate':
      if (config.messagingConfigured && live) return unifonicMessagingTransport(config, live.client, live.ledger)
      return {
        ...unconfiguredMessagingTransport,
        async dispatch() {
          throw new MessagingUnavailable(
            config.missing.messaging.length ? config.missing.messaging : smsKeysFor(config.MESSAGING_TRANSPORT),
          )
        },
      }
    default:
      return unconfiguredMessagingTransport
  }
}

export function messagingStatus(config: IntegrationConfig, transport: MessagingTransport): IntegrationStatus {
  const twilio = config.MESSAGING_TRANSPORT === 'twilio'
  const smsgate = config.MESSAGING_TRANSPORT === 'smsgate'
  return {
    id: 'messaging',
    configured: transport.configured,
    requires: smsKeysFor(config.MESSAGING_TRANSPORT),
    state:
      transport.name === 'unifonic'
        ? `live: Unifonic SMS${config.whatsappConfigured ? ' and WhatsApp' : ' (WhatsApp not configured)'}; ` +
          `${config.MESSAGING_PER_NUMBER_PER_HOUR} messages per number per hour`
        : transport.name === 'twilio'
          ? 'live: Twilio SMS (no WhatsApp, no delivery reports); ' + `${config.MESSAGING_PER_NUMBER_PER_HOUR} messages per number per hour`
          : transport.name === 'smsgate'
            ? `test gateway: SMSGate, texts go out from a team Android phone's SIM (no WhatsApp, no delivery reports); ` +
              `${config.MESSAGING_PER_NUMBER_PER_HOUR} messages per number per hour`
            : transport.name === 'mock'
              ? 'mock transport: dispatch accepted deterministically, no provider is called'
              : config.MESSAGING_TRANSPORT === 'unifonic' || twilio || smsgate
                ? `unconfigured: MESSAGING_TRANSPORT=${config.MESSAGING_TRANSPORT} but ${config.missing.messaging.join(', ')} missing`
                : 'unconfigured: campaign, automation and reminder dispatch refuse with 503 until a provider is deployed',
    dependency: twilio
      ? 'SMS provider (Twilio)'
      : smsgate
        ? 'SMS test gateway (SMSGate, self-hosted)'
        : 'SMS/WhatsApp provider (Unifonic)',
  }
}

/** Reads a Unifonic delivery report — SMS (`MessageID`/`Status`) or WhatsApp
 *  (`messageId`/`status`) — into our three states. Null for a payload we do
 *  not recognise. */
export function parseDeliveryReport(
  body: Record<string, unknown>,
): { providerMessageId: string; status: 'sent' | 'delivered' | 'failed'; raw: string; error?: string } | null {
  const id = body.messageId ?? body.MessageID ?? body.message_id
  const status = String(body.status ?? body.Status ?? '').toLowerCase()
  if (id === undefined || id === null || !status) return null
  const mapped: 'sent' | 'delivered' | 'failed' | null =
    status === 'delivered' || status === 'read'
      ? 'delivered'
      : status === 'failed' || status === 'undelivered' || status === 'rejected' || status === 'expired'
        ? 'failed'
        : status === 'sent' || status === 'queued' || status === 'accepted'
          ? 'sent'
          : null
  if (!mapped) return null
  const error = body.errorCode ?? body.error
  return { providerMessageId: String(id), status: mapped, raw: status, ...(error ? { error: String(error) } : {}) }
}
