/** FIX-009 · `GET /job-totals?ids=a,b,c` — the authoritative total of each
 *  named job card, for the job-card list — and `GET /job-totals/:id`, one
 *  job card's total with its parts, labour, discount, VAT and credit
 *  (BOARD-007), for the card itself. Both follow the rules below; the second
 *  answers 404 for a card the caller cannot read.
 *
 *  The definition (live invoices net of credit, else the latest approved
 *  estimate, else none) is the contract's, in `entities/job-total.ts`; the
 *  rule lives in `modules/job-totals/job-totals.service.ts` and the queries
 *  beside it. This file is HTTP only.
 *
 *  **Who may ask.** Workshop staff who may read job cards (`jobcards:v`). The
 *  answer then carries only the money the caller may already see elsewhere:
 *  invoice totals with `invoices:v`; estimate totals with `estimates:v` *and*
 *  the "Estimate prices" field not hidden from the role (`FIELD_RULES`), the
 *  same rule that strips `totalHalalas` from `GET /estimates` for a
 *  technician. A role left with neither — QC, technician — gets an empty
 *  answer, not a 403, so the list can simply leave the column out.
 *
 *  Portal logins (`self`, `external`) are refused: a customer reads their own
 *  job through the portal. So is the platform login (`platform`): this is one
 *  workshop's list, and a figure read across tenants does not belong on it.
 *
 *  **Isolation.** The read runs under the caller's RLS, and the service only
 *  counts documents of job cards the caller can read. A job card of another
 *  tenant, or one an own-scoped caller is not assigned to, has no total — the
 *  same answer as a job nobody has quoted, which confirms nothing. */
import type { FastifyInstance } from 'fastify'
import { fieldHidden, jobTotalParams, jobTotalsQuery } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { forbidden } from '../http/errors'
import { STAFF_TOOL_ONLY } from '../http/refusals'
import { principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import { readJobTotalBreakdown, readJobTotals, type TotalsVisibility } from '../modules/job-totals/job-totals.service'
import { parseBody } from './crm-loyalty-common'

function requireWorkshopStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external' || principal.scope === 'platform') {
    throw forbidden(STAFF_TOOL_ONLY)
  }
}

/** Which documents this role may read a total from. */
function visibilityOf(principal: Principal): TotalsVisibility {
  return {
    invoicesVisible: hasPermission(principal, 'invoices', 'v'),
    estimatesVisible:
      hasPermission(principal, 'estimates', 'v') && !fieldHidden('Estimate prices', principal.role),
  }
}

export function registerJobTotalsRoutes(app: FastifyInstance, deps: { db: Database }): void {
  app.get('/job-totals', async (request) => {
    const principal = principalOf(request)
    requireWorkshopStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { ids } = parseBody(jobTotalsQuery, request.query, 'Expected ?ids=<job card ids>.')
    const visibility = visibilityOf(principal)
    if (!visibility.invoicesVisible && !visibility.estimatesVisible) {
      return { ...visibility, totals: [] }
    }
    return withTenant(deps.db, principal, (tx) => readJobTotals(tx, ids, visibility))
  })

  app.get('/job-totals/:id', async (request) => {
    const principal = principalOf(request)
    requireWorkshopStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = parseBody(jobTotalParams, request.params, 'Expected a job card id.')
    return withTenant(deps.db, principal, (tx) => readJobTotalBreakdown(tx, id, visibilityOf(principal)))
  })
}
