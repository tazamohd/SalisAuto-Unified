/** Service-due reminders and the maintenance schedule (MM-03).
 *
 *  A **template** says "this kind of service comes round every N km, every N
 *  days, or whichever comes first", optionally for one vehicle type. A
 *  **schedule** attaches a template to one vehicle and remembers when that
 *  vehicle was last serviced (odometer and date). `maintenanceNextDue` turns
 *  those facts plus today's odometer and date into the answer a screen shows:
 *  when the next service is due, how far away it is, and how loud to be.
 *
 *  **The rule, stated once.**
 *
 *  - A km rule is due at `lastServiceKm + intervalKm`; a date rule at
 *    `lastServiceAt + intervalDays`. A template may carry either or both.
 *  - With both, the rule that is reached first wins (`basis`). Remaining
 *    distance is compared per rule, not converted between them: no assumption
 *    about how many km a vehicle drives per day is made anywhere.
 *  - A rule whose last-service reference is missing is simply not evaluated,
 *    and the answer says so (`unknown` when no rule can be evaluated). A
 *    vehicle is never reported as "ok" because we lack the data to say
 *    otherwise.
 *  - Exactly at the due point counts as `due`, not `ok`; past it is `overdue`.
 *    Within the warning window before it is `due_soon`.
 *  - **Snooze** silences the reminder, never the fact. A snoozed schedule
 *    keeps its true `status`; `snoozed` says the reminder is held until the
 *    snooze date has passed.
 *
 *  Dates are calendar days (`YYYY-MM-DD`) and are compared by calendar day, as
 *  `daysUntilExpiry` does, so a job running late in the evening does not move
 *  a due date.
 *
 *  Nothing here encodes a manufacturer's interval or a legal requirement:
 *  intervals are whatever the workshop typed into its own template. */
import { z } from 'zod'
import { isoDate, ulid } from '../primitives'
import { appRow } from './common'
import { daysUntilExpiry } from './document-expiry'

/** Vehicle types a template can be written for. A closed list so a template and
 *  a vehicle can never disagree by spelling; `null` on either side means "not
 *  classified", and a template with no type applies to every vehicle. */
export const MAINTENANCE_VEHICLE_TYPES = ['sedan', 'suv', 'pickup', 'van', 'truck', 'motorcycle'] as const
export const maintenanceVehicleType = z.enum(MAINTENANCE_VEHICLE_TYPES)
export type MaintenanceVehicleType = z.infer<typeof maintenanceVehicleType>

/** How the schedule stands today. Ordered least to most urgent. */
export const MAINTENANCE_STATUSES = ['unknown', 'ok', 'due_soon', 'due', 'overdue'] as const
export const maintenanceStatus = z.enum(MAINTENANCE_STATUSES)
export type MaintenanceStatus = z.infer<typeof maintenanceStatus>

/** Which rule decided the answer. */
export type MaintenanceBasis = 'km' | 'date'

/** Warning windows before the due point. Fixed: a window per tenant would be a
 *  second thing to configure for no demonstrated need. */
export const MAINTENANCE_DUE_SOON_KM = 1000
export const MAINTENANCE_DUE_SOON_DAYS = 14

/** The longest a schedule can be snoozed in one go. */
export const MAINTENANCE_MAX_SNOOZE_DAYS = 90

export interface MaintenanceInput {
  intervalKm: number | null
  intervalDays: number | null
  lastServiceKm: number | null
  /** `YYYY-MM-DD`. */
  lastServiceAt: string | null
  /** The vehicle's odometer today; null when unknown. */
  currentKm: number | null
  /** `YYYY-MM-DD`. */
  today: string
  /** `YYYY-MM-DD`; the reminder is held while `today` is on or before it. */
  snoozedUntil?: string | null
}

export interface MaintenanceNextDue {
  /** Odometer at which the km rule falls due; null when not evaluable. */
  dueKm: number | null
  /** Date on which the date rule falls due; null when not evaluable. */
  dueDate: string | null
  /** Km left (negative once passed); null when not evaluable. */
  kmRemaining: number | null
  /** Days left (negative once passed); null when not evaluable. */
  daysRemaining: number | null
  status: MaintenanceStatus
  /** The rule that produced `status`; null for `unknown`. */
  basis: MaintenanceBasis | null
  /** True while a snooze holds the reminder. Does not change `status`. */
  snoozed: boolean
}

/** `date` plus `days` calendar days, as `YYYY-MM-DD`. */
export function addDaysIso(date: string, days: number): string {
  const ms = Date.parse(`${date}T00:00:00Z`)
  if (Number.isNaN(ms)) throw new Error(`not a date: ${date}`)
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10)
}

function ruleStatus(remaining: number, soonWindow: number): MaintenanceStatus {
  if (remaining < 0) return 'overdue'
  if (remaining === 0) return 'due'
  if (remaining <= soonWindow) return 'due_soon'
  return 'ok'
}

