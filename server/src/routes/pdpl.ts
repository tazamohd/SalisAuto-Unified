/** PDPL: the consent register and data-subject access/correction requests
 *  (OC-03, N50).
 *
 *  **Erasure is not here.** V5-04 / #152 owns it: `erasure_requests`, the
 *  `IdentityVerifier` port in front of it, the `DataClassEraser` port and the
 *  `DATA_CLASSES` taxonomy behind it, and its own admin screen. This file adds
 *  the consent half of OC-03 beside it and holds no erasure state, because two
 *  places that both record an erasure ask is the same defect the consent
 *  register refuses a few lines down.
 *
 *  **Two audiences, and the split is the access design.**
 *
 *  The staff half is gated by `compliance` — the module that already holds the
 *  obligations register and the waste-disposal records, so a tenant that has
 *  decided who answers for compliance has already decided who answers for this.
 *  Reading the queue needs `v`, moving a request needs `e`, and setting the
 *  response period needs `c`.
 *
 *  The portal half is the subject's own right, and is gated exactly as the
 *  customer's inbox and notification preferences are
 *  (`routes/customer-notification-preferences.ts`): `portalcustomer:v` **and**
 *  the `self` scope. The scope is load-bearing, not belt-and-braces — a member
 *  of staff who happens to hold `portalcustomer:v` has a scope that is not
 *  narrowed by a customer, so RLS alone would hand them every customer's
 *  requests. They are refused with 403 instead.
 *
 *  **The subject is never in the body.** `POST /customer-app/privacy-requests`
 *  takes a type and the person's own words and nothing else: the subject is the
 *  authenticated customer. An endpoint that let a request name its own subject
 *  would let one customer ask about another customer's data, which is the
 *  single thing a data-subject endpoint must not permit.
 *
 *  **The register reads three sources and writes to one.** `ai_processing` is
 *  read from `ai_org_settings` (0041) and `marketing` from
 *  `marketing_consent_records` (0091); `consent_records` (0124) refuses both
 *  purposes at the database, so the register cannot become a second, staler
 *  answer to "did they consent". Every row says which source it came from.
 *
 *  **No deadline is computed from a constant.** A request's due date is
 *  `received_at + pdpl_request_settings.response_days`, worked out in the
 *  tenant's own time zone, and when that setting is unset the request carries
 *  **no due date at all** rather than a guessed one. Every response carries
 *  `counselConfirmationRequired: true`, so the screen and any report say the
 *  period must be confirmed with counsel because the server told them to, not
 *  because each remembered to.
 *
 *  This file is the HTTP layer: it parses, checks who is asking and presents.
 *  The rules are in `modules/pdpl/pdpl.service.ts`, the queries in
 *  `pdpl.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import {
  CONSENT_TEXT_VERSION,
  REUSED_CONSENT_PURPOSES,
  consentRecordCreate,
  customerErasureRequestCreate,
  dataSubjectRequestAdvance,
  dataSubjectRequestCreate,
  pdplSettingsPatch,
  type ConsentRegisterRow,
  type ConsentRegisterView,
  type DataSubjectRequestRow,
  type DataSubjectRequestStatus,
  type DataSubjectRequestsView,
  type PdplSettingsView,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { NOT_LINKED_TO_CUSTOMER } from '../http/refusals'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import {
  advanceRequest,
  consentRegister,
  fileErasureRequest,
  pdplSettings,
  raiseRequest,
  recordConsent,
  requestQueue,
  setResponsePeriod,
  subjectRequests,
  withdrawRequest,
  type DataSubjectRequestRecord,
} from '../modules/pdpl/pdpl.service'

export interface PdplDeps {
  db: Database
}

/* ───────────────────────────────────────────────────────────────── guards */

/** The portal grant *and* the self scope — the customer's own requests, never a
 *  staff member's view of every customer's. */
function requireSubject(principal: Principal): string {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') {
    throw forbidden({
      en: 'Privacy requests belong to the data subject and are not readable by staff here.',
      ar: 'طلبات الخصوصية تخص صاحب البيانات، ولا يمكن للموظفين الاطلاع عليها هنا.',
    })
  }
  if (!principal.customerId) {
    throw forbidden(NOT_LINKED_TO_CUSTOMER)
  }
  return principal.customerId
}

function parse<T>(
  schema: {
    safeParse(
      input: unknown,
    ):
      | { success: true; data: T }
      | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } }
  },
  body: unknown,
  fallback: string,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
  }
  return parsed.data
}

/* ───────────────────────────────────────────────────────────── presenters */

