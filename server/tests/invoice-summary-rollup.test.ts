/** DEF-012 — `/invoices/summary` from the trigger-maintained rollup (0129).
 *
 *  The rollup is only an optimisation if it is never wrong, so every test here
 *  checks it two independent ways:
 *
 *   - **against the live aggregate.** `summaryFromInvoices` with no dates is the
 *     old path — the grouped scan of `invoices` under the caller's RLS — so for
 *     the same principal the API's unranged (rollup) answer and the live answer
 *     must be identical, figure for figure, status row for status row. (A
 *     ranged request takes that path too, but it leaves out invoices with no
 *     issue date, drafts among them, so it cannot stand for everything.)
 *   - **against the table it summarises, as the owner.** `rollupMatchesTruth`
 *     recomputes every (org, branch, status) row from `invoices` with RLS out
 *     of the way and compares it with what the triggers left behind.
 *
 *  Writes go both through the real routes (a payment, a cancellation) and as
 *  direct SQL under a tenant context, because the triggers must hold for any
 *  write to `invoices`, not just the ones today's routes make.
 */
import { sql } from 'drizzle-orm'
import { decodeJwt } from 'jose'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { INVOICE_NON_SALE_STATUSES, scopeOf, type RoleId } from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import { withTenant, type Principal, type Tx } from '../src/db/tenant'
import { summaryFromInvoices } from '../src/modules/finance/finance-reports.repository'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let admin: DbHandle

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

interface Summary {
  range: unknown
  count: number
  invoicedHalalas: number
  subtotalHalalas: number
  vatHalalas: number
  discountHalalas: number
  paidHalalas: number
  creditedHalalas: number
  outstandingHalalas: number
  byStatus: { status: string; count: number; invoicedHalalas: number; outstandingHalalas: number }[]
}

async function summary(token: string, query = ''): Promise<Summary> {
  const res = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/invoices/summary${query}`,
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as Summary
}

/** The principal the server makes of a harness token. */
function principalOf(token: string): Principal {
  const claims = decodeJwt(token) as { sub: string; role: RoleId; org_id: string; branch_id: string | null; name: string }
  return {
    userId: claims.sub,
    orgId: claims.org_id,
    branchId: claims.branch_id,
    role: claims.role,
    scope: scopeOf(claims.role),
    name: claims.name,
  }
}

/** The summary's figures aggregated from `invoices` as `token` sees them. */
async function liveSummary(token: string, status?: string): Promise<Omit<Summary, 'range'>> {
  const rows = await withTenant(harness.handle.db, principalOf(token), (tx: Tx) =>
    summaryFromInvoices(tx, { from: null, to: null }, status ?? null, 'Asia/Riyadh'),
  )
  const billed = rows.filter((row) => status || !(INVOICE_NON_SALE_STATUSES as readonly string[]).includes(row.status))
  const total = (field: keyof (typeof rows)[number]) => billed.reduce((sum, row) => sum + Number(row[field]), 0)
  return {
    count: total('count'),
    invoicedHalalas: total('invoiced'),
    subtotalHalalas: total('subtotal'),
    vatHalalas: total('vat'),
    discountHalalas: total('discount'),
    paidHalalas: total('paid'),
    creditedHalalas: total('credited'),
    outstandingHalalas: total('outstanding'),
    byStatus: rows.map((row) => ({
      status: row.status,
      count: Number(row.count),
      invoicedHalalas: Number(row.invoiced),
      outstandingHalalas: Number(row.outstanding),
    })),
  }
}

/** The rollup answer and the live answer for one principal. */
async function bothPaths(token: string, status?: string) {
  const filter = status ? `filter[status]=${status}` : ''
  const rollup = await summary(token, filter ? `?${filter}` : '')
  return { rollup, live: await liveSummary(token, status) }
}

async function expectPathsAgree(token: string, status?: string): Promise<Omit<Summary, 'range'>> {
  const { rollup, live } = await bothPaths(token, status)
  /* Every figure the live side works out, against the API's own. */
  expect(Object.fromEntries(Object.keys(live).map((key) => [key, rollup[key as keyof Summary]]))).toEqual(live)
  const { range: _range, ...figures } = rollup
  return figures
}

/** Every rollup row with a non-zero count must equal the aggregate of the
 *  live invoices it stands for, and every (org, branch, status) with live
 *  invoices must have a row. Read as the table owner so no policy narrows
 *  either side. */
async function rollupMatchesTruth(): Promise<void> {
  const read = async (query: ReturnType<typeof sql>) =>
    (await admin.db.execute(query)) as unknown as Record<string, string | number | null>[]
  const truth = await read(sql`
    select org_id, branch_id, status, count(*)::text as n,
           sum(total_halalas)::text as total, sum(subtotal_halalas)::text as subtotal,
           sum(tax_halalas)::text as tax, sum(discount_halalas)::text as discount,
           sum(paid_halalas)::text as paid, sum(credited_halalas)::text as credited,
           sum(credit_applied_halalas)::text as credit_applied
      from invoices where deleted_at is null
     group by 1, 2, 3 order by 1, 2 nulls first, 3`)
  const rollup = await read(sql`
    select org_id, branch_id, status, invoice_count::text as n,
           total_halalas::text as total, subtotal_halalas::text as subtotal,
           tax_halalas::text as tax, discount_halalas::text as discount,
           paid_halalas::text as paid, credited_halalas::text as credited,
           credit_applied_halalas::text as credit_applied
      from invoice_summary_rollup where invoice_count <> 0
     order by 1, 2 nulls first, 3`)
  expect(rollup).toEqual(truth)
}

const owner = (orgId: string = SEED.orgId): Principal => ({
  userId: 'rollup-test',
  orgId,
  branchId: null,
  role: 'owner',
  scope: 'all',
  name: 'rollup test',
})

interface NewInvoice {
  orgId?: string
  branchId?: string | null
  status?: string
  totalHalalas?: number
  paidHalalas?: number
  customerId?: string | null
}

/** Inserts one invoice as the application role under `principal`'s RLS
 *  context — the same footing a route's write stands on. */
async function insertInvoice(principal: Principal, invoice: NewInvoice = {}): Promise<string> {
  const id = ulid()
  const total = invoice.totalHalalas ?? 11_500
  const subtotal = Math.round(total / 1.15)
  await withTenant(harness.handle.db, principal, (tx: Tx) =>
    tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status,
                            subtotal_halalas, tax_halalas, discount_halalas, total_halalas, paid_halalas)
      values (${id}, ${invoice.orgId ?? principal.orgId},
              ${invoice.branchId === undefined ? SEED.mainBranchId : invoice.branchId},
              ${`RLT-${id.slice(-12)}`}, ${invoice.customerId ?? null}, 'Rollup Test Customer', '2026-12-31',
              ${invoice.status ?? 'draft'}, ${subtotal}, ${total - subtotal}, 0, ${total}, ${invoice.paidHalalas ?? 0})
    `),
  )
  return id
}

