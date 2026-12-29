/** Recurring appointments (MM-10): booking a series, reading its dates, and
 *  skipping, cancelling or ending it.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `appointment-series.repository.ts`. The route has already checked the
 *  `appointments` grant and refused a `self`-scoped principal before any of
 *  this runs. Why the bookings are real `appointments` rows, and why the bay
 *  is never double-booked, is written at the top of
 *  `routes/appointment-series.ts`.
 */
import { ulid } from 'ulid'
import { minuteOfDay, recurrenceDates, type AppointmentSeriesCreate } from '@salis/contract'
import { checkBayFree } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { lockBayDates } from '../../db/bay-lock'
import { assertTechnicianBookable } from '../../db/technician-lock'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { visitPlateToSave } from '../../vehicle-registry'
import {
  nextAppointmentNumber,
  resolveBookingServices,
  saveBookingServices,
  serviceLineFor,
} from '../appointment-services/appointment-services.service'
import { resolveBayLink } from '../appointment-bays/appointment-bays.service'
import * as repo from './appointment-series.repository'
import type { SeriesRow } from './appointment-series.repository'

export type { SeriesRow } from './appointment-series.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** `POST /appointment-series/:id/occurrences/{skip,cancel}` body. */
export interface OccurrenceDateInput {
  date: string
  reason?: string
}

/** `POST /appointment-series/:id/end` body. */
export interface EndSeriesInput {
  endDate: string
}

/** The dates a series names, or the refusal that says why it cannot. */
function datesOf(series: Pick<SeriesRow, 'scheduledDate' | 'endDate' | 'frequency'>): string[] {
  try {
    return recurrenceDates({
      startDate: series.scheduledDate,
      endDate: series.endDate,
      frequency: series.frequency as 'weekly' | 'monthly',
    })
  } catch (cause) {
    throw ruleViolated(cause instanceof Error ? cause.message : 'A series cannot name these dates.', 'endDate')
  }
}

async function loadSeries(tx: Tx, id: string): Promise<SeriesRow> {
  const row = await repo.findSeries(tx, id)
  if (!row) throw notFound('Appointment series')
  return row
}

/** Records (or re-records) a date the series did not book. */
async function recordException(
  tx: Tx,
  input: {
    orgId: string
    branchId: string | null
    seriesId: string
    date: string
    status: 'skipped' | 'cancelled'
    appointmentId: string | null
    reason: string | null
    actorId: string
  },
): Promise<void> {
  const existing = await repo.findException(tx, input.orgId, input.seriesId, input.date)
  if (existing) {
    await repo.updateException(tx, existing.id, {
      status: input.status,
      appointmentId: input.appointmentId,
      reason: input.reason,
      updatedBy: input.actorId,
      updatedAt: new Date(),
    })
    return
  }
  await repo.insertException(tx, {
    id: ulid(),
    orgId: input.orgId,
    branchId: input.branchId,
    seriesId: input.seriesId,
    occurrenceDate: input.date,
    status: input.status,
    appointmentId: input.appointmentId,
    reason: input.reason,
    createdBy: input.actorId,
    updatedBy: input.actorId,
  })
}

/* ──────────────────────────────────────────────────────── book a series */

/** What a series will book, worked out before any transaction opens: its
 *  dates (or the refusal that says why it has none), its start minute and the
 *  id the series row will carry. */
export interface SeriesPlan {
  dates: string[]
  startMinute: number
  seriesId: string
}

export function planSeries(body: AppointmentSeriesCreate): SeriesPlan {
  const dates = datesOf({
    scheduledDate: body.scheduledDate,
    endDate: body.endDate,
    frequency: body.frequency,
  })
  const startMinute = body.startMinute ?? minuteOfDay(body.timeLabel)
  return { dates, startMinute, seriesId: ulid() }
}

