/** CRM, loyalty and customer channels (BLK-013 wave 2, pack AG).
 *
 *  Loyalty ledger, referrals, marketing automation, the staff chat threads,
 *  call logs, and the customer app's wallet / notifications / marketplace.
 *  Each area is checked for the same four things: the business rule, tenant
 *  isolation against the neighbouring organization (404, never 403), an RBAC
 *  refusal (403), and — where a customer reads it — that one customer never
 *  sees another's rows, proved with a bare `select` under the customer's own
 *  principal as well as at the HTTP boundary.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import { cannedJobs, customerMessages, customers, loyaltyEntries, users, vehicles } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { mockMessagingTransport } from '../src/integrations/messaging'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let mockApp: FastifyInstance
let admin: DbHandle

const ahmed = { customerId: '', userId: '', vehicleId: '' }
const fatima = { customerId: '', userId: '' }

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function customerIdNamed(name: string): Promise<string> {
  const [row] = await asPlatform((tx) =>
    tx.select({ id: customers.id }).from(customers)
      .where(and(eq(customers.orgId, SEED.orgId), eq(customers.name, name))).limit(1),
  )
  if (!row) throw new Error(`no seeded customer ${name}`)
  return row.id
}

function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT', url: string, bearer: string, body?: unknown, on: FastifyInstance = app) {
  return on.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      'idempotency-key': ulid(),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const asAhmed = () => harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId, name: 'Ahmed Al-Rashid' })
const asFatima = () => harness.token('customer', { customerId: fatima.customerId, sub: fatima.userId, name: 'Fatima Al-Zahrani' })
const neighbour = (role: 'owner' | 'manager' | 'callcenter' = 'owner') =>
  harness.token(role, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

function selfPrincipal(customerId: string, userId: string): Principal {
  return { userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'customer', scope: 'self', customerId }
}

async function setSetting(key: string, value: unknown) {
  const res = await call('PUT', `/org-decisions/${key}`, await harness.token('owner'), { value })
  expect(res.statusCode, res.body).toBe(200)
}

/** A paid invoice for `customerId`, through the real routes, so the payment
 *  path's loyalty hook runs exactly as it does in production. */
async function paidInvoice(customerId: string, customerName: string, unitPriceHalalas: number): Promise<{ id: string; code: string; total: number }> {
  const accountant = await harness.token('accountant')
  const created = await call('POST', '/invoices', accountant, {
    customerId,
    customerName,
    dueDate: '2026-12-31',
    lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas }],
  })
  expect(created.statusCode, created.body).toBe(201)
  const invoice = created.json() as { _id: string; code: string; totalHalalas: number }
  expect((await call('POST', `/invoices/${invoice._id}/issue`, accountant, {})).statusCode).toBe(200)
  const paid = await call('POST', `/invoices/${invoice._id}/payments`, accountant, { amountHalalas: invoice.totalHalalas, method: 'Cash' })
  expect(paid.statusCode, paid.body).toBe(201)
  return { id: invoice._id, code: invoice.code, total: invoice.totalHalalas }
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  mockApp = await buildApp({ db: harness.handle.db, env: harness.env, messagingTransport: mockMessagingTransport })
  await mockApp.ready()

  ahmed.customerId = await customerIdNamed('Ahmed Al-Rashid')
  fatima.customerId = await customerIdNamed('Fatima Al-Zahrani')
  const [login] = await asPlatform((tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
  )
  ahmed.userId = login!.id
  fatima.userId = ulid()
  await asPlatform((tx) =>
    tx.insert(users).values({
      id: fatima.userId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      email: 'fatima.ag@example.sa',
      name: 'Fatima Al-Zahrani',
      role: 'customer',
      customerId: fatima.customerId,
    }),
  )
  const [vehicle] = await asPlatform((tx) =>
    tx.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.customerId, ahmed.customerId)).limit(1),
  )
  ahmed.vehicleId = vehicle!.id
}, 120_000)

afterAll(async () => {
  await mockApp?.close()
  await admin?.close()
  await harness?.close()
})

/* ================================================================ loyalty */

