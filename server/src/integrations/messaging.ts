/** SMS and WhatsApp — Unifonic, Twilio and Msegat as the live SMS providers (with
 *  WhatsApp on Unifonic, and WhatsApp codes on Twilio beside any of them), SMSGate
 *  as a self-hosted test gateway, an honest mock, and a refusing default. Two consumers ride this module:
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
import {
  MESSAGING_KEYS,
  smsKeysFor,
  twilioUsesApiKey,
  WHATSAPP_KEYS,
  whatsappCodeKeysFor,
  type IntegrationConfig,
} from './config'
import { SMS_SEND_RETRY, callProvider, type FetchLike } from './http'
import type { IntegrationStatus } from './config'
import {
  REGISTERED_CODE_MINUTES,
  UnsendableText,
  renderOtpSms,
  whatsappLanguage,
  type ApprovalTextValues,
  type Locale,
  type OtpPurpose,
} from './templates'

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
  /** Outside production, how many numbers this transport may reach at all
   *  (`test-recipients.ts`). Absent when it may reach any. */
  readonly testRecipients?: number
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
    const transport = requires.some((key) => key.startsWith('TWILIO_'))
      ? 'twilio'
      : requires.some((key) => key.startsWith('MSEGAT_'))
        ? 'msegat'
        : requires.some((key) => key.startsWith('SMSGATE_'))
          ? 'smsgate'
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
  readonly provider?: 'unifonic' | 'twilio' | 'msegat' | 'smsgate'
  sendSms(to: string, body: string): Promise<{ messageId: string | null }>
  sendWhatsAppTemplate(to: string, template: string, locale: Locale, params: string[]): Promise<{ messageId: string | null }>
  readonly whatsapp: boolean
  /** How many numbers a client held to the test list may reach. */
  readonly testRecipients?: number
  /** Throws for a number that list does not name. Absent when any may be sent
   *  to. The sends refuse it too; this is for asking before writing. */
  assertRecipient?(to: string): void
  /** Present only when one-time codes go through a code-delivery service
   *  (Twilio Verify) instead of a plain SMS. */
  readonly verify?: CodeDelivery
}

/** A provider service that carries a code the server generated (Twilio
 *  Verify's custom codes). The server stays the only judge of the code;
 *  `approve` only tells the provider the person entered it, which Twilio asks
 *  for to keep its routes healthy. */
