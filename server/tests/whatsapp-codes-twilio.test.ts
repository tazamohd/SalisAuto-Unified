/** WhatsApp one-time codes through Twilio (`WHATSAPP_CODES_TRANSPORT=twilio`)
 *  beside Msegat for SMS, with both REST APIs faked at the fetch boundary so
 *  no account, database or network is needed.
 *
 *  What is pinned:
 *
 *   - the exact `Messages.json` request: `whatsapp:` addresses, the template
 *     for the person's language, the code as its only variable;
 *   - each channel goes to its own provider, and the ledger says which;
 *   - an estimate approval stays on SMS even when codes default to WhatsApp;
 *   - a missing key refuses and is named, with no fallback to SMS or to
 *     Unifonic's WhatsApp;
 *   - the default leaves every existing deployment as it was.
 */
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config'
import { TransportUnavailable, deliverableChannels } from '../src/auth/otp'
import { messagingAdapter, type AdapterDeps } from '../src/integrations/center/adapters'
import { loadIntegrationConfig } from '../src/integrations/config'
import type { EmailSender } from '../src/integrations/email'
import {
  createSmsSender,
  messagingStatus,
  messagingTransportFor,
  msegatClient,
  twilioWhatsAppCodes,
  unifonicClient,
  type MessageLedger,
} from '../src/integrations/messaging'
import { liveOtpTransport } from '../src/integrations/otp-delivery'

const SID = `AC${'0'.repeat(32)}`
const AR = `HX${'a'.repeat(32)}`
const EN = `HX${'b'.repeat(32)}`
const SECRET = 'not-a-real-secret'
const PHONE = '+966551234567'

const MSEGAT_ENV = {
  MESSAGING_TRANSPORT: 'msegat',
  MSEGAT_USERNAME: 'workshop',
  MSEGAT_API_KEY: 'not-a-real-key',
  MSEGAT_SENDER: 'SALISAUTO',
  MSEGAT_API_BASE: 'https://msegat.invalid/gw',
}
const WHATSAPP_ENV = {
  WHATSAPP_CODES_TRANSPORT: 'twilio',
  TWILIO_ACCOUNT_SID: SID,
  TWILIO_API_KEY: 'SKnot-a-real-key',
  TWILIO_API_SECRET: SECRET,
  TWILIO_API_BASE: 'https://twilio.invalid/',
  TWILIO_WHATSAPP_FROM: '+966500000000',
  TWILIO_WHATSAPP_OTP_CONTENT_SID_AR: AR,
  TWILIO_WHATSAPP_OTP_CONTENT_SID_EN: EN,
}
const ENV = { ...MSEGAT_ENV, ...WHATSAPP_ENV }
const UNIFONIC_ENV = {
  MESSAGING_TRANSPORT: 'unifonic',
  MESSAGING_PROVIDER_URL: 'https://unifonic.invalid',
  MESSAGING_PROVIDER_TOKEN: 'app-sid',
  MESSAGING_SENDER_ID: 'SALISAUTO',
  MESSAGING_WEBHOOK_SECRET: 'webhook-secret',
  WHATSAPP_PROVIDER_URL: 'https://unifonic.invalid',
  WHATSAPP_PUBLIC_ID: 'wa-public',
  WHATSAPP_SECRET: 'wa-secret',
}

const without = (env: Record<string, string>, key: string) => Object.fromEntries(Object.entries(env).filter(([k]) => k !== key))

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

/** One fake network for every provider, answering by host. */
function fakeNetwork(twilio: () => Response = () => json({ sid: 'SM1', status: 'queued' }, 201)) {
  const calls: { url: string; headers: Record<string, string>; body: string }[] = []
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), headers: init?.headers as Record<string, string>, body: String(init?.body) })
    if (String(url).startsWith('https://twilio.invalid')) return twilio()
    if (String(url).startsWith('https://msegat.invalid')) return json({ code: '1-778899', message: 'Success' })
    return json({ success: true, data: { MessageID: 1 }, messageId: 'wa-1' })
  }) as typeof fetch
  return { fetchImpl, calls }
}

function fakeLedger() {
  const rows: { channel: string; purpose: string; provider: string; status: string; messageId?: string | null; error?: string }[] = []
  const ledger: MessageLedger = {
    async reserve({ channel, purpose, provider }) {
      rows.push({ channel, purpose, provider, status: 'queued' })
      return String(rows.length - 1)
    },
    async markSent(id, messageId) {
      Object.assign(rows[Number(id)]!, { status: 'sent', messageId })
    },
    async markFailed(id, error) {
      Object.assign(rows[Number(id)]!, { status: 'failed', error })
    },
    async applyReport() {
      return false
    },
  }
  return { ledger, rows }
}

const NO_EMAIL: EmailSender = {
  name: 'unconfigured',
  configured: false,
  async send() {
    throw new Error('email must not be used in these tests')
  },
}

