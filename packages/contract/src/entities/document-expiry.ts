/** Document expiry (MM-02) — the vocabulary and the arithmetic behind
 *  "this document runs out on that date".
 *
 *  A **document** is something with an expiry date that this system was told
 *  about: a vehicle's registration (Istimara), its insurance, its periodic
 *  inspection, and — from MM-01 — a driver's licence and iqama. Each is one
 *  row on a **subject**: a vehicle, or a person. The engine in
 *  `server/src/expiry/engine.ts` reads subjects through registered providers
 *  and never knows which table a document came from, which is what lets GL-11
 *  reuse it for something that is not a vehicle at all.
 *
 *  **What this file decides, and what it deliberately does not.** The only
 *  judgement made here is *urgency*: how soon a date is, and therefore how
 *  loudly to say so. No rule about what a registration or an insurance policy
 *  is *required* to be, how long it is *allowed* to lapse, or what happens
 *  after it expires appears here, in the API, or on any screen. Those are
 *  questions for the authority and for the workshop's own policy, and nothing
 *  in this codebase has been confirmed with either. A document past its date is
 *  reported as `expired` because the date has passed — a fact — and the screen
 *  says exactly that and nothing more.
 *
 *  **Fires once per threshold.** An alert is raised when the days remaining
 *  fall to a lead time, and never again for that same lead time: a 60-day
 *  reminder does not re-send every day for sixty days. That is what
 *  `pendingThresholds` computes — the thresholds now due, minus the ones
 *  already fired — and what the `expiry_alerts` unique index
 *  (subject + document kind + threshold) enforces in the database, so a second
 *  sweep on the same day, a retried job, and two servers running at once all
 *  produce one alert between them.
 */
import { z } from 'zod'
import { isoDate, ulid } from '../primitives'
import { appRow } from './common'

/** What the document is attached to. A vehicle today; a driver from MM-01. */
export const expirySubjectKind = z.enum(['vehicle', 'driver', 'certificate'])
export type ExpirySubjectKind = z.infer<typeof expirySubjectKind>

/** The document kinds this system tracks. The vehicle three are recorded here;
 *  the driver two come from MM-01's driver records, and the engine treats them
 *  identically — they are kinds, not special cases. */
export const expiryDocumentKind = z.enum([
  'registration',
  'insurance',
  'periodic_inspection',
  'driving_licence',
  'iqama',
  /* A staff certificate HR recorded; its subject is the certificate itself. */
  'certificate',
])
export type ExpiryDocumentKind = z.infer<typeof expiryDocumentKind>

/** The documents that belong to a vehicle, in the order a screen lists them. */
export const VEHICLE_EXPIRY_KINDS: readonly ExpiryDocumentKind[] = ['registration', 'insurance', 'periodic_inspection']

/** The documents that belong to a person. Provided by MM-01's driver licence
 *  and iqama records; declared here so the engine and the screens agree on the
 *  names without either of them owning a driver table. */
export const DRIVER_EXPIRY_KINDS: readonly ExpiryDocumentKind[] = ['driving_licence', 'iqama']

/** Days before expiry at which an alert is raised. Ordered largest first, and
 *  every list the engine accepts is normalised to that order, so "the next
 *  threshold" is never ambiguous. */
export const expiryLeadTime = z.number().int().min(0).max(365)
export type ExpiryLeadTime = z.infer<typeof expiryLeadTime>

/** The lead times a tenant gets when it has never configured its own: 60, 30
 *  and 7 days before the date. Three is enough to plan a renewal and not so
 *  many that the list becomes noise. */
export const DEFAULT_EXPIRY_LEAD_TIMES: readonly ExpiryLeadTime[] = [60, 30, 7]

/** Largest first, de-duplicated. Anything the caller passes is accepted;
 *  an empty list means "no advance warning", which is a choice a tenant is
 *  allowed to make, so it is kept rather than rejected. */
export function normaliseLeadTimes(leadTimes: readonly number[] | undefined | null): ExpiryLeadTime[] {
  if (!leadTimes) return [...DEFAULT_EXPIRY_LEAD_TIMES]
  const valid = leadTimes.filter((n): n is ExpiryLeadTime => Number.isInteger(n) && n >= 0 && n <= 365)
  return [...new Set(valid)].sort((a, b) => b - a)
}

/** How loud an alert is. A statement about time, never about law:
 *  `info` before the nearest threshold, `warning` inside a month,
 *  `critical` inside a week or past the date. */
export const expirySeverity = z.enum(['info', 'warning', 'critical'])
export type ExpirySeverity = z.infer<typeof expirySeverity>

/** Urgency from the days remaining. Past the date is `critical` because the
 *  date has already gone by; the rest is a plain distance rule. */
export function expirySeverityOf(daysLeft: number): ExpirySeverity {
  if (daysLeft < 0) return 'critical'
  if (daysLeft <= 7) return 'critical'
  if (daysLeft <= 30) return 'warning'
  return 'info'
}

