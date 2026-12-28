/** WhatsApp codes through Twilio, over HTTP and a real database: the app as
 *  `buildApp` wires it from the environment, with one local server standing in
 *  for Twilio and for the SMS gateway beside it.
 *
 *  `whatsapp-codes-twilio.test.ts` pins the client; this pins the wiring — the
 *  picker says WhatsApp is available, a WhatsApp pick reaches Twilio, the code
 *  in it verifies, an estimate approval still goes by text, and outside
 *  production only a listed test number is ever messaged. */
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth'
import { recipientHash } from '../src/integrations/messaging'
import { SEED, startHarness, type Harness } from './harness'

const SID = `AC${'0'.repeat(32)}`
const AR = `HX${'a'.repeat(32)}`

/** The approved test numbers; the app here is not production. */
const mobile = () => `05${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`
const PICKER = mobile()
const SIGNER = mobile()

let harness: Harness
let live: FastifyInstance
let provider: Server
const twilio: URLSearchParams[] = []
const texts: { phoneNumbers: string[]; textMessage: { text: string } }[] = []

beforeAll(async () => {
  harness = await startHarness()
  provider = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => {
      const isTwilio = request.url === `/2010-04-01/Accounts/${SID}/Messages.json`
      if (isTwilio) twilio.push(new URLSearchParams(body))
      else texts.push(JSON.parse(body))
      response.writeHead(isTwilio ? 201 : 202, { 'content-type': 'application/json' })
      response.end(JSON.stringify(isTwilio ? { sid: `SM${twilio.length}` } : { id: `text-${texts.length}` }))
    })
  })
  await new Promise<void>((resolve) => provider.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${(provider.address() as AddressInfo).port}`
  const liveEnv: Record<string, string> = {
    OTP_TRANSPORT: 'live',
    MESSAGING_TRANSPORT: 'smsgate',
    SMSGATE_API_BASE: base,
    SMSGATE_USERNAME: 'gateway',
    SMSGATE_PASSWORD: 'not-a-real-password',
    WHATSAPP_CODES_TRANSPORT: 'twilio',
    TWILIO_ACCOUNT_SID: SID,
    TWILIO_AUTH_TOKEN: 'not-a-real-token',
    TWILIO_API_BASE: base,
    TWILIO_WHATSAPP_FROM: '+966500000000',
    TWILIO_WHATSAPP_OTP_CONTENT_SID_AR: AR,
    TWILIO_WHATSAPP_OTP_CONTENT_SID_EN: `HX${'b'.repeat(32)}`,
    OTP_SMS_CHANNEL: 'whatsapp',
    MESSAGING_TEST_RECIPIENTS: `${PICKER},${SIGNER}`,
  }
  Object.assign(process.env, liveEnv)
  try {
    live = await buildApp({ db: harness.handle.db, env: harness.env })
    await live.ready()
  } finally {
    for (const key of Object.keys(liveEnv)) delete process.env[key]
  }
}, 120_000)

afterAll(async () => {
  await live?.close()
  await new Promise((resolve) => (provider ? provider.close(resolve) : resolve(undefined)))
  await harness?.close()
})

function call(method: 'GET' | 'POST', url: string, body?: Record<string, unknown>, bearer?: string) {
  return live.inject({
    method,
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    ...(body ? { payload: body } : {}),
  })
}

describe('WhatsApp codes through Twilio, in the running app', () => {
  it('offers WhatsApp in the picker', async () => {
    expect((await call('GET', '/auth/providers')).json().otpChannels).toMatchObject({ sms: true, whatsapp: true })
  })

  it('sends a picked WhatsApp code through Twilio, and that code verifies', async () => {
    const number = PICKER
    const asked = await call('POST', '/auth/request-otp', { channel: 'whatsapp', destination: number })
    expect(asked.statusCode, asked.body).toBe(202)
    expect(texts).toHaveLength(0)
    const sent = twilio.at(-1)!
    expect(sent.get('To')).toBe(`whatsapp:+966${number.slice(1)}`)
    expect(sent.get('ContentSid')).toBe(AR)
    const code = (JSON.parse(sent.get('ContentVariables')!) as Record<string, string>)['1']
    expect(code).toMatch(/^\d{6}$/)

    const verified = await call('POST', '/auth/verify-otp', { destination: number, otp: code })
    expect(verified.statusCode, verified.body).toBe(200)

    const [row] = await withAuthPlane(
      harness.handle.db,
      async (tx) =>
        (await tx.execute(
          sql`select channel, provider, status from message_deliveries where recipient_hash = ${recipientHash(`966${number.slice(1)}`)}`,
        )) as unknown as Record<string, string>[],
    )
    expect(row).toEqual({ channel: 'whatsapp', provider: 'twilio', status: 'sent' })
  })

  it('refuses a WhatsApp code to a number that is not on the test list, and calls no provider', async () => {
    const [sent, texted] = [twilio.length, texts.length]
    const number = mobile()
    const asked = await call('POST', '/auth/request-otp', { channel: 'whatsapp', destination: number })
    expect(asked.statusCode, asked.body).toBe(503)
    expect(asked.body).toContain('approved test numbers')
    expect([twilio.length, texts.length]).toEqual([sent, texted])
    const written = await withAuthPlane(
      harness.handle.db,
      async (tx) =>
        (await tx.execute(
          sql`select id from message_deliveries where recipient_hash = ${recipientHash(`966${number.slice(1)}`)}`,
        )) as unknown as unknown[],
    )
    expect(written).toHaveLength(0)
  })

  it('texts an estimate approval code even though codes default to WhatsApp', async () => {
    const phone = SIGNER
    await withAuthPlane(harness.handle.db, async (tx) => {
      const [customer] = (await tx.execute(
        sql`update customers set phone = ${phone}
             where id = (select id from customers where org_id = ${SEED.orgId} order by id limit 1)
         returning id`,
      )) as unknown as { id: string }[]
      await tx.execute(sql`update estimates set customer_id = ${customer?.id} where code = 'EST-0230'`)
    })
    const before = twilio.length
    const asked = await call('POST', '/estimates/EST-0230/request-approval-otp', {}, await harness.token('manager'))
    expect(asked.statusCode, asked.body).toBe(202)
    expect(twilio).toHaveLength(before)
    expect(texts.at(-1)).toMatchObject({ phoneNumbers: [`+966${phone.slice(1)}`] })
  })
})