export interface CodeDelivery {
  send(to: string, code: string, locale: Locale): Promise<{ messageId: string }>
  approve(messageId: string): Promise<void>
  /** Ends a pending verification so the next `send` to that number starts a
   *  new one with the new code. Twilio keeps a pending verification's code
   *  until it is approved, cancelled or expires (10 minutes), so without this
   *  a resend would text the *old* code while the server accepts only the new. */
  cancel(messageId: string): Promise<void>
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
        { method: 'POST', url: `${smsBase}/rest/SMS/messages`, body: form, retry: SMS_SEND_RETRY },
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

/** Where a Twilio call goes and who is asking — shared by the SMS client and
 *  the WhatsApp code client, which use the same account. */
function twilioAccount(config: IntegrationConfig): { messagesUrl: string; authorization: string } {
  const base = config.TWILIO_API_BASE.replace(/\/+$/, '')
  const sid = config.TWILIO_ACCOUNT_SID.trim()
  const [user, secret] = twilioUsesApiKey(config)
    ? [config.TWILIO_API_KEY.trim(), config.TWILIO_API_SECRET.trim()]
    : [sid, config.TWILIO_AUTH_TOKEN.trim()]
  return {
    messagesUrl: `${base}/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
    authorization: `Basic ${Buffer.from(`${user}:${secret}`).toString('base64')}`,
  }
}

/** One `Messages.json` call. Twilio answers 201 with the message `sid`; a 2xx
 *  without one is not a send we can name, so nothing is recorded as sent. */
async function postTwilioMessage(
  config: IntegrationConfig,
  form: Record<string, string>,
  fetchImpl: FetchLike,
): Promise<{ messageId: string }> {
  const { messagesUrl, authorization } = twilioAccount(config)
  const { body: response } = await callProvider<TwilioMessageResponse>(
    'Twilio',
    {
      method: 'POST',
      url: messagesUrl,
      headers: { authorization },
      body: new URLSearchParams(form),
      retry: SMS_SEND_RETRY,
    },
    fetchImpl,
  )
  if (!response?.sid) {
    throw new ApiError('external_dependency_unavailable', 'Twilio answered without a message SID. No message is recorded as sent.', {
      detail: { provider: 'twilio', upstream: response },
    })
  }
  return { messageId: response.sid }
}

/** Twilio Programmable Messaging — `POST /2010-04-01/Accounts/{AccountSid}/
 *  Messages.json`, HTTP Basic auth, form-encoded `To` / `From` / `Body`.
 *  https://www.twilio.com/docs/messaging/api/message-resource
 *
 *  The Basic user is the API key SID when a key pair is set, else the account
 *  SID with its auth token. The account SID stays in the path either way — it
 *  says which account the message is billed to; the credential only proves who
 *  is asking. A key scoped to Messaging is the safer of the two, so it wins
 *  whenever both are present.
 *
 *  The server still generates, hashes and checks every code itself; Twilio
 *  only carries the text, so the OTP rules are the same as on Unifonic.
 *
 *  SMS only: `whatsapp` is false. WhatsApp one-time codes are a separate
 *  client (`twilioWhatsAppCodes`) with its own selector. There is no
 *  delivery-report webhook yet, so a send stops at `sent` in the ledger. A
 *  trial account's own limits (verified recipients only) come back as
 *  Twilio's refusal — a 503, never a simulated delivery. */
export function twilioClient(config: IntegrationConfig, fetchImpl: FetchLike = fetch): SmsClient {
  const { authorization } = twilioAccount(config)
  const verifyService = config.TWILIO_VERIFY_SERVICE_SID
  return {
    provider: 'twilio',
    whatsapp: false,
    ...(verifyService ? { verify: twilioVerify(config, verifyService, authorization, fetchImpl) } : {}),
    async sendSms(to, body) {
      /* `to` arrives normalised without the plus (`9665…`); Twilio wants E.164. */
      return postTwilioMessage(config, { To: `+${to}`, From: config.TWILIO_FROM.trim(), Body: body }, fetchImpl)
    },
    async sendWhatsAppTemplate() {
      throw new MessagingUnavailable(WHATSAPP_KEYS, 'WhatsApp through the Twilio SMS adapter')
    },
  }
}

/** A provider that carries one-time codes over WhatsApp on its own, beside
 *  whichever client carries SMS. */
export interface WhatsAppCodeClient {
  readonly provider: 'twilio'
  sendCode(to: string, code: string, locale: Locale): Promise<{ messageId: string }>
}

/** WhatsApp one-time codes through Twilio (`WHATSAPP_CODES_TRANSPORT=twilio`)
 *  — the same Messages API as SMS, with `whatsapp:` addresses and an approved
 *  `whatsapp/authentication` content template in place of a body.
 *  https://www.twilio.com/docs/content/whatsappauthentication
 *
 *  Meta writes that template's words in every language and allows one
 *  variable, the code. So it cannot say what the code is for, which is why
 *  `createSmsSender` keeps estimate approvals on SMS.
 *
 *  An answer means Twilio accepted the message, not that WhatsApp delivered
 *  it: a number with no WhatsApp account fails after this call, and with no
 *  delivery-report webhook the ledger row stays at `sent`. */
export function twilioWhatsAppCodes(config: IntegrationConfig, fetchImpl: FetchLike = fetch): WhatsAppCodeClient {
  return {
    provider: 'twilio',
    async sendCode(to, code, locale) {
      return postTwilioMessage(
        config,
        {
          To: `whatsapp:+${to}`,
          From: `whatsapp:${config.TWILIO_WHATSAPP_FROM}`,
          ContentSid: locale === 'ar' ? config.TWILIO_WHATSAPP_OTP_CONTENT_SID_AR : config.TWILIO_WHATSAPP_OTP_CONTENT_SID_EN,
          ContentVariables: JSON.stringify({ 1: code }),
        },
        fetchImpl,
      )
    },
  }
}

interface TwilioVerificationResponse {
  sid?: string
  status?: string
}

/** Twilio Verify with a custom code — `POST /v2/Services/{VA…}/Verifications`
 *  with `To`, `Channel=sms`, `CustomCode` and `Locale`; Twilio texts the code
 *  in its pre-registered template from its own registered senders.
 *  https://www.twilio.com/docs/verify/api/customization-options
 *
 *  `approve` is `POST /v2/Services/{VA…}/Verifications/{VE…}` with
 *  `Status=approved`, sent once the server has accepted the code. Same
 *  credentials as the Messages API (auth token or API key). */
function twilioVerify(config: IntegrationConfig, service: string, authorization: string, fetchImpl: FetchLike): CodeDelivery {
  const base = `${config.TWILIO_VERIFY_API_BASE.replace(/\/+$/, '')}/v2/Services/${encodeURIComponent(service)}/Verifications`
  const setStatus = async (messageId: string, status: 'approved' | 'canceled') => {
    await callProvider<TwilioVerificationResponse>(
      'Twilio Verify',
      {
        method: 'POST',
        url: `${base}/${encodeURIComponent(messageId)}`,
        headers: { authorization },
        body: new URLSearchParams({ Status: status }),
      },
      fetchImpl,
    )
  }
  return {
    async send(to, code, locale) {
      /* `to` arrives normalised without the plus (`9665…`); Verify wants E.164. */
      const form = new URLSearchParams({ To: `+${to}`, Channel: 'sms', CustomCode: code, Locale: locale })
      const { body: response } = await callProvider<TwilioVerificationResponse>(
        'Twilio Verify',
        { method: 'POST', url: base, headers: { authorization }, body: form, retry: SMS_SEND_RETRY },
        fetchImpl,
      )
      if (!response?.sid) {
        throw new ApiError('external_dependency_unavailable', 'Twilio Verify answered without a verification SID. No code is recorded as sent.', {
          detail: { provider: 'twilio', upstream: response },
        })
      }
      return { messageId: response.sid }
    },
    async approve(messageId) {
      await setStatus(messageId, 'approved')
    },
    async cancel(messageId) {
      await setStatus(messageId, 'canceled')
    },
  }
}

/* --------------------------------------------------------------- Msegat */

interface MsegatSendResponse {
  code?: string | number
  message?: string
}

/** Msegat's published answers that an operator has to act on, in words. A
 *  code not listed here is reported by its number alone. */
const MSEGAT_REFUSALS: Record<string, string> = {
  M0001: 'a required parameter is missing',
  M0002: 'the user name or API key is not correct',
  M0037: "this server's IP address is not registered in the Msegat account settings",
  M0042: 'too many requests',
  '1050': 'the message is empty',
  '1060': 'the account balance is not enough',
  '1061': 'the same message was sent to this number a short time ago',
  '1064': 'the free trial sender only carries its own fixed texts',
  '1110': 'the sender name is missing or not active',
  '1120': 'the number is not valid, or international sending is not enabled',
  '1140': 'the message is longer than 700 characters',
}

/** `M0042` means "the request is not processed; wait one second and send it
 *  again", so one repeat after that wait cannot text anyone twice. */
const MSEGAT_BUSY = 'M0042'
const MSEGAT_BUSY_WAIT_MS = 1000

/** Msegat — `POST {root}/sendsms.php`, a JSON body carrying the account's user
 *  name and API key beside the message. https://www.msegat.com/en/api/docs/
 *
 *  Msegat answers HTTP 200 for a refusal too; only `code` tells them apart.
 *  `1` is the one success, and with `reqBulkId` it is followed by the bulk id
 *  (`1-<id>`). One number goes in each request, so that id names one message
 *  and is what the ledger keeps. Anything else is a refusal — a 503, never a
 *  recorded send.
 *
 *  The server generates, hashes and checks every code itself, so Msegat's own
 *  OTP service is not used. SMS only (`whatsapp` is false). Msegat offers a
 *  status query rather than a delivery-report webhook and nothing polls it
 *  yet, so a send stops at `sent` in the ledger. */
export function msegatClient(
  config: IntegrationConfig,
  fetchImpl: FetchLike = fetch,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): SmsClient {
  const url = `${config.MSEGAT_API_BASE.replace(/\/+$/, '')}/sendsms.php`
  const attempt = async (to: string, msg: string) => {
    const { body } = await callProvider<MsegatSendResponse | string | null>(
      'Msegat',
      {
        method: 'POST',
        url,
        /* `to` arrives normalised without the plus (`9665…`), as Msegat wants. */
        body: {
          userName: config.MSEGAT_USERNAME.trim(),
          apiKey: config.MSEGAT_API_KEY.trim(),
          numbers: to,
          userSender: config.MSEGAT_SENDER.trim(),
          msg,
          reqBulkId: 'true',
        },
        retry: SMS_SEND_RETRY,
      },
      fetchImpl,
    )
    const code = body !== null && typeof body === 'object' ? String(body.code ?? '').trim() : ''
    return { code, body }
  }
  return {
    provider: 'msegat',
    whatsapp: false,
    async sendSms(to, text) {
      let answer = await attempt(to, text)
      if (answer.code === MSEGAT_BUSY) {
        await sleep(MSEGAT_BUSY_WAIT_MS)
        answer = await attempt(to, text)
      }
      const accepted = /^1(?:-(.+))?$/.exec(answer.code)
      if (!accepted) {
        const reason = MSEGAT_REFUSALS[answer.code]
        const message = answer.code
          ? `Msegat refused the message (${answer.code}${reason ? `: ${reason}` : ''}).`
          : 'Msegat answered without a result code. No message is recorded as sent.'
        throw new ApiError('external_dependency_unavailable', message, {
          detail: { provider: 'msegat', upstream: answer.body },
        })
      }
      return { messageId: accepted[1] ?? null }
    },
    async sendWhatsAppTemplate() {
      throw new MessagingUnavailable(WHATSAPP_KEYS, 'WhatsApp through the Msegat SMS adapter')
    },
  }
}

/* -------------------------------------------------------------- SMSGate */

interface SmsGateMessageResponse {
  id?: string
  state?: string
}

/** The SMSGate test gateway — a self-hosted, open-source server
 *  (github.com/android-sms-gateway/server, Apache-2.0) that hands each text to
 *  the SMSGate app on an Android phone, which sends it from its own SIM.
 *
 *  `POST {origin}/api/3rdparty/v1/messages`, HTTP Basic with the login the app
 *  generated, JSON `{ phoneNumbers: ['+9665…'], textMessage: { text } }`; the
 *  gateway answers 202 with the message `id`. https://docs.sms-gate.app/
 *
 *  For testing before a provider account is approved: no registered sender
 *  name stands behind it, so customers see the phone's own number. SMS only
 *  (`whatsapp` is false), no delivery-report webhook, so a send stops at
 *  `sent` in the ledger. A refusal is a 503, never a simulated send. */
export function smsgateClient(config: IntegrationConfig, fetchImpl: FetchLike = fetch): SmsClient {
  const base = config.SMSGATE_API_BASE.trim().replace(/\/+$/, '')
  const authorization = `Basic ${Buffer.from(`${config.SMSGATE_USERNAME.trim()}:${config.SMSGATE_PASSWORD.trim()}`).toString('base64')}`
  return {
    provider: 'smsgate',
    whatsapp: false,
    async sendSms(to, body) {
      /* `to` arrives normalised without the plus (`9665…`); the gateway wants E.164. */
      const { body: response } = await callProvider<SmsGateMessageResponse>(
        'SMSGate',
        {
          method: 'POST',
          url: `${base}/api/3rdparty/v1/messages`,
          headers: { authorization },
          body: { phoneNumbers: [`+${to}`], textMessage: { text: body } },
          retry: SMS_SEND_RETRY,
        },
        fetchImpl,
      )
      if (!response?.id) {
        throw new ApiError('external_dependency_unavailable', 'SMSGate answered without a message id. No message is recorded as sent.', {
          detail: { provider: 'smsgate', upstream: response },
        })
      }
      return { messageId: String(response.id) }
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
  /** `UnifonicClient.assertRecipient`. */
  assertRecipient?(to: string): void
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
    /** What an `approval` code's text names; without it that text is refused. */
    approval?: ApprovalTextValues
  }): Promise<void>
  /** An informational SMS — an approval-link reminder — through the same
   *  ledger (and so the same per-number budget) as the codes. Always plain SMS,
   *  even when codes go by WhatsApp: a free-text WhatsApp message outside a
   *  customer-initiated session needs a pre-approved template, and the only
   *  OTP template takes a code, not a sentence. */
  sendText(input: { to: string; body: string; purpose: string }): Promise<void>
  /** The person entered the last code sent to `to` correctly. Tells a
   *  code-delivery service (Twilio Verify) so; a no-op without one. Never
   *  throws: a sign-in that succeeded must not fail on this report. */
  confirmOtp(to: string): Promise<void>
}

/** How long a sent Verify code is remembered for its approval report, and
 *  how many are kept at most. Past either, the report is skipped — it is
 *  advisory to Twilio, never part of whether a code is accepted. */
const VERIFY_MEMORY_MS = 30 * 60_000
const VERIFY_MEMORY_MAX = 10_000

/** The registered text for a code, or a refusal saying why it cannot be sent.
 *  Runs before the ledger, so a refused text costs the number none of its
 *  hourly messages. */
function codeText(purpose: OtpPurpose, code: string, ttlMinutes: number, approval?: ApprovalTextValues): string {
  if (ttlMinutes !== REGISTERED_CODE_MINUTES) {
    throw new ApiError(
      'external_dependency_unavailable',
      `The code was not sent: the registered SMS text says it is valid for ${REGISTERED_CODE_MINUTES} minutes, but OTP_TTL_MINUTES is ${ttlMinutes}.`,
    )
  }
  try {
    return renderOtpSms(purpose, code, approval)
  } catch (error) {
    if (error instanceof UnsendableText) throw new ApiError('external_dependency_unavailable', error.message)
    throw error
  }
}

/** The codes Twilio's WhatsApp template may carry by default. Meta fixes its
 *  words, so it cannot say that a code approves paid work: an approval, and any
 *  purpose not listed here, stays on SMS whatever `OTP_SMS_CHANNEL` says. */
const FIXED_TEMPLATE_PURPOSES: ReadonlySet<OtpPurpose> = new Set<OtpPurpose>(['login', 'registration', 'verification'])

export function createSmsSender(
  config: IntegrationConfig,
  client: UnifonicClient,
  ledger: MessageLedger,
  /** Carries WhatsApp codes in place of the SMS client's own WhatsApp. */
  whatsappCodes: WhatsAppCodeClient | null = null,
): SmsSender {
  /* With Twilio selected for codes, Unifonic's WhatsApp is not a fallback: a
   * half-configured selection refuses and names its keys. */
  const whatsapp = config.WHATSAPP_CODES_TRANSPORT === 'twilio' ? whatsappCodes !== null : client.whatsapp
  const fallback: MessagingChannel = config.OTP_SMS_CHANNEL === 'whatsapp' && whatsapp ? 'whatsapp' : 'sms'
  const provider = client.provider ?? 'unifonic'
  /* recipient → the Verify verification its latest code went out as. */
  const pendingVerify = new Map<string, { messageId: string; at: number }>()
  const remember = (recipient: string, messageId: string) => {
    const now = Date.now()
    for (const [key, entry] of pendingVerify) {
      if (now - entry.at > VERIFY_MEMORY_MS) pendingVerify.delete(key)
    }
    if (pendingVerify.size >= VERIFY_MEMORY_MAX) {
      const oldest = pendingVerify.keys().next().value
      if (oldest !== undefined) pendingVerify.delete(oldest)
    }
    pendingVerify.delete(recipient)
    pendingVerify.set(recipient, { messageId, at: now })
  }
  return {
    provider,
    channel: fallback,
    whatsapp,
    ...(client.assertRecipient ? { assertRecipient: client.assertRecipient } : {}),
    async confirmOtp(to) {
      const recipient = normalizeMsisdn(to)
      const entry = recipient ? pendingVerify.get(recipient) : undefined
      if (!recipient || !entry || !client.verify) return
      pendingVerify.delete(recipient)
      if (Date.now() - entry.at > VERIFY_MEMORY_MS) return
      await client.verify.approve(entry.messageId).catch(() => undefined)
    },
    async sendOtp({ to, code, purpose, locale, ttlMinutes, via, approval }) {
      const channel = via ?? (whatsappCodes && !FIXED_TEMPLATE_PURPOSES.has(purpose) ? 'sms' : fallback)
      if (channel === 'whatsapp' && !whatsapp) {
        throw new MessagingUnavailable(
          config.missing.whatsappCodes.length ? config.missing.whatsappCodes : whatsappCodeKeysFor(config),
          'WhatsApp',
        )
      }
      const recipient = normalizeMsisdn(to)
      if (!recipient) throw new ApiError('bad_request', 'That is not a phone number a code can be sent to.', { field: 'destination' })
      /* WhatsApp and Twilio Verify send their own registered template. */
      const text = channel === 'sms' && !client.verify ? codeText(purpose, code, ttlMinutes, approval) : ''
      const signsWork = purpose === 'approval' || purpose === 'repair_signoff'
      const id = await ledger.reserve({
        channel,
        purpose: signsWork ? 'approval' : 'otp',
        recipient,
        provider: channel === 'whatsapp' && whatsappCodes ? whatsappCodes.provider : provider,
      })
      /* A resend: end the number's pending Verify session first, or Twilio
       * would text its old code again. A failed cancel (already expired or
       * approved) does not stop the new send. */
      const previous = channel === 'sms' && client.verify ? pendingVerify.get(recipient) : undefined
      if (previous && client.verify) {
        pendingVerify.delete(recipient)
        await client.verify.cancel(previous.messageId).catch(() => undefined)
      }
      try {
        const sent =
          channel === 'whatsapp'
            ? whatsappCodes
              ? await whatsappCodes.sendCode(recipient, code, locale)
              : await client.sendWhatsAppTemplate(recipient, config.WHATSAPP_OTP_TEMPLATE, locale, [code])
            : client.verify
              ? await client.verify.send(recipient, code, locale)
              : await client.sendSms(recipient, text)
        await ledger.markSent(id, sent.messageId)
        if (channel === 'sms' && client.verify && sent.messageId) remember(recipient, sent.messageId)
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
    ...(client.testRecipients === undefined ? {} : { testRecipients: client.testRecipients }),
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

/** Test-only SMS transports cannot run where real customers are, the same
 *  rule the mock payment gateway follows (`assertPaymentGatewayAllowed`).
 *  `smsgate` texts from a staff phone's SIM with no approved sender name;
 *  `mock` talks to no provider and reports mock results, which in a live
 *  deployment would look as if messages had been accepted. */
export function assertMessagingTransportAllowed(
  config: Pick<IntegrationConfig, 'MESSAGING_TRANSPORT'>,
  appEnv: string,
): void {
  if (config.MESSAGING_TRANSPORT !== 'mock' && config.MESSAGING_TRANSPORT !== 'smsgate') return
  if (appEnv !== 'production' && appEnv !== 'delivery') return
  throw new Error(
    `MESSAGING_TRANSPORT=${config.MESSAGING_TRANSPORT} is a test-only transport and cannot run with APP_ENV=${appEnv}. ` +
      'Set MESSAGING_TRANSPORT to a live provider (unifonic, twilio or msegat) or leave it unset.',
  )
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
    case 'msegat':
    case 'smsgate': {
      if (config.messagingConfigured && live) return unifonicMessagingTransport(config, live.client, live.ledger)
      const refuse = async (): Promise<never> => {
        throw new MessagingUnavailable(config.missing.messaging.length ? config.missing.messaging : smsKeysFor(config))
      }
      return { ...unconfiguredMessagingTransport, dispatch: refuse, remind: refuse }
    }
    default:
      return unconfiguredMessagingTransport
  }
}

/** Who a live provider may message here, in words an owner can check before
 *  sending. `testRecipients` is absent only on an unguarded client, which
 *  `recipientPolicyFor` gives to production alone. */
export function recipientScope(testRecipients: number | undefined): string {
  return testRecipients === undefined
    ? 'recipients: unrestricted (production)'
    : `recipients: restricted to ${testRecipients} listed number${testRecipients === 1 ? '' : 's'} (MESSAGING_TEST_RECIPIENTS)`
}

export function messagingStatus(config: IntegrationConfig, transport: MessagingTransport): IntegrationStatus {
  const twilio = config.MESSAGING_TRANSPORT === 'twilio'
  const msegat = config.MESSAGING_TRANSPORT === 'msegat'
  const smsgate = config.MESSAGING_TRANSPORT === 'smsgate'
  /* The clause about WhatsApp for a provider whose own client has none. */
  const whatsappClause = config.twilioWhatsappConfigured
    ? 'WhatsApp for codes only, through Twilio'
    : config.WHATSAPP_CODES_TRANSPORT === 'twilio'
      ? `WhatsApp codes selected but ${config.missing.whatsappCodes.join(', ')} missing`
      : 'no WhatsApp'
  const recipients = transport.configured && transport.name !== 'mock' ? `; ${recipientScope(transport.testRecipients)}` : ''
  return {
    id: 'messaging',
    configured: transport.configured,
    requires: smsKeysFor(config),
    state:
      (transport.name === 'unifonic'
        ? `live: Unifonic SMS${config.whatsappConfigured ? ' and WhatsApp' : ' (WhatsApp not configured)'}` +
          `${config.WHATSAPP_CODES_TRANSPORT === 'twilio' ? ` (${whatsappClause})` : ''}; ` +
          `${config.MESSAGING_PER_NUMBER_PER_HOUR} messages per number per hour`
        : transport.name === 'twilio'
          ? `live: Twilio SMS${config.TWILIO_VERIFY_SERVICE_SID ? ', one-time codes through Twilio Verify' : ''} (${whatsappClause}, no delivery reports); ${config.MESSAGING_PER_NUMBER_PER_HOUR} messages per number per hour`
          : transport.name === 'msegat'
            ? `live: Msegat SMS (${whatsappClause}, no delivery reports); ${config.MESSAGING_PER_NUMBER_PER_HOUR} messages per number per hour`
            : transport.name === 'smsgate'
              ? `live test gateway: SMSGate texts from a team Android phone's SIM (not a provider, no approved sender name, ${whatsappClause}, no delivery reports); ${config.MESSAGING_PER_NUMBER_PER_HOUR} messages per number per hour`
              : transport.name === 'mock'
                ? 'mock transport: dispatch accepted deterministically, no provider is called'
                : config.MESSAGING_TRANSPORT === 'unifonic' || twilio || msegat || smsgate
                  ? `unconfigured: MESSAGING_TRANSPORT=${config.MESSAGING_TRANSPORT} but ${config.missing.messaging.join(', ')} missing`
                  : 'unconfigured: campaign, automation and reminder dispatch refuse with 503 until a provider is deployed') + recipients,
    dependency: twilio
      ? 'SMS provider (Twilio)'
      : msegat
        ? 'SMS provider (Msegat)'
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
