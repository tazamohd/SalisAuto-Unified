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
 *
 *  The rules live in `modules/budgets/budgets.service.ts` and the queries in
 *  `budgets.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { budgetCreate, budgetTransition, budgetUpdate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as budgets from '../modules/budgets/budgets.service'
import type { BudgetAction } from '../modules/budgets/budgets.service'

export interface BudgetDeps {
  db: Database
}

const MODULE = 'accounting'

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid budget.', issue?.path.join('.'))
  }
  return parsed.data
}

export function registerBudgetRoutes(app: FastifyInstance, deps: BudgetDeps): void {
  /* ----------------------------------------------------------- GET /budgets
   * Every budget whose period overlaps the requested one, each with its
   * actual and variance, and the totals over all of them
   * (`budgets.report`). */
  app.get('/budgets', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => budgets.report(tx, principal, request.query))
  })

  /* ---------------------------------------------------------- POST /budgets */
  app.post('/budgets', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parse(budgetCreate, request.body)

    const created = await withTenant(deps.db, principal, (tx) =>
      budgets.createBudget(tx, principal, input, metaOf(request)),
    )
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

    return withTenant(deps.db, principal, (tx) =>
      budgets.updateBudget(tx, principal, id, input, metaOf(request)),
    )
  })

  /* ------------------------------------------- POST /budgets/:id/transition */
  app.post('/budgets/:id/transition', async (request) => {
    const principal = principalOf(request)
    const input = parse(budgetTransition, request.body)
    const { id } = request.params as { id: string }

    /* The permission depends on the step; `v` first so a role with no ledger
     * access at all is refused before anything is read. */
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) =>
      budgets.transition(tx, principal, id, input, (action) => requireStep(principal, action), metaOf(request)),
    )
  })
}

/** The permission one step needs, checked by the service once the step is
 *  known and before anything is written. The approval ceiling and the
 *  segregation-of-duties check that follow it are in the service. */
function requireStep(principal: Principal, action: BudgetAction): void {
  switch (action) {
    case 'submit':
      requirePermission(principal, MODULE, 'e')
      return
    case 'approve':
      requirePermission(principal, MODULE, 'a')
      return
    case 'return':
      requirePermission(principal, MODULE, 'a')
      return
    case 'close':
      requirePermission(principal, MODULE, 'e')
      return
  }
}
