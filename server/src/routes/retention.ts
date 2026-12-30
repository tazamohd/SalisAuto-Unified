/** Data retention — the policies, the runs, and "run now" (V5-04, P0-16).
 *
 *  Four named actions, and nothing else:
 *
 *    - GET  /retention/policies              the taxonomy with this tenant's policies, and the last run
 *    - PUT  /retention/policies/:dataClass   set one class's policy
 *    - GET  /retention/runs                  the recent runs with their per-class items
 *    - POST /retention/runs                  run retention now
 *
 *  **Gated on the `admin` module** — read `v`, write `e`. That puts reads with
 *  `owner`, `superadmin` and `manager`, and writes with `owner` and
 *  `superadmin` only, which is the audience a data-retention policy should
 *  have: the person who answers for the tenant's data, not whoever happens to
 *  be on the front desk. The portal scopes are refused outright before the
 *  grant is even checked, for the reason `document-verification.ts` states —
 *  a module grant a customer role happens to hold must not become a way into
 *  a staff-only surface.
 *
 *  **An exempt class is a 422, not a 404.** A policy on a class the law
 *  requires us to keep is refused with the class's own reason in both
 *  languages, because "you may not set this" and "there is no such thing" are
 *  different answers and the screen shows the first one as an explanation
 *  beside a disabled control.
 *
 *  **"Run now" does exactly what the nightly job does.** It calls the same
 *  engine with `trigger: 'manual'`, so an administrator testing a policy sees
 *  the behaviour they will get tonight rather than an approximation of it.
 *  It is gated on `e`, not `v`: it erases data.
 *
 *  Every policy write is audited, with the before and after state, so a change
 *  to a retention period can be traced to the person who made it — and the
 *  audit trail is itself an exempt class, so no policy can trim the evidence.
 *
 *  The rules live in `modules/retention/retention.service.ts` and the
 *  queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { retentionPolicyUpsert } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { principalOf } from '../http/context'
import { forbidden } from '../http/errors'
import { requirePermission } from '../security/permissions'
import { registerDefaultErasers } from '../retention/registry'
import { purgeErasedFiles } from '../retention/erased-files'
import { runRetentionForOrg } from '../retention/service'
import * as retention from '../modules/retention/retention.service'
import type { MediaStore } from '../storage/media'
import type { RouteDeps } from './collections'

const MODULE = 'admin'

export interface RetentionRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

/** Refuses the portal scopes outright. See the file header. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Data retention is an administrative view.',
      ar: 'صفحة الاحتفاظ بالبيانات مخصصة للإدارة.',
    })
  }
}

export function registerRetentionRoutes(app: FastifyInstance, deps: RetentionRouteDeps): void {
  /* The erasers this build ships with. Registered at route setup so "run now"
   * and the nightly job see the same set. */
  registerDefaultErasers()

  /* ------------------------------------------------------- policies + last run */
  app.get('/retention/policies', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) => retention.overview(tx))
  })

  /* --------------------------------------------------------- set one policy */
  app.put('/retention/policies/:dataClass', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { dataClass } = request.params as { dataClass: string }
    retention.requireConfigurableClass(dataClass)

    const body = retentionPolicyUpsert.parse(request.body)
    retention.checkPolicyBody(body)

    return withTenant(deps.db, principal, (tx) => retention.setPolicy(tx, principal, dataClass, body))
  })

  /* ------------------------------------------------------------- run history */
  app.get('/retention/runs', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) => retention.runHistory(tx))
  })

  /* ----------------------------------------------------------------- run now */
  app.post('/retention/runs', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    /* `e`, not `v`: this erases data. */
    requirePermission(principal, MODULE, 'e')

    const summary = await runRetentionForOrg({
      db: deps.db,
      principal,
      trigger: 'manual',
      log: request.log,
    })
    /* A bounded batch, because someone is waiting; the nightly job does the rest. */
    await purgeErasedFiles({ db: deps.db, principal, mediaStore: deps.mediaStore, log: request.log, limit: 25 })

    const run = await withTenant(deps.db, principal, (tx) => retention.latestRun(tx))

    reply.code(201)
    return { run, summary: { runId: summary.runId, status: summary.status } }
  })
}
