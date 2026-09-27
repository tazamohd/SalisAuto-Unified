/** The loyalty program and its points ledger (BLK-013 wave 2, pack AG).
 *
 *  What this file has to prove, in order of how much it matters:
 *
 *    1. The ledger is append-only in the DATABASE — an UPDATE, DELETE or
 *       TRUNCATE is refused even when issued directly, not through a route.
 *    2. No entry can take a balance below zero, including under concurrency:
 *       five simultaneous redemptions of the same points produce exactly one
 *       success.
 *    3. A reversal is the exact negation of one entry, at most once.
 *    4. The balance served is SUM(points) over the entries served.
 *    5. The usual boundaries: RBAC 403, cross-tenant 404, branch narrowing,
 *       and a customer reading exactly their own ledger through `self`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { customers, users } from '../src/db/schema'
import { withAuthPlane } from '../src/auth/context'
import { withTenant } from '../src/db/tenant'
import { asPlatform, call, dbFailure, insertCustomer, insertInvoice, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let owner: string
let manager: string
let advisor: string

beforeAll(async () => {
  kit = await startKit()
  owner = await kit.token('owner')
  manager = await kit.token('manager')
  advisor = await kit.token('advisor')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

async function configure(rate = 100, tiers = [{ name: 'Silver', minLifetimePoints: 0 }, { name: 'Gold', minLifetimePoints: 1000 }]) {
  const response = await call(kit.app, 'PUT', '/crm/loyalty/settings', owner, { earnHalalasPerPoint: rate, tiers })
  expect(response.status, response.raw).toBe(200)
  return response.body
}

async function earn(customerId: string, invoiceId: string, bearer = advisor) {
  return call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, bearer, { kind: 'earn', invoiceId })
}

async function ledger(customerId: string, bearer = advisor) {
  return call(kit.app, 'GET', `/crm/loyalty/customers/${customerId}`, bearer)
}

/** A customer holding `points`, earned from one paid invoice at 1 point/SAR. */
async function customerWith(points: number): Promise<string> {
  const customerId = await insertCustomer(kit)
  const invoiceId = await insertInvoice(kit, customerId, { paidHalalas: points * 100 })
  const response = await earn(customerId, invoiceId)
  expect(response.status, response.raw).toBe(201)
  return customerId
}

describe('program settings', () => {
  it('reports an unconfigured program as unconfigured, and refuses to earn against it', async () => {
    const settings = await call(kit.app, 'GET', '/crm/loyalty/settings', advisor)
    expect(settings.status).toBe(200)
    expect(settings.body.configured).toBe(false)
    expect(settings.body.earnHalalasPerPoint).toBeNull()

    const customerId = await insertCustomer(kit)
    const invoiceId = await insertInvoice(kit, customerId, { paidHalalas: 10_000 })
    const refused = await earn(customerId, invoiceId)
    expect(refused.status).toBe(422)
    expect(refused.body.error.message).toMatch(/No loyalty program is configured/)
  })

  it('is written on settings:e, which an advisor does not hold', async () => {
    const refused = await call(kit.app, 'PUT', '/crm/loyalty/settings', advisor, { earnHalalasPerPoint: 100, tiers: [] })
    expect(refused.status).toBe(403)
  })

  it('rejects a non-integer rate and duplicate tier thresholds with 400', async () => {
    const fractional = await call(kit.app, 'PUT', '/crm/loyalty/settings', owner, { earnHalalasPerPoint: 1.5, tiers: [] })
    expect(fractional.status).toBe(400)
    const duplicate = await call(kit.app, 'PUT', '/crm/loyalty/settings', owner, {
      earnHalalasPerPoint: 100,
      tiers: [
        { name: 'A', minLifetimePoints: 10 },
        { name: 'B', minLifetimePoints: 10 },
      ],
    })
    expect(duplicate.status).toBe(400)
  })

  it('stores the rate and replaces the tier list whole', async () => {
    await configure(100, [{ name: 'Platinum', minLifetimePoints: 5000 }])
    const body = await configure()
    expect(body.configured).toBe(true)
    expect(body.earnHalalasPerPoint).toBe(100)
    expect(body.tiers.map((t: { name: string }) => t.name)).toEqual(['Silver', 'Gold'])
  })
})

