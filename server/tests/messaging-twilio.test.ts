/** Twilio as the SMS provider (`MESSAGING_TRANSPORT=twilio`), with Twilio's
 *  REST API faked at the fetch boundary so no account, database or network is
 *  needed.
 *
 *  What is pinned:
 *
 *   - the exact request Twilio's Messages API expects: the account-scoped URL,
 *     HTTP Basic auth, and form-encoded `To` (E.164 with the plus) / `From` /
 *     `Body`;
 *   - a phone code goes out through Twilio with the code in the body, and the
 *     ledger row is attributed to `twilio`;
 *   - a Twilio refusal (for example, a trial account texting an unverified
 *     number) is a 503-class `TransportUnavailable`, never a recorded send;
 *   - WhatsApp is not offered on Twilio, and the refusal says why;
 *   - a half-configured Twilio deployment names the TWILIO_* keys, not
 *     Unifonic's.
 */
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config'
import { TransportUnavailable, deliverableChannels, reportCodeUsed } from '../src/auth/otp'
import { loadIntegrationConfig } from '../src/integrations/config'
import type { EmailSender } from '../src/integrations/email'
import { ApiError } from '../src/http/errors'
import {
  MessagingUnavailable,
  createSmsSender,
  messagingStatus,
  messagingTransportFor,
  twilioClient,
  type MessageLedger,
} from '../src/integrations/messaging'
import { liveOtpTransport } from '../src/integrations/otp-delivery'

const TWILIO_ENV = {
  MESSAGING_TRANSPORT: 'twilio',
  TWILIO_ACCOUNT_SID: 'AC0000000000000000000000000000test',
  TWILIO_AUTH_TOKEN: 'test-auth-token',
  TWILIO_FROM: '+15005550006',
  TWILIO_API_BASE: 'https://twilio.invalid/',
}

interface Captured {
  url: string
  method: string | undefined
  headers: Record<string, string>
  form: URLSearchParams
}

function fakeTwilio(answer: () => Response = () => json({ sid: 'SM0001', status: 'queued' }, 201)) {
  const calls: Captured[] = []
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      method: init?.method,
      headers: init?.headers as Record<string, string>,
      form: new URLSearchParams(String(init?.body ?? '')),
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

function build(env: Record<string, string>, twilio = fakeTwilio()) {
  const integration = loadIntegrationConfig(env)
  const { ledger, rows } = fakeLedger()
  const sms = integration.messagingConfigured
    ? createSmsSender(integration, twilioClient(integration, twilio.fetchImpl), ledger)
    : null
  const transport = liveOtpTransport({ sms, email: NO_EMAIL, integration, auth: loadAuthConfig({}) })
  return { integration, transport, rows, calls: twilio.calls }
}

describe('Twilio configuration', () => {
  it('is configured by its three keys alone, and never claims WhatsApp', () => {
    const config = loadIntegrationConfig(TWILIO_ENV)
    expect(config.messagingConfigured).toBe(true)
    expect(config.whatsappConfigured).toBe(false)
    expect(config.missing.messaging).toEqual([])
  })

  it('names the missing TWILIO_* keys, not the Unifonic ones', () => {
    const config = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'twilio', TWILIO_ACCOUNT_SID: 'AC1' })
    expect(config.messagingConfigured).toBe(false)
    expect(config.missing.messaging).toEqual(['TWILIO_AUTH_TOKEN', 'TWILIO_FROM'])
  })
})

