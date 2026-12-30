/** Workshop tools & equipment (BLK-013) — the shop's own register of what it
 *  owns: a torque wrench, a scan tool, a two-post lift, a tyre machine; where
 *  it lives, who it is issued to, when it next needs calibrating, and who has
 *  it right now.
 *
 *  Two things this deliberately does **not** duplicate:
 *
 *  - **Warranty cover** lives in `equipment_warranties`. A tool links to its
 *    warranty row by id (`warrantyId`) rather than restating the provider and
 *    dates, so a claim recorded there is the claim.
 *  - **Who has it** is not a column anyone types. A checkout and a return are
 *    rows in an append-only log, written by `POST /workshop-tools/:id/checkout`
 *    and `/return`, and the tool's `checked_out` status moves only through
 *    those two routes. A generic edit that tried to set it would be the
 *    ledger and the register disagreeing, so it is refused.
 */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'

export const toolCategory = z.enum(['hand', 'power', 'diagnostic', 'lifting', 'measuring', 'specialty', 'other'])
export type ToolCategory = z.infer<typeof toolCategory>

export const toolStatus = z.enum(['available', 'checked_out', 'maintenance', 'retired'])
export type ToolStatus = z.infer<typeof toolStatus>

/** Where a tool may go. `checked_out` is entered only by a checkout and left
 *  only by a return, each of which writes its log row. A retired tool can be
 *  brought back by an edit, but it cannot be lent until it has been. */
export const TOOL_STATUS_TRANSITIONS: Readonly<Record<ToolStatus, readonly ToolStatus[]>> = {
  available: ['checked_out', 'maintenance', 'retired'],
  checked_out: ['available'],
  maintenance: ['available', 'retired'],
  retired: ['available', 'maintenance'],
}

/** The statuses a generic write may set. `checked_out` is reachable only
 *  through the checkout route, which also writes the log row. */
export const toolWritableStatus = z.enum(['available', 'maintenance', 'retired'])

/** Longest service interval a tool may carry: ten years. A longer one is a
 *  typo (days mistaken for months), and a tool serviced less often than that
 *  is not on a schedule — leave the interval unset instead, which is the
 *  honest "not tracked". */
export const TOOL_MAINTENANCE_INTERVAL_MAX_DAYS = 3650

export const toolMaintenanceIntervalDays = z
  .number()
  .int('a service interval is a whole number of days')
  .min(1, 'a service interval is at least one day')
  .max(TOOL_MAINTENANCE_INTERVAL_MAX_DAYS)

const toolFields = {
  code: z.string().max(16).optional(),
  name: nonEmpty.max(200),
  category: toolCategory.optional(),
  serialNumber: z.string().max(80).optional(),
  location: z.string().max(80).optional(),
  assignedTechnicianId: ulid.optional(),
  calibrationDue: isoDate.optional(),
  /** How often this tool is serviced. Unset means it is not on a schedule.
   *  `lastServicedOn` and `maintenanceDue` are **not** here: a service is
   *  recorded by `POST /workshop-tools/:id/service`, which is what moves both,
   *  for the same reason a checkout is the only thing that moves the holder. */
  maintenanceIntervalDays: toolMaintenanceIntervalDays.optional(),
  warrantyId: ulid.optional(),
  status: toolWritableStatus.optional(),
  notes: z.string().max(2000).optional(),
}

/** Strict: a body naming `holderTechnicianId` or any other column this
 *  schema does not list is refused, not silently stripped. */
export const workshopToolCreate = z.object(toolFields).strict()
export type WorkshopToolCreate = z.infer<typeof workshopToolCreate>

export const workshopToolUpdate = z.object({
  name: toolFields.name.optional(),
  category: toolCategory.optional(),
  serialNumber: z.string().max(80).nullable().optional(),
  location: z.string().max(80).nullable().optional(),
  assignedTechnicianId: ulid.nullable().optional(),
  calibrationDue: isoDate.nullable().optional(),
  maintenanceIntervalDays: toolMaintenanceIntervalDays.nullable().optional(),
  warrantyId: ulid.nullable().optional(),
  status: toolWritableStatus.optional(),
  notes: z.string().max(2000).nullable().optional(),
}).strict()
export type WorkshopToolUpdate = z.infer<typeof workshopToolUpdate>

