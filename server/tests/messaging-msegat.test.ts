/** Msegat (`MESSAGING_TRANSPORT=msegat`), with its REST API faked at the fetch
 *  boundary so no account, database or network is needed. The request, the
 *  answers and the codes are the ones in Msegat's own guide,
 *  https://www.msegat.com/en/api/docs/.
 *
 *  What is pinned:
 *
 *   - the exact `sendsms.php` request, one number at a time, with a bulk id;
 *   - a refusal that arrives as HTTP 200 is a failure, never a recorded send;
 *   - `M0042` (busy, not processed) is sent once more after a second, and
 *     nothing else that Msegat answers is ever repeated;
 *   - the API key appears in no error and no ledger row, and is never sent
 *     to an address that is not https;
 *   - WhatsApp is refused, and a half-configured deployment names its keys.
 */
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config'
import { TransportUnavailable, deliverableChannels } from '../src/auth/otp'
import { ApiError } from '../src/http/errors'
import { messagingAdapter, type AdapterDeps } from '../src/integrations/center/adapters'
import { loadIntegrationConfig } from '../src/integrations/config'
import type { EmailSender } from '../src/integrations/email'
import {
  MessagingUnavailable,
  createSmsSender,
  messagingStatus,
  messagingTransportFor,
  msegatClient,
  type MessageLedger,
} from '../src/integrations/messaging'
import { liveOtpTransport } from '../src/integrations/otp-delivery'

const KEY = 'not-a-real-key'
const MSEGAT_ENV = {
  MESSAGING_TRANSPORT: 'msegat',
  MSEGAT_USERNAME: 'workshop',
  MSEGAT_API_KEY: KEY,
  MSEGAT_SENDER: 'SALIS',
  MSEGAT_API_BASE: 'https://msegat.invalid/gw/',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

/** Answers in order; the last one repeats. */
function fakeMsegat(...answers: (() => Response)[]) {
  const list = answers.length ? answers : [() => json({ code: '1-778899', message: 'Success' })]
  const calls: { url: string; method?: string; headers: Record<string, string>; body: Record<string, unknown> }[] = []
  const waits: number[] = []
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    const answer = list[Math.min(calls.length, list.length - 1)]!
    calls.push({
      url: String(url),
      method: init?.method,
      headers: init?.headers as Record<string, string>,
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    })
    return answer()
  }) as typeof fetch
  const sleep = async (ms: number) => {
    waits.push(ms)
  }
  return { fetchImpl, sleep, calls, waits }
}

