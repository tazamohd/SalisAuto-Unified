/** Sales targets — a revenue goal per organization per period, compared with
 *  the invoices actually raised over that period (V5-10 — Sales Management,
 *  `drizzle/0090_sales_targets.sql`).
 *
 *   - GET    /sales-targets        every target, each with its achievement   invoices:v
 *   - POST   /sales-targets        record a target                           invoices:c
 *   - PATCH  /sales-targets/:id    edit a target (optimistic version lock)    invoices:e
 *   - DELETE /sales-targets/:id    soft-delete a target                       invoices:d
 *
 *  **Why a bespoke router and not the generic collection.** The list is a
 *  report, not a page of rows: each target's `achievementHalalas` is the sum
 *  of the organization's invoices over the target's own period, computed in
 *  SQL — the generic router cannot join that, and §5b forbids a client summing
 *  a page of invoices into a period total.
 *
 *  **The achievement is the repo's own revenue figure, not a new one.** It
 *  sums `total_halalas` over invoices whose status is a real sale — the same
 *  exclusion the VAT return uses (`finance-reports.ts`: `status not in
 *  ('draft','cancelled','pending_clearance','rejected')`) — placed in the
 *  period by tax point: `issued_at` read as Riyadh local days, half-open so
 *  the last day is whole. A draft is not money anyone owes; a cancelled or
 *  rejected document is not a sale.
 *
 *  **Scope.** Targets are organization-owned (`branch_id` null), so every
 *  branch sees them. Invoices are read under the caller's RLS, so a
 *  branch-scoped caller's achievement is its own branch's invoices; the
 *  response says which scope it is (`achievementScope`), exactly as
 *  `routes/budgets.ts` labels its actuals.
 *
 *  Gated on `invoices` — the module the Sales-Management screen already maps to
 *  (`app/src/data/generated/rbac.ts`), so no cell of the RBAC matrix moves.
 *  Every write is audited.
 *
 *  The rules live in `modules/sales-targets/sales-targets.service.ts` and the
 *  queries in `modules/sales-targets/sales-targets.repository.ts`; this file
 *  is the HTTP side.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { salesTargetCreate, salesTargetUpdate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as salesTargets from '../modules/sales-targets/sales-targets.service'

export interface SalesTargetDeps {
  db: Database
}

const MODULE = 'invoices'

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid sales target.', issue?.path.join('.'))
  }
  return parsed.data
}

export function registerSalesTargetRoutes(app: FastifyInstance, deps: SalesTargetDeps): void {
  /* ------------------------------------------------------ GET /sales-targets
   * Every target, each with its achievement: the invoiced sales over the
   * target's own period, by tax point, summed in SQL. A left join so a target
   * with no sales yet reports zero rather than vanishing. The totals are summed
   * here, over every target, never by the client over a page. */
  app.get('/sales-targets', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) => salesTargets.report(tx, principal))
  })

  /* ----------------------------------------------------- POST /sales-targets */
  app.post('/sales-targets', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parse(salesTargetCreate, request.body)

    const created = await withTenant(deps.db, principal, (tx) =>
      salesTargets.createTarget(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return created
  })

  /* --------------------------------------------------- PATCH /sales-targets/:id */
  app.patch('/sales-targets/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parse(salesTargetUpdate, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) =>
      salesTargets.updateTarget(tx, principal, id, input, metaOf(request)),
    )
  })

  /* -------------------------------------------------- DELETE /sales-targets/:id
   * A soft delete: the row stays for the audit trail, out of every read behind
   * `deleted_at is null`. */
  app.delete('/sales-targets/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'd')
    const { id } = request.params as { id: string }

    await withTenant(deps.db, principal, (tx) => salesTargets.deleteTarget(tx, principal, id, metaOf(request)))
    reply.code(204)
  })
}