function presentRequest(
  row: DataSubjectRequestRecord,
  subjectLabel: string | null,
  handledByName: string | null,
): DataSubjectRequestRow {
  return {
    _id: row.id,
    _version: row.version,
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    subjectKind: row.subjectKind as DataSubjectRequestRow['subjectKind'],
    subjectId: row.subjectId,
    subjectLabel,
    type: row.type as DataSubjectRequestRow['type'],
    status: row.status as DataSubjectRequestStatus,
    detail: row.detail,
    receivedAt: new Date(row.receivedAt).toISOString(),
    dueOn: row.dueOn ?? null,
    handledBy: row.handledBy ?? null,
    handledByName,
    outcomeNote: row.outcomeNote ?? null,
  }
}

export function registerPdplRoutes(app: FastifyInstance, deps: PdplDeps): void {
  /* ══════════════════════════════════════════════════════ consent register */

  /** The whole register, from all three sources.
   *
   *  Staff-only and read-only: there is no endpoint here that writes an
   *  `ai_processing` or a `marketing` decision, because those are written where
   *  they are taken — the AI settings screen and the customer's own portal
   *  toggle. A register that could write them would be a second way to grant a
   *  consent, which is exactly the forgery MM-08 built its database guard to
   *  prevent. */
  app.get('/pdpl/consent-register', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'v')
    const rows = await withTenant(deps.db, principal, (tx) => consentRegister(tx, principal.orgId))
    return {
      rows,
      textVersion: CONSENT_TEXT_VERSION,
      reusedPurposes: [...REUSED_CONSENT_PURPOSES],
      counselConfirmationRequired: true,
    } satisfies ConsentRegisterView
  })

  /** Record a decision for a purpose this register stores.
   *
   *  The contract refuses `ai_processing` and `marketing` here, and so does the
   *  database — two independent refusals for the same reason, because the
   *  invariant is worth more than one of them. */
  app.post('/pdpl/consent-records', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'c')
    const input = parse(consentRecordCreate, request.body, 'Invalid consent record.')
    const row = await withTenant(deps.db, principal, (tx) => recordConsent(tx, principal, input, metaOf(request)))

    /* The vocabulary fields come from the parsed input rather than from the
     * row, because the input is already narrowed to the enums the view
     * declares; re-widening them through the varchar columns and casting back
     * would be the same values with the type checking removed. */
    return {
      subjectKind: input.subjectKind,
      subjectId: input.subjectId,
      subjectLabel: null,
      purpose: input.purpose,
      channel: input.channel,
      textVersion: row.textVersion,
      grantedAt: row.grantedAt ? new Date(row.grantedAt).toISOString() : null,
      withdrawnAt: row.withdrawnAt ? new Date(row.withdrawnAt).toISOString() : null,
      source: input.source,
      origin: 'consent_records',
      active: row.grantedAt !== null,
    } satisfies ConsentRegisterRow
  })

  /* ══════════════════════════════════════════════ the response period */

  app.get('/pdpl/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'v')
    const row = await withTenant(deps.db, principal, (tx) => pdplSettings(tx, principal.orgId))
    return {
      responseDays: row?.responseDays ?? null,
      updatedAt: row ? new Date(row.updatedAt).toISOString() : null,
      counselConfirmationRequired: true,
    } satisfies PdplSettingsView
  })

  /** Set, change or clear the response period.
   *
   *  Clearing it back to null is allowed deliberately: a tenant that learns its
   *  previous figure was wrong should be able to withdraw it rather than having
   *  to replace it with another guess. Requests already raised keep the due date
   *  they were given, together with the period it was computed from, so the
   *  record of what was promised at the time survives a change of mind. */
  app.patch('/pdpl/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'c')
    const input = parse(pdplSettingsPatch, request.body, 'Invalid PDPL settings.')
    const row = await withTenant(deps.db, principal, (tx) => setResponsePeriod(tx, principal, input, metaOf(request)))
    return {
      responseDays: row.responseDays ?? null,
      updatedAt: new Date(row.updatedAt).toISOString(),
      counselConfirmationRequired: true,
    } satisfies PdplSettingsView
  })

  /* ══════════════════════════════════════════ the staff queue */

  /** Oldest due date first, with the undated last and receipt time as the
   *  tie-break. Newest-first buried the request that needed answering soonest
   *  under every later submission, and the screen does not re-sort. */
  app.get('/pdpl/requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'v')
    const { requests, responseDays } = await withTenant(deps.db, principal, (tx) => requestQueue(tx, principal.orgId))
    const rows = requests.map((r) => presentRequest(r.row, r.subjectLabel, r.handledByName))
    return { rows, responseDays, counselConfirmationRequired: true } satisfies DataSubjectRequestsView
  })

  /** Move a request along the lifecycle.
   *
   *  Needs `compliance:e`. There is no destructive variant here any more:
   *  erasure is V5-04 / #152's flow, and the moves this route makes are
   *  reversible records of who did what. The service locks the row, so two
   *  members of staff acting at once cannot overwrite each other. */
  app.patch('/pdpl/requests/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'e')
    const { id } = request.params as { id: string }
    const input = parse(dataSubjectRequestAdvance, request.body, 'Invalid request update.')
    const result = await withTenant(deps.db, principal, (tx) =>
      advanceRequest(tx, principal, id, input, metaOf(request)),
    )
    return presentRequest(result, null, principal.name ?? null)
  })

  /* ══════════════════════════════════════════ the subject's own requests */

  app.get('/customer-app/privacy-requests', async (request) => {
    const principal = principalOf(request)
    const customerId = requireSubject(principal)
    const found = await withTenant(deps.db, principal, (tx) => subjectRequests(tx, principal.orgId, customerId))

    /* The subject is the caller, so their own name is not re-read and
     * returned to them, and `handledBy` is deliberately not resolved to a
     * name: which member of staff is handling a request is the workshop's
     * internal business, not part of the answer the subject is owed.
     *
     * The subject is told the period as well as their own due date: 0103 lets a
     * portal login read `pdpl_request_settings` and never write it, so they
     * learn when to expect an answer without being able to change it. Null here
     * means the tenant has not configured one, which is the same truthful "no
     * deadline is asserted" the staff queue reports. */
    return {
      rows: found.rows.map((row) => presentRequest(row, null, null)),
      responseDays: found.responseDays,
      counselConfirmationRequired: true,
    } satisfies DataSubjectRequestsView
  })

  /** The subject withdraws their own request.
   *
   *  The lifecycle has always allowed `withdrawn` from every live state, and
   *  nothing exposed it: the portal could only create and read, and staff had
   *  to choose between leaving a request open forever and closing it `refused`
   *  — which says the workshop declined something the person had dropped. So
   *  the person who raised it can withdraw it, and `refused` goes back to
   *  meaning what it says.
   *
   *  No outcome note is asked of them. The contract requires one for a terminal
   *  status, and the service supplies it: the fact that the subject withdrew
   *  the request *is* the outcome, and making someone explain why they changed
   *  their mind about their own data would be a strange thing to require. */
  app.post('/customer-app/privacy-requests/:id/withdraw', async (request) => {
    const principal = principalOf(request)
    const customerId = requireSubject(principal)
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) =>
      withdrawRequest(tx, principal, customerId, id, metaOf(request)),
    )
    return presentRequest(row, null, null)
  })

  app.post('/customer-app/privacy-requests', async (request, reply) => {
    const principal = principalOf(request)
    const customerId = requireSubject(principal)
    const input = parse(dataSubjectRequestCreate, request.body, 'Invalid privacy request.')
    const row = await withTenant(deps.db, principal, (tx) =>
      raiseRequest(tx, principal, customerId, input, metaOf(request)),
    )
    reply.code(201)
    return presentRequest(row, null, null)
  })

  /* ── the subject files their own erasure request (customer app) ──
   *
   *  "Delete account" in the customer app lands here rather than hard-deleting
   *  rows from the client: the request enters the same `erasure_requests` flow
   *  the staff queue works (`routes/erasure-requests.ts`, V5-04's eraser port
   *  behind it), with the subject stamped from the principal and never from
   *  the body — the same refusal shape `dataSubjectRequestCreate` encodes.
   *
   *  It stops at "request submitted". `r_self_file` (0169) lets the subject
   *  INSERT a request naming themselves and nothing more — no read mid-flight
   *  (0105's unanswered access question), no update, no delete — so the
   *  response carries the received status and no promise about the answer. The
   *  request starts `identity_pending`, the state a staff-logged request with
   *  a known customer starts in: the workshop establishes identity through the
   *  `IdentityVerifier` port before anything is erased, exactly as it would
   *  have if the person had asked in person. */
  app.post('/customer-app/erasure-requests', async (request, reply) => {
    const principal = principalOf(request)
    const customerId = requireSubject(principal)
    const input = parse(customerErasureRequestCreate, request.body, 'Invalid erasure request.')
    const row = await withTenant(deps.db, principal, (tx) =>
      fileErasureRequest(tx, principal, customerId, input, metaOf(request)),
    )
    reply.code(201)
    return row
  })
}