/** Whole days from `today` to `expiryDate`, both `YYYY-MM-DD`, counted by
 *  calendar day and not by elapsed hours — a document expiring "today" is zero
 *  days left at midnight and must not become negative because the job ran at
 *  23:59 in a timezone whose offset moved. Negative once the date has passed. */
export function daysUntilExpiry(expiryDate: string, today: string): number {
  const expiry = Date.parse(`${expiryDate}T00:00:00Z`)
  const now = Date.parse(`${today}T00:00:00Z`)
  if (Number.isNaN(expiry) || Number.isNaN(now)) throw new Error(`not a date: ${expiryDate} / ${today}`)
  return Math.round((expiry - now) / 86_400_000)
}

/** The lead times that are now due: every one the days remaining have reached
 *  or passed. A document 45 days out is due at 60 but not yet at 30 or 7. */
export function dueThresholds(daysLeft: number, leadTimes: readonly number[] = DEFAULT_EXPIRY_LEAD_TIMES): ExpiryLeadTime[] {
  return normaliseLeadTimes(leadTimes).filter((threshold) => daysLeft <= threshold)
}

/**
 * The thresholds to alert on **now** — due, and not already raised.
 *
 * This is the whole of "fires once per threshold". The engine calls it with
 * the thresholds it has already recorded for the subject and the document kind,
 * and alerts on exactly what comes back. Run it a thousand times with the same
 * inputs and the answer is the same each time; once the caller has recorded
 * the result, the next call returns nothing.
 *
 * `fired` is matched by value, not by position, so a tenant that later adds a
 * lead time does not re-open thresholds it already covered — a tenant moving
 * from `[60, 30, 7]` to `[60, 45, 30, 7]` gets one new alert, at 45.
 */
export function pendingThresholds(input: {
  daysLeft: number
  leadTimes?: readonly number[] | null
  /** Lead times already alerted on for this subject and document kind. */
  fired?: readonly number[]
}): ExpiryLeadTime[] {
  const already = new Set(input.fired ?? [])
  return dueThresholds(input.daysLeft, input.leadTimes ?? undefined).filter(
    (threshold) => !already.has(threshold),
  )
}

/** One thing that expires, as the engine sees it. Deliberately narrow: an id,
 *  a kind, and a date. Everything else — where it came from, how it is
 *  labelled — is decoration on the way to an alert. */
export interface ExpiringItem {
  subjectKind: ExpirySubjectKind
  /** The vehicle's id or the driver's id. */
  subjectId: string
  /** A plate for a vehicle, the holder's name for a driver. */
  subjectLabel: string
  kind: ExpiryDocumentKind
  /** The document the date came from. */
  documentId: string
  /** `YYYY-MM-DD`. */
  expiryDate: string
  /** The item's own reminder lead times, when it has them (a certificate
   *  type's reminder). Omitted, the tenant's configured list applies. */
  leadTimes?: readonly number[]
  /** Alert once for this date: any threshold already fired silences the rest. */
  once?: boolean
  /** The branch the alert belongs to; omitted means organization-wide. */
  branchId?: string | null
}

/** An alert the engine is about to raise, before it is given an id. */
export interface PlannedExpiryAlert extends ExpiringItem {
  /** The lead time this alert is for: 60, 30 or 7. */
  thresholdDays: ExpiryLeadTime
  /** The days remaining when it fires — the number the screen shows. */
  daysLeft: number
  severity: ExpirySeverity
}

/** The key a fired threshold is filed under: the subject, the document kind
 *  and the expiry date. The date is part of the key because a renewed
 *  document is a new thing to alert on, not the old alert again. */
export function expiryFiredKey(
  item: Pick<ExpiringItem, 'subjectKind' | 'subjectId' | 'kind' | 'expiryDate'>,
): string {
  return `${item.subjectKind}:${item.subjectId}:${item.kind}:${item.expiryDate}`
}

/**
 * The alerts to raise right now.
 *
 * Pure, and the whole of "fires once per threshold": for each item, the
 * lead times the days remaining have reached, minus the ones already fired
 * for that item. `fired` is the map the engine read out of the database
 * before it started; the engine writes the result back under the same keys.
 *
 * Two items for the same subject and kind with different expiry dates are two
 * separate things — a renewed registration alerts again, which is the point.
 */
export function planExpiryAlerts(input: {
  items: readonly ExpiringItem[]
  leadTimes?: readonly number[] | null
  /** Thresholds already fired, keyed by `expiryFiredKey`. */
  fired?: ReadonlyMap<string, readonly number[]>
  /** `YYYY-MM-DD`. The engine passes today explicitly so the result does not
   *  depend on when the clock was read. */
  today: string
}): PlannedExpiryAlert[] {
  const fired = input.fired ?? new Map<string, readonly number[]>()
  const planned: PlannedExpiryAlert[] = []
  for (const item of input.items) {
    const daysLeft = daysUntilExpiry(item.expiryDate, input.today)
    const key = expiryFiredKey(item)
    if (item.once && fired.has(key)) continue
    const pending = pendingThresholds({
      daysLeft,
      leadTimes: item.leadTimes ?? input.leadTimes,
      fired: fired.get(key) ?? [],
    })
    for (const thresholdDays of pending) {
      planned.push({
        ...item,
        thresholdDays,
        daysLeft,
        severity: expirySeverityOf(daysLeft),
      })
    }
  }
  return planned
}

