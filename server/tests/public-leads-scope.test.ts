/** S2-4: the public lead intake runs under the narrowest scope that can still
 *  write. The synthetic principal in `routes/public.ts` was `scope: 'all'`,
 *  which passes every restrictive policy an org member passes — org-wide
 *  reach on an unauthenticated path that only ever needs two inserts. It is
 *  now `scope: 'external'`, and this file pins both halves: the intake still
 *  works (the inserts satisfy `p_tenant` and `r_branch` WITH CHECK), and the
 *  same principal can no longer see branch-scoped tenant rows that an
 *  `all`-scoped member of the same org sees.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isNotNull } from 'drizzle-orm'
import { customers, publicLeads } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, type Harness } from './harness'

let harness: Harness

/* Mirrors the route's synthetic principal (routes/public.ts), org included —
 * if the route's shape drifts from this, the read-fence assertions below are
 * auditing the wrong principal, so keep them aligned. */
function publicIntakeActor(orgId: string): Principal {
  return {
    userId: 'public',
    orgId,
    branchId: null,
    role: 'callcenter',
    scope: 'external',
    name: 'public intake',
  }
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('S2-4: public lead intake under the external scope', () => {
  it('still accepts a submission and lands it in the configured org', async () => {
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/public/leads',
      headers: { 'content-type': 'application/json' },
      payload: { name: 'Scope Narrowing Probe', email: 'probe@example.com', consent: true },
    })
    expect(response.statusCode, response.body).toBe(202)
    expect(response.json()).toEqual({ status: 'accepted' })

    const orgId = harness.env.PUBLIC_LEAD_ORG_ID
    const landed = await withTenant(
      harness.handle.db,
      { userId: 'probe-owner', orgId, branchId: null, role: 'owner', scope: 'all', name: 'probe' },
      (tx) => tx.select().from(publicLeads),
    )
    expect(landed.some((r) => r.name === 'Scope Narrowing Probe')).toBe(true)

    // `external` is also the supplier scope (drizzle/0069), denied by default
    // everywhere. drizzle/0073 lets this principal insert a lead and nothing
    // more: it cannot read back even the lead it wrote.
    const ownView = await withTenant(harness.handle.db, publicIntakeActor(orgId), (tx) =>
      tx.select().from(publicLeads),
    )
    expect(ownView).toEqual([])
  })

  it('cannot see branch-scoped tenant rows an org member sees', async () => {
    const orgId = harness.env.PUBLIC_LEAD_ORG_ID

    const memberView = await withTenant(
      harness.handle.db,
      { userId: 'probe-owner', orgId, branchId: null, role: 'owner', scope: 'all', name: 'probe' },
      (tx) => tx.select().from(customers).where(isNotNull(customers.branchId)),
    )
    // The fence only means something if the org actually has branch-scoped
    // rows for the public principal to be denied.
    expect(memberView.length).toBeGreaterThan(0)

    const publicView = await withTenant(
      harness.handle.db,
      publicIntakeActor(orgId),
      (tx) => tx.select().from(customers).where(isNotNull(customers.branchId)),
    )
    expect(
      publicView,
      'the public intake principal read branch-scoped customer rows — its scope has widened',
    ).toEqual([])
  })
})
