/** Workshop tools — the register's summary and its checkout log (BLK-013,
 *  Tools).
 *
 *  The register is the generic `workshopTools` collection. Three things live
 *  here that the generic router must not do:
 *
 *  - `POST /workshop-tools/:id/checkout` and `/return` — the only way a tool
 *    becomes, or stops being, `checked_out`. Each moves the tool's status and
 *    holder **and** appends a row to `workshop_tool_checkouts` in one
 *    transaction, so the register and its history cannot disagree. The log is
 *    append-only at the database (`drizzle/0046`): who had a tool when is a
 *    history, and a history that can be edited is not one. A checkout of a tool
 *    that is not `available` is a 409, as is a return of one nobody holds.
 *  - `GET /workshop-tools/summary` — counts over every tool in scope (§A10),
 *    not over the page a screen holds: how many are out, in maintenance, and
 *    whose calibration is overdue or due within `TOOL_CALIBRATION_WINDOW_DAYS`.
 *    "Due" is decided by the database's `current_date` in the organization's
 *    own time zone, never the browser's clock. A tool with no calibration date
 *    is counted as such — it is not a calibrated instrument, which is a
 *    different fact from "calibration up to date".
 *
 *  GL-10 added the rest of what a crib does:
 *
 *  - `POST /workshop-tools/:id/requests` and
 *    `POST /workshop-tool-requests/:id/approve|reject|cancel` — a technician
 *    asks, somebody with the approve letter decides. A checkout may fulfil an
 *    approved request or be a direct issue at the counter, but it may not walk
 *    around a request still waiting for a decision.
 *  - `GET /workshop-tools/late-returns` — the checked-out tools past the date
 *    they were promised back. A loan issued with no date is open-ended and is
 *    never in this list; it is counted on its own line in `/summary`.
 *  - `POST /workshop-tools/:id/service` and
 *    `GET /workshop-tools/maintenance-due` — the service interval, the last
 *    service and the next due date. Separate from `calibrationDue`, which is a
 *    certificate from outside and is a different fact (see
 *    `docs/gov-access/tool-calibration.md`, G-08).
 *
 *  The day arithmetic and the ordering of both lists are the contract's pure
 *  `rules/tools.ts`, which the Tools screen also uses, so the server's answer
 *  and the screen's cannot drift. Every "late" and "due" is the organization's
 *  own calendar day, read from the database in its time zone.
 *
 *  Gated on `inventory`: view for the summary and the two lists, edit for
 *  checkout, return and a service, approve (`a`) for a decision on a request —
 *  the same letter a stock movement needs for the write half. A technician
 *  holds `inventory:v` only, so they can see the register and ask for a tool,
 *  but a checkout to them is recorded by whoever issues it (parts, a manager)
 *  and the decision on their request is never their own, which is how a tool
 *  crib works.
 *
 *  The rules live in `modules/workshop-tools/workshop-tools.service.ts` and the
 *  queries in `workshop-tools.repository.ts`; this file is the HTTP half.
 */
import type { FastifyInstance } from 'fastify'
import {
  toolCheckoutBody,
  toolRequestCreate,
  toolRequestDecisionBody,
  toolReturnBody,
  toolServiceBody,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import * as tools from '../modules/workshop-tools/workshop-tools.service'

const MODULE = 'inventory'

function toolsDef() {
  const found = collectionByKey('workshopTools')
  if (!found) throw new Error('collection "workshopTools" is not registered')
  return found
}

function requestsDef() {
  const found = collectionByKey('workshopToolRequests')
  if (!found) throw new Error('collection "workshopToolRequests" is not registered')
  return found
}

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } } }, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data
}

