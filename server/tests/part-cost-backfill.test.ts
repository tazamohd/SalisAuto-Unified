/** The backfill that prices the parts of the catalogue (task 3.3.3).
 *
 *  A part's cost is what the workshop paid for it, so the only number this
 *  backfill will write is one the organization itself has on record: the unit
 *  price of a purchase-order line that was actually received. A part with no
 *  purchase history is reported and left alone — the NOT NULL migration that
 *  follows (3.3.4) refuses to run until a person has priced it, and a number
 *  the codebase invented would be a number nobody chose.
 *
 *  These tests pin that: the price comes from the organization's own orders,
 *  the dry run writes nothing, the write happens once, and no organization's
 *  parts are touched by another's run.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { applyTenantContext } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'
import { backfillPartCosts, exitCodeOf } from '../scripts/backfill-part-costs'

let harness: Harness
/** The admin connection: the tables belong to the role that migrated them,
 *  so only it may change a constraint. */
let admin: ReturnType<typeof postgres> | null = null
/** Whether the migrated schema already requires a cost on every part. */
let costRequired = false

beforeAll(async () => {
  harness = await startHarness()
  /* The backfill runs *before* the NOT NULL migration (3.3.4), so this test
   * needs the catalogue as it is then: a part's cost is optional. Where the
   * migrated schema already requires one, the rule is lifted here and put
   * back at the end, so whoever runs next sees the schema unchanged. */
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1 })
  const [column] = await admin`
    select is_nullable from information_schema.columns
     where table_schema = 'public' and table_name = 'parts' and column_name = 'cost_halalas'`
  costRequired = column?.is_nullable === 'NO'
  if (costRequired) await admin.unsafe('alter table parts alter column cost_halalas drop not null')
}, 120_000)

