/** The services a workshop offers at booking, with how long each takes and
 *  what it costs (BOARD-042).
 *
 *  The same `services` rows the `GET /services` collection presents as the
 *  design's `[icon, label]` pairs. That pair is what the customer portal, the
 *  customer app and the kiosk destructure, so it stays as it is; this is the
 *  whole row, for the booking page that adds the times and prices up and for
 *  the screen that edits them.
 *
 *  Both figures are optional. A service with none can still be booked: it adds
 *  nothing to the visit's length or its estimate, and is never shown as zero. */
import { z } from 'zod'
import { halalas, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/** A booking's own bounds on a visit (`appointmentCreate.durationMins`). */
const serviceMinutes = z.number().int().min(5).max(24 * 60)

const serviceCatalogFields = z.object({
  label: nonEmpty.max(120),
  labelAr: z.string().trim().max(120).nullable().optional(),
  /** Before VAT, as a canned job's price and an estimate line's are. */
  priceHalalas: halalas.nullable().optional(),
  durationMins: serviceMinutes.nullable().optional(),
})

export const serviceCatalogCreate = serviceCatalogFields
export type ServiceCatalogCreate = z.infer<typeof serviceCatalogCreate>

export const serviceCatalogUpdate = serviceCatalogFields.partial()
export type ServiceCatalogUpdate = z.infer<typeof serviceCatalogUpdate>

export const serviceCatalogRow = appRow({
  icon: z.string(),
  label: z.string(),
  labelAr: z.string().nullable(),
  durationMins: z.number().int().nullable(),
  /** Null when no price is set, or for a role prices are hidden from. */
  priceHalalas: z.number().int().nullable(),
})
export type ServiceCatalogRow = z.infer<typeof serviceCatalogRow>

/** One service on a booking, as it stood when it was booked. Its price is not
 *  here: the booking's `estimateHalalas` is the one figure that is shown, and
 *  the one that is hidden from a role that may not read prices. */
export const appointmentServiceRow = z.object({
  serviceId: ulid,
  label: z.string(),
  labelAr: z.string().nullable(),
  durationMins: z.number().int().nullable(),
})
export type AppointmentServiceRow = z.infer<typeof appointmentServiceRow>
