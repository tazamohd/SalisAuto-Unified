/** The three self-service portals' own data (BLK-013 wave 2, pack AE): HTTP.
 *
 *    /portal/customer/*     the customer    — `portalcustomer`, scope `self`
 *    /portal/technician/*   the technician  — `portaltech`,     scope `own`
 *    /portal/supplier/*     the supplier    — `portalsupplier`, scope `external`
 *
 *    GET /portal/technician/job-summary   the technician's own job counts
 *    /crm/portal-messages   the service desk's side of the customer thread (`crm`)
 *
 *  This file parses, checks who may call, and shapes the reply. What each
 *  endpoint does is `modules/portal/portal.service.ts`; the queries are
 *  `modules/portal/portal.repository.ts`. Which rows are "mine" is decided by
 *  the database's row-level policies, not by either — see the service header.
 *
 *  **The persona gate.** Each portal needs its module *and* its persona's
 *  scope. Owners, managers and advisors hold `v` on the portal modules so they
 *  can open the screens, but they are not a customer, a technician or a
 *  supplier: under their `all`/`branch` scope the same `select` would return
 *  the branch, not a person. So a staff principal is refused 403 here, however
 *  wide its grants — "my own" has no meaning for it. `requirePersona` and the
 *  persona constants are exported: the fleet-portal, gate-pass and
 *  part-requests routes use the same gate. */
import type { FastifyInstance } from 'fastify'
import {
  portalMessageCreate,
  portalProfileUpdate,
  portalReviewCreate,
  portalStaffReply,
  type DataScope,
} from '@salis/contract'
import { LOW_REVIEW_MAX } from '@salis/contract/rules'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { events, type Notifier } from '../notifications/events'
import * as portal from '../modules/portal/portal.service'
import { listOwnPartRequests } from '../modules/part-requests/part-requests.service'
import * as technicianJobs from '../modules/technician-jobs/technician-jobs.service'
import { requirePermission, type GrantAction } from '../security/permissions'

export { iso, ownCustomer, type OwnCustomer } from '../modules/portal/portal.service'

export interface PortalDeps {
  db: Database
  notifier?: Notifier
}

/* ------------------------------------------------------------ the personas */

export interface Persona {
  module: 'portalcustomer' | 'portaltech' | 'portalsupplier'
  scope: DataScope
  who: string
  whoAr: string
}

export const CUSTOMER: Persona = { module: 'portalcustomer', scope: 'self', who: 'customer', whoAr: 'العميل' }
export const TECHNICIAN: Persona = { module: 'portaltech', scope: 'own', who: 'technician', whoAr: 'الفني' }
const SUPPLIER: Persona = { module: 'portalsupplier', scope: 'external', who: 'supplier', whoAr: 'المورّد' }

/** The module grant, then the persona. A role without the module is refused by
 *  `requirePermission` in the usual words; a role with it but the wrong scope
 *  is staff previewing a portal, and is told this data is somebody's own. */
export function requirePersona(principal: Principal, persona: Persona, action: GrantAction): void {
  requirePermission(principal, persona.module, action)
  if (principal.scope !== persona.scope) {
    throw forbidden(
      {
        en: `This is the ${persona.who}'s own portal, so it has no records for your role.`,
        ar: `هذه بوابة ${persona.whoAr}، لذا لا توجد فيها سجلات لدورك.`,
      },
      `This is the ${persona.who}'s own portal. The ${principal.role} role is not a ${persona.who}, so it has no rows of its own here.`,
    )
  }
}

export function parse<T>(
  schema: {
    safeParse(
      v: unknown,
    ): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } }
  },
  body: unknown,
): T {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'The request failed validation.', issue?.path.map(String).join('.') || undefined)
  }
  return parsed.data
}

/* ---------------------------------------------------------------- customer */

