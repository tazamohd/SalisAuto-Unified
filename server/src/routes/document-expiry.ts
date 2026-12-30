/** Document expiry alerts (MM-02) — the list, the tenant's lead times, and the
 *  two actions a person can take on an alert.
 *
 *  Five routes:
 *
 *    - GET  /document-expiries                  the outstanding alerts, soonest
 *                                               expiry first — this is what the
 *                                               dashboard list reads
 *    - GET  /document-expiry/settings           the lead times in force
 *    - PUT  /document-expiry/settings           change them
 *    - POST /document-expiry/sweep              run the sweep now, for this
 *                                               tenant, rather than waiting
 *    - POST /document-expiries/:id/acknowledge  take an alert on
 *
 *  **Gated on the `vehicles` module** — read `v`, change `e` — and on staff
 *  only. MM-01's own document screens use the same grant for the same
 *  reason: a driver's licence is read next to the car they drive, and there
 *  is no `drivers` module to hang it on yet (see
 *  `docs/gov-access/vehicle-driver-documents.md`). A driver's own alerts are in
 *  the list only for a caller who also holds `e`.
 *
 *  **What the list says.** A row says what expires, when it expires, how many
 *  days are left and how loudly. It does not say what happens next, because
 *  nothing in this system knows: which authority issues which document, what
 *  a lapsed registration permits and what an inspection must be reissued
 *  against are all open questions in `docs/gov-access/REGISTER.md` G-03, and
 *  unconfirmed with anyone. So the list states the date and stops there.
 *
 *  **The list registers the tenant.** Reading it writes the tenant's row in
 *  `document_expiry_settings` if it has none, which is how the daily job
 *  finds a tenant to sweep. That row is the tenant's own configuration, not a
 *  side effect on anything else, and the tenant's own context writes it.
 *
 *  The rules live in `modules/document-expiry/document-expiry.service.ts` and
 *  the queries in its repository; this file parses, checks the grant and
 *  presents.
 */
