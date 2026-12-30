/** The services a booking carries, and its number (0204).
 *
 *  `appointments.service_label` is the one line everything else reads — the
 *  calendar, the reminders, the job card a booking opens. The rows here say
 *  which services on the workshop's list that line stands for. One rule keeps
 *  the two together, for a single booking (`writers.ts`) and for each date of
 *  a recurring one (`appointment-series`):
 *
 *   - the caller names services by id: each must be on the organization's own
 *     list, and the line is written from their names;
 *   - the caller sends only words: a service of that name is linked, and words
 *     no service answers to leave the booking with none. That is how the
 *     portal and the kiosk, which send a name, get a priced booking too;
 *   - neither changes: the services stay as they are.
 *
 *  A service already on the booking keeps the name, time and price it was
 *  booked at, even if it has since been repriced or taken off the list.
 *
 *  LOCK ORDER — the bay's advisory lock, then the booking counter. The number
 *  is therefore taken last, once the bay is known to be free. */
import { ulid } from 'ulid'
import { bookingServiceLabel } from '@salis/contract'
import type { Principal, Tx } from '../../db/tenant'
import { ApiError } from '../../http/errors'
import * as repo from './appointment-services.repository'

export interface ServiceChoice {
  serviceLabel?: string
  /** Absent: not mentioned. */
  serviceIds?: readonly string[]
}

export interface BookedService {
  serviceId: string
  label: string
  labelAr: string | null
  durationMins: number | null
  priceHalalas: number | null
}

const bookedFrom = (row: Awaited<ReturnType<typeof repo.findServices>>[number]): BookedService => ({
  serviceId: row.id,
  label: row.label,
  labelAr: row.labelAr,
  durationMins: row.durationMins,
  priceHalalas: row.priceHalalas === null ? null : Number(row.priceHalalas),
})

/** What the booking's services become, or undefined to leave them alone. */
export async function resolveBookingServices(
  tx: Tx,
  orgId: string,
  input: ServiceChoice,
  existing?: { id: string; serviceLabel: string },
): Promise<BookedService[] | undefined> {
  if (input.serviceIds === undefined) {
    const label = input.serviceLabel
    if (label === undefined || label === existing?.serviceLabel) return undefined
    const named = await repo.findServiceByLabel(tx, orgId, label)
    return named ? [bookedFrom(named)] : []
  }
  const kept = new Map<string, BookedService>()
  if (existing) {
    for (const line of await repo.linesOf(tx, [existing.id])) {
      kept.set(line.serviceId, { ...line, priceHalalas: line.priceHalalas === null ? null : Number(line.priceHalalas) })
    }
  }
  const fresh = input.serviceIds.filter((id) => !kept.has(id))
  if (fresh.length > 0) {
    for (const row of await repo.findServices(tx, orgId, fresh)) kept.set(row.id, bookedFrom(row))
  }
  return input.serviceIds.map((id) => {
    const service = kept.get(id)
    if (service) return service
    const en = 'That service is not on this workshop’s list any more. Pick another one.'
    throw new ApiError('bad_request', en, {
      field: 'serviceIds',
      messages: { en, ar: 'لم تعد هذه الخدمة في قائمة الورشة. اختر خدمة أخرى.' },
    })
  })
}

/** The booking's service line for these services; undefined when it is the
 *  caller's own words that stand. */
export function serviceLineFor(input: ServiceChoice, booked: BookedService[] | undefined): string | undefined {
  return input.serviceIds && booked ? bookingServiceLabel(booked.map((service) => service.label)) : undefined
}

/** Replaces a booking's services. */
export async function saveBookingServices(
  tx: Tx,
  principal: Principal,
  appointment: { id: string; orgId: string; branchId: string | null },
  booked: readonly BookedService[],
  isNew: boolean,
): Promise<void> {
  if (!isNew) await repo.deleteLines(tx, appointment.id)
  if (booked.length === 0) return
  await repo.insertLines(
    tx,
    booked.map((service, position) => ({
      id: ulid(),
      orgId: appointment.orgId,
      branchId: appointment.branchId,
      appointmentId: appointment.id,
      serviceId: service.serviceId,
      position,
      label: service.label,
      labelAr: service.labelAr,
      durationMins: service.durationMins,
      priceHalalas: service.priceHalalas,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
}

/** Bookings with their services and the sum of the prices they were booked at.
 *  Null when no service has a price: unpriced is not free. */
export async function withServices(tx: Tx, rows: Record<string, unknown>[]): Promise<Record<string, unknown>[]> {
  if (rows.length === 0) return rows
  const byBooking = new Map<string, repo.AppointmentServiceRecord[]>()
  for (const line of await repo.linesOf(tx, rows.map((row) => String(row.id)))) {
    byBooking.set(line.appointmentId, [...(byBooking.get(line.appointmentId) ?? []), line])
  }
  return rows.map((row) => {
    const lines = byBooking.get(String(row.id)) ?? []
    const priced = lines.filter((line) => line.priceHalalas !== null)
    return {
      ...row,
      services: lines.map(({ serviceId, label, labelAr, durationMins }) => ({ serviceId, label, labelAr, durationMins })),
      estimateHalalas: priced.length > 0 ? priced.reduce((sum, line) => sum + Number(line.priceHalalas), 0) : null,
    }
  })
}

/** `APT-26-00001`, the organization's next this year. */
export const nextAppointmentNumber = repo.nextNumber
