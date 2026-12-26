/** The expiry engine (MM-02).
 *
 *  One job, many subjects. The engine does three things and knows nothing
 *  about any of them:
 *
 *    1. **asks the providers what expires**, and when;
 *    2. **decides which alerts are due**, using the lead times the tenant
 *       configured and the thresholds already fired;
 *    3. **raises them, once**, and tells the inbox.
 *
 *  Nothing here mentions a vehicle, a driver, an Istimara or an iqama. Those
 *  arrive through an `ExpiryProvider` — a small interface that returns "these
 *  things expire on these dates". GL-11 reuses this file as it is, with its
 *  own provider; it does not need a second engine, a second job or a second
 *  set of tables.
 *
 *  **Fires once per threshold.** `planExpiryAlerts` in the contract does the
 *  arithmetic, and the unique index on `expiry_alerts` does the enforcing.
 *  Both matter: the arithmetic keeps the job from *trying* to raise an alert
 *  twice, and the index keeps it from *succeeding* twice when the job is
 *  retried, run on two servers at once, or re-run by hand. The engine writes
 *  with `on conflict do nothing` and reports what it actually managed to
 *  insert, so a second run says "zero raised" rather than raising again.
 *
 *  **No legal rule is asserted anywhere in this file.** The engine compares
 *  dates. It does not know what an expired registration permits, whether an
 *  inspection may be backdated, or who is required to hold what — those are
 *  `docs/gov-access/REGISTER.md` G-03, open and unconfirmed with anyone.
 */
import {
  DEFAULT_EXPIRY_LEAD_TIMES,
  DRIVER_EXPIRY_KINDS,
  daysUntilExpiry,
  dueThresholds,
  expiryFiredKey,
  normaliseLeadTimes,
  planExpiryAlerts,
  type ExpiringItem,
  type ExpiryLeadTime,
  type PlannedExpiryAlert,
} from '@salis/contract'
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { Database } from '../db/client'
import { documentExpirySettings, drivers, expiryAlerts, vehicleDocuments, vehicles } from '../db/schema'
import { systemPrincipal, withTenant, type Tx } from '../db/tenant'
import { events, type Notifier } from '../notifications/events'
import { staffCertificatesProvider } from './certificate-provider'

/** A source of things that expire. The engine holds a list of these and
 *  sweeps them all; adding a subject means adding one of these, not editing
 *  the engine. */
export interface ExpiryProvider {
  /** For the log line and for the test that says which provider ran. */
  readonly name: string
  /** The things this provider knows about, for one tenant. */
  list(tx: Tx, orgId: string): Promise<ExpiringItem[]>
}

/** What one sweep did. `raised` counts the alerts that were actually written;
 *  `skipped` counts the thresholds that were due but were not raised this time
 *  — because they had been raised before, or because another sweep got there
 *  first. That difference is what proves the once-per-threshold rule held. */
export interface ExpirySweepResult {
  /** The tenant that was swept. */
  orgId: string
  /** The day the sweep was for. */
  today: string
  /** How many documents were looked at. */
  items: number
  /** How many alerts were written. */
  raised: number
  /** How many were due but already existed. */
  skipped: number
}

export interface ExpiryEngineDeps {
  db: Database
  /** The providers to sweep. The default is the vehicle-and-driver one. */
  providers?: readonly ExpiryProvider[]
  /** The inbox. Optional so a sweep can run without one. */
  notifier?: Notifier
}

/** The tenant's lead times, and the day it was last swept.
 *
 *  **A missing row is an answer, not a gap.** A tenant that has never
 *  configured anything is on the contract's defaults; that is different from a
 *  tenant that stored the defaults deliberately, because only the first can
 *  tell you whether anybody ever chose them. So the defaults are not copied
 *  into a row on first write — the row records the choice, and the absence of
 *  the row records the absence of a choice.
 */