/** Wired the way `buildApp` wires it. */
function build(env: Record<string, string>, network = fakeNetwork()) {
  const integration = loadIntegrationConfig(env)
  const { ledger, rows } = fakeLedger()
  const client =
    integration.MESSAGING_TRANSPORT === 'unifonic'
      ? unifonicClient(integration, network.fetchImpl)
      : msegatClient(integration, network.fetchImpl)
  const codes = integration.twilioWhatsappConfigured ? twilioWhatsAppCodes(integration, network.fetchImpl) : null
  const sms = integration.messagingConfigured ? createSmsSender(integration, client, ledger, codes) : null
  const transport = liveOtpTransport({ sms, email: NO_EMAIL, integration, auth: loadAuthConfig({}) })
  return { integration, transport, rows, calls: network.calls, client, ledger }
}

describe('configuration', () => {
  it('is on beside Msegat with its own keys, and leaves the Unifonic flag alone', () => {
    const config = loadIntegrationConfig(ENV)
    expect(config.messagingConfigured).toBe(true)
    expect(config.twilioWhatsappConfigured).toBe(true)
    expect(config.whatsappConfigured).toBe(false)
    expect(config.missing.whatsappCodes).toEqual([])
  })

  it('works on the auth token too, and never asks for the SMS number', () => {
    const { TWILIO_API_KEY: _key, TWILIO_API_SECRET: _secret, ...rest } = ENV
    expect(loadIntegrationConfig({ ...rest, TWILIO_AUTH_TOKEN: 'not-a-real-token' }).twilioWhatsappConfigured).toBe(true)
    expect(loadIntegrationConfig(rest).missing.whatsappCodes).toEqual(['TWILIO_AUTH_TOKEN'])
  })

  it('is off by default, and a blank selector means the default', () => {
    expect(loadIntegrationConfig(MSEGAT_ENV)).toMatchObject({ WHATSAPP_CODES_TRANSPORT: 'unifonic', twilioWhatsappConfigured: false })
    expect(loadIntegrationConfig({ ...ENV, WHATSAPP_CODES_TRANSPORT: '' }).twilioWhatsappConfigured).toBe(false)
  })

  it('needs a working SMS provider beside it', () => {
    expect(loadIntegrationConfig(WHATSAPP_ENV).twilioWhatsappConfigured).toBe(false)
  })

  it('refuses to start with a sender or template that cannot be right', () => {
    expect(() => loadIntegrationConfig({ ...ENV, TWILIO_WHATSAPP_FROM: '0500000000' })).toThrow(/E\.164/)
    expect(() => loadIntegrationConfig({ ...ENV, TWILIO_WHATSAPP_OTP_CONTENT_SID_AR: 'salis_otp' })).toThrow(
      /TWILIO_WHATSAPP_OTP_CONTENT_SID_AR/,
    )
  })
})

describe('sending', () => {
  it("sends the code in the template for the person's language", async () => {
    const { transport, calls, rows } = build(ENV)
    await transport.send({ channel: 'sms', destination: PHONE, code: '012345', purpose: 'login', via: 'whatsapp', locale: 'ar' })
    await transport.send({ channel: 'sms', destination: PHONE, code: '654321', purpose: 'login', via: 'whatsapp', locale: 'en' })

    expect(calls.map((call) => call.url)).toEqual(Array(2).fill(`https://twilio.invalid/2010-04-01/Accounts/${SID}/Messages.json`))
    expect(calls[0]!.headers.authorization).toBe(`Basic ${Buffer.from(`SKnot-a-real-key:${SECRET}`).toString('base64')}`)
    expect(Object.fromEntries(new URLSearchParams(calls[0]!.body))).toEqual({
      To: 'whatsapp:+966551234567',
      From: 'whatsapp:+966500000000',
      ContentSid: AR,
      ContentVariables: '{"1":"012345"}',
    })
    expect(Object.fromEntries(new URLSearchParams(calls[1]!.body))).toMatchObject({ ContentSid: EN, ContentVariables: '{"1":"654321"}' })
    expect(rows[0]).toEqual({ channel: 'whatsapp', purpose: 'otp', provider: 'twilio', status: 'sent', messageId: 'SM1' })
  })

  it('leaves a text message with Msegat', async () => {
    const { transport, calls, rows } = build(ENV)
    await transport.send({ channel: 'sms', destination: PHONE, code: '123456', purpose: 'login', via: 'sms' })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('https://msegat.invalid/gw/sendsms.php')
    expect(rows[0]).toMatchObject({ channel: 'sms', provider: 'msegat', status: 'sent' })
  })

  it('keeps an estimate approval on SMS when codes default to WhatsApp', async () => {
    const { transport, rows } = build({ ...ENV, OTP_SMS_CHANNEL: 'whatsapp' })
    await transport.send({ channel: 'sms', destination: PHONE, code: '123456', purpose: 'login' })
    /* The registered approval text names the amount and the workshop, so the
     * send carries them. */
    await transport.send({
      channel: 'sms',
      destination: PHONE,
      code: '123456',
      purpose: 'approval',
      approval: { totalHalalas: 115_000, workshop: 'Salis Auto' },
    })
    expect(rows).toMatchObject([
      { channel: 'whatsapp', purpose: 'otp', provider: 'twilio' },
      { channel: 'sms', purpose: 'approval', provider: 'msegat' },
    ])
  })

  it('reports a Twilio refusal as unavailable, marks the row failed and texts nobody', async () => {
    const network = fakeNetwork(() => json({ code: 63016, message: 'refused' }, 400))
    const { transport, rows, calls } = build(ENV, network)
    const sent = transport.send({ channel: 'sms', destination: PHONE, code: '123456', via: 'whatsapp' })
    await expect(sent).rejects.toThrow(TransportUnavailable)
    expect(calls).toHaveLength(1)
    expect(rows).toMatchObject([{ channel: 'whatsapp', status: 'failed' }])
    expect(JSON.stringify(rows)).not.toContain(SECRET)
  })

  it('does not record a 2xx without a message SID as sent', async () => {
    const { transport, rows } = build(ENV, fakeNetwork(() => json({}, 201)))
    await expect(transport.send({ channel: 'sms', destination: PHONE, code: '123456', via: 'whatsapp' })).rejects.toThrow(
      TransportUnavailable,
    )
    expect(rows[0]!.status).toBe('failed')
  })
})

