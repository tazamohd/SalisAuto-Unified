/** MVP-20 — the delivery boundary of invites, password recovery and approval
 *  links.
 *
 *  The existing email suite (`messaging-email.test.ts`) proves that SMTP sends
 *  a message whose link works. This one pins what happens at the edges, where
 *  the failure modes live and where no test looked before:
 *
 *   - **The public origin.** A reset link is a credential. It must be built on
 *     the deployment's configured origin, with its base path and without a
 *     doubled slash, because a wrong origin is a dead link at best and a
 *     plaintext token at worst. Every one of the three flows is followed end
 *     to end: the link in the mail is the link the API accepts.
 *   - **A refused recipient.** When the relay says no, the API must answer 503
 *     and the ledger must record `failed` — not `sent` with a null provider id.
 *     Nothing may claim delivery the relay refused.
 *   - **A retry.** The receipt flow has no resend throttle, so a refusal
 *     followed by a second attempt must produce a second ledger row and a real
 *     message — a failure must not poison the next attempt.
 *   - **What the refusal leaves behind.** A failed reset consumes the resend
 *     budget (no duplicate storm); a failed invite leaves a `pending` account
 *     and `POST /admin/staff` then refuses the same address with 409. That is
 *     today's behaviour and it is asserted rather than papered over: there is
 *     no route that reissues a staff invite.
 *   - **The boot guards.** `APP_PUBLIC_URL` and `APPROVAL_LINK_URL_BASE` are
 *     refused when they cannot produce a link a customer can open, so a typo
 *     fails boot instead of mailing customers a localhost URL.
 *
 *  Everything runs against the local SMTP mock in `provider-mocks.ts` and an
 *  ephemeral PostgreSQL. No real relay, domain or mailbox is contacted.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { loadEnv } from '../src/env'
import { loadIntegrationConfig } from '../src/integrations/config'
import { recipientHash } from '../src/integrations/messaging'
import { startHarness, type Harness } from './harness'
import { startSmtpMock, type SmtpMock } from './provider-mocks'

/** The origin and base path under test. The trailing slash is deliberate: it
 *  is the shape an operator copies out of a browser, and the server strips it.
 *  `.test` is a reserved suffix, so this can never be mistaken for a real
 *  deployment's address — the production guard refuses it (asserted below). */
const PUBLIC_ORIGIN = 'https://portal.salisauto.test/app/'
const APPROVAL_BASE = 'https://portal.salisauto.test/app/estimate-approval'
const SMTP_CREDS = { user: 'mailer', pass: 'mail-password' }
const NEW_PASSWORD = 'Recovered-Pass-2026!'

let harness: Harness
let smtp: SmtpMock
let live: FastifyInstance
let liveEnv: Record<string, string>

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  harness = await startHarness()
  smtp = await startSmtpMock(SMTP_CREDS)
  liveEnv = {
    OTP_TRANSPORT: 'live',
    EMAIL_TRANSPORT: 'smtp',
    SMTP_HOST: smtp.host,
    SMTP_PORT: String(smtp.port),
    SMTP_REQUIRE_TLS: 'false',
    SMTP_USER: SMTP_CREDS.user,
    SMTP_PASSWORD: SMTP_CREDS.pass,
    EMAIL_FROM: '"SALIS AUTO" <no-reply@salisauto.test>',
    APP_PUBLIC_URL: PUBLIC_ORIGIN,
  }
  Object.assign(process.env, liveEnv)
  try {
    live = await buildApp({
      db: harness.handle.db,
      env: { ...harness.env, APPROVAL_LINK_URL_BASE: APPROVAL_BASE },
    })
    await live.ready()
  } finally {
    for (const key of Object.keys(liveEnv)) delete process.env[key]
  }
}, 120_000)

afterAll(async () => {
  await live?.close()
  await smtp?.close()
  await harness?.close()
})