describe('twilioClient', () => {
  it("sends exactly the request Twilio's Messages API expects", async () => {
    const twilio = fakeTwilio()
    const client = twilioClient(loadIntegrationConfig(TWILIO_ENV), twilio.fetchImpl)
    expect(client.provider).toBe('twilio')
    expect(client.whatsapp).toBe(false)

    const sent = await client.sendSms('966551234567', 'Your code is 123456')
    expect(sent).toEqual({ messageId: 'SM0001' })
    expect(twilio.calls).toHaveLength(1)
    const [call] = twilio.calls
    expect(call?.method).toBe('POST')
    expect(call?.url).toBe('https://twilio.invalid/2010-04-01/Accounts/AC0000000000000000000000000000test/Messages.json')
    expect(call?.headers.authorization).toBe(
      `Basic ${Buffer.from('AC0000000000000000000000000000test:test-auth-token').toString('base64')}`,
    )
    expect(call?.headers['content-type']).toBe('application/x-www-form-urlencoded')
    expect(Object.fromEntries(call!.form)).toEqual({
      To: '+966551234567',
      From: '+15005550006',
      Body: 'Your code is 123456',
    })
  })

  it("turns Twilio's refusal into a 503-class error with Twilio's reason kept for the log", async () => {
    const refusing = fakeTwilio(() =>
      json({ code: 21608, message: 'The number is unverified. Trial accounts cannot send messages to unverified numbers.' }, 400),
    )
    const client = twilioClient(loadIntegrationConfig(TWILIO_ENV), refusing.fetchImpl)
    const refusal = await client.sendSms('966551234567', 'x').catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(ApiError)
    expect(refusal).toMatchObject({
      code: 'external_dependency_unavailable',
      detail: { provider: 'Twilio', upstreamStatus: 400, upstream: { code: 21608 } },
    })
  })

  it('records nothing as sent when Twilio answers without a message SID', async () => {
    const odd = fakeTwilio(() => json({ status: 'queued' }, 201))
    const client = twilioClient(loadIntegrationConfig(TWILIO_ENV), odd.fetchImpl)
    await expect(client.sendSms('966551234567', 'x')).rejects.toMatchObject({ code: 'external_dependency_unavailable' })
  })

  it('refuses a WhatsApp template send rather than pretending to deliver one', async () => {
    const client = twilioClient(loadIntegrationConfig(TWILIO_ENV), fakeTwilio().fetchImpl)
    await expect(client.sendWhatsAppTemplate('966551234567', 'salis_otp', 'ar', ['1'])).rejects.toThrow(MessagingUnavailable)
  })
})

describe('one-time codes through Twilio (OTP_TRANSPORT=live)', () => {
  it('texts the code through Twilio and attributes the ledger row to twilio', async () => {
    const { transport, rows, calls } = build(TWILIO_ENV)
    await transport.send({ channel: 'sms', destination: '+966551234567', code: '482910', purpose: 'login', via: 'sms', locale: 'en' })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.form.get('To')).toBe('+966551234567')
    expect(calls[0]?.form.get('Body')).toContain('482910')
    expect(rows).toEqual([{ channel: 'sms', recipient: '966551234567', provider: 'twilio', status: 'sent', messageId: 'SM0001' }])
  })

  it('reports SMS and only SMS to the channel picker', () => {
    expect(deliverableChannels(build(TWILIO_ENV).transport)).toEqual({ sms: true, whatsapp: false, email: false })
  })

  it('refuses a WhatsApp pick with a reason that names Twilio, and sends nothing', async () => {
    const { transport, calls, rows } = build(TWILIO_ENV)
    const refusal = await transport
      .send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'whatsapp' })
      .catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(TransportUnavailable)
    expect((refusal as TransportUnavailable).detail).toContain('Twilio SMS adapter')
    expect(calls).toHaveLength(0)
    expect(rows).toHaveLength(0)
  })

  it('marks the ledger row failed and refuses with TransportUnavailable when Twilio refuses', async () => {
    const { transport, rows } = build(TWILIO_ENV, fakeTwilio(() => json({ code: 21608, message: 'unverified' }, 400)))
    await expect(
      transport.send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'sms' }),
    ).rejects.toThrow(TransportUnavailable)
    expect(rows.map((row) => row.status)).toEqual(['failed'])
  })

  it('tells a half-configured Twilio deployment exactly what to set', async () => {
    const { transport } = build({ MESSAGING_TRANSPORT: 'twilio', TWILIO_ACCOUNT_SID: 'AC1' })
    await expect(
      transport.send({ channel: 'sms', destination: '+966551234567', code: '1', via: 'sms' }),
    ).rejects.toMatchObject({
      detail: 'Phone codes need MESSAGING_TRANSPORT=twilio and TWILIO_AUTH_TOKEN, TWILIO_FROM.',
    })
  })
})

describe('campaigns and status on Twilio', () => {
  it('dispatches an SMS campaign through Twilio', async () => {
    const twilio = fakeTwilio()
    const config = loadIntegrationConfig(TWILIO_ENV)
    const { ledger, rows } = fakeLedger()
    const transport = messagingTransportFor(config, { client: twilioClient(config, twilio.fetchImpl), ledger })
    expect(transport.name).toBe('twilio')
    const result = await transport.dispatch({
      kind: 'campaign',
      campaignId: '00000000-0000-0000-0000-000000000001',
      campaignName: 'Winter service',
      channel: 'sms',
      message: 'Book your winter service',
      recipients: ['0551234567'],
    } as Parameters<typeof transport.dispatch>[0])
    expect(result).toMatchObject({ mock: false, accepted: 1, refused: 0 })
    expect(rows[0]?.provider).toBe('twilio')
    expect(messagingStatus(config, transport)).toMatchObject({
      configured: true,
      requires: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM'],
      dependency: 'SMS provider (Twilio)',
    })
  })

  it('refuses dispatch on a half-configured Twilio deployment, telling the owner to set twilio keys', async () => {
    const config = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'twilio' })
    const transport = messagingTransportFor(config)
    const refusal = await transport.dispatch({} as Parameters<typeof transport.dispatch>[0]).catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(MessagingUnavailable)
    expect((refusal as MessagingUnavailable).requires).toEqual(['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM'])
    expect((refusal as MessagingUnavailable).detail).toContain('MESSAGING_TRANSPORT=twilio')
  })
})

