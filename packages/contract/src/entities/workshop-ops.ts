/** Workshop service operations (BLK-013 wave 2, pack AC).
 *
 *  Four things a person records that nothing recorded before, and the read
 *  models the fourteen pack AC screens show. Everything else those screens
 *  show is derived on the server from records that already existed: job
 *  cards and their stage trail, appointments, inspection findings and media,
 *  estimates, OBD readings, OEM tools, parts, vehicles and the equipment
 *  register.
 *
 *  - **Service bays** — the workshop's own list of bays, and whether one is out
 *    of service. `appointments.bay` has always been a free label; a bay the
 *    register does not hold still shows on the board, marked unregistered, so
 *    nothing booked disappears because nobody registered its bay.
 *  - **Staff shifts** — a rota a manager records: who works which date, from
 *    when to when. Wall-clock minutes of the day, the convention appointments
 *    already use, so no time zone is assumed.
 *  - **Performance reviews** — `draft → submitted → acknowledged`, with
 *    `submitted → draft` to reopen. The rating's scale is an organization
 *    decision (D-102): unset, a review carries no rating at all.
 *  - **Appointment reminders** — one row per reminder the messaging transport
 *    actually accepted. Nothing is recorded when the transport refuses, so the
 *    register can never say a message went out that did not.
 *
 *  Every lifecycle is an explicit `*_TRANSITIONS` table enforced by the server
 *  writer; the transition timestamps (`publishedAt`, `submittedAt`,
 *  `acknowledgedAt`) are derived from the move, never accepted as input. */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
import type { TransitionTable } from './compliance'

/* ================================================================ bays */

export const serviceBayStatus = z.enum(['active', 'out_of_service', 'retired'])
export type ServiceBayStatus = z.infer<typeof serviceBayStatus>

/** Out of service and back; retired for good. */
export const SERVICE_BAY_TRANSITIONS: TransitionTable<ServiceBayStatus> = {
  active: ['out_of_service', 'retired'],
  out_of_service: ['active', 'retired'],
  retired: [],
}

export const serviceBayCreate = z.object({
  /** The label appointments book the bay by (`Bay 3`). Matched to
   *  `appointments.bay` exactly, so it is the same text the booking form takes. */
  code: nonEmpty.max(32),
  name: z.string().trim().max(120).optional(),
  notes: z.string().max(2000).optional(),
})
export type ServiceBayCreate = z.infer<typeof serviceBayCreate>

/** The label is what bookings point at; renaming it would orphan them, so it
 *  is fixed once created. */
export const serviceBayUpdate = serviceBayCreate
  .partial()
  .omit({ code: true })
  .extend({ status: serviceBayStatus.optional() })
export type ServiceBayUpdate = z.infer<typeof serviceBayUpdate>

export const serviceBayRow = appRow({
  code: z.string(),
  name: z.string().nullable(),
  status: serviceBayStatus,
  notes: z.string().nullable(),
})
export type ServiceBayRow = z.infer<typeof serviceBayRow>

/* ================================================================ shifts */

export const staffShiftStatus = z.enum(['planned', 'published', 'cancelled'])
export type StaffShiftStatus = z.infer<typeof staffShiftStatus>

/** A planned shift is published to the team or dropped; a published one can
 *  still be cancelled. A cancelled shift stays on record. */
export const STAFF_SHIFT_TRANSITIONS: TransitionTable<StaffShiftStatus> = {
  planned: ['published', 'cancelled'],
  published: ['cancelled'],
  cancelled: [],
}

const minute = z.number().int().min(0).max(24 * 60)

export const staffShiftCreate = z
  .object({
    employeeId: ulid,
    shiftDate: isoDate,
    /** Minutes past midnight, wall clock. */
    startMinute: minute,
    endMinute: minute,
    /** What the person covers on this shift — "Bay 2", "Reception". */
    assignment: z.string().trim().max(120).optional(),
    notes: z.string().max(2000).optional(),
  })
  .refine((v) => v.endMinute > v.startMinute, {
    message: 'A shift must end after it starts.',
    path: ['endMinute'],
  })
export type StaffShiftCreate = z.infer<typeof staffShiftCreate>

/** Who the shift is for is not edited — a shift for the wrong person is
 *  cancelled and recorded again, so the rota's history stays true. */
export const staffShiftUpdate = z.object({
  shiftDate: isoDate.optional(),
  startMinute: minute.optional(),
  endMinute: minute.optional(),
  assignment: z.string().trim().max(120).optional(),
  notes: z.string().max(2000).optional(),
  status: staffShiftStatus.optional(),
})
export type StaffShiftUpdate = z.infer<typeof staffShiftUpdate>