export async function bookSeries(
  tx: Tx,
  principal: Principal,
  body: AppointmentSeriesCreate,
  plan: SeriesPlan,
  meta: AuditMeta = {},
): Promise<{ series: SeriesRow; booked: number; conflicts: { date: string; message: string }[] }> {
  const { dates, startMinute, seriesId } = plan
  await assertTechnicianBookable(tx, body.technicianId)
  /* The single booking's rule, asked once for the series. */
  const plate = await visitPlateToSave(tx, body.plate, body.plateOther, 'plate')
  const bayId = (await resolveBayLink(tx, principal.orgId, body)) ?? null
  /* One set of services for every date, priced once, as the plan is one. */
  const services = (await resolveBookingServices(tx, principal.orgId, body)) ?? []
  const serviceLabel = serviceLineFor(body, services) ?? body.serviceLabel

  /* The bay is checked per occurrence, against the bookings that exist for
   * that bay across the series' own range. The rule is the one the
   * single-booking writer runs (`rules/workshop.ts`), so a recurring
   * booking and a one-off are refused by the same arithmetic. Every
   * date is locked first (`lockBayDates`), so a one-off or another series
   * booking the same bay at the same time waits for this one. */
  await lockBayDates(tx, principal.orgId, body.bay, dates)
  const booked = await repo.bayBookingsBetween(tx, body.bay, dates[0]!, dates[dates.length - 1]!)

  const series = await repo.insertSeries(tx, {
    id: seriesId,
    orgId: principal.orgId,
    branchId: principal.branchId,
    frequency: body.frequency,
    scheduledDate: body.scheduledDate,
    timeLabel: body.timeLabel,
    startMinute,
    durationMins: body.durationMins,
    customerId: body.customerId ?? null,
    customerName: body.customerName,
    vehicleId: body.vehicleId ?? null,
    vehicleLabel: body.vehicleLabel,
    vehicleBrand: body.vehicleBrand ?? null,
    vehicleSeries: body.vehicleSeries ?? null,
    vehicleModel: body.vehicleModel ?? null,
    vehicleYear: body.vehicleYear ?? null,
    vin: body.vin ?? null,
    plate,
    serviceLabel,
    bay: body.bay,
    technicianId: body.technicianId ?? null,
    technicianName: body.technicianName ?? null,
    endDate: body.endDate,
    status: 'active',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!series) throw notFound('Appointment series')

  const created: string[] = []
  const conflicts: { date: string; message: string }[] = []

  for (const date of dates) {
    const failure = checkBayFree(
      { bay: body.bay, scheduledDate: date, startMinute, durationMins: body.durationMins },
      booked.filter((row) => row.status !== 'cancelled' && row.status !== 'no-show'),
    )
    if (failure) {
      conflicts.push({ date, message: failure.message })
      if (body.onConflict === 'fail') {
        /* The whole series is refused before anything is written — the
         * transaction rolls back, so the counter can change the bay and
         * try again without a half-booked plan to clean up. */
        throw ruleViolated(`${failure.message} (${date})`, 'bay')
      }
      await recordException(tx, {
        orgId: principal.orgId,
        branchId: principal.branchId,
        seriesId,
        date,
        status: 'skipped',
        appointmentId: null,
        reason: failure.message,
        actorId: principal.userId,
      })
      continue
    }
    const booking = await repo.insertAppointment(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      scheduledDate: date,
      timeLabel: body.timeLabel,
      startMinute,
      durationMins: body.durationMins,
      customerId: body.customerId ?? null,
      customerName: body.customerName,
      vehicleId: body.vehicleId ?? null,
      vehicleLabel: body.vehicleLabel,
      vehicleBrand: body.vehicleBrand ?? null,
      vehicleSeries: body.vehicleSeries ?? null,
      vehicleModel: body.vehicleModel ?? null,
      vehicleYear: body.vehicleYear ?? null,
      vin: body.vin ?? null,
      plate,
      serviceLabel,
      number: await nextAppointmentNumber(tx),
      notes: body.notes || null,
      bay: body.bay,
      bayId,
      technicianId: body.technicianId ?? null,
      technicianName: body.technicianName ?? null,
      status: body.status,
      seriesId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    if (!booking) throw notFound('Appointment')
    await saveBookingServices(
      tx,
      principal,
      { id: booking.id, orgId: principal.orgId, branchId: principal.branchId },
      services,
      true,
    )
    created.push(booking.id)
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'appointment',
      entityId: booking.id,
      after: { scheduledDate: date, bay: body.bay, seriesId },
      reason: 'recurring booking',
      ...meta,
    })
  }

  const withFirst = await repo.setFirstAppointment(tx, seriesId, created[0] ?? null, principal.userId)

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'appointment_series',
    entityId: seriesId,
    after: {
      frequency: body.frequency,
      scheduledDate: body.scheduledDate,
      endDate: body.endDate,
      bay: body.bay,
      bookings: created.length,
      conflicts: conflicts.length,
    },
    reason: 'recurring booking',
    ...meta,
  })

  return {
    series: withFirst ?? series,
    booked: created.length,
    conflicts,
  }
}