describe('loyalty — unconfigured, nothing is earned and the API says so', () => {
  it('reports every setting unconfigured with its decision id', async () => {
    const res = await call('GET', '/crm/loyalty/summary', await harness.token('manager'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { autoEarn: boolean; config: Record<string, { configured: boolean; decision: string }>; totals: { outstandingValueHalalas: number | null; expirablePoints: number | null } }
    expect(body.autoEarn).toBe(false)
    expect(body.config.earnHalalasPerPoint).toMatchObject({ configured: false, decision: 'D-140' })
    expect(body.config.pointValueHalalas).toMatchObject({ configured: false, decision: 'D-141' })
    expect(body.config.tiers).toMatchObject({ configured: false, decision: 'D-142' })
    expect(body.config.expiryDays).toMatchObject({ configured: false, decision: 'D-143' })
    expect(body.totals.outstandingValueHalalas).toBeNull()
    expect(body.totals.expirablePoints).toBeNull()
  })

  it('a paid invoice earns nothing while no rate is configured', async () => {
    const invoice = await paidInvoice(fatima.customerId, 'Fatima Al-Zahrani', 50_000)
    const entries = await asPlatform((tx) => tx.select().from(loyaltyEntries).where(eq(loyaltyEntries.invoiceId, invoice.id)))
    expect(entries).toHaveLength(0)
    /* and a manual earn is refused, naming the decision */
    const res = await call('POST', '/crm/loyalty/entries', await harness.token('advisor'), { kind: 'earn', customerId: fatima.customerId, invoiceId: invoice.id })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toContain('D-140')
  })
})

describe('loyalty — the ledger once configured', () => {
  let earnedInvoice = { id: '', code: '', total: 0 }

  it('a fully paid invoice earns floor(total ÷ rate) points, automatically, once', async () => {
    await setSetting('portal.loyaltyEarnHalalasPerPoint', 1000) // one point per SAR 10
    earnedInvoice = await paidInvoice(ahmed.customerId, 'Ahmed Al-Rashid', 100_000)
    const entries = await asPlatform((tx) => tx.select().from(loyaltyEntries).where(eq(loyaltyEntries.invoiceId, earnedInvoice.id)))
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ kind: 'earn', customerId: ahmed.customerId, points: Math.floor(earnedInvoice.total / 1000) })

    /* the same invoice cannot earn twice, by hand either */
    const again = await call('POST', '/crm/loyalty/entries', await harness.token('advisor'), { kind: 'earn', customerId: ahmed.customerId, invoiceId: earnedInvoice.id })
    expect(again.statusCode, again.body).toBe(409)
  })

  it('an earlier paid invoice can be earned by hand, and the balance is the ledger sum', async () => {
    const detail = await call('GET', `/crm/loyalty/customers/${fatima.customerId}`, await harness.token('advisor'))
    const body = detail.json() as { earnableInvoices: { id: string; points: number }[]; standing: { balance: number } }
    expect(body.standing.balance).toBe(0)
    expect(body.earnableInvoices.length).toBeGreaterThan(0)
    const target = body.earnableInvoices[0]!
    const res = await call('POST', '/crm/loyalty/entries', await harness.token('advisor'), { kind: 'earn', customerId: fatima.customerId, invoiceId: target.id })
    expect(res.statusCode, res.body).toBe(201)
    const after = (await call('GET', `/crm/loyalty/customers/${fatima.customerId}`, await harness.token('advisor'))).json() as { standing: { balance: number } }
    expect(after.standing.balance).toBe(target.points)
  })

  it('refuses a redemption until a point value is configured, then values it server-side', async () => {
    const advisor = await harness.token('advisor')
    const refused = await call('POST', '/crm/loyalty/entries', advisor, { kind: 'redeem', customerId: ahmed.customerId, points: 5 })
    expect(refused.statusCode).toBe(422)
    expect(refused.body).toContain('D-141')

    await setSetting('portal.loyaltyPointValueHalalas', 50)
    const ok = await call('POST', '/crm/loyalty/entries', advisor, { kind: 'redeem', customerId: ahmed.customerId, points: 5, reason: 'Oil change discount' })
    expect(ok.statusCode, ok.body).toBe(201)
    expect(ok.json()).toMatchObject({ kind: 'redeem', points: -5, valueHalalas: 250 })
  })

  it('refuses to redeem more than the balance, or to adjust below zero', async () => {
    const advisor = await harness.token('advisor')
    const detail = (await call('GET', `/crm/loyalty/customers/${ahmed.customerId}`, advisor)).json() as { standing: { balance: number } }
    const tooMany = await call('POST', '/crm/loyalty/entries', advisor, { kind: 'redeem', customerId: ahmed.customerId, points: detail.standing.balance + 1 })
    expect(tooMany.statusCode).toBe(422)
    const below = await call('POST', '/crm/loyalty/entries', advisor, { kind: 'adjust', customerId: ahmed.customerId, points: -(detail.standing.balance + 1), reason: 'test' })
    expect(below.statusCode).toBe(422)
    const noReason = await call('POST', '/crm/loyalty/entries', advisor, { kind: 'adjust', customerId: ahmed.customerId, points: 3 })
    expect(noReason.statusCode).toBe(400)
  })

  it('two simultaneous redemptions of the whole balance: exactly one succeeds', async () => {
    const advisor = await harness.token('advisor')
    const { standing } = (await call('GET', `/crm/loyalty/customers/${ahmed.customerId}`, advisor)).json() as { standing: { balance: number } }
    expect(standing.balance).toBeGreaterThan(0)
    const body = { kind: 'redeem', customerId: ahmed.customerId, points: standing.balance }
    const [a, b] = await Promise.all([call('POST', '/crm/loyalty/entries', advisor, body), call('POST', '/crm/loyalty/entries', advisor, body)])
    expect([a.statusCode, b.statusCode].sort()).toEqual([201, 422])
    const after = (await call('GET', `/crm/loyalty/customers/${ahmed.customerId}`, advisor)).json() as { standing: { balance: number } }
    expect(after.standing.balance).toBe(0)
  })

  it('the ledger is append-only, even on the platform plane', async () => {
    /* drizzle wraps the driver error; the trigger's own words are its cause. */
    const reason = async (statement: ReturnType<typeof sql>) => {
      try {
        await asPlatform((tx) => tx.execute(statement))
        return 'no error'
      } catch (error) {
        const cause = (error as { cause?: { message?: string } }).cause
        return cause?.message ?? String(error)
      }
    }
    expect(await reason(sql`update loyalty_entries set points = 999999 where customer_id = ${ahmed.customerId}`)).toMatch(/append-only/)
    expect(await reason(sql`delete from loyalty_entries where customer_id = ${ahmed.customerId}`)).toMatch(/append-only/)
  })

  it('expires only points older than the configured period, oldest first', async () => {
    const manager = await harness.token('manager')
    const unset = await call('POST', '/crm/loyalty/expire', manager)
    expect(unset.statusCode).toBe(422)
    expect(unset.body).toContain('D-143')

    /* 40 points earned 400 days ago for Fatima (an adjustment, so it needs no
     * invoice), then the period is set to a year. */
    await asPlatform((tx) =>
      tx.insert(loyaltyEntries).values({
        id: ulid(),
        orgId: SEED.orgId,
        customerId: fatima.customerId,
        kind: 'adjust',
        points: 40,
        reason: 'Old goodwill credit',
        createdAt: new Date(Date.now() - 400 * 86_400_000),
      }),
    )
    await setSetting('portal.loyaltyPointsExpiryDays', 365)
    const before = (await call('GET', `/crm/loyalty/customers/${fatima.customerId}`, manager)).json() as { standing: { balance: number; expirable: number } }
    expect(before.standing.expirable).toBe(40)
    const run = await call('POST', '/crm/loyalty/expire', manager)
    expect(run.statusCode, run.body).toBe(200)
    expect(run.json()).toMatchObject({ customersAffected: 1, pointsExpired: 40 })
    const after = (await call('GET', `/crm/loyalty/customers/${fatima.customerId}`, manager)).json() as { standing: { balance: number; expirable: number; expired: number } }
    expect(after.standing.balance).toBe(before.standing.balance - 40)
    expect(after.standing.expirable).toBe(0)
    expect(after.standing.expired).toBe(40)
  })

  it('shows tiers only once configured, by lifetime earned points', async () => {
    await setSetting('portal.loyaltyTiers', [{ name: 'Silver', minPoints: 1 }, { name: 'Gold', minPoints: 100_000 }])
    const detail = (await call('GET', `/crm/loyalty/customers/${ahmed.customerId}`, await harness.token('manager'))).json() as { standing: { tier: string | null; nextTier: { name: string } | null; balance: number } }
    expect(detail.standing.balance).toBe(0)
    expect(detail.standing.tier).toBe('Silver') // redeeming does not demote
    expect(detail.standing.nextTier?.name).toBe('Gold')
  })

  it('refuses RBAC-less roles with 403 and other tenants with 404', async () => {
    for (const role of ['technician', 'frontdesk', 'accountant', 'customer'] as const) {
      expect((await call('GET', '/crm/loyalty/summary', await harness.token(role))).statusCode, role).toBe(403)
    }
    /* callcenter holds crm vced but not… it does hold `c`; frontdesk holds no crm at all */
    const adjust = await call('POST', '/crm/loyalty/entries', await harness.token('frontdesk'), { kind: 'adjust', customerId: ahmed.customerId, points: 1, reason: 'x' })
    expect(adjust.statusCode).toBe(403)
    const foreign = await call('GET', `/crm/loyalty/customers/${ahmed.customerId}`, await neighbour())
    expect(foreign.statusCode).toBe(404)
    const foreignWrite = await call('POST', '/crm/loyalty/entries', await neighbour(), { kind: 'adjust', customerId: ahmed.customerId, points: 1, reason: 'x' })
    expect(foreignWrite.statusCode).toBe(404)
  })
})