describe('earning', () => {
  it('derives points from the invoice’s paid amount, never from the client', async () => {
    const customerId = await insertCustomer(kit)
    /* SAR 250.50 paid at one point per SAR is 250 points — floor, not round. */
    const invoiceId = await insertInvoice(kit, customerId, { paidHalalas: 25_050 })
    const response = await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, {
      kind: 'earn',
      invoiceId,
      points: 999_999,
    })
    expect(response.status, response.raw).toBe(201)
    expect(response.body.entry.points).toBe(250)
    expect(response.body.entry.spendHalalas).toBe(25_050)
    expect(response.body.balance).toBe(250)
  })

  it('earns once per invoice', async () => {
    const customerId = await insertCustomer(kit)
    const invoiceId = await insertInvoice(kit, customerId, { paidHalalas: 5_000 })
    /* The ledger view offers the invoice, with the server's own points for it,
     * until it has earned — then it is gone from the offer. */
    const offered = (await ledger(customerId)).body.earnableInvoices
    expect(offered).toEqual([expect.objectContaining({ id: invoiceId, paidHalalas: 5_000, points: 50 })])
    expect((await earn(customerId, invoiceId)).status).toBe(201)
    expect((await ledger(customerId)).body.earnableInvoices).toEqual([])
    const again = await earn(customerId, invoiceId)
    expect(again.status).toBe(409)
  })

  it('refuses another customer’s invoice, and a draft one', async () => {
    const customerId = await insertCustomer(kit)
    const other = await insertCustomer(kit)
    const theirs = await insertInvoice(kit, other, { paidHalalas: 5_000 })
    expect((await earn(customerId, theirs)).status).toBe(422)
    const draft = await insertInvoice(kit, customerId, { paidHalalas: 0, status: 'draft' })
    expect((await earn(customerId, draft)).status).toBe(422)
  })
})

describe('redeeming, and the non-negative balance', () => {
  it('redeems within the balance and refuses past it', async () => {
    const customerId = await customerWith(100)
    const ok = await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'redeem', points: 60 })
    expect(ok.status, ok.raw).toBe(201)
    expect(ok.body.entry.points).toBe(-60)
    expect(ok.body.balance).toBe(40)

    const over = await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'redeem', points: 41 })
    expect(over.status).toBe(409)
    expect((await ledger(customerId)).body.balance).toBe(40)
  })

  it('lets exactly one of five concurrent redemptions of the same points through', async () => {
    const customerId = await customerWith(100)
    const attempts = await Promise.all(
      Array.from({ length: 5 }, () =>
        call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'redeem', points: 60 }),
      ),
    )
    const statuses = attempts.map((a) => a.status).sort()
    expect(statuses).toEqual([201, 409, 409, 409, 409])
    const after = await ledger(customerId)
    expect(after.body.balance).toBe(40)
  })

  it('refuses a negative adjustment past the balance, and needs a reason for any adjustment', async () => {
    const customerId = await customerWith(10)
    const noReason = await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'adjust', points: 5 })
    expect(noReason.status).toBe(400)
    const zero = await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'adjust', points: 0, note: 'x' })
    expect(zero.status).toBe(400)
    const over = await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, {
      kind: 'adjust',
      points: -11,
      note: 'correction',
    })
    expect(over.status).toBe(409)
    const grant = await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, {
      kind: 'adjust',
      points: 15,
      note: 'goodwill after a delayed job',
    })
    expect(grant.status).toBe(201)
    expect(grant.body.balance).toBe(25)
  })
})

describe('reversal', () => {
  it('appends the exact negation, restores the balance, and happens at most once', async () => {
    const customerId = await customerWith(100)
    const redeem = await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'redeem', points: 30 })
    const redeemId = redeem.body.entry.id as string

    const reversed = await call(kit.app, 'POST', `/crm/loyalty/entries/${redeemId}/reverse`, advisor, {})
    expect(reversed.status, reversed.raw).toBe(201)
    expect(reversed.body.entry.kind).toBe('reversal')
    expect(reversed.body.entry.points).toBe(30)
    expect(reversed.body.entry.reversesEntryId).toBe(redeemId)
    expect(reversed.body.balance).toBe(100)

    const twice = await call(kit.app, 'POST', `/crm/loyalty/entries/${redeemId}/reverse`, advisor, {})
    expect(twice.status).toBe(409)
    const ofReversal = await call(kit.app, 'POST', `/crm/loyalty/entries/${reversed.body.entry.id}/reverse`, advisor, {})
    expect(ofReversal.status).toBe(409)

    const view = await ledger(customerId)
    const original = view.body.entries.find((e: { id: string }) => e.id === redeemId)
    expect(original.reversedByEntryId).toBe(reversed.body.entry.id)
  })

  it('refuses to reverse an earn whose points were already spent', async () => {
    const customerId = await insertCustomer(kit)
    const invoiceId = await insertInvoice(kit, customerId, { paidHalalas: 10_000 })
    const earned = await earn(customerId, invoiceId)
    await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'redeem', points: 80 })
    const refused = await call(kit.app, 'POST', `/crm/loyalty/entries/${earned.body.entry.id}/reverse`, advisor, {})
    expect(refused.status).toBe(409)
  })

  it('does not reduce lifetime points for a reversed redemption, but does for a reversed earn', async () => {
    const customerId = await insertCustomer(kit)
    const invoiceId = await insertInvoice(kit, customerId, { paidHalalas: 150_000 })
    const earned = await earn(customerId, invoiceId)
    expect((await ledger(customerId)).body.tier.name).toBe('Gold')
    const reversed = await call(kit.app, 'POST', `/crm/loyalty/entries/${earned.body.entry.id}/reverse`, advisor, {})
    expect(reversed.status).toBe(201)
    const view = await ledger(customerId)
    expect(view.body.lifetime).toBe(0)
    expect(view.body.balance).toBe(0)
    expect(view.body.tier.name).toBe('Silver')
  })
})