import type { FastifyInstance } from 'fastify'
import {
  DEFAULT_EXPIRY_LEAD_TIMES,
  daysUntilExpiry,
  expirySeverityOf,
  expirySettingsUpdate,
  vehicleDocumentCreate,
  vehicleDocumentUpdate,
  type ExpiryAlertList,
  type ExpiryAlertRow,
  type VehicleDocumentRow,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { sweepExpiry } from '../expiry/engine'
import { metaOf, principalOf } from '../http/context'
import { badRequest, forbidden } from '../http/errors'
import { requirePermission } from '../security/permissions'
import * as documentExpiry from '../modules/document-expiry/document-expiry.service'
import type { MessagingTransport } from '../integrations/messaging'
import type { RouteDeps } from './collections'
import { messagingUnavailable } from './crm-loyalty-common'

const MODULE = 'vehicles'

/** How many alerts the list returns at most. A tenant with a hundred cars
 *  will have more than this outstanding at once, and the list says so rather
 *  than quietly truncating. */
export const ALERT_ROW_LIMIT = 200

export interface DocumentExpiryDeps extends RouteDeps {
  messaging: MessagingTransport
}

export function registerDocumentExpiryRoutes(app: FastifyInstance, deps: DocumentExpiryDeps): void {
  /* ── the vehicle's own papers ──────────────────────────────────────────── */
  app.get('/vehicle-documents', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    const query = request.query as { vehicleId?: string }
    const vehicleId = query.vehicleId
    if (!vehicleId) throw badRequest('A vehicle is required.', 'vehicleId')

    const rows = await withTenant(deps.db, principal, (tx) => documentExpiry.vehicleDocuments(tx, principal, vehicleId))

    const today = todayIso()
    /* The wire names and the column names are not the same, and that is
     * deliberate: the screen says `expiresOn` because a date on a document
     * is the day it runs out on, while the column says `expiry_date`
     * because the table also holds the day a document was issued on. The
     * mapping happens here, once, and nowhere else. */
    return rows.map((row) => ({
      _id: row.id,
      _version: row.version,
      _createdAt: row.createdAt.toISOString(),
      _updatedAt: row.updatedAt.toISOString(),
      vehicleId: row.vehicleId,
      kind: row.kind as VehicleDocumentRow['kind'],
      referenceNumber: row.reference,
      issuedOn: row.issueDate,
      expiresOn: row.expiryDate,
      notes: row.notes,
      daysLeft: daysUntilExpiry(row.expiryDate, today),
      severity: expirySeverityOf(daysUntilExpiry(row.expiryDate, today)),
      expired: daysUntilExpiry(row.expiryDate, today) < 0,
      lastRemindedAt: row.lastRemindedAt?.toISOString() ?? null,
      reminderText: row.reminderText,
    }))
  })

  app.post('/vehicle-documents', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'c')

    const parsed = vehicleDocumentCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('The document needs a kind and an expiry date.', 'expiresOn')
    }

    const created = await withTenant(deps.db, principal, (tx) =>
      documentExpiry.fileVehicleDocument(tx, principal, parsed.data, metaOf(request)),
    )

    reply.code(201)
    return { _id: created.id, vehicleId: created.vehicleId, kind: created.kind, expiresOn: created.expiryDate }
  })

  app.patch('/vehicle-documents/:id', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }
    const parsed = vehicleDocumentUpdate.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('The document cannot be changed to that.', 'expiresOn')
    }

    const row = await withTenant(deps.db, principal, (tx) =>
      documentExpiry.updateVehicleDocument(tx, principal, id, parsed.data, metaOf(request)),
    )
    return { _id: row.id, vehicleId: row.vehicleId, kind: row.kind, expiresOn: row.expiryDate }
  })

  app.delete('/vehicle-documents/:id', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'd')

    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) =>
      documentExpiry.deleteVehicleDocument(tx, principal, id, metaOf(request)),
    )
    return { _id: row.id, deleted: true }
  })

  /** Texts the car's owner about one paper (BOARD-014). Only ever on a press:
   *  the daily job tells staff, never the customer. */
  app.post('/vehicle-documents/:id/remind', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }
    const outcome = await withTenant(deps.db, principal, (tx) =>
      documentExpiry.remindOwner(tx, principal, id, deps.messaging, request.log, metaOf(request)),
    )
    if (outcome.kind === 'unavailable') return messagingUnavailable(reply, request, outcome.error)
    return { _id: id, mock: outcome.mock, lastRemindedAt: outcome.lastRemindedAt?.toISOString() ?? null }
  })

  /* ── the outstanding alerts ───────────────────────────────────────────── */
  app.get('/document-expiries', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    const query = request.query as { limit?: string }
    const limit = clampLimit(query.limit)

    const open = await withTenant(deps.db, principal, (tx) => documentExpiry.openAlerts(tx, principal, limit))
    const today = todayIso()

    /* The urgency is recomputed from today's date rather than read from the
     * row: the row remembers how many days were left when it fired, which
     * is history, and the list is about now. */
    const body = open.rows.map((row) => ({
      _id: row.id,
      _version: row.version,
      _createdAt: row.createdAt.toISOString(),
      _updatedAt: row.updatedAt.toISOString(),
      subjectId: row.subjectId,
      subjectKind: row.subjectKind as ExpiryAlertRow['subjectKind'],
      kind: row.kind as ExpiryAlertRow['kind'],
      subjectLabel: row.subjectLabel,
      documentId: row.documentId,
      expiryDate: row.expiryDate,
      thresholdDays: row.thresholdDays,
      daysLeftAtFire: row.daysLeftAtFire,
      severity: expirySeverityOf(daysUntilExpiry(row.expiryDate, today)),
      notificationId: row.notificationId,
      acknowledgedAt: row.acknowledgedAt ? row.acknowledgedAt.toISOString() : null,
    }))

    const bySeverity = { info: 0, warning: 0, critical: 0 }
    for (const row of body) bySeverity[row.severity] += 1

    const list: ExpiryAlertList = {
      leadTimes: open.leadTimes,
      rows: body,
      truncated: open.truncated,
      bySeverity,
    }
    return list
  })

  /* ── the tenant's lead times ───────────────────────────────────────────── */
  app.get('/document-expiry/settings', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    const settings = await withTenant(deps.db, principal, (tx) => documentExpiry.settings(tx, principal))
    return {
      leadTimes: settings.configuredLeadTimes,
      effectiveLeadTimes: settings.leadTimes,
    }
  })

  app.put('/document-expiry/settings', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const parsed = expirySettingsUpdate.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('The lead times are not a list of whole days.', 'leadTimes')
    }

    const leadTimes = await withTenant(deps.db, principal, (tx) =>
      documentExpiry.updateLeadTimes(tx, principal, parsed.data.leadTimes, metaOf(request)),
    )
    return { leadTimes, effectiveLeadTimes: leadTimes }
  })

  /* ── sweep now ─────────────────────────────────────────────────────────── */
  app.post('/document-expiry/sweep', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    /* A sweep run by hand files the same notifications the daily job files,
     * so the people who need to know are told the same way either way. */
    return sweepExpiry(
      { db: deps.db, notifier: deps.notifier },
      { orgId: principal.orgId, today: todayIso() },
    )
  })

  /* ── take an alert on ──────────────────────────────────────────────────── */
  app.post('/document-expiries/:id/acknowledge', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }

    const updated = await withTenant(deps.db, principal, (tx) =>
      documentExpiry.acknowledgeAlert(tx, principal, id, metaOf(request)),
    )
    return { _id: updated.id, acknowledged: true }
  })
}

/** Documents are a workshop staff view. A customer and a supplier are
 *  turned away before the module gate, the same way MM-01's own document
 *  routes turn them away. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Document expiry is a workshop staff view.',
      ar: 'صفحة انتهاء صلاحية المستندات مخصصة لموظفي الورشة.',
    })
  }
}

function clampLimit(raw: string | undefined): number {
  if (!raw) return ALERT_ROW_LIMIT
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed) || parsed <= 0) return ALERT_ROW_LIMIT
  return Math.min(parsed, ALERT_ROW_LIMIT)
}

/** Today, as `YYYY-MM-DD` in UTC — the same calendar day the engine counts
 *  in, so the list and the job cannot disagree about what day it is. */
function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** The defaults, for a caller that wants them without importing the
 *  contract. */
export const DEFAULT_LEAD_TIMES = [...DEFAULT_EXPIRY_LEAD_TIMES]