async function asOwner(statement: ReturnType<typeof sql>, orgId: string = SEED.orgId): Promise<void> {
  await withTenant(harness.handle.db, owner(orgId), (tx: Tx) => tx.execute(statement))
}

/** The SQLSTATE a statement run as the application role fails with, or null
 *  when it succeeds. drizzle wraps the driver's error, so the code is looked
 *  for down the `cause` chain. */
async function sqlStateOf(statement: ReturnType<typeof sql>): Promise<string | null> {
  try {
    await asOwner(statement)
    return null
  } catch (error) {
    let current: unknown = error
    for (let depth = 0; current && depth < 5; depth += 1) {
      const candidate = current as { code?: string; cause?: unknown }
      if (typeof candidate.code === 'string') return candidate.code
      current = candidate.cause
    }
    return 'unknown'
  }
}

describe('invoice_summary_rollup after migration and seed', () => {
  it('equals the aggregate of the invoices it summarises', async () => {
    await rollupMatchesTruth()
  })

  it('answers every staff scope exactly as the live aggregate does', async () => {
    /* all (owner, accountant), branch (manager on each branch), platform
     * (superadmin, every org), and the neighbouring organization. */
    const tokens = [
      await harness.token('owner'),
      await harness.token('accountant'),
      await harness.token('manager'),
      await harness.token('manager', { branchId: SEED.secondBranchId }),
      await harness.token('superadmin'),
      await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }),
    ]
    for (const token of tokens) await expectPathsAgree(token)
    await expectPathsAgree(tokens[0] as string, 'paid')
    await expectPathsAgree(tokens[0] as string, 'no_such_status')
  })
})

