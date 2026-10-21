/** CC-07 — commission accrual and reversal through the real flow.
 *
 *  Needs PostgreSQL (the harness resets and seeds a database). Proves the three
 *  acceptance facts: a garage with no rules is unaffected (payroll totals do not
 *  move), a paid invoice accrues the matching rule, and an issued credit note
 *  reverses it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { commissionLines, commissionRules, employees, invoiceLines, invoices, payrollRuns } from '../src/db/schema'
import type { Tx } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function json(token: string, body?: unknown, extra: Record<string, string> = {}) {
  return {
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...extra,
    },
    ...(body === undefined ? {} : { payload: body as object }),
  }
}

/** Runs a read or write under the org's own tenant context, so RLS admits the
 *  rows and the inserts satisfy WITH CHECK. */
async function scoped<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true),
                 set_config('app.scope', 'all', true),
                 set_config('app.branch_id', ${SEED.mainBranchId}, true),
                 set_config('app.user_id', ${SEED.systemUserId}, true),
                 set_config('app.customer_id', '', true)`,
    )
    return fn(tx as Tx)
  })
}

async function employeeId(): Promise<string> {
  return scoped(async (tx) => {
    const [row] = await tx.select({ id: employees.id }).from(employees).where(eq(employees.orgId, SEED.orgId)).limit(1)
    if (!row) throw new Error('no seeded employee')
    return row.id
  })
}

/** An invoice whose header is what its lines add up to, VAT included: the
 *  credit-note route refuses to price a credit against a header that does not
 *  reconcile (`assertReconciles`), and an invoice carrying a subtotal with no
 *  VAT is not a document this system can produce. `payableHalalas` is what a
 *  payment has to be for the invoice to count as paid, which is the trigger the
 *  rules under test accrue on. */
async function makeInvoice(
  over: { subtotalHalalas?: number; labourHalalas?: number } = {},
): Promise<{ invoiceId: string; lineId: string; payableHalalas: number }> {
  const subtotal = over.subtotalHalalas ?? 100_000
  const labour = over.labourHalalas ?? subtotal
  const { taxHalalas, totalHalalas } = computeInvoiceTotals([{ qty: 1, unitPriceHalalas: labour }])
async function makeInvoice(over: { totalHalalas?: number; labourHalalas?: number } = {}): Promise<{ invoiceId: string; lineId: string }> {
  const total = over.totalHalalas ?? 100_000
  const labour = over.labourHalalas ?? total
  /* The header must be what the lines add up to under the system's own
   * arithmetic (VAT 15 % on the net): the credit-note route recomputes and
   * refuses an invoice whose header disagrees with its lines. */
  const tax = Math.round((total * 15) / 100)
  return scoped(async (tx) => {
    const invoiceId = ulid()
    const lineId = ulid()
    await tx.insert(invoices).values({
      id: invoiceId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code: `INV-TEST-${invoiceId.slice(-6)}`,
      customerName: 'Commission Test Customer',
      dueDate: '2026-08-01',
      status: 'unpaid',
      subtotalHalalas: subtotal,
      taxHalalas,
      discountHalalas: 0,
      totalHalalas,
      subtotalHalalas: total,
      taxHalalas: tax,
      discountHalalas: 0,
      totalHalalas: total + tax,
      paidHalalas: 0,
      issuedAt: new Date(),
      createdBy: SEED.systemUserId,
      updatedBy: SEED.systemUserId,
    })
    await tx.insert(invoiceLines).values({
      id: lineId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      invoiceId,
      description: 'Labour',
      kind: 'labour',
      qty: 1,
      unitPriceHalalas: labour,
      sort: 0,
      createdBy: SEED.systemUserId,
      updatedBy: SEED.systemUserId,
    })
    return { invoiceId, lineId, payableHalalas: totalHalalas }
  })
}

async function makeRule(employeeId: string, trigger: 'paid' | 'delivered' = 'paid') {
  return scoped(async (tx) => {
    const [row] = await tx
      .insert(commissionRules)
      .values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: null,
        name: '10% labour',
        earnerRole: 'technician',
        scope: 'role',
        employeeId,
        type: 'percentage',
        rateBps: 1000,
        base: 'labour',
        trigger,
        active: true,
        createdBy: SEED.systemUserId,
        updatedBy: SEED.systemUserId,
      })
      .returning()
    return row.id
  })
}

async function commissionRows(invoiceId: string) {
  return scoped(async (tx) =>
    tx
      .select()
      .from(commissionLines)
      .where(and(eq(commissionLines.invoiceId, invoiceId), isNull(commissionLines.deletedAt))),
  )
}

async function payrollTotals() {
  return scoped(async (tx) => {
    const [row] = await tx
      .select({
        gross: payrollRuns.grossHalalas,
        allowances: payrollRuns.allowancesHalalas,
        deductions: payrollRuns.deductionsHalalas,
        net: payrollRuns.netHalalas,
      })
      .from(payrollRuns)
      .where(eq(payrollRuns.orgId, SEED.orgId))
      .limit(1)
    return row
  })
}

describe('commission accrual and reversal', () => {
  it('leaves commission lines and payroll totals untouched when there are no rules', async () => {
    const owner = await harness.token('owner')
    const before = await payrollTotals()
    const { invoiceId, payableHalalas } = await makeInvoice()

    const res = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${invoiceId}/payments`,
      ...json(owner, { amountHalalas: payableHalalas, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `no-rules-${invoiceId}` }),
      ...json(owner, { amountHalalas: 115_000, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `no-rules-${invoiceId}` }),
    })
    expect(res.statusCode, res.body).toBe(201)

    expect(await commissionRows(invoiceId)).toHaveLength(0)
    expect(await payrollTotals()).toEqual(before)
  })

  it('accrues the matching rule when an invoice is paid', async () => {
    const owner = await harness.token('owner')
    const employee = await employeeId()
    await makeRule(employee, 'paid')
    const { invoiceId, payableHalalas } = await makeInvoice()

    const res = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${invoiceId}/payments`,
      ...json(owner, { amountHalalas: payableHalalas, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `pay-${invoiceId}` }),
      ...json(owner, { amountHalalas: 115_000, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `pay-${invoiceId}` }),
    })
    expect(res.statusCode, res.body).toBe(201)

    const rows = await commissionRows(invoiceId)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      status: 'accrued',
      trigger: 'paid',
      baseKind: 'labour',
      baseAmountHalalas: 100_000,
      amountHalalas: 10_000,
      employeeId: employee,
    })
  })

  it('reverses the accrual when a credit note issues against the paid invoice', async () => {
    const owner = await harness.token('owner')
    const employee = await employeeId()
    await makeRule(employee, 'paid')
    const { invoiceId, lineId, payableHalalas } = await makeInvoice()

    const pay = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${invoiceId}/payments`,
      ...json(owner, { amountHalalas: payableHalalas, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `rev-pay-${invoiceId}` }),
      ...json(owner, { amountHalalas: 115_000, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `rev-pay-${invoiceId}` }),
    })
    expect(pay.statusCode, pay.body).toBe(201)

    const draft = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${invoiceId}/credit-notes`,
      ...json(owner, { reasonCode: 'other', reason: 'commission reversal test', lines: [{ invoiceLineId: lineId, qty: 1 }] }),
    })
    expect(draft.statusCode, draft.body).toBe(201)
    const noteId = (draft.json() as { _id: string })._id

    const issue = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/credit-notes/${noteId}/issue`,
      ...json(owner),
    })
    expect(issue.statusCode, issue.body).toBe(200)

    const rows = await commissionRows(invoiceId)
    const accrued = rows.find((row) => row.status === 'accrued')
    const reversed = rows.find((row) => row.status === 'reversed')
    expect(accrued?.amountHalalas).toBe(10_000)
    expect(reversed?.amountHalalas).toBe(-10_000)
    expect(reversed?.creditNoteId).toBe(noteId)
  })
})