export interface ExpiryTenantSettings {
  leadTimes: ExpiryLeadTime[]
  /** Null when the tenant has configured nothing. */
  configuredLeadTimes: ExpiryLeadTime[] | null
  lastSweptOn: string | null
}

/** Reads a tenant's settings, creating the row if this is the first time the
 *  tenant has been seen. The row is what the daily job discovers tenants by,
 *  so it has to exist before the job can find them.
 *
 *  **The row records a choice, not a default.** A tenant that has never
 *  chosen anything gets a row with `lead_times` null, and the contract's
 *  defaults are used. That is different from a tenant that stored the
 *  defaults deliberately, and only the first can tell you whether anybody
 *  ever chose them — so the defaults are never copied into the row. */
export async function ensureExpirySettings(tx: Tx, orgId: string): Promise<ExpiryTenantSettings> {
  const existing = await tx
    .select()
    .from(documentExpirySettings)
    .where(and(eq(documentExpirySettings.orgId, orgId), isNull(documentExpirySettings.deletedAt)))
    .limit(1)
  if (existing[0]) {
    return {
      leadTimes: normaliseLeadTimes(existing[0].leadTimes),
      configuredLeadTimes: (existing[0].leadTimes as ExpiryLeadTime[] | null) ?? null,
      lastSweptOn: existing[0].lastSweptOn,
    }
  }
  const inserted = await tx
    .insert(documentExpirySettings)
    .values({ id: newId(), orgId, leadTimes: null })
    .onConflictDoNothing()
    .returning()
  const row = inserted[0]
  return {
    leadTimes: normaliseLeadTimes(row?.leadTimes ?? DEFAULT_EXPIRY_LEAD_TIMES),
    configuredLeadTimes: (row?.leadTimes as ExpiryLeadTime[] | null) ?? null,
    lastSweptOn: row?.lastSweptOn ?? null,
  }
}

/** The provider for the documents this system records today: the vehicle
 *  registration, insurance and periodic inspection from MM-02's own
 *  `vehicle_documents`, and the driver's licence and iqama from MM-01's
 *  `drivers` roster.
 *
 *  **Two owners, one answer.** The vehicle papers live with the feature that
 *  owns them — the expiry engine's own table — and the driver's papers live
 *  on the driver's roster row, because that is where they already were. The
 *  engine reads both and presents them the same way, which is the whole
 *  point of the provider: nothing below this line knows that a licence came
 *  from a roster and a registration came from a table.
 *
 *  A driver's roster row carries one licence date and, if the driver holds a
 *  residence permit, one iqama date. They are independent — the two run out
 *  on different days — so they are two kinds and two alerts, not one. */
export const workshopDocumentsProvider: ExpiryProvider = {
  name: 'workshop-documents',
  async list(tx: Tx, orgId: string) {
    const items: ExpiringItem[] = []

    /* The vehicle's own papers. */
    const documents = await tx
      .select({
        vehicleId: vehicleDocuments.vehicleId,
        kind: vehicleDocuments.kind,
        expiryDate: vehicleDocuments.expiryDate,
        id: vehicleDocuments.id,
      })
      .from(vehicleDocuments)
      .where(and(eq(vehicleDocuments.orgId, orgId), isNull(vehicleDocuments.deletedAt)))

    const vehicleLabels = await loadVehicleLabels(tx, orgId)

    for (const doc of documents) {
      items.push({
        subjectKind: 'vehicle',
        subjectId: doc.vehicleId,
        subjectLabel: vehicleLabels.get(doc.vehicleId) ?? doc.vehicleId,
        kind: doc.kind as ExpiringItem['kind'],
        documentId: doc.id,
        expiryDate: doc.expiryDate,
      })
    }

    /* The driver's own papers: the licence, and the iqama if they hold one. */
    const roster = await tx
      .select({
        id: drivers.id,
        name: drivers.name,
        licenceExpiresOn: drivers.licenceExpiresOn,
        iqamaExpiresOn: drivers.iqamaExpiresOn,
      })
      .from(drivers)
      .where(and(eq(drivers.orgId, orgId), isNull(drivers.deletedAt)))

    for (const person of roster) {
      const label = person.name ?? person.id
      const rosterDates: Array<[ExpiryDocumentKindLike, string | null]> = [
        ['driving_licence', person.licenceExpiresOn],
        ['iqama', person.iqamaExpiresOn],
      ]
      for (const [kind, expiresOn] of rosterDates) {
        if (!expiresOn) continue
        items.push({
          subjectKind: 'driver',
          subjectId: person.id,
          subjectLabel: label,
          kind,
          documentId: person.id,
          expiryDate: expiresOn,
        })
      }
    }

    return items
  },
}

