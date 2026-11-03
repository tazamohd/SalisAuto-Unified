/** Money and quantity invariants, asserted at the database rather than the API.
 *
 *  Every rule here is already validated by a Zod contract before a request
 *  reaches a handler. That is not the same claim as "the column cannot hold a
 *  bad value": a seed script, a migration, a repair query typed at 2am, or a
 *  future route that forgets the contract all write to the same table. These
 *  tests bypass the API deliberately — raw SQL under the platform-scoped auth
 *  plane — so what they prove is that the *storage* refuses, not the handler.
 *
 *  Each case names the constraint it exercises, because a failure here should
 *  say which invariant moved rather than only that an insert did not throw.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle

beforeAll(async () => {
  const env = await resetDatabase()
  handle = createDb(env.DATABASE_URL)
}, 120_000)

afterAll(async () => {
  if (handle) await handle.close()
})

/** A 26-character ULID-shaped id, unique per call. */
let n = 0
const id = () => `01TEST${String(++n).padStart(20, '0')}`

/** Runs one statement outside every handler, and reports the constraint that
 *  rejected it (PostgreSQL 23514) or `null` when the row was accepted. */
/** The SQLSTATE of a driver error, wherever the driver put it.
 *
 *  drizzle-orm 0.45 wraps every query failure in a `DrizzleQueryError` and
 *  hangs the `PostgresError` — the object that actually carries `code` and
 *  `constraint_name` — off `.cause`. Reading `.code` from the top-level error
 *  yields `undefined`, so a suite that switches on it stops recognising the
 *  rejection it is asserting. That is why this walks the cause chain instead of
 *  reading one property. */
function pgError(error: unknown): { code?: string; constraint_name?: string; message?: string } {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate
    current = candidate.cause
  }
  return (error ?? {}) as { code?: string; constraint_name?: string; message?: string }
}

/** A fixture write that is expected to succeed, on the same plane as the
 *  statements under test. Used for the parents the tenant-scoped reference
 *  keys of 0137 / 0141 require. */
async function insert(statement: ReturnType<typeof sql>): Promise<void> {
  await withAuthPlane(handle.db, async (tx) => {
    await tx.execute(statement)
  })
}

async function rejectedBy(statement: ReturnType<typeof sql>): Promise<string | null> {
  try {
    await withAuthPlane(handle.db, async (tx) => {
      await tx.execute(statement)
    })
    return null
  } catch (error) {
    const e = pgError(error)
    if (e.code !== '23514') throw error
    return e.constraint_name ?? e.message ?? 'unknown'
  }
}

const org = () => sql.raw(`'${SEED.orgId}'`)

describe('money invariants live in the database, not only the contract', () => {
  it('rejects a negative part price', async () => {
    expect(
      await rejectedBy(sql`
        insert into parts (id, org_id, name, sku, price_halalas)
        values (${id()}, ${org()}, 'bad price', ${'SKU-' + id()}, -1)`),
    ).toBe('parts_price_non_negative')
  })

  it('rejects a negative part cost', async () => {
    expect(
      await rejectedBy(sql`
        insert into parts (id, org_id, name, sku, price_halalas, cost_halalas)
        values (${id()}, ${org()}, 'bad cost', ${'SKU-' + id()}, 100, -1)`),
    ).toBe('parts_cost_non_negative')
  })

  /** The distinction the column exists to keep: unknown is not zero. A part may
   *  be entered before anyone knows what it cost, and the same constraint that
   *  rejects -1 must still admit NULL — otherwise the fix for a negative cost
   *  would quietly become "every unrecorded cost is now free". */
  it('still accepts an unrecorded cost, because NULL means unknown', async () => {
    expect(
      await rejectedBy(sql`
        insert into parts (id, org_id, name, sku, price_halalas, cost_halalas)
        values (${id()}, ${org()}, 'unknown cost', ${'SKU-' + id()}, 100, null)`),
    ).toBeNull()
  })

  it('rejects a payment of zero, which is not a payment', async () => {
    expect(
      await rejectedBy(sql`
        insert into payments (id, org_id, paid_on, method, amount_halalas)
        values (${id()}, ${org()}, current_date, 'cash', 0)`),
    ).toBe('payments_amount_positive')
  })

  it('rejects a negative estimate line price', async () => {
    expect(
      await rejectedBy(sql`
        insert into estimate_lines (id, org_id, estimate_id, description, kind, qty, unit_price_halalas)
        values (${id()}, ${org()}, ${id()}, 'bad line', 'part', 1, -1)`),
    ).toBe('estimate_lines_unit_price_non_negative')
  })
})

