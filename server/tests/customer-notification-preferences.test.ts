/** Customer notification preferences and marketing consent (MM-08).
 *
 * The acceptance this file exists for is one sentence: **an opted-out channel
 * is never used.** So the sharpest test here is not on the API — it is on the
 * transport. Every case that sends anything runs through a recording transport
 * wired into the real dispatch path, and the assertions are about which phone
 * numbers the workshop asked to message. A preference the screen saved but the
 * sender ignored would still pass an API test, and would still message a
 * customer who said no; only looking at the recipients catches that.
 *
 * Also proved:
 *    - the grid is complete and carries the server's own defaults, so the client
 *      never has to re-derive "marketing starts off";
 *    - one switch writes one channel × event and leaves its neighbours alone;
 *    - marketing cannot be switched on through the preference endpoint, and the
 *      DATABASE refuses the same write even if a second route tried it — the
 *      consent record and the switch can never disagree;
 *    - the newest consent decision wins, so a withdrawal is not shadowed by the
 *      grant before it;
 *    - the consent log is append-only, and the run log says how many matched
 *      customers were skipped instead of quietly sending to the rest;
 *    - a customer reaches only their own rows, and a staff member is refused.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import type { MessagingTransport } from '../src/integrations/messaging'
import { partitionRecipientsInTx } from '../src/notify/customer-preferences'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
/** A second connection as the OWNER role, for the one assertion that is about
 *  which guard refuses — see `asOwner`. */
let adminDb: DbHandle
let manager: string
let owner: string

/** Every recipient the workshop actually asked the transport to message. This
 *  is the whole point of the file: not what the API returned, but who was
 *  about to be texted. */
const sent: Array<{ to: string; channel: string }> = []

/** A transport that records instead of sending. It reports `configured: true`
 *  so the dispatch path proceeds — a refusal here would mean nothing was tested. */
const recordingTransport: MessagingTransport = {
  name: 'recording',
  configured: true,
  async dispatch(message) {
    if ('to' in message) sent.push({ to: message.to, channel: message.channel })
    return { dispatchedAt: new Date().toISOString(), mock: true }
  },
  async remind(message) {
    sent.push({ to: message.to, channel: message.channel })
    return { dispatchedAt: new Date().toISOString(), mock: true }
  },
}

async function call(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
) {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  let parsed: unknown = null
  try {
    parsed = response.json()
  } catch {
    parsed = null
  }
  return { status: response.statusCode, body: parsed as any, raw: response.body }
}

/** Fixture rows only, inserted as the platform — RLS is FORCE'd, so even the
 *  owner needs a context. Nothing here goes through a route. */
async function asPlatform(query: ReturnType<typeof sql>): Promise<any[]> {
  return (await withAuthPlane(harness.handle.db, (tx) => tx.execute(query))) as unknown as any[]
}

/** The same statement as the table OWNER, which no REVOKE narrows.
 *
 *  `marketing_consent_records` is guarded twice over: `scripts/migrate.ts`
 *  revokes UPDATE and DELETE from the application role, and the statement-level
 *  triggers in `drizzle/0091` refuse both for everyone. The first guard answers
 *  first — the application role is refused by the grant table before any
 *  trigger runs, so its error says "permission denied" and never "append-only".
 *  Only the owner's statement reaches the trigger, which is the layer that
 *  cannot be granted back. `loyalty.test.ts` splits the same table the same
 *  way, for the same reason. */
async function asOwner(query: ReturnType<typeof sql>): Promise<any[]> {
  return (await withAuthPlane(adminDb.db, (tx) => tx.execute(query))) as unknown as any[]
}

async function dbFailure(work: Promise<unknown>): Promise<string> {
  try {
    await work
  } catch (error) {
    const messages: string[] = []
    let current: unknown = error
    for (let depth = 0; depth < 6 && current; depth += 1) {
      messages.push(String((current as { message?: unknown }).message ?? current))
      current = (current as { cause?: unknown }).cause
    }
    return messages.join(' | ')
  }
  throw new Error('expected the statement to fail, and it succeeded')
}

let phoneCounter = 0

/** A customer with a phone the dispatch can message, and a last visit old
 *  enough for an `inactive_days` rule to match. Returns the id and the number,
 *  so a test can assert about the number and not merely about a row count. */
async function insertCustomer(lastVisitDaysAgo: number | null): Promise<{ id: string; phone: string }> {
  const id = ulid()
  phoneCounter += 1
  const phone = `+96650${String(Date.now() % 1_000_000).padStart(6, '0')}${String(phoneCounter).padStart(2, '0')}`
  const lastVisit =
    lastVisitDaysAgo == null ? null : new Date(Date.now() - lastVisitDaysAgo * 86_400_000).toISOString()
  await asPlatform(
    sql`insert into customers (id, org_id, branch_id, name, phone, last_visit_at)
        values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`Opt Out Tester ${id.slice(-6)}`}, ${phone}, ${lastVisit})`,
  )
  return { id, phone }
}