describe('the customer wallet reads only the customer’s own ledger', () => {
  it('Ahmed and Fatima each see their own balance', async () => {
    const mine = await call('GET', '/portal/customer/wallet', await asAhmed())
    expect(mine.statusCode, mine.body).toBe(200)
    const a = mine.json() as { linked: boolean; loyalty: { balance: number; tier: string | null }; entries: { kind: string }[]; money: { storedCreditTracked: boolean } }
    expect(a.linked).toBe(true)
    expect(a.loyalty.balance).toBe(0)
    expect(a.money.storedCreditTracked).toBe(false)
    const hers = (await call('GET', '/portal/customer/wallet', await asFatima())).json() as { loyalty: { balance: number }; entries: { kind: string; reason: string | null }[] }
    expect(hers.loyalty.balance).toBeGreaterThan(0)
    /* none of Ahmed's redemptions appear in Fatima's history */
    expect(hers.entries.some((e) => e.kind === 'redeem')).toBe(false)
  })

  it('a bare select under the customer principal returns only their rows (r_self, not a WHERE)', async () => {
    const seen = await withTenant(harness.handle.db, selfPrincipal(fatima.customerId, fatima.userId), (tx) =>
      tx.select({ customerId: loyaltyEntries.customerId }).from(loyaltyEntries),
    )
    expect(seen.length).toBeGreaterThan(0)
    expect(new Set(seen.map((r) => r.customerId))).toEqual(new Set([fatima.customerId]))
    /* and the customer cannot write to the ledger at all */
    await expect(
      withTenant(harness.handle.db, selfPrincipal(fatima.customerId, fatima.userId), (tx) =>
        tx.insert(loyaltyEntries).values({ id: ulid(), orgId: SEED.orgId, customerId: fatima.customerId, kind: 'adjust', points: 1000, reason: 'self-service' }),
      ),
    ).rejects.toThrow()
  })

  it('staff previewing the customer app are refused', async () => {
    for (const role of ['owner', 'manager', 'advisor'] as const) {
      expect((await call('GET', '/portal/customer/wallet', await harness.token(role))).statusCode, role).toBe(403)
    }
  })
})

