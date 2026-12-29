/** Auto-reorder: which rules are due, and turning the due ones into **draft**
 *  requisitions (BLK-013 wave 2, pack AB — `Parts-Auto-Reorder`,
 *  `Automated-Reordering`).
 *
 *  `GET  /procurement/reorder/status`    every live rule, joined to its part's
 *                                         stock and to any open document that
 *                                         already carries the SKU
 *  `POST /procurement/reorder/evaluate`  drafts one requisition per due rule
 *
 *  **What "due" means, precisely.** A rule is due when it is `active`, its part
 *  is live, and the part's available stock — `on_hand - reserved`, the same
 *  figure `parts`' own `present()` calls `available` — is at or below the
 *  rule's recorded `reorder_point`. Both numbers are recorded; nothing here is
 *  a threshold the code chose.
 *
 *  **What "already covered" means.** A due rule is skipped when an open
 *  document already carries its SKU: a requisition that is `draft`,
 *  `submitted` or `approved` (an `ordered` one has a purchase order, checked
 *  next), or a purchase order that is `draft`, `approved`, `sent` or
 *  `receiving` with a line still short of its ordered quantity. Existence, not
 *  quantity: whether an open order for 5 is enough is a purchasing judgement,
 *  and the screen names the covering document so a person can make it rather
 *  than this route second-guessing it. This is also what makes the evaluation
 *  idempotent — the draft a run creates is the open requisition the next run
 *  finds.
 *
 *  **What it creates, and what it never does.** One draft requisition per due
 *  rule, through the same table, code sequence and line model
 *  `modules/procurement/procurement.service.ts` uses for a hand-raised one: `status = 'draft'`,
 *  `approvedBy = null`, `submittedBy` = the person who ran the evaluation (the
 *  raiser, exactly as the manual create records it, so segregation of duties
 *  still stops them approving it). It never submits, approves, raises a
 *  purchase order or contacts a supplier. Those are human steps on the draft.
 *
 *  **Priced from the record or not at all.** The estimated unit price is the
 *  last purchase-order price recorded for the SKU. With none, the estimate is
 *  zero and the requisition's notes say so; the part's cost is deliberately
 *  *not* used, because `FIELD_RULES` hides "Part cost / margin" from roles —
 *  a supplier among them — that can read requisitions.
 *
 *  **Needed-by from configuration.** `procurement.reorderLeadTimeDays`
 *  (`[D]` D-030). Unset, drafts carry no needed-by date rather than a guessed
 *  one, and the status response says the lead time is not configured.
 *
 *  **Concurrency.** Two evaluations at once would each see no draft and both
 *  create one. A transaction-scoped advisory lock keyed on the organization
 *  serialises them, so the second waits, then finds the first one's drafts and
 *  skips as covered.
 *
 *  RBAC: status needs `inventory:v` and `procurement:v` (it shows stock and
 *  requisition codes side by side); evaluate additionally needs
 *  `procurement:c`, the grant a hand-raised requisition needs. No cell in the
 *  matrix moved.
 *
 *  The rules live in `modules/reorder/reorder.service.ts`; the queries in
 *  `modules/reorder/reorder.repository.ts`. */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { forbidden } from '../http/errors'
import { STAFF_VIEW_ONLY } from '../http/refusals'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as reorder from '../modules/reorder/reorder.service'

/** These are the workshop's own purchasing views. A portal principal — a
 *  supplier (`external`) or a customer (`self`) — may hold `procurement:v` or
 *  `inventory:v` for its portal's own reads, but a cross-supplier task list,
 *  spend report or reorder position is not its business, whatever its row
 *  scope. Refused outright rather than left to row narrowing. */
function requireStaff(principal: { scope: string }): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden(STAFF_VIEW_ONLY)
  }
}

export function registerReorderRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/procurement/reorder/status', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    requirePermission(principal, 'procurement', 'v')

    return withTenant(deps.db, principal, (tx) => reorder.status(tx, principal))
  })

  app.post('/procurement/reorder/evaluate', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    requirePermission(principal, 'procurement', 'v')
    requirePermission(principal, 'procurement', 'c')

    return withTenant(deps.db, principal, (tx) => reorder.evaluate(tx, principal, metaOf(request)))
  })
}
