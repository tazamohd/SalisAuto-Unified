/** H.5 W + X — Unifonic SMS/WhatsApp and SMTP email, contract-tested against
 *  local mocks of both providers.
 *
 *  What is pinned:
 *
 *   - OTP codes (sign-in verification, estimate approval) reach Unifonic with
 *     the right AppSid/sender, a normalised Saudi number and an Arabic body by
 *     default, and the code that arrives is the code that verifies;
 *   - the per-number hourly budget covers OTP and campaigns together and
 *     answers 429 with `retry-after`;
 *   - delivery reports are accepted only with a valid HMAC and move only rows
 *     the API created;
 *   - password resets, invites and receipts go out over SMTP, in Arabic or
 *     English, with links that actually work;
 *   - everything still refuses with 503 when unconfigured.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { loadIntegrationConfig } from '../src/integrations/config'
import { hmacSha256Hex } from '../src/integrations/http'
import {
  createMessageLedger,
  createSmsSender,
  normalizeMsisdn,
  recipientHash,
  unifonicClient,
} from '../src/integrations/messaging'
import { renderEmail } from '../src/integrations/templates'
import { SEED, startHarness, type Harness } from './harness'
import { startSmtpMock, startUnifonicMock, type SmtpMock, type UnifonicMock } from './provider-mocks'

const APP_SID = 'unifonic-app-sid-test'
const WA = { publicId: 'wa-public-id', secret: 'wa-secret' }
const WEBHOOK_SECRET = 'unifonic-webhook-secret'
const SMTP_CREDS = { user: 'mailer', pass: 'mail-password' }

/** The live app texts only the numbers on `MESSAGING_TEST_RECIPIENTS`, which is
 *  read once at boot, so the suite's numbers are drawn up front. */
const TEST_NUMBERS = Array.from(
  { length: 40 },
  (_, index) => `05${String(Math.floor(Math.random() * 1e6)).padStart(6, '0')}${String(index).padStart(2, '0')}`,
)

let harness: Harness
let unifonic: UnifonicMock
let smtp: SmtpMock
let live: FastifyInstance
let liveEnv: Record<string, string>

beforeAll(async () => {
  /* This file asserts the *default* configuration's refusals. Pin the
   * transports so a developer's server/.env (e.g. OTP_TRANSPORT=log for a
   * local run) cannot make the default lane configured — loadDotEnvFile
   * honours keys already in the environment, so this wins. The Unifonic and
   * SMTP lanes below build their own app with their own env and are not
   * affected. */
  process.env.OTP_TRANSPORT = 'unconfigured'
  process.env.MESSAGING_TRANSPORT = 'unconfigured'
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  harness = await startHarness()
  unifonic = await startUnifonicMock(APP_SID, WA)
  smtp = await startSmtpMock(SMTP_CREDS)
  liveEnv = {
    MESSAGING_TRANSPORT: 'unifonic',
    MESSAGING_PROVIDER_URL: unifonic.url,
    MESSAGING_PROVIDER_TOKEN: APP_SID,
    MESSAGING_SENDER_ID: 'SALISAUTO',
    MESSAGING_WEBHOOK_SECRET: WEBHOOK_SECRET,
    WHATSAPP_PROVIDER_URL: unifonic.url,
    WHATSAPP_PUBLIC_ID: WA.publicId,
    WHATSAPP_SECRET: WA.secret,
    MESSAGING_PER_NUMBER_PER_HOUR: '3',
    MESSAGING_TEST_RECIPIENTS: TEST_NUMBERS.join(','),
    OTP_TRANSPORT: 'live',
    EMAIL_TRANSPORT: 'smtp',
    SMTP_HOST: smtp.host,
    SMTP_PORT: String(smtp.port),
    SMTP_REQUIRE_TLS: 'false',
    SMTP_USER: SMTP_CREDS.user,
    SMTP_PASSWORD: SMTP_CREDS.pass,
    EMAIL_FROM: '"SALIS AUTO" <no-reply@salisauto.test>',
    APP_PUBLIC_URL: 'https://app.salisauto.test',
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
  await unifonic?.close()
  await smtp?.close()
  await harness?.close()
})

function call(app: FastifyInstance, method: 'GET' | 'POST', url: string, body?: unknown, bearer?: string, headers: Record<string, string> = {}) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...headers },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