/* ============================================================== referrals */

describe('referrals', () => {
  let referralId = ''

  it('records a referral for a person who is not a customer yet', async () => {
    const res = await call('POST', '/crm/referrals', await harness.token('advisor'), {
      referrerCustomerId: ahmed.customerId,
      referredName: 'Majed Al-Otaibi',
      referredPhone: '+966 55 000 1111',
    })
    expect(res.statusCode, res.body).toBe(201)
    const row = res.json() as { id: string; status: string; code: string }
    expect(row.status).toBe('invited')
    expect(row.code).toMatch(/^REF-/)
    referralId = row.id
  })

  it('refuses a self-referral', async () => {
    const res = await call('POST', '/crm/referrals', await harness.token('advisor'), { referrerCustomerId: ahmed.customerId, referredCustomerId: ahmed.customerId })
    expect(res.statusCode).toBe(400)
  })

  it('converting needs the customer record they became; rewarding needs a configured reward', async () => {
    const manager = await harness.token('manager')
    const noCustomer = await call('POST', `/crm/referrals/${referralId}/transition`, manager, { to: 'converted' })
    expect(noCustomer.statusCode).toBe(422)
    const converted = await call('POST', `/crm/referrals/${referralId}/transition`, manager, { to: 'converted', referredCustomerId: fatima.customerId })
    expect(converted.statusCode, converted.body).toBe(200)
    expect(converted.json()).toMatchObject({ status: 'converted', referredCustomerId: fatima.customerId })
    expect((converted.json() as { convertedAt: string | null }).convertedAt).toBeTruthy()

    const unset = await call('POST', `/crm/referrals/${referralId}/transition`, manager, { to: 'rewarded' })
    expect(unset.statusCode).toBe(422)
    expect(unset.body).toContain('D-144')
    await setSetting('crm.referralRewardHalalas', 5_000)
    const rewarded = await call('POST', `/crm/referrals/${referralId}/transition`, manager, { to: 'rewarded' })
    expect(rewarded.statusCode, rewarded.body).toBe(200)
    expect(rewarded.json()).toMatchObject({ status: 'rewarded', rewardHalalas: 5_000 })

    /* rewarded is terminal */
    const back = await call('POST', `/crm/referrals/${referralId}/transition`, manager, { to: 'cancelled' })
    expect(back.statusCode).toBe(422)
  })

  it('a person can be referred only once', async () => {
    const res = await call('POST', '/crm/referrals', await harness.token('advisor'), { referrerCustomerId: ahmed.customerId, referredCustomerId: fatima.customerId })
    expect(res.statusCode).toBe(409)
  })

  it('reports totals from the server', async () => {
    const res = (await call('GET', '/crm/referrals', await harness.token('manager'))).json() as { totals: { rewarded: number; rewardedHalalas: number }; reward: { configured: boolean } }
    expect(res.totals.rewarded).toBe(1)
    expect(res.totals.rewardedHalalas).toBe(5_000)
    expect(res.reward.configured).toBe(true)
  })

  it('refuses RBAC-less roles with 403 and other tenants with 404', async () => {
    expect((await call('GET', '/crm/referrals', await harness.token('technician'))).statusCode).toBe(403)
    expect((await call('GET', '/crm/referrals', await harness.token('customer', { customerId: ahmed.customerId }))).statusCode).toBe(403)
    const foreign = await call('POST', `/crm/referrals/${referralId}/transition`, await neighbour(), { to: 'cancelled' })
    expect(foreign.statusCode).toBe(404)
    const foreignRef = await call('POST', '/crm/referrals', await neighbour(), { referrerCustomerId: ahmed.customerId, referredName: 'X' })
    expect(foreignRef.statusCode).toBe(404)
    /* and the neighbour's list is empty of ours */
    const list = (await call('GET', '/crm/referrals', await neighbour())).json() as { rows: unknown[] }
    expect(list.rows).toHaveLength(0)
  })
})