describe('what the deployment says', () => {
  it('offers WhatsApp in the picker only when every key is present', () => {
    expect(deliverableChannels(build(ENV).transport)).toEqual({ sms: true, whatsapp: true, email: false })
    expect(deliverableChannels(build(MSEGAT_ENV).transport)).toEqual({ sms: true, whatsapp: false, email: false })
  })

  it.each(['TWILIO_ACCOUNT_SID', 'TWILIO_WHATSAPP_FROM', 'TWILIO_WHATSAPP_OTP_CONTENT_SID_AR', 'TWILIO_WHATSAPP_OTP_CONTENT_SID_EN'])(
    'refuses and names a missing %s, sending nothing',
    async (key) => {
      const { transport, calls } = build(without(ENV, key))
      expect(deliverableChannels(transport).whatsapp).toBe(false)
      await expect(transport.send({ channel: 'sms', destination: PHONE, code: '123456', via: 'whatsapp' })).rejects.toMatchObject({
        name: 'TransportUnavailable',
        detail: `WhatsApp codes through Twilio need ${key}.`,
      })
      expect(calls).toHaveLength(0)
    },
  )

  it("does not fall back to Unifonic's WhatsApp when Twilio is selected and incomplete", async () => {
    const { transport, calls } = build(without({ ...UNIFONIC_ENV, ...WHATSAPP_ENV }, 'TWILIO_WHATSAPP_FROM'))
    expect(deliverableChannels(transport).whatsapp).toBe(false)
    await expect(transport.send({ channel: 'sms', destination: PHONE, code: '123456', via: 'whatsapp' })).rejects.toMatchObject({
      detail: expect.stringContaining('TWILIO_WHATSAPP_FROM'),
    })
    expect(calls).toHaveLength(0)
  })

  it('says so in diagnostics and in the Integration Center, in both languages', async () => {
    for (const [env, en, ar] of [
      [ENV, 'WhatsApp carries sign-in and verification codes only, through Twilio.', 'عبر Twilio'],
      [without(ENV, 'TWILIO_WHATSAPP_FROM'), 'missing TWILIO_WHATSAPP_FROM', 'TWILIO_WHATSAPP_FROM'],
      [MSEGAT_ENV, 'WhatsApp is not available on this provider.', 'واتساب غير متاح'],
    ] as const) {
      const { integration, client, ledger } = build(env)
      const messaging = messagingTransportFor(integration, { client, ledger })
      const health = await messagingAdapter({ config: integration, messaging } as AdapterDeps).health({ orgId: 'org' } as never)
      expect(health.ok).toBe(true)
      expect(health.detail.en).toContain(en)
      expect(health.detail.ar).toContain(ar)
    }
    const { integration, client, ledger } = build(ENV)
    expect(messagingStatus(integration, messagingTransportFor(integration, { client, ledger })).state).toContain(
      'live: Msegat SMS (WhatsApp for codes only, through Twilio, no delivery reports)',
    )
  })

  it('leaves WhatsApp campaigns refused on Msegat', async () => {
    const { integration, client, ledger, calls } = build(ENV)
    const campaign = messagingTransportFor(integration, { client, ledger }).dispatch({
      campaignId: 'c1',
      campaignName: 'x',
      channel: 'whatsapp',
      recipients: [PHONE],
      message: 'x',
    })
    await expect(campaign).rejects.toMatchObject({ name: 'MessagingUnavailable' })
    expect(calls).toHaveLength(0)
  })
})
