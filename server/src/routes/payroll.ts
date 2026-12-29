/** Payroll posting: freeze a draft run's totals from its lines.
 *
 *  The `payrollRuns` and `payrollLines` collections are writable through the
 *  generic router while a run is a draft (registry.ts / writers.ts). The two
 *  operations that are not a plain edit live here:
 *
 *   - draft — POST /payroll/runs/:id/draft  fill the run's lines from the roster
 *   - post — POST /payroll/runs/:id/post   draft → posted
 *
 *  Posting sums the run's lines (gross, allowances, deductions, net — every
 *  figure integer halalas, the sums computed in SQL over the tenant), writes
 *  them onto the run, stamps `posted_at`/`posted_by`, and moves the status to
 *  `posted`. **A posted run cannot be reopened or edited** (§5b invariant):
 *  posting again is refused here, and the writers refuse edits to a posted run
 *  or its lines. The transition is audited.
 *
 *  Drafting is gated on `hr:e`. Posting commits the month's payroll, so it is
 *  an approval: `hr:a`, the run's cost within the caller's ceiling, and a
 *  different person from everyone who created the run or edited it or its
 *  lines. One exception, audited as such: an owner may post their own run when
 *  no other active account could (no second owner, no HR account, and nobody
 *  else given the approve grant). A month after the organization's current one is refused, when the
 *  run is created and again when it is posted.
 *
 *  **The ledger.** Posting a run also posts it to the general ledger, in the
 *  same transaction: Dr 6100 Salaries & Wages (gross + allowances) / Cr 2200
 *  Salaries Payable (net) and Cr 2210 Payroll Deductions Payable (deductions),
 *  dated the last day of the period (accrual). The figures are the ones frozen
 *  onto the run a few lines earlier, so the run and its entry cannot disagree.
 *  If the posting fails the run stays a draft. The event → account mapping is
 *  normative in `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md`.
 *
 *  The rules live in `modules/payroll/payroll.service.ts` and the queries in
 *  its repository.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import * as payroll from '../modules/payroll/payroll.service'
import { presentRow, type RouteDeps } from './collections'

const PAYROLL_MODULE = 'hr'

function runDef() {
  const found = collectionByKey('payrollRuns')
  if (!found) throw new Error('collection "payrollRuns" is not registered')
  return found
}

export function registerPayrollRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* Drafting a run writes its lines: one per active employee, each from that
   * employee's salary. It is an edit of the run's content, so it carries
   * `hr:e` — the edit grant the HR manager and the owner hold. */
  app.post('/payroll/runs/:id/draft', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, PAYROLL_MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await payroll.draftPayrollRun(tx, principal, id, metaOf(request))
      return presentRow(runDef(), principal, after as Record<string, unknown>)
    })
  })

  app.post('/payroll/runs/:id/post', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, PAYROLL_MODULE, 'a')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await payroll.postPayrollRun(tx, principal, id, metaOf(request))
      return presentRow(runDef(), principal, after as Record<string, unknown>)
    })
  })
}
