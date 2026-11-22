/** Twilio trial SMS — `MESSAGING_TRANSPORT=twilio`, the temporary provider
 *  until the permanent one (Unifonic or Taqnyat) is procured.
 *
 *  What is pinned:
 *
 *   - OTP codes reach Twilio's Messages API with Basic auth, an E.164
 *     destination, the configured trial sender and the Arabic body by default,
 *     and the code that arrives is the code that verifies;
 *   - the estimate-approval code carries the approval wording;
 *   - campaigns count accepted/refused, and OTP shares the per-number hourly
 *     budget with them, answering 429 with `retry-after`;
 *   - a Twilio refusal records a failed ledger row and answers 503;
 *   - the diagnostics surface names the Twilio keys, both when configured and
 *     when the transport is selected but its credentials are missing;
 *   - WhatsApp is never claimed: the Twilio client says `whatsapp: false`, so
 *     `OTP_SMS_CHANNEL=whatsapp` falls back to plain SMS rather than a send
 *     nobody can carry.
 *
 *  Twilio's trial restrictions (verified recipients only, the trial-account
 *  disclaimer, no alphanumeric sender) are the provider's own business rules,
 *  not code paths here — a trial refusal surfaces as the same honest 503 any
 *  provider refusal does. There is no delivery-report webhook for Twilio in
 *  this adapter, so its ledger rows stop at `sent`; that boundary is recorded
 *  in docs/gov-access/messaging-and-otp.md.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { loadIntegrationConfig } from '../src/integrations/config'
import { createMessageLedger, createSmsSender, recipientHash, twilioClient } from '../src/integrations/messaging'
import { SEED, startHarness, type Harness } from './harness'
import { startTwilioMock, type TwilioMock } from './provider-mocks'

const ACCOUNT_SID = 'AC-twilio-account-sid-test'
const AUTH_TOKEN = 'twilio-auth-token-test'
const FROM = '+15550001000'

let harness: Harness
let twilio: TwilioMock
let live: FastifyInstance
let liveEnv: Record<string, string>

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  harness = await startHarness()
  twilio = await startTwilioMock(ACCOUNT_SID, AUTH_TOKEN)
  liveEnv = {
    MESSAGING_TRANSPORT: 'twilio',
    TWILIO_ACCOUNT_SID: ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: AUTH_TOKEN,
    TWILIO_FROM: FROM,
    TWILIO_API_BASE: twilio.url,
    MESSAGING_PER_NUMBER_PER_HOUR: '3',
    OTP_TRANSPORT: 'live',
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
  await twilio?.close()
  await harness?.close()
})

function call(app: FastifyInstance, method: 'GET' | 'POST', url: string, body?: unknown, bearer?: string) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

/** A random Saudi mobile, so tests never share a rate-limit bucket. */
function mobile(): string {
  return `05${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`
}

describe('Twilio OTP delivery (OTP_TRANSPORT=live over MESSAGING_TRANSPORT=twilio)', () => {
  it('sends an Arabic code to the E.164 number from the trial sender, and that code verifies', async () => {
    const number = mobile()
    const response = await call(live, 'POST', '/auth/request-otp', { channel: 'sms', destination: number })
    expect(response.statusCode, response.body).toBe(202)
    expect(response.json().transport).toBe('live')

    const sms = twilio.sms.at(-1)
    expect(sms?.to).toBe(`+966${number.slice(1)}`)
    expect(sms?.from).toBe(FROM)
    expect(sms?.body).toMatch(/سالس أوتو/)
    const code = /(\d{6})/.exec(sms?.body ?? '')?.[1]
    expect(code).toMatch(/^\d{6}$/)

    const verified = await call(live, 'POST', '/auth/verify-otp', { destination: number, otp: code })
    expect(verified.statusCode, verified.body).toBe(200)

    const [row] = await rows<{ status: string; provider: string; provider_message_id: string }>(
      sql`select status, provider, provider_message_id from message_deliveries
           where recipient_hash = ${recipientHash(`966${number.slice(1)}`)}`,
    )
    expect(row?.status).toBe('sent')
    expect(row?.provider).toBe('twilio')
    expect(row?.provider_message_id).toBe(sms?.messageId)
  })

  it('delivers the estimate-approval code with the approval wording', async () => {
    const phone = mobile()
    await withAuthPlane(harness.handle.db, async (tx) => {
      const [customer] = (await tx.execute(
        sql`update customers set phone = ${phone}
             where id = (select id from customers where org_id = ${SEED.orgId} order by id limit 1)
         returning id`,
      )) as unknown as { id: string }[]
      await tx.execute(sql`update estimates set customer_id = ${customer?.id} where code = 'EST-0230'`)
    })
    const manager = await harness.token('manager')
    const response = await call(live, 'POST', '/estimates/EST-0230/request-approval-otp', {}, manager)
    expect(response.statusCode, response.body).toBe(202)
    const sms = twilio.sms.at(-1)
    expect(sms?.to).toBe(`+966${phone.slice(1)}`)
    expect(sms?.body).toMatch(/عرض السعر/)
  })

  it('caps each number per hour across campaigns and OTP, answering 429 with retry-after', async () => {
    const manager = await harness.token('manager')
    const number = mobile()
    const created = await call(live, 'POST', '/crm/campaigns', { name: 'Budget test', type: 'sms' }, manager)
    const id = created.json()._id as string

    const sent = await call(
      live,
      'POST',
      `/crm/campaigns/${id}/send`,
      { recipients: [number, number, number, number, 'not-a-number'], message: 'عرض خاص على تغيير الزيت' },
      manager,
    )
    expect(sent.statusCode, sent.body).toBe(200)
    expect(sent.json().dispatch).toEqual({ accepted: 3, refused: 2, mock: false })
    for (const sms of twilio.sms.slice(-3)) expect(sms.from).toBe(FROM)

    const otp = await call(live, 'POST', '/auth/request-otp', { channel: 'sms', destination: number })
    expect(otp.statusCode).toBe(429)
    expect(Number(otp.headers['retry-after'])).toBeGreaterThan(0)
  })

  it('answers 503 and records the failure when Twilio refuses', async () => {
    const number = mobile()
    twilio.failNext(400)
    const response = await call(live, 'POST', '/auth/request-otp', { channel: 'sms', destination: number })
    expect(response.statusCode).toBe(503)
    expect(response.json().error.code).toBe('external_dependency_unavailable')
    const [row] = await rows<{ status: string; provider: string }>(
      sql`select status, provider from message_deliveries where recipient_hash = ${recipientHash(`966${number.slice(1)}`)}`,
    )
    expect(row?.status).toBe('failed')
    expect(row?.provider).toBe('twilio')
  })
})

