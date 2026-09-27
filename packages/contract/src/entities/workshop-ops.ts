/** Workshop service operations (BLK-013 wave 2, pack AC).
 *
 *  Two things a person records that nothing recorded before, and the read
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
 *  - **Appointment reminders** — one row per reminder the messaging transport
 *    actually accepted. Nothing is recorded when the transport refuses, so the
 *    register can never say a message went out that did not.
 *
 *  Every lifecycle is an explicit `*_TRANSITIONS` table enforced by the server
 *  writer. */
import { z } from 'zod'
import { isoDate, nonEmpty } from '../primitives'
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