describe('quantity invariants live in the database, not only the contract', () => {
  it('rejects a zero-quantity estimate line', async () => {
    expect(
      await rejectedBy(sql`
        insert into estimate_lines (id, org_id, estimate_id, description, kind, qty, unit_price_halalas)
        values (${id()}, ${org()}, ${id()}, 'zero qty', 'part', 0, 100)`),
    ).toBe('estimate_lines_qty_positive')
  })

  it('rejects a zero-quantity invoice line', async () => {
    expect(
      await rejectedBy(sql`
        insert into invoice_lines (id, org_id, invoice_id, description, kind, qty, unit_price_halalas)
        values (${id()}, ${org()}, ${id()}, 'zero qty', 'part', 0, 100)`),
    ).toBe('invoice_lines_qty_positive')
  })

  /** `qty` carries magnitude and `type` carries direction — a signed `qty`
   *  would let a caller turn a receipt into a consumption. The database now
   *  holds that rule too. `delta` stays signed on purpose and is not asserted
   *  here, because summing it is how on-hand is reconstructed. */
  it('rejects a non-positive inventory movement quantity', async () => {
    expect(
      await rejectedBy(sql`
        insert into inventory_movements (id, org_id, part_id, type, qty, delta)
        values (${id()}, ${org()}, ${id()}, 'in', 0, 0)`),
    ).toBe('inventory_movements_qty_positive')
  })

  it('accepts a negative movement delta, which is how a consumption is recorded', async () => {
    /* A real part: `inventory_movements_part_fk` (0141) is a composite,
     * tenant-scoped reference, and this is one of the cases that expects the
     * insert to succeed, so the movement has to be about a part that exists.
     * The rejecting cases above can keep an invented id — a CHECK is evaluated
     * before the reference trigger, so they still report the constraint they
     * assert. */
    const part = id()
    await insert(sql`
      insert into parts (id, org_id, name, sku, price_halalas, on_hand)
      values (${part}, ${org()}, 'consumption fixture', ${'SKU-' + part}, 100, 10)`)
    expect(
      await rejectedBy(sql`
        insert into inventory_movements (id, org_id, part_id, type, qty, delta)
        values (${id()}, ${org()}, ${part}, 'out', 3, -3)`),
    ).toBeNull()
  })

  it('rejects negative stock on a part', async () => {
    expect(
      await rejectedBy(sql`
        insert into parts (id, org_id, name, sku, price_halalas, on_hand)
        values (${id()}, ${org()}, 'negative stock', ${'SKU-' + id()}, 100, -1)`),
    ).toBe('parts_on_hand_non_negative')
  })

  it('rejects a feedback rating outside 1-5', async () => {
    expect(
      await rejectedBy(sql`
        insert into customer_feedback (id, org_id, rating)
        values (${id()}, ${org()}, 6)`),
    ).toBe('customer_feedback_rating_range')
  })
})