/* ------------------------------------------------------------------ wire shapes */

/** One raised alert: a subject, a document kind, and the lead time it fired at.
 *  `acknowledgedAt` is when someone took it on; until then it stays on the
 *  list, because an alert nobody has looked at is still outstanding. */
export const expiryAlertRow = appRow({
  subjectId: ulid,
  subjectKind: expirySubjectKind,
  kind: expiryDocumentKind,
  /** The label the screen shows for the subject — a plate for a vehicle, the
   *  driver's name for a person. Carried on the alert so the list does not have
   *  to join back to render, and refreshed by the next sweep. */
  subjectLabel: z.string(),
  documentId: ulid,
  expiryDate: isoDate,
  /** The lead time this alert fired at: 60, 30 or 7. */
  thresholdDays: expiryLeadTime,
  daysLeftAtFire: z.number().int(),
  severity: expirySeverity,
  /** The inbox row this alert produced, when it produced one. */
  notificationId: z.string().nullable(),
  acknowledgedAt: z.string().nullable(),
})

export type ExpiryAlertRow = z.infer<typeof expiryAlertRow>

/** The alert list the dashboard and the screen read. `leadTimes` is the
 *  tenant's configured list, echoed so the screen can say what the numbers on
 *  each row mean without hard-coding them. */
export const expiryAlertList = z.object({
  /** Lead times in force, largest first. */
  leadTimes: z.array(expiryLeadTime),
  /** Outstanding alerts, soonest expiry first. */
  rows: z.array(expiryAlertRow),
  /** True when `rows` is not the whole list. */
  truncated: z.boolean(),
  bySeverity: z.object({
    info: z.number().int(),
    warning: z.number().int(),
    critical: z.number().int(),
  }),
})

export type ExpiryAlertList = z.infer<typeof expiryAlertList>

/** A tenant's lead times. Absent means the default list — the honest reading
 *  of "never configured", not a stored copy of the default. */
export const expirySettingsUpdate = z.object({
  leadTimes: z.array(expiryLeadTime).max(12),
})

export const expirySettings = z.object({
  /** Null when the tenant has configured nothing and is on the defaults. */
  leadTimes: z.array(expiryLeadTime).nullable(),
  /** The list actually in force, defaults included. */
  effectiveLeadTimes: z.array(expiryLeadTime),
})

export type ExpirySettings = z.infer<typeof expirySettings>

/* ------------------------------------------------------------------ vehicle papers */

/** The three papers a car carries. The driver's licence and iqama are not
 *  here: they belong to a person and come from MM-01, and the engine reads
 *  them through the same provider interface without knowing where they were
 *  written. */
export const vehicleExpiryDocumentKind = z.enum(['registration', 'insurance', 'periodic_inspection'])
export type VehicleExpiryDocumentKind = z.infer<typeof vehicleExpiryDocumentKind>

/** A vehicle's paper as a screen receives it. `daysLeft` is negative once the
 *  date has passed and `expired` says so in words — the screen shows which,
 *  and never infers one from the other. */
export const vehicleDocumentRow = appRow({
  /** The car the paper belongs to. */
  vehicleId: ulid,
  kind: vehicleExpiryDocumentKind,
  /** The number as printed on the paper. Free text: no authority's format is
   *  assumed here, because none has been confirmed with one. */
  referenceNumber: z.string().nullable(),
  issuedOn: z.string().nullable(),
  expiresOn: isoDate,
  notes: z.string().nullable(),
  /** Whole days from today to the expiry date. Negative once it has passed. */
  daysLeft: z.number().int(),
  severity: expirySeverity,
  expired: z.boolean(),
  /** When a text about this paper was last sent to the owner (BOARD-014), as
   *  accepted by the messaging provider. Null when none was. */
  lastRemindedAt: z.string().nullable(),
  /** What a reminder about it says, in Arabic and then English. */
  reminderText: z.string(),
})

export type VehicleDocumentRow = z.infer<typeof vehicleDocumentRow>

/** A vehicle's paper as it is written. `expiresOn` is required — a paper with
 *  no expiry date gives the engine nothing to count down to, and storing one
 *  would only produce a row that never fires. */
export const vehicleDocumentCreate = z.object({
  vehicleId: ulid,
  kind: vehicleExpiryDocumentKind,
  referenceNumber: z.string().trim().max(80).nullable().optional(),
  issuedOn: isoDate.nullable().optional(),
  expiresOn: isoDate,
  notes: z.string().trim().max(1000).nullable().optional(),
})

/** The same, minus the car: a paper is not moved between vehicles, it is
 *  replaced by a new one. */
export const vehicleDocumentUpdate = vehicleDocumentCreate.partial().omit({ vehicleId: true })

export type VehicleDocumentCreate = z.infer<typeof vehicleDocumentCreate>
export type VehicleDocumentUpdate = z.infer<typeof vehicleDocumentUpdate>