function call(
  app: FastifyInstance,
  method: 'GET' | 'POST',
  url: string,
  body?: unknown,
  bearer?: string,
) {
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

/** Decodes an RFC 5322 message's quoted-printable and base64 bodies into one
 *  searchable string — the same helper the SMTP suite uses. */
function decodeMime(data: string): string {
  const qp = data.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
  const qpUtf8 = Buffer.from(qp, 'latin1').toString('utf8')
  const base64 = [...data.matchAll(/\r\n\r\n([A-Za-z0-9+/=\r\n]{40,})\r\n/g)]
    .map((match) => Buffer.from((match[1] ?? '').replace(/\r\n/g, ''), 'base64').toString('utf8'))
    .join('\n')
  return `${qpUtf8}\n${base64}`
}

function mailsTo(address: string) {
  return smtp.messages
    .filter((message) => message.to.includes(address))
    .map((message) => ({ ...message, decoded: decodeMime(message.data) }))
}

function lastMailTo(address: string) {
  const message = mailsTo(address).at(-1)
  if (!message) throw new Error(`no mail to ${address}`)
  return message
}

/** The one link of a given path a message carries, decoded. Fails loudly rather
 *  than returning a half-matched URL — the assertion in every caller is about
 *  the exact string a customer will click. */
function linkIn(message: { decoded: string }, path: string): string {
  const pattern = new RegExp(`https://[^\\s"'<>]*${path}\\?token=[A-Za-z0-9%._-]+`)
  const match = pattern.exec(message.decoded)
  if (!match) throw new Error(`no ${path} link in the message`)
  return match[0]
}

function tokenOf(link: string): string {
  return decodeURIComponent(new URL(link).searchParams.get('token') ?? '')
}

async function ledgerFor(address: string) {
  return rows<{ status: string; error: string | null; recipient_masked: string; purpose: string }>(
    sql`select status, error, recipient_masked, purpose from message_deliveries
         where recipient_hash = ${recipientHash(address.toLowerCase())}
         order by created_at asc`,
  )
}

async function signIn(email: string, password: string) {
  return call(live, 'POST', '/auth/login', { email, password })
}

/* ------------------------------------------------------------------ links */

describe('recovery and invite links are built on the configured public origin', () => {
  it('emails a reset link on that origin, with its base path, and the link resets the password', async () => {
    const email = 'finance@salisauto.sa'
    const requested = await call(live, 'POST', '/auth/forgot-password', { email })
    expect(requested.statusCode, requested.body).toBe(202)

    const link = linkIn(lastMailTo(email), '/reset-password')
    /* The base path survives and the trailing slash does not become `//app`. */
    expect(link.startsWith(`https://portal.salisauto.test/app/reset-password?token=`)).toBe(true)
    expect(link).not.toContain('/app//')

    const reset = await call(live, 'POST', '/auth/reset-password', { token: tokenOf(link), password: NEW_PASSWORD })
    expect(reset.statusCode, reset.body).toBe(200)

    /* The flow's point is that the account is usable afterwards. */
    const signedIn = await signIn(email, NEW_PASSWORD)
    expect(signedIn.statusCode, signedIn.body).toBe(200)
  })

  it('emails an invite link on that origin whose token previews and activates the account', async () => {
    const owner = await harness.token('owner')
    const email = `boundary-invite-${Date.now()}@salisauto.sa`
    const created = await call(live, 'POST', '/admin/staff', { name: 'Boundary Invitee', email, role: 'parts', mode: 'invite' }, owner)
    expect(created.statusCode, created.body).toBe(201)

    const link = linkIn(lastMailTo(email), '/invite-acceptance')
    expect(link.startsWith(`https://portal.salisauto.test/app/invite-acceptance?token=`)).toBe(true)
    expect(link).not.toContain('/app//')
    const token = tokenOf(link)

    const preview = await call(live, 'GET', `/auth/invite/${token}`)
    expect(preview.statusCode, preview.body).toBe(200)
    expect(preview.json().email).toBe(email)

    const accepted = await call(live, 'POST', `/auth/invite/${token}/accept`, { password: NEW_PASSWORD })
    expect(accepted.statusCode, accepted.body).toBe(200)
    const signedIn = await signIn(email, NEW_PASSWORD)
    expect(signedIn.statusCode, signedIn.body).toBe(200)
  })

  it('issues an approval link on its own configured base, and the token in it loads the estimate', async () => {
    const manager = await harness.token('manager')
    const [estimate] = await rows<{ id: string }>(sql`select id from estimates where code = 'EST-0230'`)
    expect(estimate?.id).toBeTruthy()

    const issued = await call(live, 'POST', `/estimates/${estimate?.id}/issue-approval-link`, {}, manager)
    expect(issued.statusCode, issued.body).toBe(201)
    const url = issued.json().url as string
    expect(url.startsWith(`${APPROVAL_BASE}?token=`)).toBe(true)

    const token = tokenOf(url)
    const loaded = await call(live, 'GET', `/public/estimates/${token}`)
    expect(loaded.statusCode, loaded.body).toBe(200)
  })
})

/* ---------------------------------------------------------------- refusals */

describe('a refused recipient is recorded as a failure, never as a delivery', () => {
  it('answers 503 and records `failed` when the relay bounces a reset message', async () => {
    /* A different address from the one above: the resend budget is per
     * destination, and this test must reach the relay to be refused by it. */
    const email = 'hr@salisauto.sa'
    const before = mailsTo(email).length
    smtp.refuseNext(1, '550 5.1.1 mailbox unavailable')

    const response = await call(live, 'POST', '/auth/forgot-password', { email })
    expect(response.statusCode, response.body).toBe(503)
    expect(response.json().error.code).toBe('external_dependency_unavailable')

    expect(mailsTo(email)).toHaveLength(before)
    const ledger = await ledgerFor(email)
    const last = ledger.at(-1)
    expect(last?.status).toBe('failed')
    expect(last?.purpose).toBe('reset')
    expect(last?.error).toContain('550')
    /* The ledger is read by staff: it may name the mailbox's domain, never the
     * token or the person's local part. */
    expect(last?.error).not.toContain('token=')
    expect(last?.recipient_masked).toBe('h***@salisauto.sa')
  })

  it('does not let a bounced reset become a second send inside the cooldown', async () => {
    const email = 'hr@salisauto.sa'
    const before = mailsTo(email).length
    /* The previous test consumed the per-destination resend budget even though
     * the relay refused the message. The honest consequence is a cooldown, not
     * a duplicate storm — and certainly not a silent "sent". */
    const retry = await call(live, 'POST', '/auth/forgot-password', { email })
    expect(retry.statusCode).toBe(202)
    expect(retry.json().resendAfterSeconds).toBeGreaterThan(0)
    expect(mailsTo(email)).toHaveLength(before)
  })

  it('records a temporary deferral as failed too, rather than retrying behind the caller’s back', async () => {
    const email = 'procurement@salisauto.sa'
    const [receipt] = await rows<{ code: string }>(sql`select code from receipts order by created_at desc limit 1`)
    const accountant = await harness.token('accountant')

    smtp.refuseNext(1, '451 4.3.0 try again later')
    const deferred = await call(live, 'POST', `/receipts/${receipt?.code}/email`, { to: email, locale: 'en' }, accountant)
    expect(deferred.statusCode, deferred.body).toBe(503)
    const ledger = await ledgerFor(email)
    expect(ledger.at(-1)?.status).toBe('failed')
    expect(ledger.at(-1)?.error).toContain('451')
  })

  it('sends the retry: a second attempt after a bounce is a new row and a real message', async () => {
    const email = 'procurement@salisauto.sa'
    const [receipt] = await rows<{ code: string }>(sql`select code from receipts order by created_at desc limit 1`)
    const accountant = await harness.token('accountant')

    const before = await ledgerFor(email)
    const sent = await call(live, 'POST', `/receipts/${receipt?.code}/email`, { to: email, locale: 'ar' }, accountant)
    expect(sent.statusCode, sent.body).toBe(202)
    expect(sent.json()).toEqual({ sent: true, mock: false, locale: 'ar' })

    const after = await ledgerFor(email)
    expect(after.length).toBe(before.length + 1)
    expect(after.at(-1)?.status).toBe('sent')
    expect(after.at(-1)?.purpose).toBe('receipt')
    expect(lastMailTo(email).decoded).toContain('إيصال دفع')
  })
})

describe('what a failed invite leaves behind', () => {
  it('leaves the account pending and refuses the same address on a second attempt', async () => {
    const owner = await harness.token('owner')
    const email = `bounced-invite-${Date.now()}@salisauto.sa`
    smtp.refuseNext(1, '550 5.1.1 no such user')

    const first = await call(live, 'POST', '/admin/staff', { name: 'Bounced Invitee', email, role: 'parts', mode: 'invite' }, owner)
    expect(first.statusCode, first.body).toBe(503)
    expect(mailsTo(email)).toHaveLength(0)

    /* The user row was committed before the send, so the invite token exists
     * and the account waits — but there is no route that reissues the link, and
     * re-inviting the same address is refused. Pinned here because an operator
     * who sees one bounce needs to know that, not discover it. */
    const [user] = await rows<{ status: string }>(sql`select status from users where email = ${email.toLowerCase()}`)
    expect(user?.status).toBe('pending')
    const second = await call(live, 'POST', '/admin/staff', { name: 'Bounced Invitee', email, role: 'parts', mode: 'invite' }, owner)
    expect(second.statusCode, second.body).toBe(409)
    expect(second.json().error.message).toContain('already has an account')
    const [, ...rest] = await ledgerFor(email)
    expect(rest).toHaveLength(0)  })
})

/* ------------------------------------------------------------------ guards */

describe('the public origin cannot be configured into a broken link', () => {
  const base = { EMAIL_TRANSPORT: 'smtp', SMTP_HOST: 'smtp.relay.example.sa', EMAIL_FROM: '"SALIS AUTO" <no-reply@salisauto.app>' }

  it('refuses a value that is not an absolute URL, or that carries a query', () => {
    expect(() => loadIntegrationConfig({ ...base, APP_PUBLIC_URL: 'portal.salisauto.app' })).toThrow(/absolute URL/)
    expect(() => loadIntegrationConfig({ ...base, APP_PUBLIC_URL: 'https://portal.salisauto.app/?next=1' })).toThrow(
      /query string or fragment/,
    )
    expect(() => loadIntegrationConfig({ ...base, APP_PUBLIC_URL: 'https://portal.salisauto.app/#/x' })).toThrow(
      /query string or fragment/,
    )
  })

  it('accepts a base path, with or without its trailing slash', () => {
    for (const value of ['https://portal.salisauto.app', 'https://portal.salisauto.app/', 'https://portal.salisauto.app/app/']) {
      expect(loadIntegrationConfig({ ...base, APP_PUBLIC_URL: value }).APP_PUBLIC_URL).toBe(value)
    }
  })

  it('refuses http and test hosts in production, and allows both outside it', () => {
    expect(() =>
      loadIntegrationConfig({ ...base, NODE_ENV: 'production', APP_PUBLIC_URL: 'http://app.salisauto.app' }),
    ).toThrow(/must use https/)
    expect(() =>
      loadIntegrationConfig({ ...base, NODE_ENV: 'production', APP_PUBLIC_URL: 'https://app.salisauto.test' }),
    ).toThrow(/reserved .test/)
    expect(() =>
      loadIntegrationConfig({ ...base, NODE_ENV: 'production', APP_PUBLIC_URL: 'https://localhost:5173' }),
    ).toThrow(/localhost/)
    expect(
      loadIntegrationConfig({ ...base, NODE_ENV: 'production', APP_PUBLIC_URL: 'https://app.salisauto.app' }).APP_PUBLIC_URL,
    ).toBe('https://app.salisauto.app')
    expect(loadIntegrationConfig({ ...base, NODE_ENV: 'development', APP_PUBLIC_URL: 'http://localhost:5173' }).APP_PUBLIC_URL).toBe(
      'http://localhost:5173',
    )
  })
})

describe('the approval link base cannot be the development default in production', () => {
  const production = {
    DATABASE_URL: 'postgresql://example.invalid/salis',
    NODE_ENV: 'production',
    JWT_SECRET: 'p'.repeat(32),
    PUBLIC_LEAD_ORG_ID: '01JZZZZZZZZZZZZZZZZZZZZZZ9',
    FIELD_ENCRYPTION_KEYS: `1:${'k'.repeat(43)}=`,
  }

  it('refuses the localhost default, so no customer is texted a link to their own phone', () => {
    expect(() => loadEnv(production)).toThrow(/APPROVAL_LINK_URL_BASE points at localhost/)
  })

  describe('and neither can the vehicle-history share link base', () => {
    const withApproval = { ...production, APPROVAL_LINK_URL_BASE: 'https://app.salisauto.app/estimate-approval' }

    it('refuses the localhost default in production', () => {
      expect(() => loadEnv(withApproval)).toThrow(/VEHICLE_HISTORY_URL_BASE points at localhost/)
    })

    it('refuses plain http in production', () => {
      expect(() =>
        loadEnv({ ...withApproval, VEHICLE_HISTORY_URL_BASE: 'http://app.salisauto.app/shared-vehicle-history' }),
      ).toThrow(/VEHICLE_HISTORY_URL_BASE/)
    })

    it('accepts a public https URL in production', () => {
      const publicBase = 'https://app.salisauto.app/shared-vehicle-history'
      expect(loadEnv({ ...withApproval, VEHICLE_HISTORY_URL_BASE: publicBase }).VEHICLE_HISTORY_URL_BASE).toBe(publicBase)
    })

    it('leaves development on the localhost default', () => {
      expect(loadEnv({ DATABASE_URL: 'postgresql://example.invalid/salis' }).VEHICLE_HISTORY_URL_BASE).toBe(
        'http://localhost:5173/shared-vehicle-history',
      )
    })
  })

  it('accepts a public https URL and leaves development on the default', () => {
    const publicBase = 'https://app.salisauto.app/estimate-approval'
    const historyBase = 'https://app.salisauto.app/shared-vehicle-history'
    expect(
      loadEnv({ ...production, APPROVAL_LINK_URL_BASE: publicBase, VEHICLE_HISTORY_URL_BASE: historyBase })
        .APPROVAL_LINK_URL_BASE,
    ).toBe(publicBase)
    expect(loadEnv({ DATABASE_URL: 'postgresql://example.invalid/salis' }).APPROVAL_LINK_URL_BASE).toBe(
      'http://localhost:5173/estimate-approval',
    )
  })

  it('refuses a base that already carries a query in every environment', () => {
    expect(() => loadEnv({ DATABASE_URL: 'postgresql://example.invalid/salis', APPROVAL_LINK_URL_BASE: 'https://app.salisauto.app/estimate-approval?x=1' })).toThrow(
      /query string or fragment/,
    )
  })
})
