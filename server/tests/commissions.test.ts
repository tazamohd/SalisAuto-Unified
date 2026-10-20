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

/** An issued, unpaid invoice with one labour line, inserted directly so the
 *  accrual and reversal can be exercised without walking a job card to
 *  delivery.
 *
 *  The header is computed from the line by the contract's own
 *  `computeInvoiceTotals` — the same function `POST /invoices` uses — rather
 *  than written by hand. A hand-written header with `taxHalalas: 0` is an
 *  invoice the product cannot produce (every invoice is priced at the standard
 *  15% VAT), and `POST /invoices/:id/credit-notes` rightly refuses to credit a
 *  document whose lines and header disagree. So the caller is told the total
 *  and pays that, not the subtotal: the labour line is the commission base,
 *  `totalHalalas` is what clears the balance. */
async function makeInvoice(): Promise<{ invoiceId: string; lineId: string; totalHalalas: number }> {
  const labour = 100_000
  const header = computeInvoiceTotals([{ qty: 1, unitPriceHalalas: labour }], 0)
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
      subtotalHalalas: header.subtotalHalalas,
      taxHalalas: header.taxHalalas,
      discountHalalas: header.discountHalalas,
      totalHalalas: header.totalHalalas,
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
    return { invoiceId, lineId, totalHalalas: header.totalHalalas }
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
    const { invoiceId, totalHalalas } = await makeInvoice()

    const res = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${invoiceId}/payments`,
      ...json(owner, { amountHalalas: totalHalalas, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `no-rules-${invoiceId}` }),
    })
    expect(res.statusCode, res.body).toBe(201)

    expect(await commissionRows(invoiceId)).toHaveLength(0)
    expect(await payrollTotals()).toEqual(before)
  })

  it('accrues the matching rule when an invoice is paid', async () => {
    const owner = await harness.token('owner')
    const employee = await employeeId()
    await makeRule(employee, 'paid')
    const { invoiceId, totalHalalas } = await makeInvoice()

    const res = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${invoiceId}/payments`,
      ...json(owner, { amountHalalas: totalHalalas, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `pay-${invoiceId}` }),
    })
    expect(res.statusCode, res.body).toBe(201)

    const rows = await commissionRows(invoiceId)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      status: 'accrued',
      trigger: 'paid',
      baseKind: 'labour',
      // 10% of the labour line — the VAT on the header is not commissionable.
      baseAmountHalalas: 100_000,
      amountHalalas: 10_000,
      employeeId: employee,
    })
  })

  it('reverses the accrual when a credit note issues against the paid invoice', async () => {
    const owner = await harness.token('owner')
    const employee = await employeeId()
    await makeRule(employee, 'paid')
    const { invoiceId, lineId, totalHalalas } = await makeInvoice()

    const pay = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/invoices/${invoiceId}/payments`,
      ...json(owner, { amountHalalas: totalHalalas, method: 'Cash', paidOn: '2026-07-01' }, { 'idempotency-key': `rev-pay-${invoiceId}` }),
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
