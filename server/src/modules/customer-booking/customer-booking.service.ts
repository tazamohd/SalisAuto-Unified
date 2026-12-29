/** A customer booking their own visit (CustomerBooking, BOARD-063).
 *
 *  The customer says which of their cars, which services, when, and a note.
 *  Everything else on the booking is decided here:
 *
 *   - the name, plate and car come from their own records;
 *   - the visit is as long as its services take, `DEFAULT_SERVICE_MINUTES` for
 *     one with no time recorded;
 *   - the time must be one `slotsOn` offers: inside the opening hours, still to
 *     come, within `CUSTOMER_BOOKING_DAYS`, and free in the reception bay;
 *   - the row is written by the `appointments` writer, which numbers it, copies
 *     the services' prices and leaves it `awaiting` until the desk confirms.
 *
 *  A customer may hold `CUSTOMER_OPEN_BOOKINGS_MAX` visits still to come, so one
 *  person cannot fill the workshop's week.
 *
 *  Asking again for a visit the customer already has (same car, same moment)
 *  answers with that visit: their first answer was lost on the way, and an
 *  error would send them to book a second one.
 *
 *  A price shown to a customer includes VAT, at the rate their invoice is
 *  totalled at. The catalogue and the booking keep it before VAT. */
import {
  CUSTOMER_BOOKING_DAYS,
  CUSTOMER_OPEN_BOOKINGS_MAX,
  type CustomerBookingCreate,
  type CustomerBookingMade,
  type CustomerBookingOptions,
  type CustomerBookingSlots,
} from '@salis/contract'
import {
  computeInvoiceTotals,
  customerBookingSlots,
  customerBookingWindow,
  customerVisitMinutes,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { lockBayDates } from '../../db/bay-lock'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, notFound, ruleViolated } from '../../http/errors'
import { collectionByKey } from '../../registry'
import { WRITERS } from '../../writers/writers'
import { resolveBookingServices, withServices } from '../appointment-services/appointment-services.service'
import { createRow } from '../collections/collections.service'
import { bookingClockForCaller, type BookingClock } from '../org-settings/org-settings.service'
import * as repo from './customer-booking.repository'

/** Where a customer's booking waits until the desk plans the day. */
const RECEPTION_BAY = 'Bay 1'

const TIME_GONE = {
  en: 'That time is no longer available. Pick another one.',
  ar: 'لم يعد هذا الوقت متاحًا. اختر وقتًا آخر.',
}
const DAY_NOT_OFFERED = {
  en: 'That day cannot be booked. Pick one of the days shown.',
  ar: 'لا يمكن الحجز في هذا اليوم. اختر أحد الأيام المعروضة.',
}

const TOO_MANY = {
  en: `One customer can hold at most ${CUSTOMER_OPEN_BOOKINGS_MAX} bookings to come.`,
  ar: `الحد الأقصى لكل عميل هو ${CUSTOMER_OPEN_BOOKINGS_MAX} حجوزات قادمة.`,
}

function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

const offeredDays = (today: string) => Array.from({ length: CUSTOMER_BOOKING_DAYS }, (_, index) => addDays(today, index))

async function slotsOn(tx: Tx, clock: BookingClock, date: string, durationMins: number) {
  if (!offeredDays(clock.today).includes(date)) {
    throw new ApiError('bad_request', DAY_NOT_OFFERED.en, { field: 'scheduledDate', messages: DAY_NOT_OFFERED })
  }
  return customerBookingSlots({
    window: customerBookingWindow(date, clock.hours),
    durationMins,
    nowMinute: date === clock.today ? clock.minute : null,
    taken: await repo.takenTimes(tx, RECEPTION_BAY, date),
  })
}

export async function bookingOptions(
  tx: Tx,
  principal: Principal,
  customerId: string,
  vatRateBps: number,
): Promise<CustomerBookingOptions> {
  const clock = await bookingClockForCaller(tx, principal)
  const branch = principal.branchId ? await repo.findBranch(tx, principal.branchId) : undefined
  const services = await repo.listServices(tx, principal.orgId)
  return {
    branch: branch ?? null,
    days: offeredDays(clock.today).map((date) => ({ date, closed: customerBookingWindow(date, clock.hours) === null })),
    hoursKnown: clock.hours !== null,
    openBookings: { held: await repo.countOpenVisits(tx, customerId, clock), max: CUSTOMER_OPEN_BOOKINGS_MAX },
    services: services.map(({ priceHalalas, ...service }) => ({
      ...service,
      priceInclVatHalalas:
        priceHalalas === null
          ? null
          : computeInvoiceTotals([{ qty: 1, unitPriceHalalas: Number(priceHalalas) }], 0, vatRateBps).totalHalalas,
    })),
  }
}