/* Twilio Verify with a custom code (TWILIO_VERIFY_SERVICE_SID). Saudi
 * carriers refuse a plain long-code SMS (error 21612); Verify carries the
 * server's own code on routes Twilio registered. The server still makes and
 * checks every code — Verify only delivers it, and is told when it was used. */
const VERIFY_SID = 'VA0123456789abcdef0123456789abcdef'
const VERIFY_ENV = { ...TWILIO_ENV, TWILIO_VERIFY_SERVICE_SID: VERIFY_SID, TWILIO_VERIFY_API_BASE: 'https://verify.invalid/' }

function verifyAnswers(): Response {
  return json({ sid: 'VE0001', status: 'pending' }, 201)
}

describe('one-time codes through Twilio Verify', () => {
  it('accepts only a VA service SID', () => {
    expect(() => loadIntegrationConfig({ ...TWILIO_ENV, TWILIO_VERIFY_SERVICE_SID: 'MG0123456789abcdef0123456789abcdef' })).toThrow(
      /TWILIO_VERIFY_SERVICE_SID/,
    )
    expect(loadIntegrationConfig(VERIFY_ENV).TWILIO_VERIFY_SERVICE_SID).toBe(VERIFY_SID)
  })

  it("reads a blank TWILIO_VERIFY_API_BASE as Twilio's own root, not a relative URL", () => {
    expect(loadIntegrationConfig({ ...VERIFY_ENV, TWILIO_VERIFY_API_BASE: '' }).TWILIO_VERIFY_API_BASE).toBe('https://verify.twilio.com')
    expect(loadIntegrationConfig({ ...VERIFY_ENV, TWILIO_VERIFY_API_BASE: '   ' }).TWILIO_VERIFY_API_BASE).toBe('https://verify.twilio.com')
    const { TWILIO_VERIFY_API_BASE: _unused, ...withoutBase } = VERIFY_ENV
    expect(loadIntegrationConfig(withoutBase).TWILIO_VERIFY_API_BASE).toBe('https://verify.twilio.com')
  })

  it('sends the server-made code as a Verify custom code, never as a Messages API text', async () => {
    const { transport, rows, calls } = build(VERIFY_ENV, fakeTwilio(verifyAnswers))
    await transport.send({ channel: 'sms', destination: '+966532001855', code: '482910', purpose: 'login', locale: 'ar' })

    expect(calls).toHaveLength(1)
    const [call] = calls
    expect(call?.method).toBe('POST')
    expect(call?.url).toBe(`https://verify.invalid/v2/Services/${VERIFY_SID}/Verifications`)
    expect(call?.headers.authorization).toBe(
      `Basic ${Buffer.from('AC0000000000000000000000000000test:test-auth-token').toString('base64')}`,
    )
    expect(Object.fromEntries(call!.form)).toEqual({ To: '+966532001855', Channel: 'sms', CustomCode: '482910', Locale: 'ar' })
    expect(rows).toEqual([{ channel: 'sms', recipient: '966532001855', provider: 'twilio', status: 'sent', messageId: 'VE0001' }])
  })

  it('reports the verification approved once the code is accepted, and only once', async () => {
    const twilio = fakeTwilio(verifyAnswers)
    const { transport, calls } = build(VERIFY_ENV, twilio)
    await transport.send({ channel: 'sms', destination: '+966532001855', code: '482910', purpose: 'login' })

    await transport.codeUsed!('+966532001855')
    expect(calls).toHaveLength(2)
    expect(calls[1]?.url).toBe(`https://verify.invalid/v2/Services/${VERIFY_SID}/Verifications/VE0001`)
    expect(Object.fromEntries(calls[1]!.form)).toEqual({ Status: 'approved' })

    await transport.codeUsed!('+966532001855')
    expect(calls).toHaveLength(2)
  })

  it('reports nothing for a verdict that is not verified, or a number it never sent to', async () => {
    const { transport, calls } = build(VERIFY_ENV, fakeTwilio(verifyAnswers))
    await transport.send({ channel: 'sms', destination: '+966532001855', code: '482910', purpose: 'login' })

    reportCodeUsed(transport, { kind: 'wrong_code', attemptsLeft: 4 })
    await transport.codeUsed!('+966551234567')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(calls).toHaveLength(1)
  })

  it('cancels the pending Verify session before a resend, so the new code is the one texted', async () => {
    let sent = 0
    const twilio = fakeTwilio(() => json({ sid: `VE000${++sent}`, status: 'pending' }, 201))
    const { transport, calls } = build(VERIFY_ENV, twilio)
    await transport.send({ channel: 'sms', destination: '+966532001855', code: '111111', purpose: 'login' })
    await transport.send({ channel: 'sms', destination: '+966532001855', code: '222222', purpose: 'login' })

    expect(calls.map((call) => [call.url, Object.fromEntries(call.form)])).toEqual([
      [`https://verify.invalid/v2/Services/${VERIFY_SID}/Verifications`, { To: '+966532001855', Channel: 'sms', CustomCode: '111111', Locale: 'ar' }],
      [`https://verify.invalid/v2/Services/${VERIFY_SID}/Verifications/VE0001`, { Status: 'canceled' }],
      [`https://verify.invalid/v2/Services/${VERIFY_SID}/Verifications`, { To: '+966532001855', Channel: 'sms', CustomCode: '222222', Locale: 'ar' }],
    ])

    await transport.codeUsed!('+966532001855')
    expect(calls.at(-1)?.url).toBe(`https://verify.invalid/v2/Services/${VERIFY_SID}/Verifications/VE0003`)
    expect(Object.fromEntries(calls.at(-1)!.form)).toEqual({ Status: 'approved' })
  })

  it('still sends the new code when cancelling the old session fails', async () => {
    let call = 0
    const twilio = fakeTwilio(() => {
      call += 1
      return call === 2 ? json({ code: 20404, message: 'not found' }, 404) : json({ sid: `VE00${call}`, status: 'pending' }, 201)
    })
    const { transport, calls, rows } = build(VERIFY_ENV, twilio)
    await transport.send({ channel: 'sms', destination: '+966532001855', code: '111111', purpose: 'login' })
    await transport.send({ channel: 'sms', destination: '+966532001855', code: '222222', purpose: 'login' })
    expect(calls).toHaveLength(3)
    expect(calls[2]?.form.get('CustomCode')).toBe('222222')
    expect(rows.map((row) => row.status)).toEqual(['sent', 'sent'])
  })

  it('never lets a failed approval report reach the caller', async () => {
    let call = 0
    const { transport } = build(
      VERIFY_ENV,
      fakeTwilio(() => (call++ === 0 ? verifyAnswers() : json({ code: 20404, message: 'not found' }, 404))),
    )
    await transport.send({ channel: 'sms', destination: '+966532001855', code: '482910', purpose: 'login' })
    await expect(transport.codeUsed!('+966532001855')).resolves.toBeUndefined()
    expect(() =>
      reportCodeUsed(transport, { kind: 'verified', challengeId: '01H', destination: '+966532001855' }),
    ).not.toThrow()
  })

  it("turns Verify's refusal into TransportUnavailable and records the send as failed", async () => {
    const { transport, rows } = build(
      VERIFY_ENV,
      fakeTwilio(() => json({ code: 60200, message: 'Invalid parameter: CustomCode' }, 400)),
    )
    await expect(
      transport.send({ channel: 'sms', destination: '+966532001855', code: '482910', purpose: 'login' }),
    ).rejects.toThrow(TransportUnavailable)
    expect(rows.map((row) => row.status)).toEqual(['failed'])
  })

  it('keeps every other text on the Messages API from TWILIO_FROM', async () => {
    const { transport, calls } = build(VERIFY_ENV)
    await transport.notify!({ channel: 'sms', destination: '+966532001855', body: 'Your estimate is ready.' })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe('https://twilio.invalid/2010-04-01/Accounts/AC0000000000000000000000000000test/Messages.json')
    expect(calls[0]?.form.get('From')).toBe('+15005550006')
  })

  it('says on the integrations status that codes go through Verify', () => {
    const config = loadIntegrationConfig(VERIFY_ENV)
    const transport = messagingTransportFor(config, { client: twilioClient(config, fakeTwilio().fetchImpl), ledger: fakeLedger().ledger })
    expect(messagingStatus(config, transport).state).toContain('one-time codes through Twilio Verify')
  })
})
