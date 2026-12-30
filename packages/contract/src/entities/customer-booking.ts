/** A customer booking their own visit (CustomerBooking, BOARD-063).
 *
 *    GET  /customer-app/booking          the services, days and branch to choose from
 *    GET  /customer-app/booking/slots    the times on one day, for the services picked
 *    POST /customer-app/bookings         ask for the visit
 *
 *  `POST /appointments` takes a booking as the desk writes it: a bay, a length,
 *  a name, a plate. A customer decides none of those, so this body holds only
 *  what they do decide and the server fills in the rest. For the same reason
 *  no answer names a bay, a technician or another booking: a time is open,
 *  full or past. */
import { z } from 'zod'
import { isoDate, ulid } from '../primitives'
import { MAX_BOOKING_SERVICES, type AppointmentStatus } from './appointment'

/** How many days, today included, a customer may book ahead. */
export const CUSTOMER_BOOKING_DAYS = 7
export const CUSTOMER_BOOKING_NOTE_MAX = 500
/** How many visits still to come one customer may hold at a time. */
export const CUSTOMER_OPEN_BOOKINGS_MAX = 3

const serviceIds = z
  .array(ulid)
  .max(MAX_BOOKING_SERVICES)
  .refine((ids) => new Set(ids).size === ids.length, 'A service is listed once.')

export const customerBookingCreate = z
  .object({
    vehicleId: ulid,
    serviceIds: serviceIds.min(1),
    scheduledDate: isoDate,
    startMinute: z.number().int().min(0).max(24 * 60 - 1),
    notes: z.string().trim().max(CUSTOMER_BOOKING_NOTE_MAX).optional(),
  })
  .strict()
export type CustomerBookingCreate = z.infer<typeof customerBookingCreate>

/** `?date=2026-12-27&serviceIds=<id>,<id>`. With no service yet the times are
 *  those for a visit of the default length. */
export const customerBookingSlotsQuery = z.object({
  date: isoDate,
  serviceIds: z
    .string()
    .default('')
    .transform((text) => text.split(',').filter(Boolean))
    .pipe(serviceIds),
})

export interface CustomerBookingService {
  id: string
  icon: string
  label: string
  labelAr: string | null
  durationMins: number | null
  /** VAT included: the price a customer is told is the price they would pay.
   *  Null when the workshop has set none; never zero. */
  priceInclVatHalalas: number | null
}

export interface CustomerBookingDay {
  date: string
  closed: boolean
}

export interface CustomerBookingOptions {
  branch: { name: string; nameAr: string | null } | null
  days: CustomerBookingDay[]
  /** False when the workshop has recorded no opening hours, so the times
   *  offered are the default working day. */
  hoursKnown: boolean
  /** Visits still to come that this customer holds, and the most they may. */
  openBookings: { held: number; max: number }
  services: CustomerBookingService[]
}

export type CustomerBookingSlotState = 'open' | 'full' | 'past'

export interface CustomerBookingSlot {
  startMinute: number
  /** `"9:00 AM"`, as an appointment stores it. */
  timeLabel: string
  state: CustomerBookingSlotState
}

export interface CustomerBookingSlots {
  date: string
  durationMins: number
  slots: CustomerBookingSlot[]
}

export interface CustomerBookingMade {
  id: string
  number: string | null
  status: AppointmentStatus
  scheduledDate: string
  timeLabel: string
  vehicleLabel: string
  plate: string
  services: { label: string; labelAr: string | null }[]
}