export const toolCheckoutBody = z.object({
  technicianId: ulid,
  /** The date the tool is promised back. Optional, because a tool handed over
   *  for ten minutes at the counter has no return date worth typing — and a
   *  loan with no date is open-ended, never late (`rules/tools.ts`). */
  expectedReturnOn: isoDate.optional(),
  /** The approved request this checkout fulfils, when the technician asked
   *  first. A pending request for the same tool and technician must be decided
   *  before a checkout is accepted, so the queue cannot be walked around. */
  requestId: ulid.optional(),
  note: z.string().max(500).optional(),
})
export type ToolCheckoutBody = z.infer<typeof toolCheckoutBody>

export const toolReturnBody = z.object({
  note: z.string().max(500).optional(),
})
export type ToolReturnBody = z.infer<typeof toolReturnBody>

export const toolCheckoutAction = z.enum(['checkout', 'return'])
export type ToolCheckoutAction = z.infer<typeof toolCheckoutAction>

/** How many days ahead counts as "calibration due soon". */
export const TOOL_CALIBRATION_WINDOW_DAYS = 30

/* ── The request-and-approve step before a checkout (GL-10) ─────────────── */

export const toolRequestStatus = z.enum(['pending', 'approved', 'rejected', 'cancelled', 'fulfilled'])
export type ToolRequestStatus = z.infer<typeof toolRequestStatus>

/** A request is decided or withdrawn once. Only an approved one can be
 *  fulfilled, and only by the checkout that hands the tool over. */
export const TOOL_REQUEST_STATUS_TRANSITIONS: Readonly<Record<ToolRequestStatus, readonly ToolRequestStatus[]>> = {
  pending: ['approved', 'rejected', 'cancelled'],
  approved: ['fulfilled'],
  rejected: [],
  cancelled: [],
  fulfilled: [],
}

/** A technician asking for a tool. Posted to
 *  `POST /workshop-tools/:id/requests`; the tool is the path, never the body,
 *  so a request cannot be filed against a tool the caller cannot read.
 *
 *  `expectedReturnOn` is required here, unlike on a counter checkout: someone
 *  who has to ask for a tool is saying when they will bring it back, and that
 *  promise is what the late-return list is built on. */
export const toolRequestCreate = z
  .object({
    technicianId: ulid,
    neededFrom: isoDate.optional(),
    expectedReturnOn: isoDate,
    reason: z.string().max(500).optional(),
  })
  .strict()
export type ToolRequestCreate = z.infer<typeof toolRequestCreate>

/** An approval or a refusal. The note is the reason a refusal gives, and is
 *  the only thing a technician sees of the decision. */
export const toolRequestDecisionBody = z
  .object({
    decisionNote: z.string().max(500).optional(),
  })
  .strict()
export type ToolRequestDecisionBody = z.infer<typeof toolRequestDecisionBody>

/** Recording that a tool was serviced — `POST /workshop-tools/:id/service`.
 *  The route moves `lastServicedOn` and recomputes `maintenanceDue` from the
 *  interval, so neither is settable by a generic write. */
export const toolServiceBody = z
  .object({
    /** Defaults to the workshop's own calendar day on the server. */
    servicedOn: isoDate.optional(),
    /** A service is the natural moment to change how often the tool is due. */
    maintenanceIntervalDays: toolMaintenanceIntervalDays.optional(),
    /** An explicit next-service date, when the schedule is not the interval —
     *  a calibration house that books the next visit, for instance. */
    nextDueOn: isoDate.optional(),
    note: z.string().max(500).optional(),
  })
  .strict()
export type ToolServiceBody = z.infer<typeof toolServiceBody>
