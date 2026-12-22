/** The SMSGate test gateway (`MESSAGING_TRANSPORT=smsgate`), with the
 *  gateway's third-party API faked at the fetch boundary so no server, phone,
 *  database or network is needed.
 *
 *  Why this exists: `.env.example`, PROVIDERS.md §4.4 and the Integration
 *  Center already described `smsgate`, but the config schema did not accept
 *  it, so a deployment that followed the docs failed to boot with "Invalid
 *  integration environment". These tests pin the adapter that makes the
 *  documented setting work.
 *
 *  What is pinned:
 *
 *   - the exact request SMSGate expects: `POST /api/3rdparty/v1/messages`,
 *     HTTP Basic, JSON `phoneNumbers` (E.164 with the plus) and `textMessage`;
 *   - a phone code goes out with the code in the text, ledger row attributed
 *     to `smsgate`;
 *   - a gateway refusal is a 503-class `TransportUnavailable`, never a send;
 *   - WhatsApp is refused, naming the test gateway;
 *   - a half-configured deployment names the SMSGATE_* keys;
 *   - every status surface calls it a test gateway.
 */
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config'
import { TransportUnavailable, deliverableChannels } from '../src/auth/otp'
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

const SMSGATE_ENV = {
  MESSAGING_TRANSPORT: 'smsgate',
  SMSGATE_API_BASE: 'https://smsgate.invalid/',
  SMSGATE_USERNAME: 'ABCDEF',
  SMSGATE_PASSWORD: 'test-password',
}

interface Captured {
  url: string
  method: string | undefined
  headers: Record<string, string>
  body: unknown
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function fakeGateway(answer: () => Response = () => json({ id: 'PyDmBQZZXYmyxMwED8Fzy', state: 'Pending' }, 202)) {
  const calls: Captured[] = []
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      method: init?.method,
      headers: init?.headers as Record<string, string>,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    })
    return answer()
  }) as typeof fetch
  return { fetchImpl, calls }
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

function build(env: Record<string, string>, gateway = fakeGateway()) {
  const integration = loadIntegrationConfig(env)
  const { ledger, rows } = fakeLedger()
  const sms = integration.messagingConfigured
    ? createSmsSender(integration, smsgateClient(integration, gateway.fetchImpl), ledger)
    : null
  const transport = liveOtpTransport({ sms, email: NO_EMAIL, integration, auth: loadAuthConfig({}) })
  return { integration, transport, rows, calls: gateway.calls }
}

describe('SMSGate configuration', () => {
  it('is accepted by the schema, as .env.example and PROVIDERS.md document it', () => {
    expect(() => loadIntegrationConfig({ MESSAGING_TRANSPORT: 'smsgate' })).not.toThrow()
  })

  it('is configured by its three keys alone, and never claims WhatsApp', () => {
    const config = loadIntegrationConfig(SMSGATE_ENV)
    expect(config.messagingConfigured).toBe(true)
    expect(config.whatsappConfigured).toBe(false)
    expect(config.missing.messaging).toEqual([])
  })

  it('names the missing SMSGATE_* keys, not the Unifonic ones', () => {
    const config = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'smsgate', SMSGATE_API_BASE: 'https://x.invalid' })
    expect(config.messagingConfigured).toBe(false)
    expect(config.missing.messaging).toEqual(['SMSGATE_USERNAME', 'SMSGATE_PASSWORD'])
  })
})

describe('smsgateClient', () => {
  it("sends exactly the request SMSGate's third-party API expects", async () => {
    const gateway = fakeGateway()
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), gateway.fetchImpl)
    expect(client.provider).toBe('smsgate')
    expect(client.whatsapp).toBe(false)

    const sent = await client.sendSms('966551234567', 'رمزك 123456')
    expect(sent).toEqual({ messageId: 'PyDmBQZZXYmyxMwED8Fzy' })
    expect(gateway.calls).toHaveLength(1)
    const [call] = gateway.calls
    expect(call?.method).toBe('POST')
    expect(call?.url).toBe('https://smsgate.invalid/api/3rdparty/v1/messages')
    expect(call?.headers.authorization).toBe(`Basic ${Buffer.from('ABCDEF:test-password').toString('base64')}`)
    expect(call?.headers['content-type']).toBe('application/json')
    expect(call?.body).toEqual({ phoneNumbers: ['+966551234567'], textMessage: { text: 'رمزك 123456' } })
  })

  it('turns a gateway refusal into a 503-class error with the reason kept for the log', async () => {
    const refusing = fakeGateway(() => json({ code: 401, message: 'Unauthorized' }, 401))
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), refusing.fetchImpl)
    const refusal = await client.sendSms('966551234567', 'x').catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(ApiError)
    expect(refusal).toMatchObject({
      code: 'external_dependency_unavailable',
      detail: { provider: 'SMSGate', upstreamStatus: 401 },
    })
    expect(refusing.calls).toHaveLength(1)
  })

  it('records nothing as sent when the gateway answers without a message id', async () => {
    const odd = fakeGateway(() => json({ state: 'Pending' }, 202))
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), odd.fetchImpl)
    await expect(client.sendSms('966551234567', 'x')).rejects.toMatchObject({ code: 'external_dependency_unavailable' })
  })

  it('refuses a WhatsApp template send rather than pretending to deliver one', async () => {
    const client = smsgateClient(loadIntegrationConfig(SMSGATE_ENV), fakeGateway().fetchImpl)
    await expect(client.sendWhatsAppTemplate('966551234567', 'salis_otp', 'ar', ['1'])).rejects.toThrow(MessagingUnavailable)
  })
})

