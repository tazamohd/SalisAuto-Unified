import { bookingServiceLabel } from '@contract'
import type { AppointmentRow, ServiceCatalogRow } from '@/data/repository'

/** One service the booking form can pick (BookAppointment.dc.html, section 2). */
export interface BookableService {
  id: string
  icon: string
  label: string
  labelAr: string | null
  durationMins: number | null
  /** Before VAT; null when nobody has priced it, or this role may not see it. */
  priceHalalas: number | null
}

/** The workshop's list, with the services a booking already carries as they
 *  were booked — one since renamed keeps the name on the booking, and one
 *  taken off the list can still be kept. The server does the same. */
export function bookableServices(
  rows: readonly ServiceCatalogRow[],
  booked: AppointmentRow['services'] = [],
): BookableService[] {
  const kept = new Map((booked ?? []).map((service) => [service.serviceId, service]))
  const listed = rows.map((row): BookableService => {
    /* The server gives every row its id; a demo build's rows have none, and no
     * two services share a name. */
    const id = row._id ?? row.label
    const was = kept.get(id)
    kept.delete(id)
    return {
      id,
      icon: row.icon,
      label: was?.label ?? row.label,
      labelAr: was ? was.labelAr : row.labelAr,
      durationMins: was ? was.durationMins : row.durationMins,
      priceHalalas: row.priceHalalas,
    }
  })
  const gone = [...kept.values()].map((service) => ({
    id: service.serviceId,
    icon: 'Wrench',
    label: service.label,
    labelAr: service.labelAr,
    durationMins: service.durationMins,
    priceHalalas: null,
  }))
  return [...gone, ...listed]
}

/** What the services picked add up to. */
export interface ServiceTotals {
  /** The booking's one service line, as the server writes it. */
  label: string
  /** Null unless every service has a time: a partial sum is too short a visit. */
  durationMins: number | null
  /** The sum of the prices there are; null when there is none. Unpriced is
   *  not free, so the screen says "from". */
  estimateHalalas: number | null
}

export function serviceTotals(services: readonly BookableService[], ids: readonly string[]): ServiceTotals {
  const picked = ids.flatMap((id) => services.find((service) => service.id === id) ?? [])
  const priced = picked.filter((service) => service.priceHalalas !== null)
  return {
    label: bookingServiceLabel(picked.map((service) => service.label)),
    durationMins:
      picked.length > 0 && picked.every((service) => service.durationMins !== null)
        ? picked.reduce((sum, service) => sum + service.durationMins!, 0)
        : null,
    estimateHalalas: priced.length > 0 ? priced.reduce((sum, service) => sum + service.priceHalalas!, 0) : null,
  }
}