/** The two driver-side kinds, taken from the contract so the roster loop and
 *  the vocabulary can never drift apart. */
type ExpiryDocumentKindLike = (typeof DRIVER_EXPIRY_KINDS)[number]

async function loadVehicleLabels(tx: Tx, orgId: string): Promise<Map<string, string>> {
  const rows = await tx
    .select({ id: vehicles.id, plate: vehicles.plate })
    .from(vehicles)
    .where(and(eq(vehicles.orgId, orgId), isNull(vehicles.deletedAt)))
  const labels = new Map<string, string>()
  for (const row of rows) labels.set(row.id, row.plate ?? row.id)
  return labels
}

/** The thresholds already fired, keyed the way `expiryFiredKey` keys them.
 *
 *  Only alerts for the *same expiry date* count. A renewed registration has a
 *  new date and must be free to alert again at 60, 30 and 7 — so the date is
 *  part of the key, and reading last year's alert does not silence this
 *  year's. */
async function readFiredThresholds(tx: Tx, orgId: string): Promise<Map<string, number[]>> {
  const rows = await tx
    .select({
      subjectKind: expiryAlerts.subjectKind,
      subjectId: expiryAlerts.subjectId,
      kind: expiryAlerts.kind,
      expiryDate: expiryAlerts.expiryDate,
      thresholdDays: expiryAlerts.thresholdDays,
    })
    .from(expiryAlerts)
    .where(and(eq(expiryAlerts.orgId, orgId), isNull(expiryAlerts.deletedAt)))
  const fired = new Map<string, number[]>()
  for (const row of rows) {
    const key = expiryFiredKey({
      subjectKind: row.subjectKind as ExpiringItem['subjectKind'],
      subjectId: row.subjectId,
      kind: row.kind as ExpiringItem['kind'],
      expiryDate: row.expiryDate,
    })
    const list = fired.get(key) ?? []
    list.push(row.thresholdDays)
    fired.set(key, list)
  }
  return fired
}

/** Sweeps one tenant.
 *
 *  Safe to call as often as you like: the alert rows carry a unique index, so
 *  a second call on the same day raises nothing. The returned `skipped` count
 *  is how a caller can tell the difference between "nothing was due" and
 *  "everything was already raised".
 */
