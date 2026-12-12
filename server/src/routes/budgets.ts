/** Budgets — plan per account per period, compared with the posted ledger
 *  (BLK-013 wave 2, pack AA — Budget-Management, `drizzle/0067_budgets.sql`).
 *
 *   - GET   /budgets                     every budget, each with its actual
 *   - POST  /budgets                     record a draft            accounting:c
 *   - PATCH /budgets/:id                 edit a draft              accounting:e
 *   - POST  /budgets/:id/transition      move along BUDGET_TRANSITIONS
 *
 *  **Why a bespoke router and not the generic collection.** The list is a
 *  report, not a page of rows: each budget's `actualHalalas` is the natural
 *  movement of its account over its own period, summed from posted journal
 *  lines in SQL — the generic router cannot join that. Every write is either a
 *  draft edit or a lifecycle step with approval authority behind it, which the
 *  generic writer does not model either.
 *
 *  **The lifecycle** is `BUDGET_TRANSITIONS` in `@salis/contract`:
 *   - submit  draft → submitted          accounting:e   stamps submittedBy/At
 *   - approve submitted → approved       accounting:a + the role's SAR ceiling
 *                                        against the budgeted amount + the
 *                                        submitter may not approve (SoD) — the
 *                                        same three checks, in the same order,
 *                                        as the estimate and insurance-claim
 *                                        approvals
 *   - return  submitted → draft          accounting:a, with a reason
 *   - close   approved → closed          accounting:e   stamps closedBy/At
 *  A transition not in the table is a 422. Every timestamp is derived here.
 *  Every write is audited.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import {
  budgetCreate,
  budgetTransition,
  budgetUpdate,
  canBudgetTransition,
  type BudgetStatus,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { budgets, chartOfAccounts, journalEntries, journalLines } from '../db/schema'
import { nextDocumentCode } from '../db/document-sequences'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import {
  requireApproval,
  requireDifferentApprover,
  requirePermission,
} from '../security/permissions'
import { natural, num, resolvePeriod, rows } from '../modules/finance/finance-statements.service'

export interface BudgetDeps {
  db: Database
}

const MODULE = 'accounting'

type BudgetRow = typeof budgets.$inferSelect

function iso(value: Date | string | null): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

interface Presented {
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

function present(row: BudgetRow, account?: { name: string; type: string } | null): Presented {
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

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid budget.', issue?.path.join('.'))
  }
  return parsed.data
}

async function loadAccount(tx: Tx, code: string) {
  const [account] = await tx
    .select({
      id: chartOfAccounts.id,
      code: chartOfAccounts.code,
      name: chartOfAccounts.name,
      type: chartOfAccounts.type,
    })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.code, code), isNull(chartOfAccounts.deletedAt)))
    .limit(1)
  return account ?? null
}

async function loadBudget(tx: Tx, ref: string, forUpdate = false): Promise<BudgetRow> {
  const base = tx
    .select()
    .from(budgets)
    .where(and(isNull(budgets.deletedAt), sql`(${budgets.id} = ${ref} or ${budgets.code} = ${ref})`))
    .limit(1)
  const found = forUpdate ? await base.for('update') : await base
  const row = found[0]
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
  const [twin] = await tx
    .select({ id: budgets.id, code: budgets.code })
    .from(budgets)
    .where(
      and(
        isNull(budgets.deletedAt),
        eq(budgets.accountCode, accountCode),
        eq(budgets.periodStart, periodStart),
        eq(budgets.periodEnd, periodEnd),
        exceptId ? sql`${budgets.id} <> ${exceptId}` : sql`true`,
      ),
    )
    .limit(1)
  if (twin) {
    throw conflict(`Budget ${twin.code} already covers account ${accountCode} for this period.`)
  }
}

/** The action a transition is, for its permission and its audit row. */
function actionFor(from: BudgetStatus, to: BudgetStatus): 'submit' | 'approve' | 'return' | 'close' {
  if (from === 'draft' && to === 'submitted') return 'submit'
  if (from === 'submitted' && to === 'approved') return 'approve'
  if (from === 'submitted' && to === 'draft') return 'return'
  return 'close'
}