/* ───────────────────────────────────────────────────── read one series */

export interface Occurrence {
  date: string
  state: string
  appointmentId: string | null
  status: string | null
  timeLabel: string
  reason: string | null
}

/** A series and every date it names, each with what became of it: booked,
 *  cancelled, skipped, or not booked at all. */
export async function seriesOccurrences(
  tx: Tx,
  id: string,
): Promise<{ series: SeriesRow; occurrences: Occurrence[] }> {
  const series = await loadSeries(tx, id)
  const bookings = await repo.occurrencesOf(tx, id)
  const exceptions = await repo.exceptionsOf(tx, id)
  const byDate = new Map(bookings.map((row) => [row.scheduledDate, row]))
  const exceptionByDate = new Map(exceptions.map((row) => [row.occurrenceDate, row]))

  const dates = datesOf(series)
  const occurrences = dates.map((date) => {
    const booking = byDate.get(date) ?? null
    const exception = exceptionByDate.get(date) ?? null
    return {
      date,
      state: booking
        ? booking.status === 'cancelled'
          ? 'cancelled'
          : 'booked'
        : exception
          ? exception.status
          : 'not-booked',
      appointmentId: booking?.id ?? null,
      status: booking?.status ?? null,
      timeLabel: booking?.timeLabel ?? series.timeLabel,
      reason: exception?.reason ?? null,
    }
  })
  return { series, occurrences }
}

/* ─────────────────────────────────────────────────────── skip one date */

export async function skipOccurrence(
  tx: Tx,
  principal: Principal,
  id: string,
  body: OccurrenceDateInput,
  meta: AuditMeta = {},
): Promise<{ date: string; status: 'skipped'; cancelledAppointmentId: string | null }> {
  const series = await loadSeries(tx, id)
  const dates = datesOf(series)
  if (!dates.includes(body.date)) {
    throw ruleViolated(`${body.date} is not a date of this series.`, 'date')
  }
  const booking = await repo.lockBookingOn(tx, id, body.date)
  let cancelledAppointmentId: string | null = null
  if (booking && booking.status !== 'cancelled') {
    /* The date was booked and the customer is not coming: the booking is
     * called off, because a booking nobody will honour is worse than no
     * booking, and the series records the date as skipped so the gap on
     * the board has an explanation. */
    const cancelled = await repo.cancelAppointment(tx, booking.id, principal.userId)
    if (!cancelled) throw conflict('This booking changed since you loaded it.')
    cancelledAppointmentId = booking.id
    await writeAudit(tx, {
      actor: principal,
      action: 'update',
      entity: 'appointment',
      entityId: booking.id,
      before: { status: booking.status },
      after: { status: 'cancelled' },
      reason: body.reason ?? 'occurrence skipped',
      ...meta,
    })
  }
  await recordException(tx, {
    orgId: principal.orgId,
    branchId: principal.branchId,
    seriesId: id,
    date: body.date,
    status: 'skipped',
    appointmentId: cancelledAppointmentId,
    reason: body.reason ?? 'skipped',
    actorId: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'appointment_series',
    entityId: id,
    after: { skipped: body.date, cancelledAppointmentId },
    reason: body.reason ?? 'occurrence skipped',
    ...meta,
  })
  return { date: body.date, status: 'skipped', cancelledAppointmentId }
}