export const staffShiftRow = appRow({
  employeeId: z.string(),
  /** Read from the employee, never posted. */
  employeeName: z.string(),
  shiftDate: z.string(),
  startMinute: z.number().int(),
  endMinute: z.number().int(),
  assignment: z.string().nullable(),
  notes: z.string().nullable(),
  status: staffShiftStatus,
  publishedAt: z.string().nullable(),
})
export type StaffShiftRow = z.infer<typeof staffShiftRow>

/* ============================================================== reviews */

export const performanceReviewStatus = z.enum(['draft', 'submitted', 'acknowledged'])
export type PerformanceReviewStatus = z.infer<typeof performanceReviewStatus>

/** Written, submitted, and acknowledged by the employee (recorded by HR on
 *  their behalf). A submitted review can be reopened to draft; an
 *  acknowledged one is final. */
export const PERFORMANCE_REVIEW_TRANSITIONS: TransitionTable<PerformanceReviewStatus> = {
  draft: ['submitted'],
  submitted: ['acknowledged', 'draft'],
  acknowledged: [],
}

export const performanceReviewCreate = z
  .object({
    employeeId: ulid,
    periodStart: isoDate,
    periodEnd: isoDate,
    /** On the organization's own scale (D-102). Refused while the scale is
     *  unset, and above its top. */
    rating: z.number().int().min(1).max(100).optional(),
    strengths: z.string().max(4000).optional(),
    improvements: z.string().max(4000).optional(),
    goals: z.string().max(4000).optional(),
  })
  .refine((v) => v.periodEnd >= v.periodStart, {
    message: 'The review period must end on or after it starts.',
    path: ['periodEnd'],
  })
export type PerformanceReviewCreate = z.infer<typeof performanceReviewCreate>

export const performanceReviewUpdate = z.object({
  periodStart: isoDate.optional(),
  periodEnd: isoDate.optional(),
  rating: z.number().int().min(1).max(100).nullable().optional(),
  strengths: z.string().max(4000).optional(),
  improvements: z.string().max(4000).optional(),
  goals: z.string().max(4000).optional(),
  /** What the employee said on acknowledging. */
  employeeComment: z.string().max(4000).optional(),
  status: performanceReviewStatus.optional(),
})
export type PerformanceReviewUpdate = z.infer<typeof performanceReviewUpdate>

export const performanceReviewRow = appRow({
  code: z.string(),
  employeeId: z.string(),
  employeeName: z.string(),
  reviewerName: z.string().nullable(),
  periodStart: z.string(),
  periodEnd: z.string(),
  rating: z.number().int().nullable(),
  /** The scale the rating was given on, captured with it. */
  ratingMax: z.number().int().nullable(),
  strengths: z.string().nullable(),
  improvements: z.string().nullable(),
  goals: z.string().nullable(),
  employeeComment: z.string().nullable(),
  status: performanceReviewStatus,
  submittedAt: z.string().nullable(),
  acknowledgedAt: z.string().nullable(),
})
export type PerformanceReviewRow = z.infer<typeof performanceReviewRow>

/* ============================================================ reminders */

export const reminderChannel = z.enum(['sms', 'whatsapp'])
export type ReminderChannel = z.infer<typeof reminderChannel>

/** `POST /appointments/:id/reminders`. The recipient is the appointment's
 *  customer's phone on record — never posted. */
export const appointmentReminderSend = z.object({ channel: reminderChannel })
export type AppointmentReminderSend = z.infer<typeof appointmentReminderSend>

/* ======================================================== OEM subscriptions */

/** The licence facts an OEM diagnostic subscription carries that a person
 *  reads off the contract: seats, seats in use, the annual cost, and when it
 *  renews. Each is optional — unrecorded stays unrecorded, never zero. */
export const oemToolCreate = z.object({
  brand: nonEmpty.max(120),
  tool: nonEmpty.max(120),
  protocol: z.string().max(120).optional(),
  licence: z.string().max(64).optional(),
  expiresOn: isoDate.optional(),
  seats: z.number().int().min(0).max(100_000).optional(),
  seatsInUse: z.number().int().min(0).max(100_000).optional(),
  annualCostHalalas: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
})
export type OemToolCreate = z.infer<typeof oemToolCreate>

export const oemToolUpdate = oemToolCreate.partial().extend({
  expiresOn: isoDate.nullable().optional(),
  seats: z.number().int().min(0).max(100_000).nullable().optional(),
  seatsInUse: z.number().int().min(0).max(100_000).nullable().optional(),
  annualCostHalalas: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable().optional(),
})
export type OemToolUpdate = z.infer<typeof oemToolUpdate>
