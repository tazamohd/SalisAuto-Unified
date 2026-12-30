/** Job core C1: estimate versions, supplements and the payer's decisions.
 *  Registered from `estimates.ts`.
 *
 *    GET   /estimates/:id/versions                  estimates:v   every version, lines, totals, approvals
 *    POST  /estimates/:id/versions                  estimates:e   a revision (supersedes the undecided base)
 *    POST  /estimates/:id/supplements               estimates:e   extra work found during repair
 *    POST  /estimate-versions/:id/send              estimates:e   draft → sent (the payer may auto-approve)
 *    POST  /estimate-versions/:id/request-revision  estimates:a   sent → revision_requested
 *    POST  /estimate-versions/:id/decisions         estimates:a   the payer's decision on lines
 *
 *  A decision is recorded against the caller, with the time and the channel:
 *  `portal` for a payer signed in from outside (external or self scope),
 *  `app` for garage staff recording it. `auto` is never a caller's to claim.
 *  A fleet or insurer version is the payer's alone: staff may not decide it
 *  (`decideAsCaller`); a fleet's portal manager decides it with `portalcustomer:e`.
 *  Prices are the "Estimate prices" field rule's: a role it hides them from
 *  reads the work through `/jobs/:id/work-lines` instead. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  estimateVersionCreate,
  fieldHidden,
  lineDecisionsBody,
  versionRevisionBody,
  type ApprovalChannel,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { requireStaff } from '../security/staff'
import {
  createSupplement,
  createVersion,
  decideAsCaller,
  listVersions,
  requestRevision,
  sendVersion,
} from '../services/jobcore/versions'
import type { RouteDeps } from './collections'
import { CUSTOMER, requirePersona } from './portal'

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } } }, body: unknown, what: string): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? `Invalid ${what}.`, issue?.path.map(String).join('.'))
  }
  return parsed.data
}

function refusePriceHidden(principal: Principal): void {
  if (fieldHidden('Estimate prices', principal.role)) {
    throw forbidden({
      en: 'Estimate prices are not shown to your role. The agreed work is on the job card’s work lines.',
      ar: 'لا تظهر أسعار التقدير لدورك. العمل المتفق عليه موجود في بنود عمل بطاقة العمل.',
    })
  }
}

export function channelOf(principal: Principal): ApprovalChannel {
  return principal.scope === 'external' || principal.scope === 'self' ? 'portal' : 'app'
}

const idOf = (request: FastifyRequest) => (request.params as { id: string }).id

export function registerEstimateVersionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/estimates/:id/versions', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'estimates', 'v')
    refusePriceHidden(principal)
    return withTenant(deps.db, principal, async (tx) => ({ rows: await listVersions(tx, idOf(request)) }))
  })

  app.post('/estimates/:id/versions', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'estimates', 'e')
    const body = parse(estimateVersionCreate, request.body, 'version')
    const created = await withTenant(deps.db, principal, (tx) =>
      createVersion(tx, principal, { estimateId: idOf(request), lines: body.lines, note: body.note ?? null, supplementary: false }, metaOf(request)),
    )
    reply.code(201)
    return created
  })

  app.post('/estimates/:id/supplements', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'estimates', 'e')
    const body = parse(estimateVersionCreate, request.body, 'supplement')
    const created = await withTenant(deps.db, principal, (tx) =>
      createSupplement(tx, principal, { estimateId: idOf(request), lines: body.lines, note: body.note ?? null }, metaOf(request)),
    )
    reply.code(201)
    return created
  })

  app.post('/estimate-versions/:id/send', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'estimates', 'e')
    return withTenant(deps.db, principal, (tx) => sendVersion(tx, principal, idOf(request), metaOf(request)))
  })

  app.post('/estimate-versions/:id/request-revision', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'estimates', 'a')
    const body = parse(versionRevisionBody, request.body, 'revision request')
    return withTenant(deps.db, principal, (tx) => requestRevision(tx, principal, idOf(request), body.note, metaOf(request)))
  })

  app.post('/estimate-versions/:id/decisions', async (request) => {
    const principal = principalOf(request)
    /* Staff record a decision with approve authority on estimates. A payer
     * signed in on its portal holds the portal's edit authority instead; which
     * payer it is, and whether it may decide this version, is the service's. */
    if (principal.scope === 'self') requirePersona(principal, CUSTOMER, 'e')
    else requirePermission(principal, 'estimates', 'a')
    const body = parse(lineDecisionsBody, request.body, 'decision')
    return withTenant(deps.db, principal, (tx) => decideAsCaller(tx, principal, idOf(request), body, metaOf(request)))
  })
}