/* ============================================================= automation */

describe('marketing automation', () => {
  let inAppRule = ''
  let smsRule = ''

  it('creates rules as drafts and refuses to run one that is not active', async () => {
    const manager = await harness.token('manager')
    const a = await call('POST', '/crm/automation/rules', manager, { name: 'Service due reminder', trigger: 'service_due', channel: 'in_app', message: 'Your car is due for a service.' })
    expect(a.statusCode, a.body).toBe(201)
    inAppRule = (a.json() as { id: string }).id
    expect(a.json()).toMatchObject({ status: 'draft' })
    const run = await call('POST', `/crm/automation/rules/${inAppRule}/run`, manager)
    expect(run.statusCode).toBe(422)
  })

  it('refuses to run while the trigger threshold is unconfigured, naming the decision', async () => {
    const manager = await harness.token('manager')
    expect((await call('POST', `/crm/automation/rules/${inAppRule}/transition`, manager, { to: 'active' })).statusCode).toBe(200)
    const run = await call('POST', `/crm/automation/rules/${inAppRule}/run`, manager)
    expect(run.statusCode).toBe(422)
    expect(run.body).toContain('D-050')
  })

  it('an in-app rule reaches exactly the customers whose service is due, once per due date', async () => {
    const manager = await harness.token('manager')
    await setSetting('portal.serviceIntervalDays', 180)
    await asPlatform((tx) => tx.execute(sql`update vehicles set last_service_at = now() - interval '400 days' where id = ${ahmed.vehicleId}`))
    const run = await call('POST', `/crm/automation/rules/${inAppRule}/run`, manager)
    expect(run.statusCode, run.body).toBe(200)
    const body = run.json() as { enqueued: number; matched: number; transport: { state: string } }
    expect(body.enqueued).toBeGreaterThanOrEqual(1)
    expect(body.transport.state).toBe('not_needed')

    const second = (await call('POST', `/crm/automation/rules/${inAppRule}/run`, manager)).json() as { enqueued: number; alreadyMessaged: number }
    expect(second.enqueued).toBe(0)
    expect(second.alreadyMessaged).toBe(body.matched)

    const delivered = await asPlatform((tx) => tx.select().from(customerMessages).where(eq(customerMessages.ruleId, inAppRule)))
    expect(delivered.every((m) => m.status === 'delivered' && m.channel === 'in_app')).toBe(true)
    expect(delivered.some((m) => m.customerId === ahmed.customerId)).toBe(true)
  })

  it('the customer sees their own in-app message, and a neighbour does not', async () => {
    const mine = (await call('GET', '/portal/customer/notifications', await asAhmed())).json() as { items: { kind: string; body: string }[] }
    expect(mine.items.some((i) => i.kind === 'workshop_message' && i.body === 'Your car is due for a service.')).toBe(true)
    const seen = await withTenant(harness.handle.db, selfPrincipal(fatima.customerId, fatima.userId), (tx) =>
      tx.select({ customerId: customerMessages.customerId }).from(customerMessages),
    )
    expect(seen.every((r) => r.customerId === fatima.customerId)).toBe(true)
  })

  it('an SMS rule never claims a send the transport refused', async () => {
    const manager = await harness.token('manager')
    const created = await call('POST', '/crm/automation/rules', manager, { name: 'Service due SMS', trigger: 'service_due', channel: 'sms', message: 'Service due — call us to book.' })
    smsRule = (created.json() as { id: string }).id
    await call('POST', `/crm/automation/rules/${smsRule}/transition`, manager, { to: 'active' })
    const run = await call('POST', `/crm/automation/rules/${smsRule}/run`, manager)
    expect(run.statusCode, run.body).toBe(200)
    const body = run.json() as { enqueued: number; dispatched: number; stillQueued: number; transport: { state: string; requires: string[] } }
    expect(body.transport.state).toBe('unconfigured')
    expect(body.transport.requires).toContain('MESSAGING_PROVIDER_URL')
    expect(body.dispatched).toBe(0)
    expect(body.stillQueued).toBe(body.enqueued)
    const rows = await asPlatform((tx) => tx.select().from(customerMessages).where(eq(customerMessages.ruleId, smsRule)))
    expect(rows.every((m) => m.status === 'queued' && m.dispatchedAt === null)).toBe(true)
    /* and an SMS message is not shown as an in-app notification */
    const mine = (await call('GET', '/portal/customer/notifications', await asAhmed())).json() as { items: { body: string }[] }
    expect(mine.items.some((i) => i.body === 'Service due — call us to book.')).toBe(false)
  })

  it('through the mock transport, queued messages are dispatched and flagged as mock', async () => {
    const run = await call('POST', `/crm/automation/rules/${smsRule}/run`, await harness.token('manager'), undefined, mockApp)
    expect(run.statusCode, run.body).toBe(200)
    expect(run.json()).toMatchObject({ transport: { state: 'dispatched', mock: true }, stillQueued: 0 })
    const rows = await asPlatform((tx) => tx.select().from(customerMessages).where(eq(customerMessages.ruleId, smsRule)))
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((m) => m.status === 'dispatched' && m.transportMock === true)).toBe(true)
  })

  it('enforces the rule lifecycle and the grants', async () => {
    const manager = await harness.token('manager')
    expect((await call('POST', `/crm/automation/rules/${inAppRule}/transition`, manager, { to: 'draft' })).statusCode).toBe(422)
    expect((await call('POST', `/crm/automation/rules/${inAppRule}/transition`, manager, { to: 'archived' })).statusCode).toBe(200)
    expect((await call('POST', `/crm/automation/rules/${inAppRule}/transition`, manager, { to: 'active' })).statusCode).toBe(422)
    expect((await call('GET', '/crm/automation/rules', await harness.token('technician'))).statusCode).toBe(403)
    expect((await call('POST', `/crm/automation/rules/${smsRule}/run`, await harness.token('frontdesk'))).statusCode).toBe(403)
    expect((await call('POST', `/crm/automation/rules/${smsRule}/run`, await neighbour())).statusCode).toBe(404)
    const list = (await call('GET', '/crm/automation/messages', await neighbour())).json() as { rows: unknown[] }
    expect(list.rows).toHaveLength(0)
  })
})