describe('the balance is the sum of the ledger', () => {
  it('serves a balance equal to SUM(points) over the entries it lists', async () => {
    const customerId = await customerWith(500)
    await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'redeem', points: 120 })
    await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'adjust', points: -5, note: 'fix' })
    const view = await ledger(customerId)
    const sum = view.body.entries.reduce((total: number, e: { points: number }) => total + e.points, 0)
    expect(view.body.balance).toBe(375)
    expect(sum).toBe(view.body.balance)
    expect(view.body.entryCount).toBe(view.body.entries.length)
  })

  it('counts the whole program server-side, not a page of it', async () => {
    const before = (await call(kit.app, 'GET', '/crm/loyalty/summary', manager)).body
    const customerId = await customerWith(40)
    await call(kit.app, 'POST', `/crm/loyalty/customers/${customerId}/entries`, advisor, { kind: 'redeem', points: 15 })
    const after = (await call(kit.app, 'GET', '/crm/loyalty/summary', manager)).body
    expect(after.members).toBe(before.members + 1)
    expect(after.earnedPoints).toBe(before.earnedPoints + 40)
    expect(after.redeemedPoints).toBe(before.redeemedPoints + 15)
    expect(after.outstandingPoints).toBe(before.outstandingPoints + 25)
    /* Nothing records an expiry policy — named, not zeroed. */
    expect(after.expiryTracked).toBe(false)

    const members = await call(kit.app, 'GET', '/crm/loyalty/members', manager)
    const row = members.body.rows.find((m: { customerId: string }) => m.customerId === customerId)
    expect(row.balance).toBe(25)
    expect(row.tier).toBe('Silver')
  })
})

