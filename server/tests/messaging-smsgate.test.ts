/** SMSGate as the SMS stand-in (`MESSAGING_TRANSPORT=smsgate`), with the
 *  gateway's REST API faked at the fetch boundary so no phone, Docker or
 *  network is needed.
 *
 *  What is pinned:
 *
 *   - the exact request SMSGate's third-party API expects: the server origin
 *     plus `/api/3rdparty/v1/messages`, HTTP Basic auth, and the JSON body
 *     `phoneNumbers` (E.164 with the plus) and `textMessage.text`;
 *   - a phone code goes out through the gateway with the code in the body, and
 *     the ledger row is attributed to `smsgate`;
 *   - a gateway refusal (a wrong login, a number it will not take) is a
 *     503-class `TransportUnavailable`, never a recorded send;
 *   - WhatsApp is not offered on the gateway, and the refusal says why;
 *   - a half-configured deployment names the SMSGATE_* keys, not Unifonic's;
 *   - every status surface calls it a test gateway and never a provider.
 */
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config'
import { TransportUnavailable, deliverableChannels } from '../src/auth/otp'
import { messagingAdapter, type AdapterDeps } from '../src/integrations/center/adapters'
import { loadIntegrationConfig } from '../src/integrations/config'
import type { EmailSender } from '../src/integrations/email'
import { ApiError } from '../src/http/errors'
import {
  MessagingUnavailable,
  createSmsSender,
  messagingStatus,
  messagingTransportFor,
  smsgateClient,
  type MessageLedger,
} from '../src/integrations/messaging'
import { liveOtpTransport } from '../src/integrations/otp-delivery'

const SMSGATE_KEYS = ['SMSGATE_API_BASE', 'SMSGATE_USERNAME', 'SMSGATE_PASSWORD']

const SMSGATE_ENV = {
  MESSAGING_TRANSPORT: 'smsgate',
  SMSGATE_API_BASE: 'http://smsgate.invalid:3000/',
  SMSGATE_USERNAME: 'A1B2C3',
  SMSGATE_PASSWORD: 'test-password',
}

interface Captured {
  url: string
  method: string | undefined
  headers: Record<string, string>
  json: Record<string, unknown>
}

