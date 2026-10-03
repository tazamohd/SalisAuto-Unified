/** S4-1: `publicPrincipal` — the contract for any future public
 *  (token-resolved, unauthenticated) flow that touches tenant rows.
 *
 *  The constraint this pins: a public approval link may verify its token on a
 *  non-tenant surface, but the moment it reads or writes a tenant estimate it
 *  must be inside `withTenant(publicPrincipal(orgId, branchId, customerId))`.
 *  These tests prove that principal is deny-by-default: it sees the one
 *  customer the token named and nothing else, blanket-denial tables stay
 *  closed, and it cannot write another customer's rows. No route uses the
 *  helper yet — the first one inherits these guarantees instead of invishing
 *  a wider principal.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, isNotNull, ne, sql } from 'drizzle-orm'
import { customers, estimates, parts } from '../src/db/schema'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { publicPrincipal, withTenant } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: DbHandle
const ids = { ahmed: '', fatima: '', fatimaEstimate: '' }

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  await withAuthPlane(admin.db, async (tx) => {
    const byName = async (name: string) => {
      const [row] = await tx.select({ id: customers.id }).from(customers).where(eq(customers.name, name)).limit(1)
      if (!row) throw new Error(`seed carries no customer "${name}"`)
      return row.id
    }
    ids.ahmed = await byName('Ahmed Al-Rashid')
    ids.fatima = await byName('Fatima Al-Zahrani')
    // Any estimate that is not Ahmed's will do — the assertion is only that
    // the token principal cannot touch an estimate it does not own.
    const [est] = await tx
      .select({ id: estimates.id })
      .from(estimates)
      .where(ne(estimates.customerId, ids.ahmed))
      .limit(1)
    if (!est) throw new Error('seed carries no estimate owned by another customer')
    ids.fatimaEstimate = est.id
  })
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

const asPublic = <T>(fn: Parameters<typeof withTenant<T>>[2]) =>
  withTenant(harness.handle.db, publicPrincipal(SEED.orgId, SEED.mainBranchId, ids.ahmed), fn)

describe('publicPrincipal is deny-by-default (S4-1)', () => {
  it('sees exactly the token’s customer, never the neighbour', async () => {
    const rows = await asPublic((tx) => tx.select({ id: customers.id }).from(customers))
    expect(rows.map((r) => r.id)).toEqual([ids.ahmed])
  })

  it('reads only the token customer’s estimates', async () => {
    const rows = await asPublic((tx) =>
      tx.select({ customerId: estimates.customerId }).from(estimates).where(isNotNull(estimates.customerId)),
    )
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((r) => r.customerId === ids.ahmed)).toBe(true)
  })

  it('gets nothing from a blanket-denial table', async () => {
    // `parts` has no self predicate — its r_self is the deny form, which is
    // exactly what keeps a token principal out of the workshop's inventory.
    const rows = await asPublic((tx) => tx.select({ id: parts.id }).from(parts).limit(5))
    expect(rows).toEqual([])
  })

  it('cannot touch another customer’s estimate — the row is invisible, not forbidden', async () => {
    const updated = await asPublic((tx) =>
      tx
        .update(estimates)
        .set({ updatedBy: 'public' })
        .where(eq(estimates.id, ids.fatimaEstimate))
        .returning({ id: estimates.id }),
    )
    // RLS hides the row entirely: zero rows updated, no error — the same
    // "404, never 403" shape the HTTP layer presents.
    expect(updated).toEqual([])
  })

  it('fails closed when the customer id is empty', async () => {
    const rows = await withTenant(
      harness.handle.db,
      { ...publicPrincipal(SEED.orgId, SEED.mainBranchId, ids.ahmed), customerId: '' },
      (tx) => tx.select({ id: customers.id }).from(customers),
    )
    // nullif('', '') makes app_customer() NULL; `id = NULL` is NULL; nothing
    // comes back. An unset token binding reads as nobody, not as everybody.
    expect(rows).toEqual([])
  })

  it('the scope GUC the principal sets is self, nothing wider', async () => {
    const [row] = await asPublic(async (tx) => {
      const result = await tx.execute(sql`select current_setting('app.scope', true) as scope`)
      return result as unknown as { scope: string }[]
    })
    expect(row.scope).toBe('self')
  })
})