export function registerBudgetRoutes(app: FastifyInstance, deps: BudgetDeps): void {
  /* ----------------------------------------------------------- GET /budgets
   * Every budget whose period overlaps the requested one (all of them without
   * a period), each with its actual: the natural-side movement of its account
   * over the budget's own dates, from posted journal lines. Variance is
   * actual − budget. The totals are summed here, over every budget, never by
   * the client over a page. */
  app.get('/budgets', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request.query)
      const overlap: SQL[] = []
      if (period.to) overlap.push(sql`${budgets.periodStart} <= ${period.to}`)
      if (period.from) overlap.push(sql`${budgets.periodEnd} >= ${period.from}`)
      const where = overlap.length ? sql.join(overlap, sql` and `) : sql`true`

      const found = await rows<{
        id: string
        actual_net_debit: number
        account_name: string | null
        account_type: string | null
      }>(tx, sql`
        select
          ${budgets.id} as id,
          max(${chartOfAccounts.name}) as account_name,
          max(${chartOfAccounts.type}) as account_type,
          coalesce(sum(${journalLines.debitHalalas} - ${journalLines.creditHalalas})
            filter (where ${journalEntries.id} is not null), 0)::bigint as actual_net_debit
        from ${budgets}
        left join ${chartOfAccounts}
          on ${chartOfAccounts.code} = ${budgets.accountCode}
         and ${chartOfAccounts.orgId} = ${budgets.orgId}
         and ${chartOfAccounts.deletedAt} is null
        left join ${journalLines}
          on ${journalLines.accountCode} = ${budgets.accountCode}
         and ${journalLines.orgId} = ${budgets.orgId}
         and ${journalLines.deletedAt} is null
        left join ${journalEntries}
          on ${journalEntries.id} = ${journalLines.journalEntryId}
         and ${journalEntries.orgId} = ${journalLines.orgId}
         and ${journalEntries.deletedAt} is null
         and ${journalEntries.status} = 'posted'
         and ${journalEntries.entryDate} between ${budgets.periodStart} and ${budgets.periodEnd}
        where ${budgets.deletedAt} is null and ${where}
        group by ${budgets.id}
      `)
      const actualById = new Map(found.map((r) => [r.id, r]))

      const list = await tx
        .select()
        .from(budgets)
        .where(and(isNull(budgets.deletedAt), where))
        .orderBy(budgets.periodStart, budgets.accountCode)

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
    })
  })

  /* ---------------------------------------------------------- POST /budgets */
  app.post('/budgets', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parse(budgetCreate, request.body)

    const created = await withTenant(deps.db, principal, async (tx) => {
      const account = await loadAccount(tx, input.accountCode)
      if (!account) {
        throw ruleViolated(`The chart of accounts has no account ${input.accountCode}.`, 'accountCode')
      }
      await assertNoTwin(tx, account.code, input.periodStart, input.periodEnd, null)

      const [row] = await tx
        .insert(budgets)
        .values({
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
        .returning()
      if (!row) throw new Error('budget insert returned nothing')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'budget',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return present(row, account)
    })
    reply.code(201)
    return created
  })

  /* ------------------------------------------------------- PATCH /budgets/:id
   * A draft may be corrected; anything past draft is refused, because an
   * approval covered the figure as it stood. */
  app.patch('/budgets/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parse(budgetUpdate, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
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

      const [after] = await tx
        .update(budgets)
        .set({
          periodStart,
          periodEnd,
          ...(input.amountHalalas !== undefined ? { amountHalalas: input.amountHalalas } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          updatedBy: principal.userId,
        })
        .where(and(eq(budgets.id, before.id), eq(budgets.version, before.version)))
        .returning()
      if (!after) throw conflict('This budget changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'budget',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
      return present(after, await loadAccount(tx, after.accountCode))
    })
  })

  /* ------------------------------------------- POST /budgets/:id/transition */
  app.post('/budgets/:id/transition', async (request) => {
    const principal = principalOf(request)
    const input = parse(budgetTransition, request.body)
    const { id } = request.params as { id: string }

    /* The permission depends on the step; `v` first so a role with no ledger
     * access at all is refused before anything is read. */
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadBudget(tx, id, true)
      const from = before.status as BudgetStatus
      const to = input.to
      if (!canBudgetTransition(from, to)) {
        throw ruleViolated(`A ${from} budget cannot move to ${to}.`, 'to')
      }
      const action = actionFor(from, to)
      const set = transitionColumns(action, principal, before, input.reason)

      const [after] = await tx
        .update(budgets)
        .set({ ...set, status: to, updatedBy: principal.userId })
        .where(and(eq(budgets.id, before.id), eq(budgets.version, before.version)))
        .returning()
      if (!after) throw conflict('This budget changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: action === 'approve' ? 'approve' : action === 'return' ? 'reject' : 'transition',
        entity: 'budget',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status },
        reason: input.reason ?? null,
        ...metaOf(request),
      })
      return present(after, await loadAccount(tx, after.accountCode))
    })
  })
}

/** The permission check and the derived columns for one step. Throws before
 *  anything is written when the caller may not take it. */
function transitionColumns(
  action: 'submit' | 'approve' | 'return' | 'close',
  principal: Principal,
  before: BudgetRow,
  reason: string | undefined,
): Partial<typeof budgets.$inferInsert> {
  switch (action) {
    case 'submit':
      requirePermission(principal, MODULE, 'e')
      return { submittedBy: principal.userId, submittedAt: sql`now()` as unknown as Date }
    case 'approve':
      requirePermission(principal, MODULE, 'a')
      /* Ceiling first (against the budgeted amount), then segregation of
       * duties — the order the estimate and claim approvals use. */
      requireApproval(principal, num(before.amountHalalas), MODULE)
      requireDifferentApprover(principal, before.submittedBy)
      return { approvedBy: principal.userId, approvedAt: sql`now()` as unknown as Date }
    case 'return':
      requirePermission(principal, MODULE, 'a')
      if (!reason) throw badRequest('Returning a budget to draft must say why.', 'reason')
      return { submittedBy: null, submittedAt: null }
    case 'close':
      requirePermission(principal, MODULE, 'e')
      return { closedBy: principal.userId, closedAt: sql`now()` as unknown as Date }
  }
}