/** A marketing rule on the `inactive_days` trigger, whose window is `afterDays`.
 *
 *  The audience is whatever the route resolves — a window, not a list this test
 *  dictates — so the tests below give each one its own band of last-visit
 *  dates. A customer older than the window is in it; a younger one is not.
 *  That is why the bands climb across the suite instead of all sitting at 3000:
 *  each rule then sees only its own customers, and `dispatched` counts one
 *  audience rather than everybody the file created before it. */
async function createRule(afterDays: number): Promise<string> {
  const created = await call('POST', '/crm/automation/rules', owner, {
    name: `Win back after ${afterDays}`,
    trigger: 'inactive_days',
    triggerDays: afterDays,
    channel: 'sms',
    template: 'Hi {name}, we miss you.',
  })
  expect(created.status, created.raw).toBe(201)
  return created.body.id
}

beforeAll(async () => {
  harness = await startHarness()
  adminDb = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  app = await buildApp({ db: harness.handle.db, env: harness.env, messagingTransport: recordingTransport })
  await app.ready()
  manager = await harness.token('manager')
  owner = await harness.token('owner')
}, 120_000)

afterAll(async () => {
  await app?.close()
  await adminDb?.close()
  await harness?.close()
})

describe('the grid the customer sees', () => {
  it('answers every channel × event, with marketing off and everything else on', async () => {
    const customer = await insertCustomer(null)
    const token = await harness.token('customer', { customerId: customer.id })
    const grid = await call('GET', '/customer-app/notification-preferences', token)
    expect(grid.status, grid.raw).toBe(200)
    expect(grid.body.linked).toBe(true)

    /* 3 channels × 6 events, including marketing — a matrix the client can
     * render without inventing a cell. */
    expect(grid.body.rows).toHaveLength(18)
    const at = (channel: string, event: string) =>
      grid.body.rows.find((r: any) => r.channel === channel && r.event === event)

    expect(at('sms', 'invoice').enabled).toBe(true)
    expect(at('email', 'service').enabled).toBe(true)
    expect(at('whatsapp', 'appointment').enabled).toBe(true)
    /* The one that is off by default, and says why. */
    expect(at('sms', 'marketing').enabled).toBe(false)
    expect(at('sms', 'marketing').defaultEnabled).toBe(false)
    expect(grid.body.marketingRequiresConsent).toBe(true)
    /* Nothing recorded yet, so all three channels are unconfigured. */
    expect(grid.body.unconfigured.sort()).toEqual(['email', 'sms', 'whatsapp'])
    expect(grid.body.consent.every((c: any) => c.granted === false && c.decidedAt === null)).toBe(true)
  })

  it('writes one switch without disturbing its neighbours', async () => {
    const customer = await insertCustomer(null)
    const token = await harness.token('customer', { customerId: customer.id })

    const saved = await call('PUT', '/customer-app/notification-preferences/sms/invoice', token, { enabled: false })
    expect(saved.status, saved.raw).toBe(200)
    expect(saved.body.enabled).toBe(false)

    const grid = await call('GET', '/customer-app/notification-preferences', token)
    const at = (channel: string, event: string) =>
      grid.body.rows.find((r: any) => r.channel === channel && r.event === event)
    expect(at('sms', 'invoice').enabled).toBe(false)
    /* The same channel for a different event, and the same event on another
     * channel, are untouched — that is what "per channel and event" means. */
    expect(at('sms', 'appointment').enabled).toBe(true)
    expect(at('whatsapp', 'invoice').enabled).toBe(true)
    expect(at('whatsapp', 'invoice').updatedAt).toBeNull()
    expect(grid.body.unconfigured.sort()).toEqual(['email', 'whatsapp'])
  })

  it('rejects an unknown channel or event rather than storing one', async () => {
    const customer = await insertCustomer(null)
    const token = await harness.token('customer', { customerId: customer.id })
    expect((await call('PUT', '/customer-app/notification-preferences/carrier-pigeon/invoice', token, { enabled: false })).status).toBe(400)
    expect((await call('PUT', '/customer-app/notification-preferences/sms/gossip', token, { enabled: false })).status).toBe(400)
  })
})

