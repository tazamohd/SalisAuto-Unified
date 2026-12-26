/** The unified approval queue — one read the ApprovalInbox operates on (F-029).
 *
 *  Before this, the inbox operated on estimates alone, by listing them and
 *  filtering client-side. That does not scale to the queue the design shows,
 *  which mixes estimates, requisitions, purchase orders, insurance claims,
 *  leave requests and fleet contract revisions.
 *  This endpoint aggregates them into one uniform shape.
 *
 *  Three design commitments make the later sources additive rather than
 *  breaking:
 *
 *  1. **Every row is the same `ApprovalItem`.** A `kind` discriminates the
 *     source, but the fields a screen renders — reference, title, amount,
 *     submitter, and the caller's approval standing — are the same for all of
 *     them. Adding a source is adding rows, not a new response shape. The two
 *     descriptive fields are deliberately generic: `party` is whoever the
 *     document is with (a customer, a supplier, a requester, an insurer) and
 *     `subject` is what it is about (a vehicle, a department, a policy). An
 *     estimate's customer does not become a purchase order's "customerName".
 *  2. **The approval standing is computed per caller.** Each row carries
 *     `amountHalalas` and `module`, which is exactly what the client's own
 *     `canApprove` needs, plus the server's honest answer (`canApprove`,
 *     `withinCeiling`, `isSubmitter`) so the two cannot disagree (F-002). The
 *     submitter of a document may not approve it (F-004 submitter half), so
 *     `isSubmitter` forces `canApprove` false even for an owner.
 *  3. **Each row names its own action.** `approvePath` and `rejectPath` are the
 *     endpoints that actually decide *this* row. Without them a mixed queue
 *     forces the client to re-derive the route from `kind`, and the first thing
 *     it got wrong was posting every decision to `/estimates/:id/approve`.
 *     `rejectPath` is null where the source has no reject endpoint. Where one
 *     endpoint takes both decisions (a contract revision), `approveBody` and
 *     `rejectBody` carry the word that tells them apart.
 *
 *  Gated on `approvals:v` — the module the ApprovalInbox declares. A source is
 *  only folded in when the caller also holds view on that source's own module,
 *  so an approver who may see the queue but not estimates sees no estimate rows
 *  rather than a leak. Leave requests and contract revisions ask for more: they
 *  are folded in only for a caller who may decide them, because a leave reason
 *  is personal.
 *
 *  **Multi-step approval (V5-09).** Requisitions may walk an approval chain
 *  (`workflow/runner.ts`) when their organization has drawn one. A chain needs
 *  no fourth design commitment and no new row shape: a requisition mid-chain
 *  is still `submitted`, so it stays in this queue until the chain completes,
 *  and commitment 2 already says the standing is the server's honest answer —
 *  which now means `canApprove` requires the caller to hold the *current*
 *  step's role as well. The `workflow` block beside it exists so a screen can
 *  say which signature the row is waiting on instead of only greying out a
 *  button. Rows from a source with no runner carry `workflow: null`.
 *
 *  ### What is deliberately not here
 *
 *  **Payroll runs.** A draft run moves to `posted` through
 *  `POST /payroll/runs/:id/post`, which `routes/payroll.ts` gates on `hr:e` and
 *  documents as "an edit of the run, not an approval against a ceiling". There
 *  is no approve endpoint, no ceiling and no submitter check to report, so a
 *  payroll row in this queue would carry an approval standing the server does
 *  not enforce and an action the client could not take. It is left out until
 *  payroll posting is modelled as an approval, rather than shown as one.
 *
 *  **Journal entries.** Postings are written by `accounting/posting.ts` as part
 *  of the business event that caused them; nothing holds them pending a human.
 *
 *  The rules — which rows each source contributes, and the caller's standing on
 *  each — live in `modules/approvals/approvals.service.ts`; the queries in
 *  `modules/approvals/approvals.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as approvals from '../modules/approvals/approvals.service'
import type { RouteDeps } from './collections'

export function registerApprovalRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/approvals', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'approvals', 'v')

    return withTenant(deps.db, principal, (tx) => approvals.queue(tx, principal))
  })
}