/* ================================================================== chat */

describe('staff chat threads over the customer portal messages', () => {
  it('lists one thread per customer, flagging the ones waiting on a reply', async () => {
    const sent = await call('POST', '/portal/customer/messages', await asAhmed(), { body: 'Is my car ready?' })
    expect(sent.statusCode, sent.body).toBe(201)
    const threads = await call('GET', '/crm/portal-messages/threads', await harness.token('advisor'))
    expect(threads.statusCode, threads.body).toBe(200)
    const body = threads.json() as { rows: { customerId: string; awaitingReply: boolean; lastBody: string }[]; awaitingReply: number }
    const mine = body.rows.find((r) => r.customerId === ahmed.customerId)
    expect(mine).toMatchObject({ awaitingReply: true, lastBody: 'Is my car ready?' })

    const reply = await call('POST', '/crm/portal-messages', await harness.token('advisor'), { customerId: ahmed.customerId, body: 'Yes — ready at 5pm.' })
    expect(reply.statusCode, reply.body).toBe(201)
    const after = (await call('GET', '/crm/portal-messages/threads', await harness.token('advisor'))).json() as { rows: { customerId: string; awaitingReply: boolean }[] }
    expect(after.rows.find((r) => r.customerId === ahmed.customerId)?.awaitingReply).toBe(false)

    /* the reply is in Ahmed's notifications, not Fatima's */
    const his = (await call('GET', '/portal/customer/notifications', await asAhmed())).json() as { items: { kind: string; body: string }[] }
    expect(his.items.some((i) => i.kind === 'service_desk_reply' && i.body === 'Yes — ready at 5pm.')).toBe(true)
    const hers = (await call('GET', '/portal/customer/notifications', await asFatima())).json() as { items: { body: string }[] }
    expect(hers.items.some((i) => i.body === 'Yes — ready at 5pm.')).toBe(false)
  })

  it('refuses roles without crm and other tenants see no threads', async () => {
    expect((await call('GET', '/crm/portal-messages/threads', await harness.token('technician'))).statusCode).toBe(403)
    const foreign = (await call('GET', '/crm/portal-messages/threads', await neighbour())).json() as { rows: unknown[] }
    expect(foreign.rows).toHaveLength(0)
  })
})