describe('invariants that are deliberately absent', () => {
  /** A bank statement line is a debit or a credit; the sign is the data. A
   *  blanket `>= 0` over every `*_halalas` column would have broken this, which
   *  is why the sweep classified columns instead of pattern-matching names. */
  it('accepts a negative bank statement amount', async () => {
    expect(
      await rejectedBy(sql`
        insert into bank_statements (id, org_id, statement_date, description, amount_halalas, direction)
        values (${id()}, ${org()}, current_date, 'bank charge', -2500, 'debit')`),
    ).toBeNull()
  })

  /** An authorised over-receipt is a real event — a supplier ships a bonus
   *  carton and the ledger has to be able to say so. The `received <= ordered`
   *  rule is enforced in the receiving route, which can see the approval; a
   *  CHECK here cannot, and would reject the approved case. */
  it('accepts an over-receipt, because approval is not visible to a CHECK', async () => {
    /* A real order, for the same reason: `purchase_order_lines_po_fk` (0141)
     * refuses a line that belongs to no order, and this case asserts the
     * insert commits. */
    const order = id()
    await insert(sql`
      insert into purchase_orders (id, org_id, code, supplier_name)
      values (${order}, ${org()}, ${'PO-' + order.slice(-10)}, 'Over-receipt fixture')`)
    expect(
      await rejectedBy(sql`
        insert into purchase_order_lines
          (id, org_id, purchase_order_id, description, qty, received_qty, unit_price_halalas)
        values (${id()}, ${org()}, ${order}, 'bonus carton', 5, 8, 100)`),
    ).toBeNull()
  })
})

/** The plan catalogue (0088 built it, 0146 filled it).
 *
 *  These three columns exist to stop one specific class of wrong row: a price
 *  list that contradicts itself. 0088 had a single nullable price column, so
 *  "free", "quoted" and "nobody has said" were the same value; 0146 separates
 *  them with `is_quote_only` and `limit_basis` and then makes the storage hold
 *  the separation, rather than trusting whoever writes the next catalogue row.
 *  No contract validates these — nothing in the API writes `saas_plans` at all
 *  (the platform scope does, by hand or by migration), which is exactly why the
 *  CHECK is the only thing standing behind them. */
describe('plan-catalogue invariants live in the database, not only the migration', () => {
  const plan = (code: string) => sql.raw(`'${code}'`)

  it('refuses a quote-only plan that also carries a price', async () => {
    expect(
      await rejectedBy(
        sql`update saas_plans set monthly_price_halalas = 100 where code = ${plan('custom')}`,
      ),
    ).toBe('saas_plans_quote_only_unpriced')
  })

  it('refuses an annual price dearer than twelve monthly payments', async () => {
    expect(
      await rejectedBy(sql`
        update saas_plans
           set annual_price_halalas = monthly_price_halalas * 12 + 1
         where code = ${plan('essential')}`),
    ).toBe('saas_plans_annual_not_dearer')
  })

  it('refuses a ceiling that disagrees with the basis stated beside it', async () => {
    /* `included` is the basis that promises two integers, so dropping one of
     * them has to fail — otherwise a screen reading this row would have to
     * guess whether the absence meant unlimited. */
    expect(
      await rejectedBy(sql`update saas_plans set max_users = null where code = ${plan('essential')}`),
    ).toBe('saas_plans_limit_basis_agrees')
  })

  it('refuses a basis that is not one of the four', async () => {
    expect(
      await rejectedBy(sql`
        update saas_plans
           set limit_basis = 'gold', max_users = null, max_branches = null
         where code = ${plan('essential')}`),
    ).toBe('saas_plans_limit_basis_check')
  })

  it('refuses selling a platform-operator module at any price', async () => {
    /* `superadmin` and `impersonation` are the platform's own, and a plan that
     * carried either would be selling cross-tenant administration. */
    expect(
      await rejectedBy(sql`
        insert into saas_plan_modules (plan_id, module)
        select id, 'superadmin' from saas_plans where code = ${plan('custom')}`),
    ).toBe('saas_plan_modules_not_platform')
    expect(
      await rejectedBy(sql`
        insert into saas_plan_modules (plan_id, module)
        select id, 'impersonation' from saas_plans where code = ${plan('custom')}`),
    ).toBe('saas_plan_modules_not_platform')
  })

  it('accepts the unlimited and negotiated tiers as 0146 ships them', async () => {
    /* The two rows whose ceilings are null on purpose: the constraint must not
     * have made 0146's own catalogue unwritable. */
    expect(
      await rejectedBy(sql`
        update saas_plans set limit_basis = 'unlimited'
         where code = ${plan('enterprise')} and max_users is null`),
    ).toBeNull()
    expect(
      await rejectedBy(sql`
        update saas_plans set limit_basis = 'negotiated'
         where code = ${plan('custom')} and max_branches is null`),
    ).toBeNull()
  })
})