export async function sweepExpiry(
  deps: ExpiryEngineDeps,
  input: { orgId: string; today: string },
): Promise<ExpirySweepResult> {
  const providers = deps.providers ?? [workshopDocumentsProvider, staffCertificatesProvider]
  const principal = systemPrincipal(input.orgId, 'job-document-expiry')

  const swept = await withTenant(deps.db, principal, async (tx) => {
    const settings = await ensureExpirySettings(tx, input.orgId)

    const items: ExpiringItem[] = []
    for (const provider of providers) {
      items.push(...(await provider.list(tx, input.orgId)))
    }

    const fired = await readFiredThresholds(tx, input.orgId)
    const planned = planExpiryAlerts({
      items,
      leadTimes: settings.leadTimes,
      fired,
      today: input.today,
    })

    /* How many thresholds were due but had already been raised. This is the
     * number that proves the once-per-threshold rule held: on a second sweep
     * of the same day it counts what the first sweep already took. */
    const dueCount = items.reduce(
      (total, item) => total + dueThresholds(daysUntilExpiry(item.expiryDate, input.today), item.leadTimes ?? settings.leadTimes).length,
      0,
    )

    const raisedAlerts: { alert: PlannedExpiryAlert; alertId: string }[] = []
    let skipped = dueCount - planned.length
    for (const alert of planned) {
      const inserted = await tx
        .insert(expiryAlerts)
        .values({
          id: newId(),
          orgId: input.orgId,
          branchId: alert.branchId ?? null,
          subjectKind: alert.subjectKind,
          subjectId: alert.subjectId,
          subjectLabel: alert.subjectLabel,
          documentId: alert.documentId,
          kind: alert.kind,
          expiryDate: alert.expiryDate,
          thresholdDays: alert.thresholdDays,
          daysLeftAtFire: alert.daysLeft,
          severity: alert.severity,
        })
        .onConflictDoNothing()
        .returning({ id: expiryAlerts.id })
      if (inserted.length === 0) {
        skipped += 1
        continue
      }
      raisedAlerts.push({ alert, alertId: inserted[0].id })
    }

    await tx
      .update(documentExpirySettings)
      .set({ lastSweptOn: input.today })
      .where(and(eq(documentExpirySettings.orgId, input.orgId), isNull(documentExpirySettings.deletedAt)))

    return { items: items.length, skipped, raisedAlerts }
  })

  /* **The inbox is told after the commit, never inside it.** The alert is
   * the fact; the notification is the telling. If the notification fails, the
   * alert must still stand — it is on the list, which is where the work is —
   * and if the transaction had rolled back, there must be no notification
   * claiming an alert that does not exist. So the alerts are written first,
   * and the inbox is told afterwards. */
  const notified: { alertId: string; notificationId: string }[] = []
  for (const item of swept.raisedAlerts) {
    const notificationId = await fileAlertNotification(deps, {
      orgId: input.orgId,
      alert: item.alert,
    })
    if (notificationId) notified.push({ alertId: item.alertId, notificationId })
  }

  if (notified.length > 0) {
    await withTenant(deps.db, principal, async (tx) => {
      for (const row of notified) {
        await tx
          .update(expiryAlerts)
          .set({ notificationId: row.notificationId })
          .where(eq(expiryAlerts.id, row.alertId))
      }
    })
  }

  return {
    orgId: input.orgId,
    today: input.today,
    items: swept.items,
    raised: swept.raisedAlerts.length,
    skipped: swept.skipped,
  }
}

/** Puts the alert in the inbox.
 *
 *  **A failure here is swallowed on purpose.** The alert has already been
 *  written and committed, and the list is where the work actually is; a push
 *  provider that is down must not fail a sweep, and must not take the alert
 *  with it. */
async function fileAlertNotification(
  deps: ExpiryEngineDeps,
  input: {
    orgId: string
    alert: PlannedExpiryAlert
  },
): Promise<string | undefined> {
  if (!deps.notifier) return undefined
  try {
    const facts = {
      subjectLabel: input.alert.subjectLabel,
      expiryDate: input.alert.expiryDate,
      severity: input.alert.severity,
    }
    return await deps.notifier.emit(
      { orgId: input.orgId, branchId: input.alert.branchId ?? null },
      input.alert.subjectKind === 'certificate'
        ? events.certificateExpiring({ severity: facts.severity })
        : input.alert.subjectKind === 'driver'
          ? events.driverDocumentExpiring({ severity: facts.severity })
          : events.documentExpiring(facts),
    )
  } catch {
    return undefined
  }
}

/** ULID-shaped id. The same generator the rest of the server uses, so a row
 *  written here is indistinguishable from a row written anywhere else. */
function newId(): string {
  return ulid()
}