function fakeSmsgate(answer: () => Response = () => json({ id: 'PyDmBQZZXYmyxMwED8Fzy' }, 202)) {
  const calls: Captured[] = []
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      method: init?.method,
      headers: init?.headers as Record<string, string>,
      json: JSON.parse(String(init?.body ?? '')),
    })
    return answer()
  }) as typeof fetch
  return { fetchImpl, calls }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function fakeLedger() {
  const rows: { channel: string; recipient: string; provider: string; status: string; messageId?: string | null }[] = []
  const ledger: MessageLedger = {
    async reserve(input) {
      rows.push({ channel: input.channel, recipient: input.recipient, provider: input.provider, status: 'queued' })
      return String(rows.length - 1)
    },
    async markSent(id, messageId) {
      Object.assign(rows[Number(id)]!, { status: 'sent', messageId })
    },
    async markFailed(id) {
      Object.assign(rows[Number(id)]!, { status: 'failed' })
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

function build(env: Record<string, string>, gateway = fakeSmsgate()) {
  const integration = loadIntegrationConfig(env)
  const { ledger, rows } = fakeLedger()
  const sms = integration.messagingConfigured
    ? createSmsSender(integration, smsgateClient(integration, gateway.fetchImpl), ledger)
    : null
  const transport = liveOtpTransport({ sms, email: NO_EMAIL, integration, auth: loadAuthConfig({}) })
  return { integration, transport, rows, calls: gateway.calls }
}

describe('SMSGate configuration', () => {
  it('is configured by its three keys alone, and never claims WhatsApp', () => {
    const config = loadIntegrationConfig(SMSGATE_ENV)
    expect(config.messagingConfigured).toBe(true)
    expect(config.whatsappConfigured).toBe(false)
    expect(config.missing.messaging).toEqual([])
  })

  it("names the missing SMSGATE_* keys, not a provider's", () => {
    const config = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'smsgate', SMSGATE_USERNAME: 'A1B2C3' })
    expect(config.messagingConfigured).toBe(false)
    expect(config.missing.messaging).toEqual(['SMSGATE_API_BASE', 'SMSGATE_PASSWORD'])
  })

  it('changes nothing for a deployment that names no transport', () => {
    const config = loadIntegrationConfig({})
    expect(config.MESSAGING_TRANSPORT).toBe('unconfigured')
    expect(config.messagingConfigured).toBe(false)
    expect(config.missing.messaging).toEqual([])
  })
})

describe('smsgateClient', () => {
  it("sends exactly the request SMSGate's third-party API expects", async () => {
    const gateway = fakeSmsgate()
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), gateway.fetchImpl)
    expect(client.provider).toBe('smsgate')
    expect(client.whatsapp).toBe(false)

    const sent = await client.sendSms('966551234567', 'Your code is 123456')
    expect(sent).toEqual({ messageId: 'PyDmBQZZXYmyxMwED8Fzy' })
    expect(gateway.calls).toHaveLength(1)
    const [call] = gateway.calls
    expect(call?.method).toBe('POST')
    expect(call?.url).toBe('http://smsgate.invalid:3000/api/3rdparty/v1/messages')
    expect(call?.headers.authorization).toBe(`Basic ${Buffer.from('A1B2C3:test-password').toString('base64')}`)
    expect(call?.headers['content-type']).toBe('application/json')
    expect(call?.json).toEqual({ phoneNumbers: ['+966551234567'], textMessage: { text: 'Your code is 123456' } })
  })

  it("turns the gateway's refusal into a 503-class error with its reason kept for the log", async () => {
    const refusing = fakeSmsgate(() => json({ code: 400, message: 'Invalid request' }, 400))
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), refusing.fetchImpl)
    const refusal = await client.sendSms('966551234567', 'x').catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(ApiError)
    expect(refusal).toMatchObject({
      code: 'external_dependency_unavailable',
      detail: { provider: 'SMSGate', upstreamStatus: 400, upstream: { code: 400, message: 'Invalid request' } },
    })
  })

  it('treats a gateway it cannot reach as a refusal, not a send', async () => {
    const offline = fakeSmsgate(() => {
      throw new TypeError('fetch failed')
    })
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), offline.fetchImpl)
    const refusal = await client.sendSms('966551234567', 'x').catch((error: unknown) => error)
    expect(refusal).toMatchObject({ code: 'external_dependency_unavailable', detail: { provider: 'SMSGate', upstreamStatus: null } })
  })

  it('records nothing as sent when the gateway answers without a message id', async () => {
    const odd = fakeSmsgate(() => json({ state: 'Pending' }, 202))
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), odd.fetchImpl)
    await expect(client.sendSms('966551234567', 'x')).rejects.toMatchObject({ code: 'external_dependency_unavailable' })
  })

  it('refuses a WhatsApp template send rather than pretending to deliver one', async () => {
    const gateway = fakeSmsgate()
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), gateway.fetchImpl)
    await expect(client.sendWhatsAppTemplate('966551234567', 'salis_otp', 'ar', ['1'])).rejects.toThrow(MessagingUnavailable)
    expect(gateway.calls).toHaveLength(0)
  })
})

describe('one-time codes through the gateway (OTP_TRANSPORT=live)', () => {
  it('texts the code through the gateway and attributes the ledger row to smsgate', async () => {
    const { transport, rows, calls } = build(SMSGATE_ENV)
    await transport.send({ channel: 'sms', destination: '+966551234567', code: '482910', purpose: 'login', via: 'sms', locale: 'en' })
    expect(calls).toHaveLength(1)
    const text = (calls[0]?.json.textMessage as { text: string }).text
    expect(text).toContain('482910')
    expect(rows).toEqual([
      { channel: 'sms', recipient: '966551234567', provider: 'smsgate', status: 'sent', messageId: 'PyDmBQZZXYmyxMwED8Fzy' },
    ])
  })

  it('reports SMS and only SMS to the channel picker', () => {
    expect(deliverableChannels(build(SMSGATE_ENV).transport)).toEqual({ sms: true, whatsapp: false, email: false })
  })

  it('refuses a WhatsApp pick with a reason that names the gateway, and sends nothing', async () => {
    const { transport, calls, rows } = build(SMSGATE_ENV)
    const refusal = await transport
      .send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'whatsapp' })
      .catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(TransportUnavailable)
    expect((refusal as TransportUnavailable).detail).toContain('SMSGate test gateway')
    expect(calls).toHaveLength(0)
    expect(rows).toHaveLength(0)
  })

  it('marks the ledger row failed and refuses with TransportUnavailable when the gateway refuses', async () => {
    const { transport, rows } = build(SMSGATE_ENV, fakeSmsgate(() => json({ message: 'Unauthorized' }, 401)))
    await expect(
      transport.send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'sms' }),
    ).rejects.toThrow(TransportUnavailable)
    expect(rows.map((row) => row.status)).toEqual(['failed'])
  })

  it('tells a half-configured deployment exactly what to set', async () => {
    const { transport } = build({ MESSAGING_TRANSPORT: 'smsgate', SMSGATE_USERNAME: 'A1B2C3' })
    await expect(
      transport.send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'sms' }),
    ).rejects.toMatchObject({
      detail: 'Phone codes need MESSAGING_TRANSPORT=smsgate and SMSGATE_API_BASE, SMSGATE_PASSWORD.',
    })
  })

  it('refuses an approval reminder the same way when the gateway is not configured', async () => {
    const { transport, calls } = build({ MESSAGING_TRANSPORT: 'smsgate' })
    expect(transport.notify).toBeTypeOf('function')
    await expect(
      transport.notify!({ channel: 'approval', destination: '+966551234567', body: 'Your estimate is waiting.' }),
    ).rejects.toMatchObject({ detail: `Reminders need MESSAGING_TRANSPORT=smsgate and ${SMSGATE_KEYS.join(', ')}.` })
    expect(calls).toHaveLength(0)
  })
})