describe('Twilio status and honesty', () => {
  it('reports the live transport in diagnostics with its own key list', async () => {
    const manager = await harness.token('manager')
    const status = (await call(live, 'GET', '/diagnostics/integrations', undefined, manager)).json() as {
      integrations: { id: string; configured: boolean; requires: string[]; state: string; dependency: string }[]
    }
    const messaging = status.integrations.find((i) => i.id === 'messaging')
    const otp = status.integrations.find((i) => i.id === 'otp_sms')
    expect(messaging?.configured).toBe(true)
    expect(messaging?.requires).toContain('TWILIO_ACCOUNT_SID')
    expect(messaging?.dependency).toContain('Twilio')
    expect(otp?.configured).toBe(true)
  })

  it('names the missing Twilio keys when the transport is selected but credentials are missing', async () => {
    const partialEnv = {
      MESSAGING_TRANSPORT: 'twilio',
      TWILIO_ACCOUNT_SID: ACCOUNT_SID,
      /* TWILIO_AUTH_TOKEN and TWILIO_FROM deliberately absent. */
      OTP_TRANSPORT: 'live',
    }
    Object.assign(process.env, partialEnv)
    let partial: FastifyInstance | null = null
    try {
      partial = await buildApp({ db: harness.handle.db, env: harness.env })
      await partial.ready()
    } finally {
      for (const key of Object.keys(partialEnv)) delete process.env[key]
    }
    try {
      const manager = await harness.token('manager')
      const status = (await call(partial, 'GET', '/diagnostics/integrations', undefined, manager)).json() as {
        integrations: { id: string; configured: boolean; requires: string[]; state: string }[]
      }
      const messaging = status.integrations.find((i) => i.id === 'messaging')
      expect(messaging?.configured).toBe(false)
      expect(messaging?.requires).toEqual(expect.arrayContaining(['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM']))
      expect(messaging?.state).toContain('TWILIO_AUTH_TOKEN')

      /* The auth route's own refusal is generic — the same text any
       * unconfigured provider gets — while the exact keys are named on the
       * diagnostics surface above (and by the System Settings banner). */
      const otp = await call(partial, 'POST', '/auth/request-otp', { channel: 'sms', destination: mobile() })
      expect(otp.statusCode).toBe(503)
      expect(otp.json().error.code).toBe('external_dependency_unavailable')
      expect(otp.json().error.message).toContain('no messaging provider')
    } finally {
      await partial?.close()
    }
  })

  it('never claims WhatsApp: OTP_SMS_CHANNEL=whatsapp falls back to plain SMS with Twilio', async () => {
    const config = loadIntegrationConfig({ ...liveEnv, OTP_SMS_CHANNEL: 'whatsapp' })
    const sender = createSmsSender(config, twilioClient(config), createMessageLedger(harness.handle.db, 3))
    expect(sender.channel).toBe('sms')
    const number = mobile()
    await sender.sendOtp({ to: number, code: '424242', purpose: 'login', locale: 'ar', ttlMinutes: 10 })
    const sms = twilio.sms.at(-1)
    expect(sms?.to).toBe(`+966${number.slice(1)}`)
    expect(sms?.body).toContain('424242')
  })
})