/* ───────────────────────────────────────────────────── cancel one date */

export async function cancelOccurrence(
  tx: Tx,
  principal: Principal,
  id: string,
  body: OccurrenceDateInput,
  meta: AuditMeta = {},
): Promise<{ date: string; status: 'cancelled'; cancelledAppointmentId: string }> {
  const series = await loadSeries(tx, id)
  const dates = datesOf(series)
  if (!dates.includes(body.date)) {
    throw ruleViolated(`${body.date} is not a date of this series.`, 'date')
  }
  const booking = await repo.lockBookingOn(tx, id, body.date)
  if (!booking) {
    throw conflict(`There is no booking on ${body.date} to cancel.`)
  }
  if (booking.status === 'cancelled') {
    throw conflict(`The booking on ${body.date} is already cancelled.`)
  }
  const cancelled = await repo.cancelAppointment(tx, booking.id, principal.userId)
  if (!cancelled) throw conflict('This booking changed since you loaded it.')
  await recordException(tx, {
    orgId: principal.orgId,
    branchId: principal.branchId,
    seriesId: id,
    date: body.date,
    status: 'cancelled',
    appointmentId: booking.id,
    reason: body.reason ?? 'cancelled',
    actorId: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'appointment',
    entityId: booking.id,
    before: { status: booking.status },
    after: { status: 'cancelled' },
    reason: body.reason ?? 'occurrence cancelled',
    ...meta,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'appointment_series',
    entityId: id,
    after: { cancelled: body.date },
    reason: body.reason ?? 'occurrence cancelled',
    ...meta,
  })
  return { date: body.date, status: 'cancelled', cancelledAppointmentId: booking.id }
}

/* ──────────────────────────────────────────────────────── end a series */

export async function endSeries(
  tx: Tx,
  principal: Principal,
  id: string,
  body: EndSeriesInput,
  meta: AuditMeta = {},
): Promise<{ id: string; endDate: string; status: 'ended'; cancelled: string[] }> {
  const series = await loadSeries(tx, id)
  if (body.endDate < series.scheduledDate) {
    throw ruleViolated('A series cannot end before its first date.', 'endDate')
  }
  if (body.endDate > series.endDate) {
    throw ruleViolated(
      'Ending a series cannot move its last date later; the bookings after that date already exist.',
      'endDate',
    )
  }
  const ended = await repo.markSeriesEnded(tx, id, body.endDate, principal.userId)
  if (!ended) throw conflict('This series changed since you loaded it.')

  /* The bookings after the new last date are called off: a customer who
   * turns up for a date the series promised deserves a booking, not a
   * series. */
  const later = await repo.bookingsAfter(tx, id, body.endDate)
  const cancelled: string[] = []
  for (const row of later) {
    if (row.status === 'cancelled' || row.status === 'completed' || row.status === 'no-show') continue
    await repo.markAppointmentCancelled(tx, row.id, principal.userId)
    cancelled.push(row.id)
    await recordException(tx, {
      orgId: principal.orgId,
      branchId: principal.branchId,
      seriesId: id,
      date: row.scheduledDate,
      status: 'cancelled',
      appointmentId: row.id,
      reason: 'series ended',
      actorId: principal.userId,
    })
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'appointment_series',
    entityId: id,
    before: { endDate: series.endDate, status: series.status },
    after: { endDate: body.endDate, status: 'ended', cancelled: cancelled.length },
    reason: 'series ended',
    ...meta,
  })
  return { id, endDate: body.endDate, status: 'ended', cancelled }
}