afterAll(async () => {
  /* The parts this file created without a cost go first: the constraint
   * cannot come back while a row still lacks one. */
  for (const orgId of [SEED.orgId, SEED.otherOrgId]) {
    await asOrg(orgId, async (tx) => {
      await tx.execute(sql`delete from inventory_movements where part_id in (select id from parts where sku like 'TEST-BF-%')`)
      await tx.execute(sql`delete from parts where sku like 'TEST-BF-%'`)
    })
  }
  if (costRequired) await admin?.unsafe('alter table parts alter column cost_halalas set not null')
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

/** Runs as one organization, so RLS sees the rows as that organization's own. */
async function asOrg(orgId: string, fn: (tx: Parameters<typeof applyTenantContext>[0]) => Promise<void>) {
  await harness.handle.db.transaction(async (tx) => {
    await applyTenantContext(tx, {
      userId: SEED.systemUserId,
      orgId,
      branchId: SEED.mainBranchId,
      role: 'owner',
      scope: 'all',
      name: 'part-cost-backfill-test',
    })
    await fn(tx)
  })
}

/** A part with no cost, the way the catalogue held it before the cost was
 *  required on every part. */
async function legacyPart(orgId: string, sku: string): Promise<string> {
  const id = ulid()
  await asOrg(orgId, async (tx) => {
    await tx.execute(sql`
      insert into parts (id, org_id, name, sku, price_halalas, cost_halalas, created_at, updated_at)
      values (${id}, ${orgId}, ${'Legacy ' + sku}, ${sku}, 10000, null, now(), now())
    `)
  })
  return id
}

/** A purchase order the organization received, with one line for the part. */
async function receivedPurchase(sku: string, unitPriceHalalas: number): Promise<void> {
  const orderId = ulid()
  const lineId = ulid()
  await asOrg(SEED.orgId, async (tx) => {
    await tx.execute(sql`
      insert into purchase_orders (id, org_id, code, supplier_name, status, subtotal_halalas, tax_halalas, total_halalas, received_at, created_at, updated_at)
      values (${orderId}, ${SEED.orgId}, ${'PO-BF-' + orderId.slice(-6)}, 'Test supplier', 'received', ${unitPriceHalalas}, 0, ${unitPriceHalalas}, now(), now(), now())
    `)
    await tx.execute(sql`
      insert into purchase_order_lines (id, org_id, purchase_order_id, part_sku, description, qty, received_qty, unit_price_halalas, sort, created_at, updated_at)
      values (${lineId}, ${SEED.orgId}, ${orderId}, ${sku}, ${'Line for ' + sku}, 3, 3, ${unitPriceHalalas}, 0, now(), now())
    `)
  })
}

/** An order with one line for the part, received at the given times. A receipt
 *  books a stock movement; `received_at` is set only once the order is whole. */
async function purchaseReceivedOn(
  sku: string,
  partId: string,
  order: { unitPriceHalalas: number; receiptDaysAgo: number; complete: boolean },
): Promise<void> {
  const orderId = ulid()
  const code = 'PO-BF-' + orderId.slice(-6)
  const at = sql`now() - make_interval(days => ${order.receiptDaysAgo})`
  await asOrg(SEED.orgId, async (tx) => {
    await tx.execute(sql`
      insert into purchase_orders (id, org_id, code, supplier_name, status, subtotal_halalas, tax_halalas, total_halalas, received_at, created_at, updated_at)
      values (${orderId}, ${SEED.orgId}, ${code}, 'Test supplier', ${order.complete ? 'received' : 'receiving'}, ${order.unitPriceHalalas}, 0, ${order.unitPriceHalalas}, ${order.complete ? at : sql`null`}, now() - interval '90 days', now() - interval '90 days')
    `)
    await tx.execute(sql`
      insert into purchase_order_lines (id, org_id, purchase_order_id, part_sku, description, qty, received_qty, unit_price_halalas, sort, created_at, updated_at)
      values (${ulid()}, ${SEED.orgId}, ${orderId}, ${sku}, ${'Line for ' + sku}, 3, ${order.complete ? 3 : 1}, ${order.unitPriceHalalas}, 0, now() - interval '90 days', now() - interval '90 days')
    `)
    await tx.execute(sql`
      insert into inventory_movements (id, org_id, part_id, type, qty, delta, ref, created_at, updated_at)
      values (${ulid()}, ${SEED.orgId}, ${partId}, 'in', 1, 1, ${code}, ${at}, ${at})
    `)
  })
}

/** What the part's cost is now, as the ledger holds it. */
async function costOf(partId: string): Promise<number | null> {
  const [row] = await harness.handle.db.transaction(async (tx) => {
    await applyTenantContext(tx, {
      userId: SEED.systemUserId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'owner',
      scope: 'all',
      name: 'part-cost-backfill-test',
    })
    return (await tx.execute(sql`select cost_halalas from parts where id = ${partId} and org_id = ${SEED.orgId}`)) as unknown as { cost_halalas: string | null }[]
  })
  return row?.cost_halalas === null || row?.cost_halalas === undefined ? null : Number(row.cost_halalas)
}

describe('the part-cost backfill (3.3.3)', () => {
  it('prices a part from the organization\'s own purchase history, and writes nothing on a dry run', async () => {
    const priced = await legacyPart(SEED.orgId, 'TEST-BF-PRICED')
    await receivedPurchase('TEST-BF-PRICED', 7_500)

    const dry = await backfillPartCosts(harness.handle.db, { orgId: SEED.orgId })
    const entry = dry.lines[0]?.plan.find((row) => row.sku === 'TEST-BF-PRICED')
    expect(entry?.costHalalas).toBe(7_500)
    expect(entry?.source).toContain('purchase order')
    /* A dry run changes nothing. */
    expect(dry.written).toBe(0)
    expect(await costOf(priced)).toBeNull()
  })

  it('writes the price when it is told to, and only that price', async () => {
    const priced = await legacyPart(SEED.orgId, 'TEST-BF-WRITTEN')
    await receivedPurchase('TEST-BF-WRITTEN', 4_250)

    const run = await backfillPartCosts(harness.handle.db, { orgId: SEED.orgId, write: true })
    const entry = run.lines[0]?.plan.find((row) => row.sku === 'TEST-BF-WRITTEN')
    expect(entry?.costHalalas).toBe(4_250)
    expect(await costOf(priced)).toBe(4_250)
  })

  it('reports a part it cannot price and leaves it without one', async () => {
    const unpriced = await legacyPart(SEED.orgId, 'TEST-BF-NO-HISTORY')

    const run = await backfillPartCosts(harness.handle.db, { orgId: SEED.orgId, write: true })
    const entry = run.lines[0]?.plan.find((row) => row.sku === 'TEST-BF-NO-HISTORY')
    expect(entry?.costHalalas).toBeNull()
    expect(run.lines[0]?.unpriceable.some((row) => row.sku === 'TEST-BF-NO-HISTORY')).toBe(true)
    expect(await costOf(unpriced)).toBeNull()
  })

  it('takes the price received last, from an order that has only partly arrived', async () => {
    const part = await legacyPart(SEED.orgId, 'TEST-BF-PARTIAL')
    await purchaseReceivedOn('TEST-BF-PARTIAL', part, { unitPriceHalalas: 5_000, receiptDaysAgo: 30, complete: true })
    await purchaseReceivedOn('TEST-BF-PARTIAL', part, { unitPriceHalalas: 6_000, receiptDaysAgo: 2, complete: false })

    await backfillPartCosts(harness.handle.db, { orgId: SEED.orgId, write: true })
    expect(await costOf(part)).toBe(6_000)
  })

  it('does not let an older partial receipt outrank a newer whole one', async () => {
    const part = await legacyPart(SEED.orgId, 'TEST-BF-OLD-PARTIAL')
    await purchaseReceivedOn('TEST-BF-OLD-PARTIAL', part, { unitPriceHalalas: 6_000, receiptDaysAgo: 30, complete: false })
    await purchaseReceivedOn('TEST-BF-OLD-PARTIAL', part, { unitPriceHalalas: 5_000, receiptDaysAgo: 2, complete: true })

    await backfillPartCosts(harness.handle.db, { orgId: SEED.orgId, write: true })
    expect(await costOf(part)).toBe(5_000)
  })

  it('passes over a line priced at zero, which states no cost', async () => {
    const part = await legacyPart(SEED.orgId, 'TEST-BF-FREE')
    await receivedPurchase('TEST-BF-FREE', 0)

    const run = await backfillPartCosts(harness.handle.db, { orgId: SEED.orgId, write: true })
    expect(run.lines[0]?.unpriceable.some((row) => row.sku === 'TEST-BF-FREE')).toBe(true)
    expect(await costOf(part)).toBeNull()
  })

  it('covers a deleted organization, whose parts the migration covers too', async () => {
    await legacyPart(SEED.otherOrgId, 'TEST-BF-CLOSED')
    await admin!`update organizations set deleted_at = now() where id = ${SEED.otherOrgId}`
    try {
      const run = await backfillPartCosts(harness.handle.db, { orgId: SEED.otherOrgId })
      expect(run.lines[0]?.unpriceable.some((row) => row.sku === 'TEST-BF-CLOSED')).toBe(true)
    } finally {
      await admin!`update organizations set deleted_at = null where id = ${SEED.otherOrgId}`
    }
  })

  it('ends as a failure when an organization failed or a part is unpriced', () => {
    const clean = { lines: [], priced: 3, unpriceable: 0, written: 3, failed: 0 }
    expect(exitCodeOf(clean)).toBe(0)
    expect(exitCodeOf({ ...clean, unpriceable: 1 })).toBe(1)
    expect(exitCodeOf({ ...clean, failed: 1 })).toBe(1)
  })

  it('does not touch another organization\'s parts', async () => {
    const other = await legacyPart(SEED.otherOrgId, 'TEST-BF-OTHER')

    const run = await backfillPartCosts(harness.handle.db, { orgId: SEED.orgId, write: true })
    expect(run.lines.every((line) => line.orgId === SEED.orgId)).toBe(true)
    expect(run.lines.some((line) => line.plan.some((row) => row.sku === 'TEST-BF-OTHER'))).toBe(false)
    /* The neighbour's part still has no cost, and this organization cannot
     * even see it to price it. */
    const [row] = await harness.handle.db.transaction(async (tx) => {
      await applyTenantContext(tx, {
        userId: SEED.systemUserId,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        role: 'owner',
        scope: 'all',
        name: 'part-cost-backfill-test',
      })
      return (await tx.execute(sql`select cost_halalas from parts where id = ${other} and org_id = ${SEED.otherOrgId}`)) as unknown as { cost_halalas: string | null }[]
    })
    expect(row).toBeUndefined()
  })
})