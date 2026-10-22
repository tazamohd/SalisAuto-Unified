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
 *  `docs/gov-access/vehicle-driver-documents.md`).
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
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  DEFAULT_EXPIRY_LEAD_TIMES,
  daysUntilExpiry,
  expirySeverityOf,
  expirySettingsUpdate,
  normaliseLeadTimes,
  vehicleDocumentCreate,
  vehicleDocumentUpdate,
  type ExpiryAlertList,
  type ExpiryAlertRow,
  type VehicleDocumentRow,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { documentExpirySettings, expiryAlerts, vehicleDocuments, vehicles } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { ensureExpirySettings, sweepExpiry } from '../expiry/engine'
import { metaOf, principalOf } from '../http/context'
import { badRequest, forbidden, notFound } from '../http/errors'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'vehicles'
const ENTITY = 'document_expiry_alert'

/** How many alerts the list returns at most. A tenant with a hundred cars
 *  will have more than this outstanding at once, and the list says so rather
 *  than quietly truncating. */
export const ALERT_ROW_LIMIT = 200

export function registerDocumentExpiryRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ── the vehicle's own papers ──────────────────────────────────────────── */
  app.get('/vehicle-documents', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    const query = request.query as { vehicleId?: string }
    const vehicleId = query.vehicleId
    if (!vehicleId) throw badRequest('A vehicle is required.', 'vehicleId')

    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({
          id: vehicleDocuments.id,
          version: vehicleDocuments.version,
          createdAt: vehicleDocuments.createdAt,
          updatedAt: vehicleDocuments.updatedAt,
          vehicleId: vehicleDocuments.vehicleId,
          kind: vehicleDocuments.kind,
          reference: vehicleDocuments.reference,
          issueDate: vehicleDocuments.issueDate,
          expiryDate: vehicleDocuments.expiryDate,
          notes: vehicleDocuments.notes,
        })
        .from(vehicleDocuments)
        .where(
          and(
            eq(vehicleDocuments.vehicleId, vehicleId),
            isNull(vehicleDocuments.deletedAt),
          ),
        )
        .orderBy(asc(vehicleDocuments.expiryDate))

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
      }))
    })
  })

  app.post('/vehicle-documents', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'c')

    const parsed = vehicleDocumentCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('The document needs a kind and an expiry date.', 'expiresOn')
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* The vehicle must be one the caller can see. Without this check a
       * caller could file a document against a vehicle id from another
       * tenant, and the row would sit in a folder nobody in that tenant
       * could open. */
      const vehicle = await tx
        .select({ id: vehicles.id })
        .from(vehicles)
        .where(and(eq(vehicles.id, parsed.data.vehicleId), isNull(vehicles.deletedAt)))
        .limit(1)
      if (vehicle.length === 0) throw notFound('That vehicle does not exist.')

      /* One live document per vehicle per kind: a new registration replaces
       * the old one rather than sitting beside it, and the old row is kept
       * (soft-deleted) so the history of what the car carried survives. */
      await tx
        .update(vehicleDocuments)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(vehicleDocuments.vehicleId, parsed.data.vehicleId),
            eq(vehicleDocuments.kind, parsed.data.kind),
            isNull(vehicleDocuments.deletedAt),
          ),
        )

      const [row] = await tx
        .insert(vehicleDocuments)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          vehicleId: parsed.data.vehicleId,
          kind: parsed.data.kind,
          reference: parsed.data.referenceNumber ?? null,
          issueDate: parsed.data.issuedOn ?? null,
          expiryDate: parsed.data.expiresOn,
          notes: parsed.data.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('The document was not written.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'vehicle_document',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return row
    })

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

    return withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .update(vehicleDocuments)
        .set({
          ...(parsed.data.kind !== undefined ? { kind: parsed.data.kind } : {}),
          ...(parsed.data.referenceNumber !== undefined ? { reference: parsed.data.referenceNumber } : {}),
          ...(parsed.data.issuedOn !== undefined ? { issueDate: parsed.data.issuedOn } : {}),
          ...(parsed.data.expiresOn !== undefined ? { expiryDate: parsed.data.expiresOn } : {}),
          ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
          updatedBy: principal.userId,
        })
        .where(and(eq(vehicleDocuments.id, id), isNull(vehicleDocuments.deletedAt)))
        .returning()
      if (!row) throw notFound('That document does not exist.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'vehicle_document',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return { _id: row.id, vehicleId: row.vehicleId, kind: row.kind, expiresOn: row.expiryDate }
    })
  })

  app.delete('/vehicle-documents/:id', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'd')

    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .update(vehicleDocuments)
        .set({ deletedAt: new Date(), updatedBy: principal.userId })
        .where(and(eq(vehicleDocuments.id, id), isNull(vehicleDocuments.deletedAt)))
        .returning({ id: vehicleDocuments.id })
      if (!row) throw notFound('That document does not exist.')
      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'vehicle_document',
        entityId: row.id,
        ...metaOf(request),
      })
      return { _id: row.id, deleted: true }
    })
  })

  /* ── the outstanding alerts ───────────────────────────────────────────── */
  app.get('/document-expiries', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    const query = request.query as { limit?: string }
    const limit = clampLimit(query.limit)

    return withTenant(deps.db, principal, async (tx) => {
      /* Reading the list registers this tenant with the daily job, so its
       * alerts start being raised even if nobody runs a sweep by hand. */
      const settings = await ensureExpirySettings(tx, principal.orgId)

      const rows = await tx
        .select({
          id: expiryAlerts.id,
          version: expiryAlerts.version,
          createdAt: expiryAlerts.createdAt,
          updatedAt: expiryAlerts.updatedAt,
          subjectId: expiryAlerts.subjectId,
          subjectKind: expiryAlerts.subjectKind,
          kind: expiryAlerts.kind,
          subjectLabel: expiryAlerts.subjectLabel,
          documentId: expiryAlerts.documentId,
          expiryDate: expiryAlerts.expiryDate,
          thresholdDays: expiryAlerts.thresholdDays,
          daysLeftAtFire: expiryAlerts.daysLeftAtFire,
          severity: expiryAlerts.severity,
          notificationId: expiryAlerts.notificationId,
          acknowledgedAt: expiryAlerts.acknowledgedAt,
        })
        .from(expiryAlerts)
        .where(and(isNull(expiryAlerts.deletedAt), isNull(expiryAlerts.acknowledgedAt)))
        .orderBy(asc(expiryAlerts.expiryDate))
        .limit(limit + 1)

      const truncated = rows.length > limit
      const visible = truncated ? rows.slice(0, limit) : rows
      const today = todayIso()

      /* The urgency is recomputed from today's date rather than read from the
       * row: the row remembers how many days were left when it fired, which
       * is history, and the list is about now. */
      const body = visible.map((row) => ({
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
        leadTimes: settings.leadTimes,
        rows: body,
        truncated,
        bySeverity,
      }
      return list
    })
  })

  /* ── the tenant's lead times ───────────────────────────────────────────── */
  app.get('/document-expiry/settings', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const settings = await ensureExpirySettings(tx, principal.orgId)
      return {
        leadTimes: settings.configuredLeadTimes,
        effectiveLeadTimes: settings.leadTimes,
      }
    })
  })

  app.put('/document-expiry/settings', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const parsed = expirySettingsUpdate.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('The lead times are not a list of whole days.', 'leadTimes')
    }

    return withTenant(deps.db, principal, async (tx) => {
      await ensureExpirySettings(tx, principal.orgId)
      const leadTimes = normaliseLeadTimes(parsed.data.leadTimes)
      await tx
        .update(documentExpirySettings)
        .set({ leadTimes })
        .where(
          and(
            eq(documentExpirySettings.orgId, principal.orgId),
            isNull(documentExpirySettings.deletedAt),
          ),
        )
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: ENTITY,
        entityId: principal.orgId,
        after: { leadTimes },
        ...metaOf(request),
      })
      return { leadTimes, effectiveLeadTimes: leadTimes }
    })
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

    return withTenant(deps.db, principal, async (tx) => {
      const updated = await tx
        .update(expiryAlerts)
        .set({ acknowledgedAt: new Date() })
        .where(and(eq(expiryAlerts.id, id), isNull(expiryAlerts.deletedAt)))
        .returning({ id: expiryAlerts.id })
      if (updated.length === 0) throw notFound('That alert does not exist.')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: ENTITY,
        entityId: id,
        ...metaOf(request),
      })
      return { _id: updated[0].id, acknowledged: true }
    })
  })
}

/** Documents are a workshop staff view. A customer and a supplier are
 *  turned away before the module gate, the same way MM-01's own document
 *  routes turn them away. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('Document expiry is a workshop staff view.')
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