/** The length of a visit for these services, each on the workshop's list. */
async function visitFor(tx: Tx, principal: Principal, serviceIds: readonly string[]): Promise<number> {
  const services =
    serviceIds.length > 0 ? await resolveBookingServices(tx, principal.orgId, { serviceIds }) : []
  return customerVisitMinutes((services ?? []).map((service) => service.durationMins))
}

export async function bookingSlots(
  tx: Tx,
  principal: Principal,
  date: string,
  serviceIds: readonly string[],
): Promise<CustomerBookingSlots> {
  const clock = await bookingClockForCaller(tx, principal)
  const durationMins = await visitFor(tx, principal, serviceIds)
  return { date, durationMins, slots: await slotsOn(tx, clock, date, durationMins) }
}

/** A booking as its customer is shown it. */
function madeFrom(
  row: Record<string, unknown>,
  services: readonly { label: string; labelAr: string | null }[],
): CustomerBookingMade {
  return {
    id: String(row.id),
    number: (row.number as string | null) ?? null,
    status: row.status as CustomerBookingMade['status'],
    scheduledDate: String(row.scheduledDate),
    timeLabel: String(row.timeLabel),
    vehicleLabel: String(row.vehicleLabel),
    plate: String(row.plate ?? ''),
    services: services.map(({ label, labelAr }) => ({ label, labelAr })),
  }
}

/** `created` is false when the visit was already theirs and nothing was
 *  written. */
export async function bookVisit(
  tx: Tx,
  principal: Principal,
  customerId: string,
  input: CustomerBookingCreate,
  meta: Partial<RequestMeta> = {},
): Promise<{ booking: CustomerBookingMade; created: boolean }> {
  const vehicle = await repo.findOwnVehicle(tx, customerId, input.vehicleId)
  if (!vehicle) throw notFound('Vehicle')
  const customerName = await repo.findCustomerName(tx, customerId)
  if (!customerName) throw notFound('Customer')

  /* The customer's lock first and the bay's second, always: staff bookings
   * take only the bay's, so no two requests can wait on each other. */
  await repo.lockCustomerBookings(tx, principal.orgId, customerId)
  /* Held to the end of the transaction, before any booking is read: of two
   * requests for the same time, the second reads the first one's booking. */
  await lockBayDates(tx, principal.orgId, RECEPTION_BAY, [input.scheduledDate])
  const held = await repo.findHeldVisit(tx, { customerId, ...input })
  if (held) {
    const [shown] = await withServices(tx, [held])
    const services = shown!.services as { label: string; labelAr: string | null }[]
    /* The desk may have booked it in its own words, with nothing off the list. */
    const named = services.length > 0 ? services : [{ label: held.serviceLabel, labelAr: null }]
    return { booking: madeFrom(held, named), created: false }
  }

  const clock = await bookingClockForCaller(tx, principal)
  if ((await repo.countOpenVisits(tx, customerId, clock)) >= CUSTOMER_OPEN_BOOKINGS_MAX) {
    throw ruleViolated(TOO_MANY.en, undefined, TOO_MANY)
  }
  const durationMins = await visitFor(tx, principal, input.serviceIds)
  const slot = (await slotsOn(tx, clock, input.scheduledDate, durationMins)).find(
    (entry) => entry.startMinute === input.startMinute && entry.state === 'open',
  )
  if (!slot) throw ruleViolated(TIME_GONE.en, 'startMinute', TIME_GONE)

  const def = collectionByKey('appointments')
  const writer = WRITERS.appointments
  if (!def || !writer) throw new Error('The appointments collection is not registered.')
  const { row, shown } = await createRow(tx, def, writer, principal, {
    scheduledDate: input.scheduledDate,
    timeLabel: slot.timeLabel,
    startMinute: slot.startMinute,
    durationMins,
    customerName,
    vehicleId: vehicle.id,
    vehicleLabel: vehicle.makeModel,
    vehicleBrand: vehicle.vehicleBrand,
    vehicleSeries: vehicle.vehicleSeries,
    vehicleModel: vehicle.vehicleModel,
    vehicleYear: vehicle.vehicleYear,
    vin: vehicle.vin,
    /* Their registered car's own plate, whatever it is: not a new one. */
    plate: vehicle.plate,
    plateOther: true,
    serviceIds: input.serviceIds,
    ...(input.notes ? { notes: input.notes } : {}),
    bay: RECEPTION_BAY,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'appointment',
    entityId: String(row.id),
    after: shown,
    ...meta,
  })
  return {
    booking: madeFrom(row, shown.services as { label: string; labelAr: string | null }[]),
    created: true,
  }
}
