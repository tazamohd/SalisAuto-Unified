/** The fleet payer flow (C5, HANDOFF §5): the fleet manager's portal and the
 *  garage desk. Route list: the frozen FLEET contract.
 *
 *  Portal routes (`portalfleet`) are self-scoped: the caller's fleet is read
 *  through `app_fleet()` under their own context, and every read after it is
 *  filtered to that fleet, so another fleet's id answers 404. Staff routes use
 *  the garage's own modules (customers, jobcards, invoices, payments). */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { ZodType } from 'zod'
import {
  billingAllocate,
  FLEET_FLOW_MESSAGES,
  fleetApprovalDecision,
  fleetApprovalKind,
  fleetCheckInCreate,
  fleetCollector,
  fleetDisputeCreate,
  fleetPaymentNoticeCreate,
  fleetPaymentNoticeReject,
  fleetPickupCodeSet,
  fleetPortalTerms,
  fleetReleaseOverrideDecision,
  fleetReleaseOverrideRequest,
  fleetReleaseTerms,
  fleetServiceRequestCancel,
  fleetServiceRequestCreate,
  fleetServiceRequestStatus,
  fleetStatementIssue,
  fleetWalkInDecision,
  type ErrorCode,
  type FleetFlowMessageKey,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { ApiError, badRequest, externalDependencyUnavailable } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { GovAccessNotConfigured } from '../gov/ports/document-verifier'
import { requirePermission } from '../security/permissions'
import { requireStaff } from '../security/staff'
import { assertCleared, createDispute, disputeView } from '../services/billing'
import { asSystem, callerFleet, fleetError } from '../services/fleet/common'
import * as desk from '../services/fleet/desk'
import * as portal from '../services/fleet/portal'
import type { RouteDeps } from './collections'

/** The contract's own refinements, answered with their named message. */
const REFINEMENTS: Array<{ match: RegExp; code: ErrorCode; key: FleetFlowMessageKey }> = [
  { match: /^Select at least one line/, code: 'rule_violated', key: 'selectAtLeastOneLine' },
  { match: /^Say what the garage should revise/, code: 'rule_violated', key: 'revisionNeedsNote' },
  { match: /^Auto-approval needs a limit/, code: 'rule_violated', key: 'autoApprovalNeedsLimit' },
  { match: /^Enter the amount/, code: 'rule_violated', key: 'otherAmountRequired' },
  { match: /^Photo missing/, code: 'bad_request', key: 'photosMissing' },
]

export function parseFleetBody<T>(schema: ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (parsed.success) return parsed.data
  const issue = parsed.error.issues[0]
  const field = issue?.path.join('.')
  const known = issue ? REFINEMENTS.find((r) => r.match.test(issue.message)) : undefined
  if (known) throw fleetError(known.code, known.key, field)
  throw badRequest(issue?.message ?? 'Invalid request.', field)
}

export function govRefusal(cause: unknown): never {
  if (cause instanceof GovAccessNotConfigured) {
    throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
  }
  throw cause
}

const idOf = (request: FastifyRequest, key = 'id') => (request.params as Record<string, string>)[key] as string

export function registerFleetFlowRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /** A portal call: the caller's fleet, then the work under the system's
   *  context filtered to it. */
  const asFleet = <T>(request: FastifyRequest, action: 'v' | 'c' | 'e' | 'a', fn: (ctx: { tx: Parameters<Parameters<typeof withTenant>[2]>[0]; fleet: Awaited<ReturnType<typeof callerFleet>> }) => Promise<T>) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalfleet', action)
    return withTenant(deps.db, principal, async (tx) => {
      const fleet = await callerFleet(tx, principal)
      return asSystem(tx, principal, () => fn({ tx, fleet }))
    })
  }

  /* ── portal: F1 ── */

  app.get('/portal/fleet/home', (request) => asFleet(request, 'v', ({ tx, fleet }) => portal.portalHome(tx, fleet)))
  app.get('/portal/fleet/vehicles', (request) => asFleet(request, 'v', ({ tx, fleet }) => portal.registerVehicles(tx, fleet)))
  app.get('/portal/fleet/garages', (request) => asFleet(request, 'v', ({ tx }) => portal.garages(tx)))

  app.post('/portal/fleet/service-requests', async (request, reply) => {
    const body = parseFleetBody(fleetServiceRequestCreate, request.body)
    const principal = principalOf(request)
    const view = await asFleet(request, 'c', ({ tx, fleet }) => portal.createServiceRequest(tx, principal, fleet, body, metaOf(request)))
    reply.code(201)
    return view
  })

  app.get('/portal/fleet/service-requests', (request) => {
    const raw = (request.query as { status?: string }).status
    const status = raw === undefined ? undefined : fleetServiceRequestStatus.safeParse(raw)
    if (status && !status.success) throw badRequest('Unknown status.', 'status')
    return asFleet(request, 'v', ({ tx, fleet }) => portal.listServiceRequests(tx, fleet, status?.data))
  })

  app.post('/portal/fleet/service-requests/:id/cancel', (request) => {
    const body = parseFleetBody(fleetServiceRequestCancel, request.body)
    const principal = principalOf(request)
    return asFleet(request, 'e', ({ tx, fleet }) => portal.cancelServiceRequest(tx, principal, fleet, idOf(request), body.reason, metaOf(request)))
  })

  app.post('/portal/fleet/walk-ins/:jobCardId/decision', (request) => {
    const body = parseFleetBody(fleetWalkInDecision, request.body)
    const principal = principalOf(request)
    return asFleet(request, 'a', ({ tx, fleet }) => portal.decideWalkIn(tx, principal, fleet, idOf(request, 'jobCardId'), body, metaOf(request)))
  })

  /* ── portal: F2 ── */

  app.get('/portal/fleet/approvals', (request) => {
    const raw = (request.query as { kind?: string }).kind
    const kind = raw === undefined ? undefined : fleetApprovalKind.safeParse(raw)
    if (kind && !kind.success) throw badRequest('Unknown kind.', 'kind')
    return asFleet(request, 'v', ({ tx, fleet }) => portal.approvalQueue(tx, fleet, kind?.data))
  })

  app.get('/portal/fleet/approvals/:versionId', (request) =>
    asFleet(request, 'v', ({ tx, fleet }) => portal.approvalDetail(tx, fleet, idOf(request, 'versionId'))),
  )

  app.post('/portal/fleet/approvals/:versionId/decision', (request) => {
    const body = parseFleetBody(fleetApprovalDecision, request.body)
    const principal = principalOf(request)
    return asFleet(request, 'a', ({ tx, fleet }) => portal.decideApproval(tx, principal, fleet, idOf(request, 'versionId'), body, metaOf(request)))
  })

  /* ── portal: terms and pickup code ── */

  app.get('/portal/fleet/settings', (request) => asFleet(request, 'v', ({ tx, fleet }) => portal.termsView(tx, fleet)))

  app.put('/portal/fleet/settings', (request) => {
    const body = parseFleetBody(fleetPortalTerms, request.body)
    const principal = principalOf(request)
    return asFleet(request, 'e', ({ tx, fleet }) => portal.setTerms(tx, principal, fleet, body, metaOf(request)))
  })

  app.put('/portal/fleet/pickup-code', (request) => {
    const body = parseFleetBody(fleetPickupCodeSet, request.body)
    const principal = principalOf(request)
    return asFleet(request, 'e', ({ tx, fleet }) => portal.setPickupCode(tx, principal, fleet, body.code, metaOf(request)))
  })

  /* ── portal: F3 ── */

  app.get('/portal/fleet/statements', (request) => asFleet(request, 'v', ({ tx, fleet }) => portal.listStatements(tx, fleet)))

  app.get('/portal/fleet/statements/:id', (request) =>
    asFleet(request, 'v', async ({ tx, fleet }) => portal.statementView(tx, await portal.statementOfFleet(tx, fleet, idOf(request)))),
  )

  app.post('/portal/fleet/invoices/:id/disputes', async (request, reply) => {
    const body = parseFleetBody(fleetDisputeCreate, request.body)
    const principal = principalOf(request)
    const view = await asFleet(request, 'c', ({ tx, fleet }) =>
      portal.disputeInvoice(tx, fleet, idOf(request), body, async (invoice, input) => {
        assertCleared(invoice)
        return disputeView(await createDispute(tx, principal, invoice, input, metaOf(request)))
      }),
    )
    reply.code(201)
    return view
  })

  app.post('/portal/fleet/payments', async (request, reply) => {
    const body = parseFleetBody(fleetPaymentNoticeCreate, request.body)
    const principal = principalOf(request)
    const view = await asFleet(request, 'c', ({ tx, fleet }) => portal.submitPaymentNotice(tx, principal, fleet, body, metaOf(request))).catch(govRefusal)
    reply.code(201)
    return view
  })

  /* ── staff: account (G1, X1) ── */

  app.get('/fleets/:id/account', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'customers', 'v')
    return withTenant(deps.db, principal, (tx) => desk.accountPanel(tx, principal, idOf(request), metaOf(request)))
  })

  app.put('/fleets/:id/release-terms', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'customers', 'e')
    const body = parseFleetBody(fleetReleaseTerms, request.body)
    return withTenant(deps.db, principal, (tx) => desk.setReleaseTerms(tx, principal, idOf(request), body, metaOf(request)))
  })

  /* ── staff: check-in (G1) ── */

  app.post('/fleet/check-ins', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'c')
    const body = parseFleetBody(fleetCheckInCreate, request.body)
    const view = await withTenant(deps.db, principal, (tx) => desk.checkIn(tx, principal, body, metaOf(request)))
    reply.code(201)
    return view
  })

  /* ── staff: release (G4) ── */

  app.get('/fleet/jobs/:id/release', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, (tx) => desk.releaseView(tx, principal, idOf(request), metaOf(request)))
  })

  app.post('/fleet/jobs/:id/collector-check', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'e')
    const body = parseFleetBody(fleetCollector, request.body)
    return withTenant(deps.db, principal, (tx) => desk.collectorCheck(tx, principal, idOf(request), body))
  })

  app.post('/fleet/jobs/:id/release-overrides', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'e')
    const body = parseFleetBody(fleetReleaseOverrideRequest, request.body)
    const view = await withTenant(deps.db, principal, (tx) => desk.requestOverride(tx, principal, idOf(request), body.reason, metaOf(request)))
    reply.code(201)
    return view
  })

  app.post('/fleet/release-overrides/:id/decision', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'invoices', 'a')
    const body = parseFleetBody(fleetReleaseOverrideDecision, request.body)
    return withTenant(deps.db, principal, (tx) => desk.decideOverride(tx, principal, idOf(request), body, metaOf(request)))
  })

  /* ── staff: billing (X1) ── */

  app.get('/fleet/billing', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'invoices', 'v')
    return withTenant(deps.db, principal, (tx) => desk.billingOverview(tx))
  })

  app.post('/fleet/statements/issue', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'invoices', 'c')
    const body = parseFleetBody(fleetStatementIssue, request.body)
    return withTenant(deps.db, principal, (tx) => desk.issueStatements(tx, principal, body.month, metaOf(request)))
  })

  app.post('/fleet/payment-notices/:id/allocate', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'payments', 'c')
    const body = parseFleetBody(billingAllocate, request.body)
    return withTenant(deps.db, principal, (tx) => desk.allocateNotice(tx, principal, idOf(request), body, metaOf(request)))
  })

  app.post('/fleet/payment-notices/:id/reject', (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'payments', 'c')
    const body = parseFleetBody(fleetPaymentNoticeReject, request.body)
    return withTenant(deps.db, principal, (tx) => desk.rejectNotice(tx, principal, idOf(request), body.reason, metaOf(request)))
  })
}

/** The refusal for a wrong pickup code, raised after the record of it commits. */
export function pickupCodeWrong(): ApiError {
  const m = FLEET_FLOW_MESSAGES.pickupCodeWrong
  return new ApiError('rule_violated', m.en, { field: 'pickupCode', messages: { en: m.en, ar: m.ar } })
}