function fakeLedger() {
  const rows: { channel: string; recipient: string; provider: string; status: string; messageId?: string | null; error?: string }[] = []
  const ledger: MessageLedger = {
    async reserve(input) {
      rows.push({ channel: input.channel, recipient: input.recipient, provider: input.provider, status: 'queued' })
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

function clientOn(fake: ReturnType<typeof fakeMsegat>) {
  return msegatClient(loadIntegrationConfig(MSEGAT_ENV), fake.fetchImpl, fake.sleep)
}

function build(env: Record<string, string>, fake = fakeMsegat()) {
  const integration = loadIntegrationConfig(env)
  const { ledger, rows } = fakeLedger()
  const sms = integration.messagingConfigured
    ? createSmsSender(integration, msegatClient(integration, fake.fetchImpl, fake.sleep), ledger)
    : null
  const transport = liveOtpTransport({ sms, email: NO_EMAIL, integration, auth: loadAuthConfig({}) })
  return { transport, rows, calls: fake.calls }
}

describe('Msegat configuration', () => {
  it('is configured by its three keys alone, and never claims WhatsApp', () => {
    const config = loadIntegrationConfig(MSEGAT_ENV)
    expect(config.messagingConfigured).toBe(true)
    expect(config.whatsappConfigured).toBe(false)
    expect(config.missing.messaging).toEqual([])
  })

  it('names the missing MSEGAT_* keys, not the Unifonic ones', () => {
    const config = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'msegat', MSEGAT_USERNAME: 'workshop' })
    expect(config.messagingConfigured).toBe(false)
    expect(config.missing.messaging).toEqual(['MSEGAT_API_KEY', 'MSEGAT_SENDER'])
  })

  it("reads a blank MSEGAT_API_BASE as Msegat's own address", () => {
    expect(loadIntegrationConfig({ MSEGAT_API_BASE: '' }).MSEGAT_API_BASE).toBe('https://www.msegat.com/gw')
  })

  it('refuses to start with an address that would carry the key unencrypted', () => {
    expect(() => loadIntegrationConfig({ ...MSEGAT_ENV, MSEGAT_API_BASE: 'http://msegat.invalid/gw' })).toThrow(/https/)
  })
})

describe('msegatClient', () => {
  it("sends exactly the request Msegat's guide documents and keeps the bulk id", async () => {
    const fake = fakeMsegat()
    const client = clientOn(fake)
    expect(client.provider).toBe('msegat')
    expect(client.whatsapp).toBe(false)
    expect(await client.sendSms('966551234567', 'رمزك 123456')).toEqual({ messageId: '778899' })
    expect(fake.calls).toHaveLength(1)
    const [call] = fake.calls
    expect(call?.method).toBe('POST')
    expect(call?.url).toBe('https://msegat.invalid/gw/sendsms.php')
    expect(call?.headers['content-type']).toBe('application/json')
    expect(call?.body).toEqual({
      userName: 'workshop',
      apiKey: KEY,
      numbers: '966551234567',
      userSender: 'SALIS',
      msg: 'رمزك 123456',
      reqBulkId: 'true',
    })
  })

  it.each([['a string', '1'], ['a number', 1]])('accepts a success code without a bulk id (%s)', async (_name, code) => {
    expect(await clientOn(fakeMsegat(() => json({ code, message: 'Success' }))).sendSms('966551234567', 'x')).toEqual({ messageId: null })
  })

  it.each([
    ['M0002', 'the user name or API key is not correct'],
    ['M0037', "this server's IP address is not registered"],
    ['1060', 'the account balance is not enough'],
    ['1110', 'the sender name is missing or not active'],
    ['1061', 'a short time ago'],
  ])('turns the HTTP 200 refusal %s into a 503-class error that says why, after one call', async (code, reason) => {
    const fake = fakeMsegat(() => json({ code, message: 'refused' }))
    const refusal = await clientOn(fake).sendSms('966551234567', 'x').catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(ApiError)
    expect(refusal).toMatchObject({ code: 'external_dependency_unavailable', detail: { provider: 'msegat' } })
    expect((refusal as ApiError).message).toContain(code)
    expect((refusal as ApiError).message).toContain(reason)
    expect(JSON.stringify(refusal) + (refusal as ApiError).message + JSON.stringify((refusal as ApiError).detail)).not.toContain(KEY)
    expect(fake.calls).toHaveLength(1)
  })

  it.each([
    ['a success-looking code that is not 1', () => json({ code: '10', message: 'Success' })],
    ['M0000, the success of other endpoints only', () => json({ code: 'M0000', message: 'Success' })],
    ['an answer with no code', () => json({ message: 'Success' })],
    ['a plain value', () => new Response('1')],
    ['a web page', () => new Response('<html>ok</html>')],
    ['an empty answer', () => new Response('')],
  ])('records nothing as sent for %s', async (_name, answer) => {
    const fake = fakeMsegat(answer)
    await expect(clientOn(fake).sendSms('966551234567', 'x')).rejects.toMatchObject({ code: 'external_dependency_unavailable' })
    expect(fake.calls).toHaveLength(1)
  })

  it('sends once more, a second later, when Msegat was too busy to process it', async () => {
    const fake = fakeMsegat(() => json({ code: 'M0042', message: 'Too many requests' }), () => json({ code: '1-5', message: 'Success' }))
    expect(await clientOn(fake).sendSms('966551234567', 'x')).toEqual({ messageId: '5' })
    expect(fake.waits).toEqual([1000])
    expect(fake.calls).toHaveLength(2)
    expect(fake.calls[1]?.body).toEqual(fake.calls[0]?.body)
  })

  it('gives up after the second busy answer', async () => {
    const fake = fakeMsegat(() => json({ code: 'M0042', message: 'Too many requests' }))
    await expect(clientOn(fake).sendSms('966551234567', 'x')).rejects.toThrow(/M0042: too many requests/)
    expect(fake.calls).toHaveLength(2)
  })

  it('never repeats an HTTP 500, whose outcome is not known', async () => {
    const fake = fakeMsegat(() => json({}, 500))
    await expect(clientOn(fake).sendSms('966551234567', 'x')).rejects.toMatchObject({ code: 'external_dependency_unavailable' })
    expect(fake.calls).toHaveLength(1)
  })

  it('refuses a WhatsApp template send rather than pretending to deliver one', async () => {
    await expect(clientOn(fakeMsegat()).sendWhatsAppTemplate('966551234567', 'salis_otp', 'ar', ['1'])).rejects.toThrow(MessagingUnavailable)
  })
})

describe('one-time codes through Msegat (OTP_TRANSPORT=live)', () => {
  it('texts the code to the normalised number and attributes the ledger row to msegat', async () => {
    const { transport, rows, calls } = build(MSEGAT_ENV)
    await transport.send({ channel: 'sms', destination: '0551234567', code: '482910', purpose: 'login', via: 'sms', locale: 'ar' })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.body.numbers).toBe('966551234567')
    expect(calls[0]?.body.msg).toContain('482910')
    expect(rows).toEqual([{ channel: 'sms', recipient: '966551234567', provider: 'msegat', status: 'sent', messageId: '778899' }])
  })

  it('reports SMS and only SMS to the channel picker', () => {
    expect(deliverableChannels(build(MSEGAT_ENV).transport)).toEqual({ sms: true, whatsapp: false, email: false })
  })

  it('refuses a WhatsApp pick with a reason that names Msegat, and sends nothing', async () => {
    const { transport, calls, rows } = build(MSEGAT_ENV)
    const refusal = await transport
      .send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'whatsapp' })
      .catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(TransportUnavailable)
    expect((refusal as TransportUnavailable).detail).toContain('Msegat SMS adapter')
    expect(calls).toHaveLength(0)
    expect(rows).toHaveLength(0)
  })

  it('marks the ledger row failed, with the reason and without the key, when Msegat refuses', async () => {
    const { transport, rows } = build(MSEGAT_ENV, fakeMsegat(() => json({ code: '1060', message: 'Balance is not enough' })))
    await expect(transport.send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'sms' })).rejects.toThrow(TransportUnavailable)
    expect(rows).toMatchObject([{ status: 'failed', error: 'Msegat refused the message (1060: the account balance is not enough).' }])
  })

  it('tells a half-configured deployment exactly what to set', async () => {
    const { transport } = build({ MESSAGING_TRANSPORT: 'msegat', MSEGAT_USERNAME: 'workshop' })
    await expect(transport.send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'sms' })).rejects.toMatchObject({
      detail: 'Phone codes need MESSAGING_TRANSPORT=msegat and MSEGAT_API_KEY, MSEGAT_SENDER.',
    })
  })
})

