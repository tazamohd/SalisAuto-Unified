/** Budgets rules: the plan-versus-actual report, recording and editing a draft,
 *  and moving a budget along `BUDGET_TRANSITIONS` (BLK-013 wave 2, pack AA).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the budget as the screens read it. Queries live in
 *  `budgets.repository.ts`. The route checks the `accounting` grants: the
 *  fixed ones before any of this runs, and a transition's step-specific one
 *  through the `authorize` callback it hands in, at the point the step is
 *  known. The lifecycle itself is described at the top of `routes/budgets.ts`.
 */
import { ulid } from 'ulid'
import {
  canBudgetTransition,
  type BudgetCreate,
  type BudgetStatus,
  type BudgetTransition,
  type BudgetUpdate,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { requireApproval, requireDifferentApprover } from '../../security/permissions'
import { natural, num, resolvePeriod } from '../finance/finance-statements.service'
import * as repo from './budgets.repository'
import type { BudgetChanges, BudgetRow } from './budgets.repository'

export type { BudgetRow } from './budgets.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** One lifecycle step, for its permission and its audit row. */
export type BudgetAction = 'submit' | 'approve' | 'return' | 'close'

function iso(value: Date | string | null): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

/* ─────────────────────────────────────────────────────────── presenting */

export interface Presented {
  id: string
  code: string
  accountCode: string
  accountName: string | null
  accountType: string | null
  periodStart: string
  periodEnd: string
  amountHalalas: number
  status: string
  notes: string | null
  submittedBy: string | null
  submittedAt: string | null
  approvedBy: string | null
  approvedAt: string | null
  closedBy: string | null
  closedAt: string | null
  version: number
  createdAt: string | null
}

export function present(row: BudgetRow, account?: { name: string; type: string } | null): Presented {
  return {
    id: row.id,
    code: row.code,
    accountCode: row.accountCode,
    accountName: account?.name ?? null,
    accountType: account?.type ?? null,
    periodStart: String(row.periodStart),
    periodEnd: String(row.periodEnd),
    amountHalalas: num(row.amountHalalas),
    status: row.status,
    notes: row.notes ?? null,
    submittedBy: row.submittedBy ?? null,
    submittedAt: iso(row.submittedAt),
    approvedBy: row.approvedBy ?? null,
    approvedAt: iso(row.approvedAt),
    closedBy: row.closedBy ?? null,
    closedAt: iso(row.closedAt),
    version: row.version,
    createdAt: iso(row.createdAt),
  }
}

/* ──────────────────────────────────────────────────────────── loading */

async function loadAccount(tx: Tx, code: string) {
  return (await repo.findAccount(tx, code)) ?? null
}

async function loadBudget(tx: Tx, ref: string, forUpdate = false): Promise<BudgetRow> {
  const row = await repo.findBudget(tx, ref, forUpdate)
  /* A budget in another organization is invisible under RLS, so it is a 404 —
   * never a 403, which would confirm it exists. */
  if (!row) throw notFound('Budget')
  return row
}

/** BUD-NNNN from the org's `document_sequences` counter, in the create's own
 *  transaction. It was `count(*) + 1`, so two simultaneous creates read the
 *  same count and the second died on budgets_org_code_idx; the counter's
 *  upsert row lock serializes them instead. Same format, never reset. */
function nextCode(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'BUD', { yearly: false })
}

/** A second budget for the same account and the same dates is refused before
 *  the unique index would turn it into a 500. */
async function assertNoTwin(
  tx: Tx,
  accountCode: string,
  periodStart: string,
  periodEnd: string,
  exceptId: string | null,
): Promise<void> {
  const twin = await repo.findTwin(tx, accountCode, periodStart, periodEnd, exceptId)
  if (twin) {
    throw conflict(`Budget ${twin.code} already covers account ${accountCode} for this period.`)
  }
}

/* ───────────────────────────────────────────────────────────── the report */

/** Every budget whose period overlaps the requested one (all of them without
 *  a period), each with its actual: the natural-side movement of its account
 *  over the budget's own dates, from posted journal lines. Variance is
 *  actual − budget. The totals are summed here, over every budget, never by
 *  the client over a page. */
export async function report(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)

  const found = await repo.budgetActuals(tx, period.from, period.to)
  const actualById = new Map(found.map((r) => [r.id, r]))

  const list = await repo.listBudgets(tx, period.from, period.to)

  const out = list.map((row) => {
    const extra = actualById.get(row.id)
    const type = extra?.account_type ?? null
    const actual = type ? natural(type, num(extra?.actual_net_debit)) : 0
    const amount = num(row.amountHalalas)
    return {
      ...present(row, type ? { name: extra?.account_name ?? row.accountCode, type } : null),
      actualHalalas: actual,
      varianceHalalas: actual - amount,
    }
  })

  const byStatus = new Map<string, { count: number; amountHalalas: number }>()
  for (const b of out) {
    const bucket = byStatus.get(b.status) ?? { count: 0, amountHalalas: 0 }
    bucket.count += 1
    bucket.amountHalalas += b.amountHalalas
    byStatus.set(b.status, bucket)
  }
  const approved = out.filter((b) => b.status === 'approved' || b.status === 'closed')

  return {
    period,
    /* Actuals are posted journal lines; a branch-scoped caller sees only its
     * branch's lines under RLS, so its actuals are the branch's. */
    actualsScope: principal.scope === 'branch' ? 'branch' : 'organization',
    rows: out,
    totals: {
      count: out.length,
      byStatus: [...byStatus.entries()].map(([status, v]) => ({ status, ...v })),
      approvedBudgetHalalas: approved.reduce((s, b) => s + b.amountHalalas, 0),
      approvedActualHalalas: approved.reduce((s, b) => s + b.actualHalalas, 0),
    },
  }
}