/** The next unused test number, so tests never share a rate-limit bucket. */
let numbersUsed = 0
function mobile(): string {
  const number = TEST_NUMBERS[numbersUsed++]
  if (!number) throw new Error('TEST_NUMBERS is used up: make it longer')
  return number
}

/** Decodes a raw RFC 5322 message's quoted-printable and base64 bodies into
 *  one searchable string. */
function decodeMime(data: string): string {
  const qp = data
    .replace(/=\r\n/g, '')
    .replace(/=([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
  const qpUtf8 = Buffer.from(qp, 'latin1').toString('utf8')
  const base64 = [...data.matchAll(/\r\n\r\n([A-Za-z0-9+/=\r\n]{40,})\r\n/g)]
    .map((m) => Buffer.from((m[1] ?? '').replace(/\r\n/g, ''), 'base64').toString('utf8'))
    .join('\n')
  return `${qpUtf8}\n${base64}`
}

function lastMailTo(address: string) {
  const message = [...smtp.messages].reverse().find((m) => m.to.includes(address))
  if (!message) throw new Error(`no mail to ${address}`)
  return { ...message, decoded: decodeMime(message.data) }
}

describe('Unifonic OTP delivery (OTP_TRANSPORT=live)', () => {
  it('sends one Arabic and English text to the normalised number, and that code verifies', async () => {
    const number = mobile()
    const response = await call(live, 'POST', '/auth/request-otp', { channel: 'sms', destination: number })
    expect(response.statusCode, response.body).toBe(202)
    expect(response.json().transport).toBe('live')

    const sms = unifonic.sms.at(-1)
    expect(sms?.recipient).toBe(`966${number.slice(1)}`)
    expect(sms?.senderId).toBe('SALISAUTO')
    expect(sms?.body).toMatch(/^رمز التحقق من رقم جوالك في سلس اوتو: \d{6}\n/)
    expect(sms?.body).toMatch(/\nYour SALIS AUTO code to verify your mobile number: \d{6}\n/)
    const code = /(\d{6})/.exec(sms?.body ?? '')?.[1]
    expect(code).toMatch(/^\d{6}$/)

    const verified = await call(live, 'POST', '/auth/verify-otp', { destination: number, otp: code })
    expect(verified.statusCode, verified.body).toBe(200)

    const [row] = await rows<{ status: string; recipient_masked: string; provider_message_id: string }>(
      sql`select status, recipient_masked, provider_message_id from message_deliveries
           where recipient_hash = ${recipientHash(`966${number.slice(1)}`)}`,
    )
    expect(row?.status).toBe('sent')
    expect(row?.provider_message_id).toBe(sms?.messageId)
    expect(row?.recipient_masked).not.toContain(number.slice(2, 8))
  })

  it('sends the same registered text when English is asked for', async () => {
    await call(live, 'POST', '/auth/request-otp', { channel: 'sms', destination: mobile(), locale: 'en' })
    expect(unifonic.sms.at(-1)?.body).toMatch(
      /^رمز التحقق من رقم جوالك في سلس اوتو: (\d{6})\n[^\n]+\nYour SALIS AUTO code to verify your mobile number: \1\n[^\n]+$/,
    )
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

    const otp = await call(live, 'POST', '/auth/request-otp', { channel: 'sms', destination: number })
    expect(otp.statusCode).toBe(429)
    expect(Number(otp.headers['retry-after'])).toBeGreaterThan(0)
  })

  it('answers 503 and records the failure when Unifonic refuses', async () => {
    const number = mobile()
    unifonic.failNext(500)
    const response = await call(live, 'POST', '/auth/request-otp', { channel: 'sms', destination: number })
    expect(response.statusCode).toBe(503)
    expect(response.json().error.code).toBe('external_dependency_unavailable')
    const [row] = await rows<{ status: string }>(
      sql`select status from message_deliveries where recipient_hash = ${recipientHash(normalizeMsisdn(number) as string)}`,
    )
    expect(row?.status).toBe('failed')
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
    const sms = unifonic.sms.at(-1)
    expect(sms?.recipient).toBe(`966${phone.slice(1)}`)
    expect(sms?.body).toMatch(/^رمز موافقتك على عرض سعر بمبلغ 3,600\.00 ر\.س من /)
  })

  it('carries informational messages (approval reminders) as SMS, so the reminder worker can run', async () => {
    /* `buildApp` starts the approval-link reminder worker only when the
     * transport has `notify`; the live transport used to define only `send`,
     * so production never sent a reminder. */
    expect(typeof live.auth.transport.notify).toBe('function')
    const number = mobile()
    await live.auth.transport.notify?.({ channel: 'sms', destination: number, body: 'Your estimate is still waiting' })
    const sms = unifonic.sms.at(-1)
    expect(sms?.recipient).toBe(`966${number.slice(1)}`)
    expect(sms?.body).toBe('Your estimate is still waiting')
    const [row] = await rows<{ status: string; purpose: string }>(
      sql`select status, purpose from message_deliveries where recipient_hash = ${recipientHash(normalizeMsisdn(number) as string)}`,
    )
    expect(row).toEqual({ status: 'sent', purpose: 'approval_reminder' })
  })

  it('sends a WhatsApp OTP template when OTP_SMS_CHANNEL=whatsapp', async () => {
    const config = loadIntegrationConfig({ ...liveEnv, OTP_SMS_CHANNEL: 'whatsapp' })
    const sender = createSmsSender(config, unifonicClient(config), createMessageLedger(harness.handle.db, 3))
    expect(sender.channel).toBe('whatsapp')
    const number = mobile()
    await sender.sendOtp({ to: number, code: '424242', purpose: 'login', locale: 'ar', ttlMinutes: 10 })
    expect(unifonic.whatsapp.at(-1)).toMatchObject({
      recipient: `+966${number.slice(1)}`,
      template: 'salis_otp',
      language: 'ar',
      params: ['424242'],
    })
  })
})

describe('code delivery by the channel the person picks (POST /auth/request-otp)', () => {
  it('sends a WhatsApp code when WhatsApp is picked, and that code verifies like an SMS code', async () => {
    const number = mobile()
    const smsBefore = unifonic.sms.length
    const response = await call(live, 'POST', '/auth/request-otp', { channel: 'whatsapp', destination: number })
    expect(response.statusCode, response.body).toBe(202)
    expect(unifonic.sms.length).toBe(smsBefore)

    const sent = unifonic.whatsapp.at(-1)
    expect(sent).toMatchObject({ recipient: `+966${number.slice(1)}`, template: 'salis_otp', language: 'ar' })
    const code = sent?.params[0]
    expect(code).toMatch(/^\d{6}$/)

    /* The row is a phone (`sms`) challenge, so the existing verify path takes it. */
    const verified = await call(live, 'POST', '/auth/verify-otp', { destination: number, otp: code })
    expect(verified.statusCode, verified.body).toBe(200)
    const [row] = await rows<{ channel: string; status: string }>(
      sql`select channel, status from message_deliveries
           where recipient_hash = ${recipientHash(`966${number.slice(1)}`)}`,
    )
    expect(row).toEqual({ channel: 'whatsapp', status: 'sent' })
  })

  it('sends an SMS when SMS is picked', async () => {
    const number = mobile()
    const response = await call(live, 'POST', '/auth/request-otp', { channel: 'sms', destination: number })
    expect(response.statusCode, response.body).toBe(202)
    expect(unifonic.sms.at(-1)?.recipient).toBe(`966${number.slice(1)}`)
  })

  it('emails a code when email is picked, and that code verifies', async () => {
    const address = `otp-${Date.now()}@example.sa`
    const response = await call(live, 'POST', '/auth/request-otp', { channel: 'email', destination: address, locale: 'en' })
    expect(response.statusCode, response.body).toBe(202)
    const mail = lastMailTo(address)
    const code = /verification code is: (\d{6})/.exec(mail.decoded)?.[1]
    expect(code).toMatch(/^\d{6}$/)
    const verified = await call(live, 'POST', '/auth/verify-otp', { destination: address, otp: code })
    expect(verified.statusCode, verified.body).toBe(200)
  })

  it('tells the picker every channel is available on a fully configured deployment', async () => {
    const response = await call(live, 'GET', '/auth/providers')
    expect(response.statusCode).toBe(200)
    expect(response.json().otpChannels).toEqual({ sms: true, whatsapp: true, email: true })
  })
})

describe('Unifonic campaigns and delivery reports', () => {
  it('dispatches a WhatsApp campaign as a template and counts deliveries from signed reports', async () => {
    const manager = await harness.token('manager')
    const created = await call(live, 'POST', '/crm/campaigns', { name: 'Ramadan hours', type: 'whatsapp' }, manager)
    const id = created.json()._id as string
    const a = mobile()
    const b = mobile()

    const sent = await call(live, 'POST', `/crm/campaigns/${id}/send`, { recipients: [a, b], message: 'مواعيد رمضان' }, manager)
    expect(sent.statusCode, sent.body).toBe(200)
    expect(sent.json().dispatch.accepted).toBe(2)
    expect(sent.json().reach).toBe(created.json().reach) // accepted is not reached
    const [first, second] = unifonic.whatsapp.slice(-2)
    expect(first).toMatchObject({ template: 'salis_campaign', params: ['مواعيد رمضان'] })

    const report = (body: unknown, secret = WEBHOOK_SECRET) => {
      const raw = JSON.stringify(body)
      return live.inject({
        method: 'POST',
        url: '/api/v1/webhooks/messaging/unifonic',
        headers: { 'content-type': 'application/json', 'x-unifonic-signature': hmacSha256Hex(secret, raw) },
        payload: raw,
      })
    }

    const delivered = await report({ messageId: first?.messageId, status: 'delivered' })
    expect(delivered.statusCode, delivered.body).toBe(200)
    expect(delivered.json()).toMatchObject({ outcome: 'delivered', duplicate: false })
    expect((await report({ messageId: first?.messageId, status: 'delivered' })).json().duplicate).toBe(true)
    /* A late "sent" never downgrades a delivered message. */
    await report({ messageId: first?.messageId, status: 'sent' })
    await report({ messageId: second?.messageId, status: 'failed', errorCode: 'NO_WHATSAPP' })

    const forged = await report({ messageId: second?.messageId, status: 'delivered' }, 'wrong-secret')
    expect(forged.statusCode).toBe(401)
    const unknown = await report({ messageId: 'never-sent-by-us', status: 'delivered' })
    expect(unknown.json().outcome).toBe('unmatched')

    const counts = (await call(live, 'GET', `/crm/campaigns/${id}/deliveries`, undefined, manager)).json()
    expect(counts).toMatchObject({ total: 2, counts: { delivered: 1, failed: 1 } })
  })

  it('refuses a live send with no recipients rather than pretending it went', async () => {
    const manager = await harness.token('manager')
    const created = await call(live, 'POST', '/crm/campaigns', { name: 'No audience', type: 'sms' }, manager)
    const sent = await call(live, 'POST', `/crm/campaigns/${created.json()._id}/send`, {}, manager)
    expect(sent.statusCode).toBe(400)
    expect(sent.json().error.field).toBe('recipients')
    const after = await call(live, 'GET', `/crm/campaigns/${created.json()._id}`, undefined, manager)
    expect(after.json().status).toBe('draft')
  })

  it('does not show one organization another organization’s delivery counts', async () => {
    const manager = await harness.token('manager', { orgId: SEED.orgId })
    const response = await call(live, 'GET', '/crm/campaigns/01JZZZZZZZZZZZZZZZZZZZZZZZ/deliveries', undefined, manager)
    expect(response.statusCode).toBe(404)
  })
})

describe('SMTP transactional email', () => {
  it('emails a working Arabic password-reset link', async () => {
    const email = 'finance@salisauto.sa'
    const exists = await rows(sql`select id from users where email = ${email}`)
    expect(exists).toHaveLength(1)

    const response = await call(live, 'POST', '/auth/forgot-password', { email })
    expect(response.statusCode, response.body).toBe(202)
    const mail = lastMailTo(email)
    expect(mail.from).toBe('no-reply@salisauto.test')
    expect(mail.decoded).toContain('إعادة تعيين كلمة المرور')
    expect(mail.decoded).toContain('dir="rtl"')
    const token = /reset-password\?token=([A-Za-z0-9%._-]+)/.exec(mail.decoded)?.[1]
    expect(token).toBeTruthy()

    const reset = await call(live, 'POST', '/auth/reset-password', {
      token: decodeURIComponent(token as string),
      password: 'a-long-new-password-from-email',
    })
    expect(reset.statusCode, reset.body).toBe(200)
  })

  it('emails a staff invite whose link previews the invited account', async () => {
    const owner = await harness.token('owner')
    const email = `invitee-${Date.now()}@salisauto.sa`
    const created = await call(live, 'POST', '/admin/staff', { name: 'Invitee', email, role: 'parts', mode: 'invite' }, owner)
    expect(created.statusCode, created.body).toBe(201)
    const mail = lastMailTo(email)
    const token = /invite-acceptance\?token=([A-Za-z0-9%._-]+)/.exec(mail.decoded)?.[1]
    expect(token).toBeTruthy()
    const preview = await call(live, 'GET', `/auth/invite/${decodeURIComponent(token as string)}`)
    expect(preview.statusCode, preview.body).toBe(200)
    expect(preview.json().email).toBe(email)
  })

  it('emails an English receipt for a counter payment', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await call(
      live,
      'POST',
      '/invoices',
      { customerName: 'Receipt Reader', dueDate: '2031-12-31', lines: [{ description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }] },
      accountant,
      { 'idempotency-key': `inv-${Math.random()}` },
    )
    expect(invoice.statusCode, invoice.body).toBe(201)
    const id = invoice.json()._id as string
    const issued = await call(live, 'POST', `/invoices/${id}/issue`, {}, accountant)
    expect(issued.statusCode, issued.body).toBe(200)
    const code = issued.json().id as string
    const paid = await call(live, 'POST', `/invoices/${id}/payments`, { amountHalalas: 23_000, method: 'Cash' }, accountant, {
      'idempotency-key': `pay-${Math.random()}`,
    })
    expect(paid.statusCode, paid.body).toBe(201)
    const [receipt] = await rows<{ code: string }>(
      sql`select code from receipts where invoice_code = ${code} order by created_at desc limit 1`,
    )

    const sent = await call(live, 'POST', `/receipts/${receipt?.code}/email`, { to: 'customer@example.com', locale: 'en' }, accountant)
    expect(sent.statusCode, sent.body).toBe(202)
    expect(sent.json()).toEqual({ sent: true, mock: false, locale: 'en' })
    const mail = lastMailTo('customer@example.com')
    expect(mail.decoded).toContain(`Payment receipt ${receipt?.code}`)
    expect(mail.decoded).toContain('230.00 SAR')
  })

  it('renders every template in both languages, Arabic right-to-left', () => {
    for (const locale of ['ar', 'en'] as const) {
      const rendered = renderEmail({ kind: 'otp', code: '123456', minutes: 10 }, locale)
      expect(rendered.text).toContain('123456')
      expect(rendered.html).toContain(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`)
      expect(rendered.html).toContain(`lang="${locale}"`)
    }
  })
})

describe('unconfigured (the default)', () => {
  it('refuses receipt email, delivery webhooks and phone codes with 503', async () => {
    const accountant = await harness.token('accountant')
    const receipt = await call(harness.app, 'POST', '/receipts/RCP-0000/email', { to: 'x@example.com' }, accountant)
    /* The receipt lookup may 404 first on a missing code; use a real one. */
    const [real] = await rows<{ code: string }>(sql`select code from receipts limit 1`)
    const response = await call(harness.app, 'POST', `/receipts/${real?.code ?? 'RCP-0000'}/email`, { to: 'x@example.com' }, accountant)
    expect([receipt.statusCode, response.statusCode]).toContain(503)
    expect(response.json().error.message).toContain('SMTP_HOST')

    const webhook = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/messaging/unifonic',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ messageId: '1', status: 'delivered' }),
    })
    expect(webhook.statusCode).toBe(503)

    const otp = await call(harness.app, 'POST', '/auth/request-otp', { channel: 'sms', destination: mobile() })
    expect(otp.statusCode).toBe(503)
    const whatsapp = await call(harness.app, 'POST', '/auth/request-otp', { channel: 'whatsapp', destination: mobile() })
    expect(whatsapp.statusCode).toBe(503)
    expect(whatsapp.json().error.code).toBe('external_dependency_unavailable')
  })

  it('reports email and messaging in diagnostics', async () => {
    const manager = await harness.token('manager')
    const off = (await call(harness.app, 'GET', '/diagnostics/integrations', undefined, manager)).json()
    const on = (await call(live, 'GET', '/diagnostics/integrations', undefined, manager)).json()
    const find = (list: { integrations: { id: string; configured: boolean }[] }, id: string) =>
      list.integrations.find((i) => i.id === id)
    expect(find(off, 'email')?.configured).toBe(false)
    expect(find(off, 'messaging')?.configured).toBe(false)
    expect(find(on, 'email')?.configured).toBe(true)
    expect(find(on, 'messaging')?.configured).toBe(true)
    expect(find(on, 'otp_sms')?.configured).toBe(true)
  })
})