describe('marketing is consent, not a preference', () => {
  it('refuses to enable marketing through the preference endpoint', async () => {
    const customer = await insertCustomer(null)
    const token = await harness.token('customer', { customerId: customer.id })
    const refused = await call('PUT', '/customer-app/notification-preferences/sms/marketing', token, { enabled: true })
    expect(refused.status).toBe(422)
    expect(refused.body.error.message).toMatch(/consent/i)

    /* And nothing was stored by the attempt. */
    const rows = await asPlatform(
      sql`select enabled from customer_notification_preferences where customer_id = ${customer.id} and event = 'marketing'`,
    )
    expect(rows).toHaveLength(0)
  })

  it('refuses the same write at the database, where no route can skip the evidence', async () => {
    const customer = await insertCustomer(null)
    /* Bypassing the route entirely: insert the preference a second route or a
     * script would write, with no consent record behind it. The guard in
     * `drizzle/0091` is what refuses, so the rule is not a convention. */
    const refused = await dbFailure(
      asPlatform(
        sql`insert into customer_notification_preferences (id, org_id, branch_id, customer_id, channel, event, enabled)
            values (${ulid()}, ${SEED.orgId}, ${null}, ${customer.id}, 'sms', 'marketing', true)`,
      ),
    )
    expect(refused).toMatch(/without a recorded consent grant/)
  })

  it('records a grant as evidence, with the notice it was given against', async () => {
    const customer = await insertCustomer(null)
    const token = await harness.token('customer', { customerId: customer.id })
    const granted = await call('POST', '/customer-app/notification-preferences/marketing-consent', token, {
      channel: 'sms',
      granted: true,
      locale: 'ar',
    })
    expect(granted.status, granted.raw).toBe(200)
    expect(granted.body.granted).toBe(true)
    expect(granted.body.policyVersion).toMatch(/^\d{4}-\d{2}$/)
    expect(granted.body.source).toBe('portal_toggle')
    expect(granted.body.decidedAt).toBeTruthy()

    /* The evidence says which wording and in which language it was read — not
     * only that consent exists at some point. */
    const [record] = await asPlatform(
      sql`select decision, policy_version, locale, source from marketing_consent_records
           where customer_id = ${customer.id} and channel = 'sms'`,
    )
    expect(record).toMatchObject({ decision: 'granted', locale: 'ar', source: 'portal_toggle' })

    /* And the grant turned the switch on, without a second request. */
    const grid = await call('GET', '/customer-app/notification-preferences', token)
    const smsMarketing = grid.body.rows.find((r: any) => r.channel === 'sms' && r.event === 'marketing')
    expect(smsMarketing.enabled).toBe(true)
  })

  it('keeps the consent log append-only', async () => {
    const customer = await insertCustomer(null)
    const token = await harness.token('customer', { customerId: customer.id })
    await call('POST', '/customer-app/notification-preferences/marketing-consent', token, { channel: 'email', granted: true, locale: 'en' })

    /* The application role is refused by the grant table (scripts/migrate.ts
     * revokes UPDATE and DELETE), which is why the message here is "permission
     * denied" rather than the trigger's wording. */
    expect(
      await dbFailure(asPlatform(sql`update marketing_consent_records set decision = 'withdrawn' where customer_id = ${customer.id}`)),
    ).toMatch(/permission denied|append-only/)
    expect(await dbFailure(asPlatform(sql`delete from marketing_consent_records where customer_id = ${customer.id}`))).toMatch(
      /permission denied|append-only/,
    )

    /* And the layer underneath it: the owner, who the grant table does not
     * stop, is refused by the trigger and told why. A grant can be handed back
     * by a migration; this cannot. */
    expect(
      await dbFailure(asOwner(sql`update marketing_consent_records set decision = 'withdrawn' where customer_id = ${customer.id}`)),
    ).toMatch(/append-only/)
    expect(await dbFailure(asOwner(sql`delete from marketing_consent_records where customer_id = ${customer.id}`))).toMatch(
      /append-only/,
    )
    /* A statement matching no row is refused too, and so is TRUNCATE — an
     * append-only table that can be emptied in one statement is not one. */
    expect(await dbFailure(asOwner(sql`update marketing_consent_records set locale = 'en' where false`))).toMatch(/append-only/)
    expect(await dbFailure(asOwner(sql`truncate marketing_consent_records cascade`))).toMatch(/append-only/)
  })
})

