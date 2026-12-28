/** `GET /workshop/qc/summary` — the Quality Control screen's read model
 *  (F-045, MVP-12).
 *
 *  The screen shows checks in a month, right-first-time, returns to repair,
 *  turnaround from repair to sign-off, and the recent decisions with the job,
 *  vehicle, technician and inspector. Every one of those is already recorded:
 *  a QC decision is the move out of the `qc` stage in the append-only audit
 *  trail, written by `POST /jobs/:id/transition` in the same transaction that
 *  moves the job. This route reads that record; it adds no table, for the
 *  reason `@salis/contract`'s `quality-control.ts` gives — a second store would
 *  be a second answer to the question `/workshop/qc/results` and
 *  `/reports/workshop` already answer from the trail.
 *
 *  Scoping. The audit log is org-scoped by RLS, and every read here also names
 *  the caller's org explicitly, so a `platform` principal (whose RLS admits
 *  every tenant) still gets one organization's numbers rather than all of
 *  them summed. The join to `job_cards` is what narrows further: it runs under
 *  the caller's RLS, so a branch-scoped inspector counts only their branch's
 *  decisions and a technician only the jobs assigned to them. A customer or a
 *  supplier login is refused outright — this is a workshop staff view, and it
 *  names the staff who made each decision.
 *
 *  It sits beside the other top-level route files, not under `workshop-ops/`,
 *  because `tools/docs` catalogues endpoints from `server/src/routes/*.ts`
 *  only, and an endpoint the API catalogue cannot see is one nobody can find.
 *
 *  Indexes. The month window filters `audit_log` on `audit_ts_idx`
 *  (org_id, ts); the per-decision hand-over and first-decision lookups probe
 *  `audit_entity_idx` (org_id, entity, entity_id). No new index is needed.
 *
 *  The rules live in `modules/quality-control/quality-control.service.ts` and
 *  the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { qcSummaryQuery, type QcSummary } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { forbidden } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as qualityControl from '../modules/quality-control/quality-control.service'
import type { RouteDeps } from './collections'
import { parseBody } from './workshop-ops/shared'

function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Quality control is a workshop staff view.',
      ar: 'صفحة مراقبة الجودة مخصصة لموظفي الورشة.',
    })
  }
}

export function registerQualityControlRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop/qc/summary', async (request): Promise<QcSummary> => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    requireStaff(principal)
    const query = parseBody(qcSummaryQuery, request.query, 'Invalid quality-control query.')
    return withTenant(deps.db, principal, (tx) => qualityControl.summary(tx, principal, query))
  })
}
