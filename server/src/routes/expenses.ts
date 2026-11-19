/** Expenses: approved, then paid — and posted to the general ledger at each.
 *
 *  Why a bespoke route. The `expenses` collection is **read-only** through the
 *  generic router (registry.ts carries no `writable: true` for it, writers.ts
 *  has no writer, and the contract has no expense schema), so before this file
 *  the only expense rows were the seeded ones and nothing that happened to an
 *  expense reached the ledger. The collection stays read-only on purpose:
 *  making it generically writable would let a client PATCH `status` straight
 *  to `paid`, which moves the status without the posting that must go with
 *  it. A lifecycle that has ledger consequences is a named action, modelled on
 *  `routes/insurance-claims.ts`:
 *
 *   - approve — POST /accounting/expenses/:id/approve   pending  → approved
 *   - pay     — POST /accounting/expenses/:id/pay       approved → paid
 *
 *  (Creating expenses and rejecting them are not built here. A reject, when it
 *  is, posts nothing: nothing has been recognised before approval.)
 *
 *  The postings, each in the transaction that moves the status and after its
 *  version-checked update, so a failed posting rolls the transition back:
 *
 *   - approve: Dr 6000 Operating Expenses / Cr 2000 Accounts Payable
 *   - pay:     Dr 2000 Accounts Payable   / Cr 1000 Cash & Bank
 *
 *  Decisions, each recorded as a known gap in
 *  `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md`:
 *
 *   - Every category posts to 6000. An expense has no account column, and a
 *     free-text category ("Salaries") is too ambiguous to route to 6100, which
 *     payroll owns. Per-category accounts need an account on the expense.
 *   - Approval credits 2000 AP, not cash: an expense carries a vendor, and
 *     recording a vendor's bill and paying it are two events — the same
 *     split goods receipts already use.
 *   - No input-VAT line. An expense carries one gross figure and no VAT, as
 *     the VAT return already assumes (`routes/finance-reports.ts`).
 *   - A SAR 0 expense posts nothing (`postOnce`).
 *
 *  Permissions. Approval is `accounting:a` (the accountant and the owner),
 *  checked against the role's SAR ceiling on the expense amount, then
 *  segregation of duties against whoever recorded it — the same order as
 *  claims and estimates. Paying is `accounting:e`, which only the accountant
 *  holds: the owner's `vax` on accounting authorises, it does not operate.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { expenseSummary } from '@salis/contract'
import { postOnce } from '../accounting/posting'
import { writeAudit } from '../audit/audit'
import { expenses } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import {
  requireApproval,
  requireDifferentApprover,
  requirePermission,
} from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { presentRow, type RouteDeps } from './collections'

const EXPENSE_MODULE = 'accounting'

function def() {
  const found = collectionByKey('expenses')
  if (!found) throw new Error('collection "expenses" is not registered')
  return found
}

export function registerExpenseRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ------------------------------------------------------- whole-scope counts */

  /** `GET /accounting/expenses/summary`
   *
   *  The status totals for the Expenses Management board (F-165), counted in
   *  SQL over every expense the caller's tenant holds — never from a page of
   *  rows. Counts only; the money stays on each row. Categories are the
   *  free-text category, with the empty category reported as an empty string. */
  app.get('/accounting/expenses/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, EXPENSE_MODULE, 'v')
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx.execute<{
        status: string
        category: string
        count: number
      }>(sql`
        select status, coalesce(category, '') as category, count(*)::int as count
        from expenses
        where org_id = ${principal.orgId} and deleted_at is null
        group by status, coalesce(category, '')
      `),
    )
    const statuses = new Map<string, number>()
    const byCategory = new Map<string, number>()
    for (const row of rows) {
      statuses.set(row.status, (statuses.get(row.status) ?? 0) + row.count)
      byCategory.set(row.category, (byCategory.get(row.category) ?? 0) + row.count)
    }
    const categories = [...byCategory.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category))
    return expenseSummary.parse({
      total: rows.reduce((sum, row) => sum + row.count, 0),
      pending: statuses.get('pending') ?? 0,
      approved: statuses.get('approved') ?? 0,
      paid: statuses.get('paid') ?? 0,
      rejected: statuses.get('rejected') ?? 0,
      categoryCount: categories.length,
      categories,
    })
  })

  /* ------------------------------------------------------ approve an expense */
  app.post('/accounting/expenses/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, EXPENSE_MODULE, 'a')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* FOR UPDATE: two concurrent approvals serialise here, and the second
       * sees `approved` and 409s — the primary guard against a double post. */
      const before = await loadExpense(tx, id, { forUpdate: true })
      if (before.status === 'approved') throw conflict('This expense is already approved.')
      if (before.status === 'paid') throw conflict('This expense has already been paid.')
      if (before.status === 'rejected') throw conflict('A rejected expense cannot be approved.')
      if (before.status !== 'pending') {
        throw conflict(`A ${before.status} expense cannot be approved.`)
      }

      /* Ceiling first, then segregation of duties — the order claims use. */
      requireApproval(principal, before.amountHalalas, EXPENSE_MODULE)
      requireDifferentApprover(principal, before.createdBy)

      const [after] = await tx
        .update(expenses)
        .set({ status: 'approved', updatedBy: principal.userId })
        .where(and(eq(expenses.id, before.id), eq(expenses.version, before.version)))
        .returning()
      if (!after) throw conflict('This expense changed since you loaded it.')

      await postExpenseApproval(tx, principal, after)

      await writeAudit(tx, {
        actor: principal,
        action: 'approve',
        entity: 'expense',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status },
        reason: `expense ${after.code} approved`,
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  /* ---------------------------------------------------------- pay an expense */
  app.post('/accounting/expenses/:id/pay', async (request) => {
    const principal = principalOf(request)
    /* OC-07, and *before* the grant check: paying an expense moves money
     * outward, and the rule is that an impersonated session cannot do it —
     * not "cannot do it if its role could have". Checked first, every money
     * route in this change answers the same way whatever the subject's
     * grants, which is also what makes the refusal testable. Gated on the
     * expense module's `e` rather than `payments:c`, which is why the first
     * pass's sweep of `payments:c` call sites missed it entirely. Reviewer
     * finding on #154. */
    assertNotImpersonating(principal, 'payments')
    requirePermission(principal, EXPENSE_MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadExpense(tx, id, { forUpdate: true })
      if (before.status === 'paid') throw conflict('This expense has already been paid.')
      if (before.status !== 'approved') {
        throw conflict('An expense must be approved before it can be paid.')
      }

      /* Catch-up. An expense approved before approvals were posted (the
       * seeded approved rows) has no 2000 credit, and paying it would drive
       * AP down with no bill behind it. Recognise it first, in this
       * transaction; for an expense whose approval did post this is a no-op. */
      await postExpenseApproval(tx, principal, before)

      const [after] = await tx
        .update(expenses)
        .set({ status: 'paid', updatedBy: principal.userId })
        .where(and(eq(expenses.id, before.id), eq(expenses.version, before.version)))
        .returning()
      if (!after) throw conflict('This expense changed since you loaded it.')

      /* Settle the bill: Dr 2000 / Cr 1000, for the amount on the row. */
      /* An expense records no tender, so its payment is a miscellaneous
       * operation against the cash role, as it always posted (finance F1-03). */
      await postOnce(tx, principal, {
        journal: 'MISC',
        entryDate: new Date().toISOString().slice(0, 10),
        ref: after.code,
        narration: `Expense ${after.code} paid`,
        source: 'expense_payment',
        sourceId: after.id,
        /* An expense's vendor is free text with no stable id, so the entry
         * names no partner (F1-04); the payable line matures on the payment date. */
        lines: [
          {
            role: 'payable',
            debitHalalas: after.amountHalalas,
            name: `Expense ${after.code}`,
            dateMaturity: new Date().toISOString().slice(0, 10),
          },
          { role: 'cash', creditHalalas: after.amountHalalas, name: `Expense ${after.code}` },
        ],
      })

      await writeAudit(tx, {
        actor: principal,
        action: 'pay',
        entity: 'expense',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status },
        reason: `expense ${after.code} paid`,
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })
}

type ExpenseRow = typeof expenses.$inferSelect

/** Recognises an approved expense: Dr 6000 / Cr 2000, dated the expense's own
 *  date — the cost belongs to the day it was incurred, not the day it was
 *  approved. Idempotent by (source, expense id) through `postOnce`. */
async function postExpenseApproval(
  tx: Tx,
  principal: Principal,
  expense: ExpenseRow,
): Promise<void> {
  await postOnce(tx, principal, {
    journal: 'MISC',
    entryDate: expense.expenseDate,
    ref: expense.code,
    narration: `Expense ${expense.code}: ${expense.category ?? 'uncategorised'} (${expense.vendor ?? 'no vendor'})`,
    source: 'expense_approval',
    sourceId: expense.id,
    /* No partner: the vendor is free text (F1-04). */
    lines: [
      { role: 'expense', debitHalalas: expense.amountHalalas, name: `Expense ${expense.code}` },
      {
        role: 'payable',
        creditHalalas: expense.amountHalalas,
        name: `Expense ${expense.code}`,
        dateMaturity: expense.expenseDate,
      },
    ],
  })
}

/** By id or by code (`EXP-0044`), live rows only, in the caller's tenant —
 *  RLS makes another organization's expense a 404, never a 403. */
async function loadExpense(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<ExpenseRow> {
  const base = tx
    .select()
    .from(expenses)
    .where(and(isNull(expenses.deletedAt), sql`(${expenses.id} = ${ref} or ${expenses.code} = ${ref})`))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Expense')
  return row
}