function registerCustomerRoutes(app: FastifyInstance, deps: PortalDeps): void {
  app.get('/portal/customer/profile', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, (tx) => portal.customerProfile(tx))
  })

  app.patch('/portal/customer/profile', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'e')
    const body = parse(portalProfileUpdate, request.body)
    return withTenant(deps.db, principal, (tx) => portal.updateCustomerProfile(tx, principal, body, metaOf(request)))
  })

  app.get('/portal/customer/reminders', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, (tx) => portal.customerReminders(tx, principal))
  })

  app.get('/portal/customer/summary', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, (tx) => portal.customerSummary(tx))
  })

  app.get('/portal/customer/reviews', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, (tx) => portal.customerReviews(tx))
  })

  app.post('/portal/customer/reviews', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'c')
    const body = parse(portalReviewCreate, request.body)
    const { review, branchId } = await withTenant(deps.db, principal, (tx) =>
      portal.createReview(tx, principal, body, metaOf(request)),
    )
    if (review.rating <= LOW_REVIEW_MAX) {
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId, actorUserId: principal.userId },
        events.lowReview(review.rating, review.jobCode),
        metaOf(request),
      )
    }
    reply.code(201)
    return review
  })

  app.get('/portal/customer/messages', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, (tx) => portal.customerMessages(tx))
  })

  app.post('/portal/customer/messages', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'c')
    const body = parse(portalMessageCreate, request.body)
    const created = await withTenant(deps.db, principal, (tx) =>
      portal.postCustomerMessage(tx, principal, body, metaOf(request)),
    )
    reply.code(201)
    return created
  })
}

/* ---------------------------------------------------- staff side of a thread */

function registerStaffReplyRoutes(app: FastifyInstance, deps: PortalDeps): void {
  app.get<{ Querystring: { customerId?: string } }>('/crm/portal-messages', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const customerId = typeof request.query.customerId === 'string' ? request.query.customerId : undefined
    return withTenant(deps.db, principal, (tx) => portal.staffMessages(tx, customerId))
  })

  app.post('/crm/portal-messages', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const body = parse(portalStaffReply, request.body)
    const created = await withTenant(deps.db, principal, (tx) =>
      portal.postStaffReply(tx, principal, body, metaOf(request)),
    )
    reply.code(201)
    return created
  })
}

/* -------------------------------------------------------------- technician */

function registerTechnicianRoutes(app: FastifyInstance, deps: PortalDeps): void {
  app.get('/portal/technician/parts', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const parts = await portal.technicianParts(tx)
      /* The technician's own requests for more parts (GL-05). No price column
       * exists. */
      const partRequests = await listOwnPartRequests(tx, principal)
      return { ...parts, partRequests }
    })
  })

  /** `GET /portal/technician/job-summary` — the technician's own job
   *  counts, and the one answer for "how many jobs are assigned to me".
   *
   *  The count is computed in SQL over every job card the caller may see, not
   *  in the browser over the rows it happens to be holding, so a workshop with
   *  three hundred job cards does not report the twenty-five on its first
   *  page. **Assigned** is the job cards assigned to this technician that are
   *  still open: finished (completed or delivered) and cancelled cards are left
   *  out, and the answer says so.
   *
   *  The technician persona gate, exactly as the other technician portal
   *  endpoints: "my own" has no meaning for a staff principal. */
  app.get('/portal/technician/job-summary', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, (tx) => technicianJobs.jobSummary(tx, principal))
  })

  app.get('/portal/technician/documentation', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, (tx) => portal.technicianDocumentation(tx))
  })

  app.get('/portal/technician/software', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, (tx) => portal.technicianSoftware(tx))
  })
}

/* ---------------------------------------------------------------- supplier */

function registerSupplierRoutes(app: FastifyInstance, deps: PortalDeps): void {
  app.get('/portal/supplier/overview', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, SUPPLIER, 'v')
    return withTenant(deps.db, principal, (tx) => portal.supplierOverview(tx))
  })
}

export function registerPortalRoutes(app: FastifyInstance, deps: PortalDeps): void {
  registerCustomerRoutes(app, deps)
  registerStaffReplyRoutes(app, deps)
  registerTechnicianRoutes(app, deps)
  registerSupplierRoutes(app, deps)
}