/* ============================================================ call centre */

describe('call logs — recorded by the agent, never captured', () => {
  it('logs a call with a follow-up task in one transaction', async () => {
    const agent = await harness.token('callcenter', { name: 'Call Centre Agent' })
    const res = await call('POST', '/callcenter/calls', agent, {
      customerId: ahmed.customerId,
      direction: 'inbound',
      outcome: 'follow_up',
      subject: 'Asked about brake pads',
      durationSeconds: 185,
      followUpDate: '2031-01-05',
    })
    expect(res.statusCode, res.body).toBe(201)
    const row = res.json() as { code: string; callerName: string; phone: string | null; followUpTaskId: string | null; followUpDue: string | null; agentName: string }
    expect(row.code).toMatch(/^CALL-/)
    expect(row.callerName).toBe('Ahmed Al-Rashid')
    expect(row.followUpTaskId).toBeTruthy()
    expect(row.followUpDue).toBe('2031-01-05')
    expect(row.agentName).toBe('Call Centre Agent')
  })

  it('logs an outbound call to a non-customer with no duration', async () => {
    const res = await call('POST', '/callcenter/calls', await harness.token('callcenter'), {
      callerName: 'Unknown caller',
      phone: '+966 50 999 0000',
      direction: 'outbound',
      outcome: 'no_answer',
      subject: 'Returned missed call',
    })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({ customerId: null, durationSeconds: null })
  })

  it('summarises on the server, averaging only the durations that were recorded', async () => {
    const res = await call('GET', '/callcenter/calls/summary', await harness.token('manager'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ total: 2, inbound: 1, outbound: 1, timedCalls: 1, averageDurationSeconds: 185, followUpsOpen: 1, telephonyIntegrated: false })
    const filtered = (await call('GET', '/callcenter/calls?direction=outbound', await harness.token('manager'))).json() as { rows: { outcome: string }[] }
    expect(filtered.rows).toHaveLength(1)
    expect(filtered.rows[0]!.outcome).toBe('no_answer')
  })

  it('refuses a caller with no name, roles without the grant, and foreign references', async () => {
    const agent = await harness.token('callcenter')
    expect((await call('POST', '/callcenter/calls', agent, { direction: 'inbound', outcome: 'resolved', subject: 'x' })).statusCode).toBe(400)
    /* owner and manager hold callcenter `vx`: they read the log, agents write it */
    expect((await call('POST', '/callcenter/calls', await harness.token('owner'), { callerName: 'A', direction: 'inbound', outcome: 'resolved', subject: 'x' })).statusCode).toBe(403)
    expect((await call('GET', '/callcenter/calls', await harness.token('technician'))).statusCode).toBe(403)
    const foreign = await call('POST', '/callcenter/calls', await neighbour('callcenter'), { customerId: ahmed.customerId, direction: 'inbound', outcome: 'resolved', subject: 'x' })
    expect(foreign.statusCode).toBe(404)
    const foreignList = (await call('GET', '/callcenter/calls', await neighbour('callcenter'))).json() as { rows: unknown[] }
    expect(foreignList.rows).toHaveLength(0)
  })
})

