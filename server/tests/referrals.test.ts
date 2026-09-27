/** The referral program (BLK-013 wave 2, pack AG): codes, referrals, and a
 *  reward that is a real loyalty ledger entry rather than a number on the
 *  referral. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let owner: string
let advisor: string

beforeAll(async () => {
  kit = await startKit()
  owner = await kit.token('owner')
  advisor = await kit.token('advisor')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

async function issueCode(customerId: string): Promise<string> {
  const response = await call(kit.app, 'POST', '/crm/referrals/codes', advisor, { customerId })
  expect(response.status, response.raw).toBe(201)
  return response.body.code as string
}

describe('referral codes', () => {
  it('issues one code per customer from the unambiguous alphabet', async () => {
    const customerId = await insertCustomer(kit)
    const code = await issueCode(customerId)
    expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{8}$/)
    const again = await call(kit.app, 'POST', '/crm/referrals/codes', advisor, { customerId })
    expect(again.status).toBe(409)
  })

  it('answers 404 for another tenant’s customer and 400 for a malformed id', async () => {
    const foreign = await insertCustomer(kit, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await call(kit.app, 'POST', '/crm/referrals/codes', owner, { customerId: foreign })).status).toBe(404)
    expect((await call(kit.app, 'POST', '/crm/referrals/codes', owner, { customerId: 'nope' })).status).toBe(400)
  })
})

describe('referrals', () => {
  it('records a referral, rewards it into the referrer’s ledger, and refuses to pay twice', async () => {
    const referrer = await insertCustomer(kit)
    const referred = await insertCustomer(kit)
    const code = await issueCode(referrer)

    /* Codes are matched case- and dash-insensitively, as a customer would read one out. */
    const typed = `${code.slice(0, 4).toLowerCase()}-${code.slice(4)}`
    const made = await call(kit.app, 'POST', '/crm/referrals', advisor, { code: typed, referredCustomerId: referred })
    expect(made.status, made.raw).toBe(201)
    expect(made.body.status).toBe('pending')
    expect(made.body.referrerCustomerId).toBe(referrer)

    const rewarded = await call(kit.app, 'POST', `/crm/referrals/${made.body.id}/reward`, advisor, { points: 50 })
    expect(rewarded.status, rewarded.raw).toBe(200)
    expect(rewarded.body.referral.status).toBe('rewarded')
    expect(rewarded.body.referrerBalance).toBe(50)

    const ledger = await call(kit.app, 'GET', `/crm/loyalty/customers/${referrer}`, advisor)
    const entry = ledger.body.entries.find((e: { id: string }) => e.id === rewarded.body.rewardEntryId)
    expect(entry.kind).toBe('earn')
    expect(entry.source).toBe('referral')
    expect(entry.points).toBe(50)

    const twice = await call(kit.app, 'POST', `/crm/referrals/${made.body.id}/reward`, advisor, { points: 50 })
    expect(twice.status).toBe(409)
  })

  it('refuses a self-referral and a second live referral of the same customer', async () => {
    const referrer = await insertCustomer(kit)
    const code = await issueCode(referrer)
    const self = await call(kit.app, 'POST', '/crm/referrals', advisor, { code, referredCustomerId: referrer })
    expect(self.status).toBe(422)

    const referred = await insertCustomer(kit)
    expect((await call(kit.app, 'POST', '/crm/referrals', advisor, { code, referredCustomerId: referred })).status).toBe(201)
    const other = await issueCode(await insertCustomer(kit))
    const again = await call(kit.app, 'POST', '/crm/referrals', advisor, { code: other, referredCustomerId: referred })
    expect(again.status).toBe(409)
  })

  it('cancels a pending referral and then allows the customer to be referred again', async () => {
    const code = await issueCode(await insertCustomer(kit))
    const referred = await insertCustomer(kit)
    const made = await call(kit.app, 'POST', '/crm/referrals', advisor, { code, referredCustomerId: referred })
    const cancelled = await call(kit.app, 'POST', `/crm/referrals/${made.body.id}/cancel`, advisor)
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.status).toBe('cancelled')
    expect((await call(kit.app, 'POST', `/crm/referrals/${made.body.id}/reward`, advisor, { points: 5 })).status).toBe(409)
    expect((await call(kit.app, 'POST', '/crm/referrals', advisor, { code, referredCustomerId: referred })).status).toBe(201)
  })

  it('rejects a non-integer or zero reward with 400', async () => {
    const code = await issueCode(await insertCustomer(kit))
    const made = await call(kit.app, 'POST', '/crm/referrals', advisor, { code, referredCustomerId: await insertCustomer(kit) })
    expect((await call(kit.app, 'POST', `/crm/referrals/${made.body.id}/reward`, advisor, { points: 1.5 })).status).toBe(400)
    expect((await call(kit.app, 'POST', `/crm/referrals/${made.body.id}/reward`, advisor, { points: 0 })).status).toBe(400)
  })

  it('reports a reversed reward as reversed, and counts the program server-side', async () => {
    const before = (await call(kit.app, 'GET', '/crm/referrals', owner)).body.summary
    const referrer = await insertCustomer(kit)
    const code = await issueCode(referrer)
    const made = await call(kit.app, 'POST', '/crm/referrals', advisor, { code, referredCustomerId: await insertCustomer(kit) })
    const rewarded = await call(kit.app, 'POST', `/crm/referrals/${made.body.id}/reward`, advisor, { points: 20 })
    const reversal = await call(kit.app, 'POST', `/crm/loyalty/entries/${rewarded.body.rewardEntryId}/reverse`, advisor, {})
    expect(reversal.status).toBe(201)

    const after = await call(kit.app, 'GET', '/crm/referrals', owner)
    expect(after.body.summary.referrals).toBe(before.referrals + 1)
    expect(after.body.summary.rewarded).toBe(before.rewarded + 1)
    expect(after.body.summary.rewardPoints).toBe(before.rewardPoints + 20)
    expect(after.body.summary.rewardsReversed).toBe(before.rewardsReversed + 1)
    expect(after.body.summary.conversionTracked).toBe(false)
    const row = after.body.referrals.find((r: { id: string }) => r.id === made.body.id)
    expect(row.rewardReversed).toBe(true)
    expect(row.status).toBe('rewarded')
  })

  it('refuses a role without crm with 403 and hides another tenant’s referrals', async () => {
    const tech = await kit.token('technician', { sub: SEED.techUserId })
    expect((await call(kit.app, 'GET', '/crm/referrals', tech)).status).toBe(403)
    const foreignOwner = await kit.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = await call(kit.app, 'GET', '/crm/referrals', foreignOwner)
    expect(theirs.status).toBe(200)
    expect(theirs.body.summary.referrals).toBe(0)
    expect(theirs.body.codes).toHaveLength(0)
    /* And a referral id of ours is a 404 to them, not a 403. */
    const ours = (await call(kit.app, 'GET', '/crm/referrals', owner)).body.referrals[0]
    expect((await call(kit.app, 'POST', `/crm/referrals/${ours.id}/cancel`, foreignOwner)).status).toBe(404)
  })
})