describe('the rollup follows every kind of invoice write', () => {
  it('counts an inserted invoice, by its own branch and status', async () => {
    const token = await harness.token('owner')
    const before = await summary(token)
    await insertInvoice(owner(), { status: 'unpaid', totalHalalas: 23_000 })
    const after = await expectPathsAgree(token)
    expect(after.count).toBe(before.count + 1)
    expect(after.invoicedHalalas).toBe(before.invoicedHalalas + 23_000)
    expect(after.outstandingHalalas).toBe(before.outstandingHalalas + 23_000)
    await rollupMatchesTruth()
  })

  it('moves money when an amount column is updated', async () => {
    const token = await harness.token('owner')
    const id = await insertInvoice(owner(), { status: 'unpaid', totalHalalas: 50_000 })
    const before = await summary(token)
    await asOwner(sql`update invoices set paid_halalas = 20000 where id = ${id}`)
    const after = await expectPathsAgree(token)
    expect(after.count).toBe(before.count)
    expect(after.paidHalalas).toBe(before.paidHalalas + 20_000)
    expect(after.outstandingHalalas).toBe(before.outstandingHalalas - 20_000)
    await rollupMatchesTruth()
  })

  it('takes no rollup write for an update that moves no summarised column', async () => {
    const id = await insertInvoice(owner(), { status: 'unpaid' })
    const stamp = async () =>
      ((await admin.db.execute(sql`
        select updated_at::text as at from invoice_summary_rollup
         where org_id = ${SEED.orgId} and branch_id = ${SEED.mainBranchId} and status = 'unpaid'`)) as unknown as {
        at: string
      }[])[0]?.at
    const before = await stamp()
    await asOwner(sql`update invoices set notes = 'a note, nothing summarised' where id = ${id}`)
    expect(await stamp()).toBe(before)
  })

  it('records a payment made through the payments route', async () => {
    const token = await harness.token('owner')
    const [target] = (await admin.db.execute(sql`
      select id, (total_halalas - paid_halalas - credit_applied_halalas)::int as owed from invoices
       where org_id = ${SEED.orgId} and status = 'unpaid' and issued_at is not null
         and total_halalas - paid_halalas - credit_applied_halalas > 1000
       order by code limit 1`)) as unknown as { id: string; owed: number }[]
    expect(target, 'the seed carries an issued, unpaid invoice').toBeDefined()
    const before = await summary(token)
    const res = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${target!.id}/payments`,
      headers: { authorization: `Bearer ${token}`, 'idempotency-key': `rollup-pay-${ulid()}` },
      payload: { amountHalalas: 1000, method: 'Cash' },
    })
    expect(res.statusCode, res.body).toBe(201)
    const after = await expectPathsAgree(token)
    expect(after.paidHalalas).toBe(before.paidHalalas + 1000)
    expect(after.outstandingHalalas).toBe(before.outstandingHalalas - 1000)
    await rollupMatchesTruth()
  })

  it('moves a cancelled (voided) draft from one status row to the other', async () => {
    const token = await harness.token('owner')
    const id = await insertInvoice(owner(), { status: 'draft', totalHalalas: 7_700 })
    const before = await summary(token)
    const res = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/invoices/${id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { status: 'cancelled' },
    })
    expect(res.statusCode, res.body).toBe(200)
    const after = await expectPathsAgree(token)
    const row = (s: Summary | Omit<Summary, 'range'>, status: string) =>
      s.byStatus.find((r) => r.status === status) ?? { count: 0, invoicedHalalas: 0 }
    expect(after.count).toBe(before.count)
    expect(row(after, 'draft').count).toBe(row(before, 'draft').count - 1)
    expect(row(after, 'cancelled').count).toBe(row(before, 'cancelled').count + 1)
    expect(row(after, 'cancelled').invoicedHalalas).toBe(row(before, 'cancelled').invoicedHalalas + 7_700)
    await rollupMatchesTruth()
  })

  it('drops a soft-deleted invoice and restores it when undeleted', async () => {
    const token = await harness.token('owner')
    const id = await insertInvoice(owner(), { status: 'unpaid', totalHalalas: 9_200 })
    const before = await summary(token)
    await asOwner(sql`update invoices set deleted_at = now() where id = ${id}`)
    const deleted = await expectPathsAgree(token)
    expect(deleted.count).toBe(before.count - 1)
    expect(deleted.invoicedHalalas).toBe(before.invoicedHalalas - 9_200)
    await asOwner(sql`update invoices set deleted_at = null where id = ${id}`)
    expect(await expectPathsAgree(token)).toEqual((({ range: _r, ...rest }) => rest)(before))
    await rollupMatchesTruth()
  })

  it('subtracts a hard-deleted invoice', async () => {
    const token = await harness.token('owner')
    const id = await insertInvoice(owner(), { status: 'unpaid', totalHalalas: 4_600 })
    const before = await summary(token)
    await asOwner(sql`delete from invoices where id = ${id}`)
    const after = await expectPathsAgree(token)
    expect(after.count).toBe(before.count - 1)
    expect(after.invoicedHalalas).toBe(before.invoicedHalalas - 4_600)
    await rollupMatchesTruth()
  })

  it('moves an invoice between branches, and to and from the org level', async () => {
    const id = await insertInvoice(owner(), { status: 'unpaid', branchId: SEED.mainBranchId })
    await asOwner(sql`update invoices set branch_id = ${SEED.secondBranchId} where id = ${id}`)
    await rollupMatchesTruth()
    await asOwner(sql`update invoices set branch_id = null where id = ${id}`)
    await rollupMatchesTruth()
    for (const token of [
      await harness.token('manager'),
      await harness.token('manager', { branchId: SEED.secondBranchId }),
      await harness.token('owner'),
    ]) {
      await expectPathsAgree(token)
    }
  })

  it('applies a multi-row statement that touches several keys at once', async () => {
    const ids = [
      await insertInvoice(owner(), { status: 'draft', branchId: SEED.mainBranchId }),
      await insertInvoice(owner(), { status: 'draft', branchId: SEED.secondBranchId }),
      await insertInvoice(owner(), { status: 'draft', branchId: null }),
    ]
    await asOwner(sql`update invoices set status = 'cancelled', total_halalas = total_halalas + 100
                       where id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})`)
    await rollupMatchesTruth()
    await expectPathsAgree(await harness.token('owner'))
  })
})

describe('tenant isolation of the rollup', () => {
  it('keeps one organization’s invoices out of another’s summary', async () => {
    const home = await harness.token('owner')
    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const homeBefore = await summary(home)
    const neighbourBefore = await summary(neighbour)
    await insertInvoice(owner(SEED.otherOrgId), { status: 'unpaid', branchId: SEED.otherBranchId, totalHalalas: 31_000 })
    const { range: _a, ...homeBeforeFigures } = homeBefore
    expect(await expectPathsAgree(home)).toEqual(homeBeforeFigures)
    const neighbourAfter = await expectPathsAgree(neighbour)
    expect(neighbourAfter.count).toBe(neighbourBefore.count + 1)
    expect(neighbourAfter.invoicedHalalas).toBe(neighbourBefore.invoicedHalalas + 31_000)
  })

  it('keeps one branch’s invoices out of another branch’s summary, and shows org-level ones to both', async () => {
    const branchOne = await harness.token('manager')
    const branchTwo = await harness.token('manager', { branchId: SEED.secondBranchId })
    const oneBefore = await summary(branchOne)
    const twoBefore = await summary(branchTwo)
    await insertInvoice(owner(), { status: 'unpaid', branchId: SEED.secondBranchId, totalHalalas: 1_200 })
    expect((await expectPathsAgree(branchOne)).count).toBe(oneBefore.count)
    expect((await expectPathsAgree(branchTwo)).count).toBe(twoBefore.count + 1)
    await insertInvoice(owner(), { status: 'unpaid', branchId: null, totalHalalas: 1_300 })
    expect((await expectPathsAgree(branchOne)).count).toBe(oneBefore.count + 1)
    expect((await expectPathsAgree(branchTwo)).count).toBe(twoBefore.count + 2)
  })

  it('gives a customer the live figures for their own invoices only', async () => {
    const [mine] = (await admin.db.execute(sql`
      select customer_id from invoices where org_id = ${SEED.orgId} and customer_id is not null
       group by customer_id order by count(*) desc, customer_id limit 1`)) as unknown as { customer_id: string }[]
    expect(mine).toBeDefined()
    const [own] = (await admin.db.execute(sql`
      select count(*)::int as n, coalesce(sum(total_halalas), 0)::int as total from invoices
       where org_id = ${SEED.orgId} and customer_id = ${mine!.customer_id} and deleted_at is null
         and (branch_id is null or branch_id = ${SEED.mainBranchId})`)) as unknown as { n: number; total: number }[]
    const customer = await harness.token('customer', { customerId: mine!.customer_id })
    const result = await summary(customer)
    expect(result.count).toBe(own!.n)
    expect(result.invoicedHalalas).toBe(own!.total)
  })

  it('denies the rollup to the self and external scopes at the row level', async () => {
    for (const scope of ['self', 'external'] as const) {
      const rows = await withTenant(
        harness.handle.db,
        { ...owner(), role: scope === 'self' ? 'customer' : 'supplier', scope, branchId: SEED.mainBranchId },
        (tx: Tx) => tx.execute(sql`select 1 from invoice_summary_rollup`),
      )
      expect((rows as unknown as unknown[]).length, scope).toBe(0)
    }
  })

  it('lets nothing but the trigger write the rollup', async () => {
    for (const statement of [
      sql`update invoice_summary_rollup set total_halalas = 0`,
      sql`delete from invoice_summary_rollup`,
      sql`insert into invoice_summary_rollup (org_id, status) values (${SEED.orgId}, 'forged')`,
    ]) {
      /* 42501 insufficient_privilege: refused by the grant, not filtered to
       * zero rows by a policy and not accepted. */
      expect(await sqlStateOf(statement)).toBe('42501')
    }
    await rollupMatchesTruth()
  })

  it('stays correct when the writer is a scope that cannot read it', async () => {
    const [target] = (await admin.db.execute(sql`
      select id, customer_id from invoices where org_id = ${SEED.orgId} and customer_id is not null
         and branch_id = ${SEED.mainBranchId} and deleted_at is null and paid_halalas < total_halalas
       order by code limit 1`)) as unknown as { id: string; customer_id: string }[]
    expect(target).toBeDefined()
    await withTenant(
      harness.handle.db,
      { ...owner(), role: 'customer', scope: 'self', branchId: SEED.mainBranchId, customerId: target!.customer_id },
      (tx: Tx) => tx.execute(sql`update invoices set paid_halalas = paid_halalas + 1 where id = ${target!.id}`),
    )
    await rollupMatchesTruth()
  })
})

describe('concurrent writers', () => {
  it('lose no delta and do not deadlock when they contend on the same rollup rows', async () => {
    /* Twenty concurrent inserts on one key, and opposite status moves on the
     * same two keys at once — the payment / reversal pattern that would
     * deadlock if deltas were applied in arbitrary order. */
    const flips = await Promise.all(
      Array.from({ length: 10 }, (_, i) => insertInvoice(owner(), { status: i % 2 === 0 ? 'unpaid' : 'paid' })),
    )
    const work: Promise<unknown>[] = []
    for (let i = 0; i < 20; i++) {
      work.push(insertInvoice(owner(), { status: 'unpaid', totalHalalas: 1_000 + i }))
    }
    flips.forEach((id, i) => {
      const to = i % 2 === 0 ? 'paid' : 'unpaid'
      work.push(
        withTenant(harness.handle.db, owner(), async (tx: Tx) => {
          await tx.execute(sql`update invoices set status = ${to} where id = ${id}`)
          /* Hold the row locks briefly so the transactions genuinely overlap. */
          await tx.execute(sql`select pg_sleep(0.05)`)
          await tx.execute(sql`update invoices set total_halalas = total_halalas + 1 where id = ${id}`)
        }),
      )
    })
    const settled = await Promise.allSettled(work)
    const failures = settled.filter((s): s is PromiseRejectedResult => s.status === 'rejected')
    expect(failures.map((f) => String(f.reason))).toEqual([])
    await rollupMatchesTruth()
    await expectPathsAgree(await harness.token('owner'))
  })
})

describe('invoice_summary_rebuild()', () => {
  it('repairs a rollup left stale by a load that bypassed the triggers', async () => {
    /* What scripts/scale-drill-dataset.ts does: copy rows with triggers off,
     * then rebuild. */
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`set local session_replication_role = replica`)
      await tx.execute(sql`
        insert into invoices (id, org_id, branch_id, code, customer_name, due_date, status,
                              subtotal_halalas, tax_halalas, total_halalas)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`RLT-BULK-${ulid().slice(-8)}`},
                'Bulk Copy', '2026-12-31', 'unpaid', 10000, 1500, 11500)`)
    })
    await expect(rollupMatchesTruth()).rejects.toThrow()
    /* While it is stale the two paths disagree by exactly the bypassed row —
     * which is also the proof that an unranged request reads the rollup and
     * the live side reads `invoices`, so the agreement asserted everywhere
     * else compares two different computations. */
    const token = await harness.token('owner')
    const stale = await bothPaths(token)
    expect(stale.live.count - stale.rollup.count).toBe(1)
    expect(stale.live.invoicedHalalas - stale.rollup.invoicedHalalas).toBe(11500)
    await admin.db.execute(sql`select invoice_summary_rebuild()`)
    await rollupMatchesTruth()
    await expectPathsAgree(token)
  })

  it('is not callable by the application role', async () => {
    expect(await sqlStateOf(sql`select invoice_summary_rebuild()`)).toBe('42501')
  })
})