describe('the opted-out channel is never used', () => {
  it('never messages a customer who has not consented to marketing', async () => {
    const optedOut = await insertCustomer(3_101)
    const consented = await insertCustomer(3_102)
    const token = await harness.token('customer', { customerId: consented.id })
    const consent = await call('POST', '/customer-app/notification-preferences/marketing-consent', token, {
      channel: 'sms',
      granted: true,
      locale: 'ar',
    })
    expect(consent.status, consent.raw).toBe(200)

    const ruleId = await createRule(3_100)
    sent.length = 0

    const run = await call('POST', `/crm/automation/rules/${ruleId}/run`, manager)
    expect(run.status, run.raw).toBe(200)

    /* The assertion that matters: the opted-out customer's number is not in
     * the list of numbers the workshop asked to message. */
    expect(sent.map((m) => m.to)).toContain(consented.phone)
    expect(sent.map((m) => m.to)).not.toContain(optedOut.phone)
    expect(run.body.dispatched).toBe(1)
    /* And the run says so rather than reporting a clean send. */
    expect(run.body.detail ?? '').toMatch(/consent/i)
  })

  it('stops messaging a channel the moment consent is withdrawn, even after a grant', async () => {
    const customer = await insertCustomer(3_201)
    const token = await harness.token('customer', { customerId: customer.id })

    await call('POST', '/customer-app/notification-preferences/marketing-consent', token, { channel: 'sms', granted: true, locale: 'en' })
    await call('POST', '/customer-app/notification-preferences/marketing-consent', token, { channel: 'sms', granted: false, locale: 'en' })

    const ruleId = await createRule(3_200)
    sent.length = 0
    const run = await call('POST', `/crm/automation/rules/${ruleId}/run`, manager)
    expect(run.status, run.raw).toBe(200)
    /* The newest decision is the withdrawal, so the earlier grant does not
     * resurrect the channel. */
    expect(sent.map((m) => m.to)).not.toContain(customer.phone)
    expect(run.body.dispatched).toBe(0)

    /* Two records, both kept — the evidence is the history, not the last row. */
    const records = await asPlatform(
      sql`select decision from marketing_consent_records where customer_id = ${customer.id} and channel = 'sms'
           order by created_at desc, id desc`,
    )
    expect(records.map((r: any) => r.decision)).toEqual(['withdrawn', 'granted'])
  })

  it('reports an audience that is entirely opted out rather than a silent success', async () => {
    /* A customer exists and has recorded no decision at all. */
    await insertCustomer(3_301)
    const ruleId = await createRule(3_300)
    sent.length = 0
    const run = await call('POST', `/crm/automation/rules/${ruleId}/run`, manager)
    expect(run.status).toBe(200)
    expect(sent).toHaveLength(0)
    expect(run.body.dispatched).toBe(0)
    expect(run.body.detail ?? '').toMatch(/consent/i)
  })

  it('does not use an opted-out channel for that event, while other events keep it', async () => {
    /* The transactional half: opting out of invoices on SMS says nothing about
     * appointments, and a sender that treated the channel as globally refused
     * would fail the second assertion here. */
    const customer = await insertCustomer(null)
    const token = await harness.token('customer', { customerId: customer.id })
    const off = await call('PUT', '/customer-app/notification-preferences/sms/invoice', token, { enabled: false })
    expect(off.status, off.raw).toBe(200)

    const asSystem = systemPrincipal(SEED.orgId, '01JMM08SYS000000000000000001')
    const refused = await withTenant(harness.handle.db, asSystem, (tx) =>
      partitionRecipientsInTx(tx, { customerIds: [customer.id], channel: 'sms', event: 'invoice' }),
    )
    expect(refused.refused.has(customer.id)).toBe(true)
    expect(refused.allowed.has(customer.id)).toBe(false)
    expect(refused.refused.get(customer.id)?.reason).toBe('opted_out')

    /* The same customer, same channel, a different event. */
    const allowed = await withTenant(harness.handle.db, asSystem, (tx) =>
      partitionRecipientsInTx(tx, { customerIds: [customer.id], channel: 'sms', event: 'appointment' }),
    )
    expect(allowed.allowed.has(customer.id)).toBe(true)
    expect(allowed.refused.has(customer.id)).toBe(false)
  })
})

describe('whose rows these are', () => {
  it('gives a customer only their own preferences', async () => {
    const mine = await insertCustomer(null)
    const yours = await insertCustomer(null)
    const theirToken = await harness.token('customer', { customerId: yours.id })
    const myToken = await harness.token('customer', { customerId: mine.id })

    await call('PUT', '/customer-app/notification-preferences/sms/invoice', theirToken, { enabled: false })

    const grid = await call('GET', '/customer-app/notification-preferences', myToken)
    const at = grid.body.rows.find((r: any) => r.channel === 'sms' && r.event === 'invoice')
    expect(at.enabled).toBe(true)
    expect(at.updatedAt).toBeNull()
  })

  it('refuses a staff member, who is not narrowed to one customer by scope', async () => {
    const advisor = await harness.token('advisor')
    expect((await call('GET', '/customer-app/notification-preferences', advisor)).status).toBe(403)
    expect((await call('PUT', '/customer-app/notification-preferences/sms/invoice', advisor, { enabled: false })).status).toBe(403)
    expect(
      (await call('POST', '/customer-app/notification-preferences/marketing-consent', advisor, { channel: 'sms', granted: true })).status,
    ).toBe(403)
  })
})