describe('campaigns and status on the gateway', () => {
  it('dispatches an SMS campaign through the gateway', async () => {
    const gateway = fakeSmsgate()
    const config = loadIntegrationConfig(SMSGATE_ENV)
    const { ledger, rows } = fakeLedger()
    const transport = messagingTransportFor(config, { client: smsgateClient(config, gateway.fetchImpl), ledger })
    expect(transport.name).toBe('smsgate')
    const result = await transport.dispatch({
      kind: 'campaign',
      campaignId: '00000000-0000-0000-0000-000000000001',
      campaignName: 'Winter service',
      channel: 'sms',
      message: 'Book your winter service',
      recipients: ['0551234567'],
    })
    expect(result).toMatchObject({ mock: false, accepted: 1, refused: 0 })
    expect(gateway.calls[0]?.json).toEqual({ phoneNumbers: ['+966551234567'], textMessage: { text: 'Book your winter service' } })
    expect(rows[0]?.provider).toBe('smsgate')
  })

  it('calls the gateway a test gateway in diagnostics, never a provider', async () => {
    const gateway = fakeSmsgate()
    const config = loadIntegrationConfig(SMSGATE_ENV)
    const { ledger } = fakeLedger()
    const messaging = messagingTransportFor(config, { client: smsgateClient(config, gateway.fetchImpl), ledger })
    const status = messagingStatus(config, messaging)
    expect(status).toMatchObject({ configured: true, requires: SMSGATE_KEYS, dependency: 'SMS test gateway (SMSGate, self-hosted)' })
    expect(status.state).toContain('test gateway')
    expect(status.state).not.toMatch(/\blive\b/)

    const health = await messagingAdapter({ config, messaging } as unknown as AdapterDeps).health({
      orgId: '00000000000000000000000000',
      checkedAt: '2026-12-01T00:00:00.000Z',
      storedCredentialKeys: [],
    })
    expect(health).toMatchObject({ ok: true, mode: 'live', missingCredentialKeys: [] })
    expect(health.detail.en).toContain('Test gateway')
    expect(health.detail.en).toContain('not a provider')
    expect(health.detail.ar).toContain('بوابة اختبار')
    /* A health check reads the configuration; it never texts anyone. */
    expect(gateway.calls).toHaveLength(0)
  })

  it('refuses dispatch on a half-configured deployment, telling the owner to set the SMSGATE keys', async () => {
    const config = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'smsgate' })
    const transport = messagingTransportFor(config)
    const refusal = await transport.dispatch({} as Parameters<typeof transport.dispatch>[0]).catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(MessagingUnavailable)
    expect((refusal as MessagingUnavailable).requires).toEqual(SMSGATE_KEYS)
    expect((refusal as MessagingUnavailable).detail).toContain('MESSAGING_TRANSPORT=smsgate')

    const status = messagingStatus(config, transport)
    expect(status.configured).toBe(false)
    expect(status.state).toBe('unconfigured: MESSAGING_TRANSPORT=smsgate but SMSGATE_API_BASE, SMSGATE_USERNAME, SMSGATE_PASSWORD missing')
    expect(status.state).not.toMatch(/\blive\b/)
  })
})