/* ============================================================ marketplace */

describe('customer marketplace — only what the workshop published', () => {
  let packageId = ''

  it('shows nothing until a package is published, then only that package', async () => {
    const advisor = await harness.token('advisor')
    const created = await call('POST', '/canned-jobs', advisor, {
      name: 'Oil change package',
      category: 'maintenance',
      lines: [{ description: 'Engine oil', kind: 'part', qty: 1, unitPriceHalalas: 12_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    packageId = (created.json() as { _id: string })._id
    const hidden = await call('POST', '/canned-jobs', advisor, {
      name: 'Internal package',
      lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 5_000 }],
    })
    expect(hidden.statusCode).toBe(201)

    const before = (await call('GET', '/portal/customer/marketplace', await asAhmed())).json() as { offerings: unknown[] }
    expect(before.offerings).toHaveLength(0)

    const published = await call('PATCH', `/canned-jobs/${packageId}`, advisor, { customerVisible: true })
    expect(published.statusCode, published.body).toBe(200)
    expect(published.json()).toMatchObject({ customerVisible: true })

    const after = (await call('GET', '/portal/customer/marketplace', await asAhmed())).json() as { offerings: { id: string; name: string; priceHalalas: number }[]; checkout: boolean }
    expect(after.offerings).toEqual([expect.objectContaining({ id: packageId, name: 'Oil change package', priceHalalas: 12_000 })])
    expect(after.checkout).toBe(false)
  })

  it('RLS, not the route, is what hides the unpublished package', async () => {
    const seen = await withTenant(harness.handle.db, selfPrincipal(ahmed.customerId, ahmed.userId), (tx) =>
      tx.select({ id: cannedJobs.id }).from(cannedJobs),
    )
    expect(seen.map((r) => r.id)).toEqual([packageId])
    /* retiring it withdraws it */
    await call('PATCH', `/canned-jobs/${packageId}`, await harness.token('advisor'), { active: false })
    const gone = await withTenant(harness.handle.db, selfPrincipal(ahmed.customerId, ahmed.userId), (tx) =>
      tx.select({ id: cannedJobs.id }).from(cannedJobs),
    )
    expect(gone).toHaveLength(0)
    /* and a customer still cannot write a package */
    await expect(
      withTenant(harness.handle.db, selfPrincipal(ahmed.customerId, ahmed.userId), (tx) =>
        tx.update(cannedJobs).set({ priceHalalas: 1 }).where(eq(cannedJobs.id, packageId)),
      ).then(async () => {
        const [row] = await asPlatform((tx) => tx.select({ price: cannedJobs.priceHalalas }).from(cannedJobs).where(eq(cannedJobs.id, packageId)))
        if (row?.price === 1) throw new Error('customer rewrote a price')
      }),
    ).resolves.toBeUndefined()
  })
})