export function registerWorkshopToolRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop-tools/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) => tools.summary(tx, principal))
  })

  /** The late-return list (GL-10). Every checked-out tool whose promised date
   *  has passed, longest overdue first — over the whole register, not a page.
   *  The ordering and the day arithmetic are the contract's pure
   *  `lateToolReturns`, which the Tools screen calls on the same rows, so the
   *  list the shop reads and the list the server computes cannot disagree. */
  app.get('/workshop-tools/late-returns', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) => tools.lateReturns(tx, principal))
  })

  /** The service reminders due today (GL-10) — overdue, never serviced, and
   *  falling due inside the window, in that order. Built on the same
   *  `maintenanceDue` column a service writes, and sorted by the contract's
   *  `toolMaintenanceReminders`. */
  app.get('/workshop-tools/maintenance-due', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) => tools.maintenanceDue(tx, principal))
  })

  app.post('/workshop-tools/:id/checkout', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const body = parse(toolCheckoutBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await tools.checkout(tx, principal, id, body, metaOf(request))
      return presentRow(toolsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })

  app.post('/workshop-tools/:id/return', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const body = parse(toolReturnBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await tools.returnTool(tx, principal, id, body, metaOf(request))
      return presentRow(toolsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })

  /** A technician asking for a tool (GL-10).
   *
   *  Gated on `inventory:v`, not `:c` — and that is the point of the route.
   *  A technician holds view on this module and nothing more, which is why a
   *  checkout to them is recorded by whoever issues the tool; without a route
   *  they can reach, "request and approve" would mean "ask someone verbally".
   *  Asking is not a write to the register: it creates no tool, moves no
   *  status and hands over nothing. The decision — the write that matters —
   *  needs the approve letter below, which a technician does not hold.
   *
   *  The tool comes from the path, so a request cannot be filed against a tool
   *  the caller cannot read: RLS resolves it, and another tenant's id is a 404
   *  from `findOne`, never a 403. */
  app.post('/workshop-tools/:id/requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const body = parse(toolRequestCreate, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await tools.createRequest(tx, principal, id, body, metaOf(request))
      return presentRow(requestsDef(), principal, row as unknown as Record<string, unknown>)
    })
  })

  /** Approve or refuse a request (GL-10) — the `a` letter, which owner,
   *  manager and parts hold on `inventory` and a technician does not, so the
   *  person who asks is never the person who decides. */
  for (const outcome of ['approve', 'reject'] as const) {
    app.post(`/workshop-tool-requests/:id/${outcome}`, async (request) => {
      const principal = principalOf(request)
      requirePermission(principal, MODULE, 'a')
      const body = parse(toolRequestDecisionBody, request.body)
      const { id } = request.params as { id: string }

      return withTenant(deps.db, principal, async (tx) => {
        const after = await tools.decideRequest(tx, principal, id, outcome, body, metaOf(request))
        return presentRow(requestsDef(), principal, after as unknown as Record<string, unknown>)
      })
    })
  }

  /** Withdraw a request. The person who filed it may cancel it with the view
   *  grant they filed it with; anyone else needs the approve letter, because
   *  cancelling someone else's request is a decision on it. That second check
   *  needs the request as read, so the service calls it back right after the
   *  read and before anything else. */
  app.post('/workshop-tool-requests/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const body = parse(toolRequestDecisionBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await tools.cancelRequest(
        tx,
        principal,
        id,
        body,
        (before) => {
          if (before.createdBy !== principal.userId) requirePermission(principal, MODULE, 'a')
        },
        metaOf(request),
      )
      return presentRow(requestsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })

  /** Record that a tool was serviced (GL-10).
   *
   *  This is the only thing that moves `lastServicedOn` and `maintenanceDue`,
   *  for the same reason a checkout is the only thing that moves the holder: a
   *  generic edit that set a next-service date without a service behind it
   *  would be the schedule and the history disagreeing.
   *
   *  `nextDueOn` wins over the interval when it is given — a calibration house
   *  that books the next visit for a fixed date is right and the arithmetic is
   *  not. `calibrationDue` is left alone: a calibration certificate comes from
   *  outside and is a different fact from work the shop did. */
  app.post('/workshop-tools/:id/service', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const body = parse(toolServiceBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await tools.recordService(tx, principal, id, body, metaOf(request))
      return presentRow(toolsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })
}
