/** Expense rules: the status summary for the Expenses Management board, the
 *  recording of an expense, and the two lifecycle actions, approve and pay,
 *  each with its ledger posting.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `expenses.repository.ts`. The route has already checked the grant
 *  (`expenses:v`, `expenses:c`, `expenses:a`, or `expenses:e` after
 *  the impersonation refusal) before any of this runs. Why the lifecycle is
 *  a named action and which accounts each step posts to is written at the top
 *  of `routes/expenses.ts`.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import { expenseSummary, type ExpenseCreate } from '@salis/contract'
import { postOnce } from '../../accounting/posting'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import { orgDay } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound } from '../../http/errors'
import { requireApproval, requireDifferentApprover } from '../../security/permissions'
import * as repo from './expenses.repository'
import type { ExpenseRow } from './expenses.repository'

export type { ExpenseRow } from './expenses.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The grant an expense approval's SAR ceiling is read from.
 *
 *  `expenses`, the module the route gates on — so the ceiling is read from
 *  the same grant the caller had to hold to reach the approval at all. */
const EXPENSE_MODULE = 'expenses'

/** By id or by code (`EXP-0044`), live rows only, in the caller's tenant —
 *  RLS makes another organization's expense a 404, never a 403. */
async function loadExpense(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<ExpenseRow> {
  const row = await repo.findExpense(tx, ref, options)
  if (!row) throw notFound('Expense')
  return row
}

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

/* ------------------------------------------------------- whole-scope counts */

/** The status totals for the Expenses Management board (F-165), counted in
 *  SQL over every expense the caller's tenant holds — never from a page of
 *  rows. Counts only; the money stays on each row. Categories are the
 *  free-text category, with the empty category reported as an empty string. */
export async function expenseStatusSummary(tx: Tx, principal: Principal): Promise<z.infer<typeof expenseSummary>> {
  const rows = await repo.countByStatusAndCategory(tx, principal.orgId)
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
}

/* ------------------------------------------------------ record an expense */

/** Records an expense, `pending`, and posts nothing (FI11).
 *
 *  Nothing is recognised in the ledger before approval: a pending claim is
 *  not a liability the workshop owes on its books, and posting here would
 *  both anticipate the approval and post twice, since `approveExpense` posts
 *  Dr 6000 / Cr 2000 for the row. It would also let whoever records an
 *  expense reach the ledger, which is exactly what approval's segregation of
 *  duties exists to prevent. The create writes the row and its audit entry;
 *  the ledger work stays where it was, with approve and pay.
 *
 *  `input` is the contract's (`expenseCreate`): the day, a category, an
 *  optional vendor and a positive whole number of halalas. The code,
 *  EXP-NNNN, is the organization's next from `document_sequences`, taken in
 *  this transaction so the row and its number commit or roll back together.
 *  Returns the row as recorded. */
export async function createExpense(
  tx: Tx,
  principal: Principal,
  input: ExpenseCreate,
  meta: AuditMeta = {},
): Promise<ExpenseRow> {
  const id = ulid()
  const row = await repo.insertExpense(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    code: await nextDocumentCode(tx, 'EXP', { yearly: false }),
    expenseDate: input.expenseDate,
    category: input.category,
    vendor: input.vendor ?? null,
    amountHalalas: input.amountHalalas,
    status: 'pending',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Expense')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'expense',
    entityId: id,
    after: { status: row.status, amountHalalas: row.amountHalalas, expenseDate: row.expenseDate },
    reason: `expense ${row.code} recorded`,
    ...meta,
  })
  return row
}

/* ------------------------------------------------------ approve an expense */

/** pending → approved, posting Dr 6000 / Cr 2000 after the version-checked
 *  update. Returns the updated row. */
export async function approveExpense(
  tx: Tx,
  principal: Principal,
  ref: string,
  meta: AuditMeta = {},
): Promise<ExpenseRow> {
  /* FOR UPDATE: two concurrent approvals serialise here, and the second
   * sees `approved` and 409s — the primary guard against a double post. */
  const before = await loadExpense(tx, ref, { forUpdate: true })
  if (before.status === 'approved') throw conflict('This expense is already approved.')
  if (before.status === 'paid') throw conflict('This expense has already been paid.')
  if (before.status === 'rejected') throw conflict('A rejected expense cannot be approved.')
  if (before.status !== 'pending') {
    throw conflict(`A ${before.status} expense cannot be approved.`)
  }

  /* Ceiling first, then segregation of duties — the order claims use. */
  requireApproval(principal, before.amountHalalas, EXPENSE_MODULE)
  requireDifferentApprover(principal, before.createdBy)

  const after = await repo.updateStatusAtVersion(tx, before.id, before.version, {
    status: 'approved',
    updatedBy: principal.userId,
  })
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
    ...meta,
  })
  return after
}

/* ---------------------------------------------------------- pay an expense */

/** approved → paid, posting Dr 2000 / Cr 1000 after the version-checked
 *  update. Returns the updated row. */
export async function payExpense(
  tx: Tx,
  principal: Principal,
  ref: string,
  meta: AuditMeta = {},
): Promise<ExpenseRow> {
  const before = await loadExpense(tx, ref, { forUpdate: true })
  if (before.status === 'paid') throw conflict('This expense has already been paid.')
  if (before.status !== 'approved') {
    throw conflict('An expense must be approved before it can be paid.')
  }

  /* Catch-up. An expense approved before approvals were posted (the
   * seeded approved rows) has no 2000 credit, and paying it would drive
   * AP down with no bill behind it. Recognise it first, in this
   * transaction; for an expense whose approval did post this is a no-op. */
  await postExpenseApproval(tx, principal, before)

  const after = await repo.updateStatusAtVersion(tx, before.id, before.version, {
    status: 'paid',
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This expense changed since you loaded it.')

  /* Settle the bill: Dr 2000 / Cr 1000, for the amount on the row. */
  const paidOn = await orgDay(tx, after.orgId)
  /* An expense records no tender, so its payment is a miscellaneous
   * operation against the cash role, as it always posted (finance F1-03). */
  await postOnce(tx, principal, {
    journal: 'MISC',
    entryDate: paidOn,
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
        dateMaturity: paidOn,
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
    ...meta,
  })
  return after
}