describe('one-time codes through SMSGate (OTP_TRANSPORT=live)', () => {
  it('texts the code through the gateway and attributes the ledger row to smsgate', async () => {
    const { transport, rows, calls } = build(SMSGATE_ENV)
    await transport.send({ channel: 'sms', destination: '0551234567', code: '482910', purpose: 'login', via: 'sms', locale: 'en' })
    expect(calls).toHaveLength(1)
    expect((calls[0]?.body as { phoneNumbers: string[] }).phoneNumbers).toEqual(['+966551234567'])
    expect((calls[0]?.body as { textMessage: { text: string } }).textMessage.text).toContain('482910')
    expect(rows).toEqual([
      { channel: 'sms', recipient: '966551234567', provider: 'smsgate', status: 'sent', messageId: 'PyDmBQZZXYmyxMwED8Fzy' },
    ])
  })

  it('reports SMS and only SMS to the channel picker', () => {
    expect(deliverableChannels(build(SMSGATE_ENV).transport)).toEqual({ sms: true, whatsapp: false, email: false })
  })

  it('refuses a WhatsApp pick with a reason that names the test gateway, and sends nothing', async () => {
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
    const { transport, rows } = build(SMSGATE_ENV, fakeGateway(() => json({ message: 'bad request' }, 400)))
    await expect(transport.send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'sms' })).rejects.toThrow(
      TransportUnavailable,
    )
    expect(rows.map((row) => row.status)).toEqual(['failed'])
  })

  it('tells a half-configured SMSGate deployment exactly what to set', async () => {
    const { transport } = build({ MESSAGING_TRANSPORT: 'smsgate', SMSGATE_API_BASE: 'https://x.invalid' })
    await expect(transport.send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'sms' })).rejects.toMatchObject({
      detail: 'Phone codes need MESSAGING_TRANSPORT=smsgate and SMSGATE_USERNAME, SMSGATE_PASSWORD.',
    })
  })

  it('sends an approval-link reminder through the gateway too', async () => {
    const { transport, rows, calls } = build(SMSGATE_ENV)
    await transport.notify!({ channel: 'approval', destination: '0551234567', body: 'Your estimate is waiting' })
    expect(calls).toHaveLength(1)
    expect(rows[0]).toMatchObject({ provider: 'smsgate', status: 'sent' })
  })
})

describe('campaigns, reminders and status on SMSGate', () => {
  it('dispatches a direct message through the gateway and calls it a test gateway', async () => {
    const gateway = fakeGateway()
    const config = loadIntegrationConfig(SMSGATE_ENV)
    const { ledger, rows } = fakeLedger()
    const transport = messagingTransportFor(config, { client: smsgateClient(config, gateway.fetchImpl), ledger })
    expect(transport.name).toBe('smsgate')
    const result = await transport.dispatch({
      kind: 'message',
      channel: 'sms',
      to: '0551234567',
      body: 'Reminder: your appointment is tomorrow',
      reference: { entity: 'appointment_reminder', id: 'a1' },
    })
    expect(result).toMatchObject({ mock: false, accepted: 1, refused: 0 })
    expect(rows[0]?.provider).toBe('smsgate')
    const status = messagingStatus(config, transport)
    expect(status).toMatchObject({
      configured: true,
      requires: ['SMSGATE_API_BASE', 'SMSGATE_USERNAME', 'SMSGATE_PASSWORD'],
      dependency: 'SMS test gateway (SMSGate, self-hosted)',
    })
    expect(status.state).toContain('test gateway')
  })

  it('refuses dispatch and reminders on a half-configured deployment, telling the owner to set smsgate keys', async () => {
    const config = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'smsgate' })
    const transport = messagingTransportFor(config)
    for (const call of [
      () => transport.dispatch({} as Parameters<typeof transport.dispatch>[0]),
      () => transport.remind!({} as Parameters<NonNullable<typeof transport.remind>>[0]),
    ]) {
      const refusal = await call().catch((error: unknown) => error)
      expect(refusal).toBeInstanceOf(MessagingUnavailable)
      expect((refusal as MessagingUnavailable).requires).toEqual(['SMSGATE_API_BASE', 'SMSGATE_USERNAME', 'SMSGATE_PASSWORD'])
      expect((refusal as MessagingUnavailable).detail).toContain('MESSAGING_TRANSPORT=smsgate')
    }
  })
})