/** The next-due calculation. Pure: the same input always gives the same answer. */
export function maintenanceNextDue(input: MaintenanceInput): MaintenanceNextDue {
  const kmRule =
    input.intervalKm != null && input.lastServiceKm != null && input.currentKm != null
  const dateRule = input.intervalDays != null && input.lastServiceAt != null

  const dueKm = input.intervalKm != null && input.lastServiceKm != null ? input.lastServiceKm + input.intervalKm : null
  const dueDate =
    input.intervalDays != null && input.lastServiceAt != null ? addDaysIso(input.lastServiceAt, input.intervalDays) : null

  const kmRemaining = kmRule && dueKm != null ? dueKm - (input.currentKm as number) : null
  const daysRemaining = dateRule && dueDate != null ? daysUntilExpiry(dueDate, input.today) : null

  const kmStatus = kmRemaining != null ? ruleStatus(kmRemaining, MAINTENANCE_DUE_SOON_KM) : null
  const dateStatus = daysRemaining != null ? ruleStatus(daysRemaining, MAINTENANCE_DUE_SOON_DAYS) : null

  let status: MaintenanceStatus = 'unknown'
  let basis: MaintenanceBasis | null = null
  if (kmStatus && dateStatus) {
    // Whichever rule is further along wins; a tie goes to the date rule.
    const kmRank = MAINTENANCE_STATUSES.indexOf(kmStatus)
    const dateRank = MAINTENANCE_STATUSES.indexOf(dateStatus)
    if (kmRank > dateRank) {
      status = kmStatus
      basis = 'km'
    } else {
      status = dateStatus
      basis = 'date'
    }
  } else if (kmStatus) {
    status = kmStatus
    basis = 'km'
  } else if (dateStatus) {
    status = dateStatus
    basis = 'date'
  }

  const snoozed = input.snoozedUntil != null && daysUntilExpiry(input.snoozedUntil, input.today) >= 0
  return { dueKm, dueDate, kmRemaining, daysRemaining, status, basis, snoozed }
}

/** True when this status warrants a reminder. `due_soon` is shown on the
 *  vehicle but does not page anybody; the reminder starts at the due point. */
export function maintenanceNeedsReminder(next: Pick<MaintenanceNextDue, 'status' | 'snoozed'>): boolean {
  return !next.snoozed && (next.status === 'due' || next.status === 'overdue')
}

/** Whether a reminder at `status` should be sent given the status last
 *  reminded for this service cycle. A reminder goes out once per rung: `due`,
 *  and again if it then becomes `overdue`. Recording a service resets the
 *  memory, so the next cycle reminds afresh. */
export function maintenanceShouldRemind(status: MaintenanceStatus, lastReminded: MaintenanceStatus | null): boolean {
  if (status !== 'due' && status !== 'overdue') return false
  if (lastReminded == null) return true
  return MAINTENANCE_STATUSES.indexOf(status) > MAINTENANCE_STATUSES.indexOf(lastReminded)
}

/* ------------------------------------------------------------------ wire shapes */

const interval = z.number().int().min(1).max(1_000_000)

/** A template as it is written. At least one interval is required: a template
 *  with neither would never fall due and is an error, not a quiet no-op. */
export const maintenanceTemplateCreate = z
  .object({
    name: z.string().trim().min(1).max(120),
    vehicleType: maintenanceVehicleType.nullable().optional(),
    intervalKm: interval.nullable().optional(),
    intervalDays: z.number().int().min(1).max(3650).nullable().optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => v.intervalKm != null || v.intervalDays != null, {
    message: 'Set an interval in km, in days, or both.',
    path: ['intervalKm'],
  })

export const maintenanceTemplateUpdate = z
  .object({
    name: z.string().trim().min(1).max(120),
    vehicleType: maintenanceVehicleType.nullable(),
    intervalKm: interval.nullable(),
    intervalDays: z.number().int().min(1).max(3650).nullable(),
    active: z.boolean(),
  })
  .partial()

export const maintenanceTemplateRow = appRow({
  name: z.string(),
  vehicleType: maintenanceVehicleType.nullable(),
  intervalKm: z.number().int().nullable(),
  intervalDays: z.number().int().nullable(),
  active: z.boolean(),
})
export type MaintenanceTemplateRow = z.infer<typeof maintenanceTemplateRow>

/** Attach a template to a vehicle. The last-service reference defaults to the
 *  vehicle's own recorded mileage and last service date when omitted. */
export const maintenanceScheduleCreate = z.object({
  templateId: ulid,
  lastServiceKm: z.number().int().min(0).nullable().optional(),
  lastServiceAt: isoDate.nullable().optional(),
})

export const maintenanceServicedBody = z.object({
  km: z.number().int().min(0),
  date: isoDate,
})

export const maintenanceSnoozeBody = z.object({
  until: isoDate,
})

export const maintenanceScheduleRow = appRow({
  vehicleId: ulid,
  templateId: ulid,
  templateName: z.string(),
  intervalKm: z.number().int().nullable(),
  intervalDays: z.number().int().nullable(),
  lastServiceKm: z.number().int().nullable(),
  lastServiceAt: z.string().nullable(),
  snoozedUntil: z.string().nullable(),
  currentKm: z.number().int().nullable(),
  dueKm: z.number().int().nullable(),
  dueDate: z.string().nullable(),
  kmRemaining: z.number().int().nullable(),
  daysRemaining: z.number().int().nullable(),
  status: maintenanceStatus,
  basis: z.enum(['km', 'date']).nullable(),
  snoozed: z.boolean(),
})
export type MaintenanceScheduleRow = z.infer<typeof maintenanceScheduleRow>
