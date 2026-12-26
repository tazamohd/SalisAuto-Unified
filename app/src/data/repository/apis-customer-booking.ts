/** A customer booking their own visit — the client half of
 *  `server/src/routes/customer-booking.ts`.
 *
 *  Imported by the booking screen directly and not re-exported by
 *  `../repository.ts`, which the entry chunk carries.
 *
 *  Without an API the pickers still work, over the fixture services and the
 *  fixture day's bookings, and `book` is null: nothing can be saved there. */
import type {
  CustomerBookingCreate,
  CustomerBookingMade,
  CustomerBookingOptions,
  CustomerBookingSlots,
} from '@contract'
import { API_URL, repository } from './active'
import { request } from './http'

export type { CustomerBookingCreate, CustomerBookingMade, CustomerBookingOptions, CustomerBookingSlots }

export interface CustomerBookingApi {
  options(): Promise<CustomerBookingOptions>
  slots(date: string, serviceIds: readonly string[]): Promise<CustomerBookingSlots>
  book: ((input: CustomerBookingCreate) => Promise<CustomerBookingMade>) | null
}

export function createCustomerBookingApi(baseUrl: string): CustomerBookingApi {
  const root = `${baseUrl.replace(/\/$/, '')}/customer-app`
  return {
    options: () => request(`${root}/booking`),
    slots: (date, serviceIds) =>
      request(`${root}/booking/slots?${new URLSearchParams({ date, serviceIds: serviceIds.join(',') })}`),
    book: (input) => request(`${root}/bookings`, { method: 'POST', body: JSON.stringify(input) }),
  }
}

function createFixtureBookingApi(): CustomerBookingApi {
  return {
    async options() {
      const { rows } = await repository.serviceCatalog.list()
      const today = new Date()
      return {
        branch: null,
        days: Array.from({ length: 7 }, (_, offset) => {
          const day = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + offset))
          return { date: day.toISOString().slice(0, 10), closed: false }
        }),
        hoursKnown: true,
        openBookings: { held: 0, max: 3 },
        services: rows.map(({ icon, label, labelAr, durationMins }) => ({
          id: label,
          icon,
          label,
          labelAr,
          durationMins,
          priceInclVatHalalas: null,
        })),
      }
    },
    async slots(date, serviceIds) {
      const { rules } = await import('@contract')
      const { rows } = await repository.appointments.list()
      const { rows: services } = await repository.serviceCatalog.list()
      const durationMins = rules.customerVisitMinutes(
        services.filter((service) => serviceIds.includes(service.label)).map((service) => service.durationMins),
      )
      return {
        date,
        durationMins,
        slots: rules.customerBookingSlots({
          window: rules.customerBookingWindow(date, null),
          durationMins,
          nowMinute: null,
          taken: rows.flatMap((row) => {
            const found = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(row.time)
            if (!found || row.bay !== 'Bay 1' || row.status === 'cancelled') return []
            const startMinute = ((Number(found[1]) % 12) + (found[3] === 'PM' ? 12 : 0)) * 60 + Number(found[2])
            return [{ startMinute, durationMins: row.mins }]
          }),
        }),
      }
    },
    book: null,
  }
}

export const customerBookingApi: CustomerBookingApi = API_URL
  ? createCustomerBookingApi(API_URL)
  : createFixtureBookingApi()
