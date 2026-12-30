/** Driver master record (MM-01, checklist N03).
 *
 *  A driver is a person who drives one of the workshop's vehicles, so the
 *  record answers the two questions the workshop is asked about: who they are,
 *  and whether the licence that lets them drive is still inside its term.
 *
 *  **This is not an account.** A driver never signs in, so the record carries
 *  no password, no email, no reset token and no sign-in state — a member of
 *  staff who also drives is a row in `users` (a different record, with its own
 *  credentials) *and* a row here. Nothing in this file may grow a credential
 *  field: the one thing a master record must never become is a second way into
 *  the system.
 *
 *  The licence number is free text of a fixed width. The formats differ by
 *  authority and by country, and the workshop's copy is the one it was given —
 *  the record states what is on the card, it does not claim the card is
 *  genuine. Verification against an authority is a separate concern
 *  (`docs/gov-access/REGISTER.md`, G-01/G-03) and is not performed here.
 */
import { z } from 'zod'
import { isoDate, nonEmpty, phone, ulid } from '../primitives'
import { appRow } from './common'

export const driverStatus = z.enum(['active', 'on_leave', 'suspended', 'inactive'])
export type DriverStatus = z.infer<typeof driverStatus>

/** The driver lifecycle (enforced by `checkTransition('driver', …)`).
 *
 *  A directory status, like the vehicle's: a driver is on the road, away from
 *  it, stood down, or no longer driving here, and any may become any other.
 *  The table is declared so a status it does not recognise fails closed. */
export const DRIVER_STATUS_TRANSITIONS: Readonly<Record<DriverStatus, readonly DriverStatus[]>> = {
  active: ['on_leave', 'suspended', 'inactive'],
  on_leave: ['active', 'suspended', 'inactive'],
  suspended: ['active', 'on_leave', 'inactive'],
  inactive: ['active', 'on_leave', 'suspended'],
}

export const driverCreate = z.object({
  /** The driver's name as the workshop writes it on the roster. */
  name: nonEmpty.max(200),
  /** The driving licence number, as printed. Never a credential — see the file
   *  header: this identifies a licence, it does not open anything. */
  licenceNumber: nonEmpty.max(40),
  /** The last day the licence is inside its term. Required, because a driver
   *  whose expiry nobody knows is a driver nobody can warn (MM-02 reads this
   *  date; it cannot warn about a date that was never recorded). */
  licenceExpiresOn: isoDate,
  /** The residence permit number, when the driver holds one. Optional, and
   *  independent of the licence: the two expire on different days, and MM-02
   *  tracks them as separate kinds. */
  iqamaNumber: nonEmpty.max(40).nullable().optional(),
  iqamaExpiresOn: isoDate.nullable().optional(),
  /** The vehicle this driver is assigned to. Optional: a driver can be on the
   *  roster before a car is assigned, and a car can be re-assigned. The row's
   *  copy of the vehicle's label and plate is filled by the server from the
   *  vehicle this id points at, never typed. */
  vehicleId: ulid.nullable().optional(),
  phone: phone.nullable().optional(),
  status: driverStatus.default('active'),
  notes: z.string().trim().max(500).nullable().optional(),
})

export const driverUpdate = driverCreate.partial()

export type DriverCreate = z.infer<typeof driverCreate>
export type DriverUpdate = z.infer<typeof driverUpdate>

/** The licence and iqama fields are null for a reader who may not change
 *  vehicles (`vehicles:e`): they are given only to the staff who keep them. */
export const driverRow = appRow({
  name: z.string(),
  licenceNumber: z.string().nullable(),
  /** `YYYY-MM-DD` — the raw date, so a screen can compare it with today
   *  without parsing a display string. */
  licenceExpiresOn: z.string().nullable(),
  /** Where the licence stands against today: `valid` inside its term and
   *  outside the warning window, `expiring` inside it, `expired` once the date
   *  has passed. Derived on read by `driverDerived`
   *  (`server/src/compliance-derive.ts`) and never stored.
   *
   *  It is arithmetic on the date the workshop typed in. It is not a statement
   *  that the licence is genuine — that is a separate check with its own
   *  boundary (`docs/gov-access/REGISTER.md`, G-03). */
  licenceState: z.enum(['valid', 'expiring', 'expired']).nullable(),
  /** The days left, negative once the expiry date has passed. */
  licenceDaysRemaining: z.number().int().nullable(),
  iqamaNumber: z.string().nullable(),
  iqamaExpiresOn: z.string().nullable(),
  /** The same derivation for the residence permit. Null when the driver holds
   *  no permit on record — a state for a document nobody recorded would be a
   *  statement about nothing. */
  iqamaState: z.enum(['valid', 'expiring', 'expired']).nullable(),
  iqamaDaysRemaining: z.number().int().nullable(),
  vehicleId: ulid.nullable(),
  /** The assigned vehicle, as the server resolved it: `"Toyota Camry · RUH 4821"`. */
  vehicleLabel: z.string().nullable(),
  vehiclePlate: z.string().nullable(),
  phone: z.string().nullable(),
  status: driverStatus,
  notes: z.string().nullable(),
})

export type DriverRow = z.infer<typeof driverRow>