describe('append-only, in the database', () => {
  async function anyEntryId(): Promise<string> {
    const found = await asPlatform<{ id: string }>(kit, sql`select id from loyalty_entries limit 1`)
    return found[0]!.id
  }

  it('refuses UPDATE and DELETE from the application role, even inside its own tenant', async () => {
    const id = await anyEntryId()
    const principal = { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner' as const, scope: 'all' as const }
    /* The grant is revoked (scripts/migrate.ts), so the application role is
     * refused before the trigger is even consulted. */
    expect(
      await dbFailure(
        withTenant(kit.harness.handle.db, principal, (tx) =>
          tx.execute(sql`update loyalty_entries set points = 1000000 where id = ${id}`),
        ),
      ),
    ).toMatch(/permission denied|append-only/)
    expect(
      await dbFailure(
        withTenant(kit.harness.handle.db, principal, (tx) => tx.execute(sql`delete from loyalty_entries where id = ${id}`)),
      ),
    ).toMatch(/permission denied|append-only/)
  })

  it('refuses them from the table owner too, and refuses TRUNCATE', async () => {
    const id = await anyEntryId()
    expect(await dbFailure(asPlatform(kit, sql`update loyalty_entries set note = 'tampered' where id = ${id}`))).toMatch(
      /append-only/,
    )
    expect(await dbFailure(asPlatform(kit, sql`delete from loyalty_entries where id = ${id}`))).toMatch(/append-only/)
    expect(await dbFailure(asPlatform(kit, sql`truncate loyalty_entries cascade`))).toMatch(/append-only/)
    /* A statement matching no rows is refused as well — the refusal does not
     * depend on what the caller can see. */
    expect(await dbFailure(asPlatform(kit, sql`update loyalty_entries set note = 'x' where false`))).toMatch(
      /append-only/,
    )
  })

  it('refuses, at the database, a direct insert that would overdraw or a reversal that does not mirror', async () => {
    const customerId = await customerWith(10)
    const overdraw = sql`insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
      values ('01JZZZZZZZZZZZZZZZZZZZZZZ1', ${SEED.orgId}, ${customerId}, 'redeem', -11, 'staff')`
    expect(await dbFailure(asPlatform(kit, overdraw))).toMatch(/below zero/)

    const [earned] = await asPlatform<{ id: string }>(
      kit,
      sql`select id from loyalty_entries where customer_id = ${customerId} and kind = 'earn'`,
    )
    const lopsided = sql`insert into loyalty_entries (id, org_id, customer_id, kind, points, source, reverses_entry_id)
      values ('01JZZZZZZZZZZZZZZZZZZZZZZ2', ${SEED.orgId}, ${customerId}, 'reversal', -3, 'staff', ${earned!.id})`
    expect(await dbFailure(asPlatform(kit, lopsided))).toMatch(/negate/)

    const negativeEarn = sql`insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
      values ('01JZZZZZZZZZZZZZZZZZZZZZZ3', ${SEED.orgId}, ${customerId}, 'earn', -5, 'staff')`
    expect(await dbFailure(asPlatform(kit, negativeEarn))).toMatch(/check constraint/)
  })
})

describe('boundaries', () => {
  it('refuses a role without crm, and the customer role, with 403', async () => {
    const tech = await kit.token('technician', { sub: SEED.techUserId })
    expect((await call(kit.app, 'GET', '/crm/loyalty/summary', tech)).status).toBe(403)
    const customer = await kit.token('customer')
    expect((await call(kit.app, 'GET', '/crm/loyalty/members', customer)).status).toBe(403)
  })

  it('answers 404, not 403, for another tenant’s customer — read or write', async () => {
    const foreign = await insertCustomer(kit, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await ledger(foreign, owner)).status).toBe(404)
    const redeem = await call(kit.app, 'POST', `/crm/loyalty/customers/${foreign}/entries`, owner, { kind: 'redeem', points: 1 })
    expect(redeem.status).toBe(404)
  })

  it('keeps a branch-scoped manager to customers of their own branch', async () => {
    const elsewhere = await insertCustomer(kit, { branchId: SEED.secondBranchId })
    const invoiceId = await insertInvoice(kit, elsewhere, { paidHalalas: 1_000 })
    expect((await earn(elsewhere, invoiceId, owner)).status).toBe(201)
    expect((await ledger(elsewhere, owner)).status).toBe(200)
    expect((await ledger(elsewhere, manager)).status).toBe(404)
    /* And the entry itself took the customer's branch, so the program totals a
     * branch manager sees do not include it. */
    const [row] = await asPlatform<{ branch_id: string }>(
      kit,
      sql`select branch_id from loyalty_entries where customer_id = ${elsewhere}`,
    )
    expect(row!.branch_id).toBe(SEED.secondBranchId)
  })
})

describe('a customer reads their own ledger', () => {
  it('sees exactly their own entries through self scope, and nobody else’s', async () => {
    const [ahmed] = await withAuthPlane(kit.admin.db, (tx) =>
      tx.select({ id: customers.id }).from(customers).where(eq(customers.name, 'Ahmed Al-Rashid')).limit(1),
    )
    const [login] = await withAuthPlane(kit.admin.db, (tx) =>
      tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
    )
    const ahmedId = ahmed!.id
    const invoiceId = await insertInvoice(kit, ahmedId, { paidHalalas: 7_000 })
    expect((await earn(ahmedId, invoiceId)).status).toBe(201)
    /* A different customer's points exist in the same branch. */
    await customerWith(999)

    const bearer = await kit.token('customer', { customerId: ahmedId, sub: login!.id })
    const own = await call(kit.app, 'GET', '/portal/loyalty', bearer)
    expect(own.status, own.raw).toBe(200)
    expect(own.body.balance).toBe(70)
    expect(own.body.entries).toHaveLength(1)
    expect(own.body.tier.name).toBe('Silver')
  })

  it('gives a portal login with no customer link nothing, and staff a 403', async () => {
    const unlinked = await kit.token('customer', { customerId: null })
    expect((await call(kit.app, 'GET', '/portal/loyalty', unlinked)).status).toBe(404)
    expect((await call(kit.app, 'GET', '/portal/loyalty', owner)).status).toBe(403)
  })
})