/* ────────────────────────────────────────────────────────────── writes */

export async function createBudget(
  tx: Tx,
  principal: Principal,
  input: BudgetCreate,
  meta: AuditMeta = {},
): Promise<Presented> {
  const account = await loadAccount(tx, input.accountCode)
  if (!account) {
    throw ruleViolated(`The chart of accounts has no account ${input.accountCode}.`, 'accountCode')
  }
  await assertNoTwin(tx, account.code, input.periodStart, input.periodEnd, null)

  const row = await repo.insertBudget(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    code: await nextCode(tx),
    accountId: account.id,
    accountCode: account.code,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    amountHalalas: input.amountHalalas,
    status: 'draft',
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw new Error('budget insert returned nothing')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'budget',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return present(row, account)
}

/** A draft may be corrected; anything past draft is refused, because an
 *  approval covered the figure as it stood. */
export async function updateBudget(
  tx: Tx,
  principal: Principal,
  id: string,
  input: BudgetUpdate,
  meta: AuditMeta = {},
): Promise<Presented> {
  const before = await loadBudget(tx, id, true)
  if (before.version !== input.version) throw conflict('This budget changed since you loaded it.')
  if (before.status !== 'draft') {
    throw conflict(`A ${before.status} budget cannot be edited; only a draft can.`)
  }
  const periodStart = input.periodStart ?? String(before.periodStart)
  const periodEnd = input.periodEnd ?? String(before.periodEnd)
  if (periodStart > periodEnd) {
    throw badRequest('The period must end on or after the day it starts.', 'periodEnd')
  }
  if (periodStart !== String(before.periodStart) || periodEnd !== String(before.periodEnd)) {
    await assertNoTwin(tx, before.accountCode, periodStart, periodEnd, before.id)
  }

  const after = await repo.updateBudgetAtVersion(tx, before.id, before.version, {
    periodStart,
    periodEnd,
    ...(input.amountHalalas !== undefined ? { amountHalalas: input.amountHalalas } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This budget changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'budget',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
  return present(after, await loadAccount(tx, after.accountCode))
}

/* ─────────────────────────────────────────────────────────── lifecycle */

/** The action a transition is, for its permission and its audit row. */
function actionFor(from: BudgetStatus, to: BudgetStatus): BudgetAction {
  if (from === 'draft' && to === 'submitted') return 'submit'
  if (from === 'submitted' && to === 'approved') return 'approve'
  if (from === 'submitted' && to === 'draft') return 'return'
  return 'close'
}

/** The rule checks and the derived columns for one step, after the route's
 *  `authorize` has checked the step's grant. Throws before anything is written
 *  when the caller may not take it. */
function transitionColumns(
  action: BudgetAction,
  principal: Principal,
  before: BudgetRow,
  reason: string | undefined,
): BudgetChanges {
  switch (action) {
    case 'submit':
      return { submittedBy: principal.userId, submittedAt: repo.now() }
    case 'approve':
      /* Ceiling first (against the budgeted amount), then segregation of
       * duties — the order the estimate and claim approvals use. */
      requireApproval(principal, num(before.amountHalalas), 'accounting')
      requireDifferentApprover(principal, before.submittedBy)
      return { approvedBy: principal.userId, approvedAt: repo.now() }
    case 'return':
      if (!reason) throw badRequest('Returning a budget to draft must say why.', 'reason')
      return { submittedBy: null, submittedAt: null }
    case 'close':
      return { closedBy: principal.userId, closedAt: repo.now() }
  }
}

/** Moves a budget one step. A transition not in the table is a 422. The
 *  permission depends on the step, so the route passes `authorize`, called
 *  with the step once it is known and before any rule or write. */
export async function transition(
  tx: Tx,
  principal: Principal,
  id: string,
  input: BudgetTransition,
  authorize: (action: BudgetAction) => void,
  meta: AuditMeta = {},
): Promise<Presented> {
  const before = await loadBudget(tx, id, true)
  const from = before.status as BudgetStatus
  const to = input.to
  if (!canBudgetTransition(from, to)) {
    throw ruleViolated(`A ${from} budget cannot move to ${to}.`, 'to')
  }
  const action = actionFor(from, to)
  authorize(action)
  const set = transitionColumns(action, principal, before, input.reason)

  const after = await repo.updateBudgetAtVersion(tx, before.id, before.version, {
    ...set,
    status: to,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This budget changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: action === 'approve' ? 'approve' : action === 'return' ? 'reject' : 'transition',
    entity: 'budget',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status },
    reason: input.reason ?? null,
    ...meta,
  })
  return present(after, await loadAccount(tx, after.accountCode))
}