describe('campaigns, reminders and status on Msegat', () => {
  it('counts a refused number instead of stopping the campaign', async () => {
    const fake = fakeMsegat(() => json({ code: '1120', message: 'Mobile numbers is not correct' }), () => json({ code: '1-6', message: 'Success' }))
    const config = loadIntegrationConfig(MSEGAT_ENV)
    const { ledger, rows } = fakeLedger()
    const transport = messagingTransportFor(config, { client: msegatClient(config, fake.fetchImpl, fake.sleep), ledger })
    const result = await transport.dispatch({
      campaignId: 'c1',
      campaignName: 'Offer',
      channel: 'sms',
      recipients: ['0551234567', '0557654321'],
      message: 'Free check this week',
    })
    expect(result).toMatchObject({ mock: false, accepted: 1, refused: 1 })
    expect(rows.map((row) => row.status)).toEqual(['failed', 'sent'])
    expect(messagingStatus(config, transport)).toMatchObject({
      configured: true,
      requires: ['MSEGAT_USERNAME', 'MSEGAT_API_KEY', 'MSEGAT_SENDER'],
      dependency: 'SMS provider (Msegat)',
      state: expect.stringContaining('live: Msegat SMS'),
    })
    const health = await messagingAdapter({ config, messaging: transport } as unknown as AdapterDeps).health({} as never)
    expect(health).toMatchObject({ ok: true, mode: 'live', missingCredentialKeys: [] })
    expect(health.detail.en).toContain('Msegat')
    expect(health.detail.ar).toContain('مسجات')
  })

  it('refuses dispatch and reminders on a half-configured deployment, naming the msegat keys', async () => {
    const config = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'msegat' })
    const transport = messagingTransportFor(config)
    for (const call of [
      () => transport.dispatch({} as Parameters<typeof transport.dispatch>[0]),
      () => transport.remind!({} as Parameters<NonNullable<typeof transport.remind>>[0]),
    ]) {
      const refusal = await call().catch((error: unknown) => error)
      expect(refusal).toBeInstanceOf(MessagingUnavailable)
      expect((refusal as MessagingUnavailable).requires).toEqual(['MSEGAT_USERNAME', 'MSEGAT_API_KEY', 'MSEGAT_SENDER'])
      expect((refusal as MessagingUnavailable).detail).toContain('MESSAGING_TRANSPORT=msegat')
    }
  })
})
