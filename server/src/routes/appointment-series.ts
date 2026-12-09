/** Recurring appointments — the booking that repeats (MM-10).
 *
 *  A garage books the same car on the same day of the month, or the same slot
 *  every week, for months. This is that booking, written as two things:
 *
 *  - `appointment_series` — the plan: how often, until when, and the booking
 *    it repeats;
 *  - `appointments` rows carrying `series_id` — the bookings the plan made.
 *
 *  **Why the bookings are real rows and not a rule the calendar evaluates.**
 *  A recurring booking is then a booking: the bay rule applies to it, it sits
 *  on the board, it opens a job card the same way, it can be confirmed,
 *  completed or called off, and the reminder route can remind it. A second
 *  kind of appointment — one that only exists as a formula — would need its
 *  own double-booking rule, its own board row, its own job-card hand-off, and
 *  every one of them would be a place the rule could be forgotten.
 *
 *  **The bay is still not double-booked.** The series route runs the same
 *  `checkBayFree` rule the single-booking writer runs, per occurrence, and a
 *  date whose slot is taken is never booked. It is reported as a conflict
 *  instead: `onConflict: 'skip'` (the default) books the dates it can and
 *  names the ones it could not, `onConflict: 'fail'` refuses the whole series
 *  before anything is written, so a counter who would rather pick another bay
 *  is told to. Neither books over an existing booking.
 *
 *  **One date of a series, on its own.** A customer who cannot make one
 *  visit is not losing the whole plan:
 *
 *  - `POST /appointment-series/:id/occurrences/skip` — the date is not booked.
 *    A booking that was already made for it is called off, because a booking
 *    nobody will honour is worse than no booking, and the date is recorded as
 *    a skip so the series' history explains the gap.
 *  - `POST /appointment-series/:id/occurrences/cancel` — the date was booked
 *    and is now called off. The booking stands cancelled on the board with
 *    its history intact; the series carries on.
 *  - `POST /appointment-series/:id/end` — the series stops after a date, and
 *    the bookings after it are called off, because a customer who turns up
 *    for a date the series promised deserves a booking, not a series.
 *
 *  RBAC: `appointments` — the module the booking flow is already gated on.
 *  View `v` to read a series and its dates, create `c` to book one, edit `e`
 *  to skip, cancel or end one. The `customer` role holds `appointments: vc`
 *  for the portal's own booking, which is not a door into the workshop's
 *  plans, so every route here refuses a `self`-scoped principal.
 */
import { and, eq, gt, gte, isNull, lte } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  appointmentSeriesCreate,
  endSeriesBody,
  minuteOfDay,
  occurrenceDateBody,
  recurrenceDates,
} from '@salis/contract'
import { checkBayFree } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { lockBayDates } from '../db/bay-lock'
import type { Database } from '../db/client'
import { appointmentSeries, appointmentSeriesExceptions, appointments } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
/* Audit M2/B6: a series starting on a date already gone needs a supervisor. */
import { assertDateNotPast } from '../past-date'
import { requirePermission } from '../security/permissions'
import { parseBody, requireStaff } from './crm-loyalty-common'

export interface AppointmentSeriesDeps {
  db: Database
}

type SeriesRow = typeof appointmentSeries.$inferSelect
type ExceptionRow = typeof appointmentSeriesExceptions.$inferSelect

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
  const [row] = await tx
    .select()
    .from(appointmentSeries)
    .where(and(eq(appointmentSeries.id, id), isNull(appointmentSeries.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Appointment series')
  return row
}

/** The bookings a series made, oldest first. */
async function occurrencesOf(tx: Tx, seriesId: string) {
  return tx
    .select({
      id: appointments.id,
      scheduledDate: appointments.scheduledDate,
      status: appointments.status,
      timeLabel: appointments.timeLabel,
      startMinute: appointments.startMinute,
      durationMins: appointments.durationMins,
      bay: appointments.bay,
      technicianName: appointments.technicianName,
      customerName: appointments.customerName,
    })
    .from(appointments)
    .where(and(eq(appointments.seriesId, seriesId), isNull(appointments.deletedAt)))
    .orderBy(appointments.scheduledDate)
}

/** The dates a series did not book, and why. */
async function exceptionsOf(tx: Tx, seriesId: string): Promise<ExceptionRow[]> {
  return tx
    .select()
    .from(appointmentSeriesExceptions)
    .where(
      and(
        eq(appointmentSeriesExceptions.seriesId, seriesId),
        isNull(appointmentSeriesExceptions.deletedAt),
      ),
    )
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
  const [existing] = await tx
    .select({ id: appointmentSeriesExceptions.id })
    .from(appointmentSeriesExceptions)
    .where(
      and(
        eq(appointmentSeriesExceptions.orgId, input.orgId),
        eq(appointmentSeriesExceptions.seriesId, input.seriesId),
        eq(appointmentSeriesExceptions.occurrenceDate, input.date),
      ),
    )
    .limit(1)
  if (existing) {
    await tx
      .update(appointmentSeriesExceptions)
      .set({
        status: input.status,
        appointmentId: input.appointmentId,
        reason: input.reason,
        updatedBy: input.actorId,
        updatedAt: new Date(),
      })
      .where(eq(appointmentSeriesExceptions.id, existing.id))
    return
  }
  await tx.insert(appointmentSeriesExceptions).values({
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

/** A booking's own row, or null for a date the series never booked. The row is
 *  locked, so two counters calling off the same date at once are serialised
 *  and the second sees the first one's cancellation. */
async function bookingOn(tx: Tx, seriesId: string, date: string) {
  const [row] = await tx
    .select({
      id: appointments.id,
      status: appointments.status,
      scheduledDate: appointments.scheduledDate,
    })
    .from(appointments)
    .where(
      and(
        eq(appointments.seriesId, seriesId),
        eq(appointments.scheduledDate, date),
        isNull(appointments.deletedAt),
      ),
    )
    .limit(1)
    .for('update')
  return row ?? null
}

export function registerAppointmentSeriesRoutes(app: FastifyInstance, deps: AppointmentSeriesDeps): void {
  /* ------------------------------------------------------------ book a series */
  app.post('/appointment-series', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'c')
    requireStaff(principal)
    const body = parseBody(appointmentSeriesCreate, request.body, 'Invalid recurring booking.')

    const dates = datesOf({
      scheduledDate: body.scheduledDate,
      endDate: body.endDate,
      frequency: body.frequency,
    })
    const startMinute = body.startMinute ?? minuteOfDay(body.timeLabel)
    const seriesId = ulid()

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* Audit M2/B6: a series whose first date is already gone books past
       * appointments — the same refusal (and supervisor override) the
       * single-booking writer applies. Later dates are all after the first. */
      await assertDateNotPast(tx, principal, {
        date: body.scheduledDate,
        field: 'scheduledDate',
        label: { en: 'appointment date', ar: 'تاريخ الموعد' },
        override: body.pastDateOverride,
      })
      /* The bay is checked per occurrence, against the bookings that exist for
       * that bay across the series' own range. The rule is the one the
       * single-booking writer runs (`rules/workshop.ts`), so a recurring
       * booking and a one-off are refused by the same arithmetic. Every
       * date is locked first (`lockBayDates`), so a one-off or another series
       * booking the same bay at the same time waits for this one. */
      await lockBayDates(tx, principal.orgId, body.bay, dates)
      const booked = await tx
        .select({
          bay: appointments.bay,
          scheduledDate: appointments.scheduledDate,
          startMinute: appointments.startMinute,
          durationMins: appointments.durationMins,
          status: appointments.status,
        })
        .from(appointments)
        .where(
          and(
            eq(appointments.bay, body.bay),
            gte(appointments.scheduledDate, dates[0]!),
            lte(appointments.scheduledDate, dates[dates.length - 1]!),
            isNull(appointments.deletedAt),
          ),
        )

      const [series] = await tx
        .insert(appointmentSeries)
        .values({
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
          plate: body.plate,
          serviceLabel: body.serviceLabel,
          bay: body.bay,
          technicianId: body.technicianId ?? null,
          technicianName: body.technicianName ?? null,
          endDate: body.endDate,
          status: 'active',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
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
        const [booking] = await tx
          .insert(appointments)
          .values({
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
            plate: body.plate,
            serviceLabel: body.serviceLabel,
            bay: body.bay,
            technicianId: body.technicianId ?? null,
            technicianName: body.technicianName ?? null,
            status: body.status,
            customerNote: body.customerNote ?? null,
            seriesId,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning({ id: appointments.id })
        if (!booking) throw notFound('Appointment')
        created.push(booking.id)
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'appointment',
          entityId: booking.id,
          after: { scheduledDate: date, bay: body.bay, seriesId },
          reason: 'recurring booking',
          ...metaOf(request),
        })
      }

      const [withFirst] = await tx
        .update(appointmentSeries)
        .set({ firstAppointmentId: created[0] ?? null, updatedBy: principal.userId })
        .where(eq(appointmentSeries.id, seriesId))
        .returning()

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
        ...metaOf(request),
      })

      return {
        series: withFirst ?? series,
        booked: created.length,
        conflicts,
      }
    })

    reply.code(201)
    return {
      id: result.series.id,
      frequency: result.series.frequency,
      scheduledDate: result.series.scheduledDate,
      endDate: result.series.endDate,
      status: result.series.status,
      bay: result.series.bay,
      time: result.series.timeLabel,
      cust: result.series.customerName,
      plate: result.series.plate,
      svc: result.series.serviceLabel,
      firstAppointmentId: result.series.firstAppointmentId ?? null,
      booked: result.booked,
      conflicts: result.conflicts,
    }
  })

  /* ------------------------------------------------------- read one series */
  app.get('/appointment-series/:id/occurrences', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const series = await loadSeries(tx, id)
      const bookings = await occurrencesOf(tx, id)
      const exceptions = await exceptionsOf(tx, id)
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

      return {
        id: series.id,
        frequency: series.frequency,
        scheduledDate: series.scheduledDate,
        endDate: series.endDate,
        status: series.status,
        bay: series.bay,
        time: series.timeLabel,
        cust: series.customerName,
        plate: series.plate,
        svc: series.serviceLabel,
        tech: series.technicianName ?? '',
        occurrences,
      }
    })
  })

  /* --------------------------------------------------------- skip one date */
  app.post('/appointment-series/:id/occurrences/skip', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parseBody(occurrenceDateBody, request.body, 'Expected { date, reason? }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const series = await loadSeries(tx, id)
      const dates = datesOf(series)
      if (!dates.includes(body.date)) {
        throw ruleViolated(`${body.date} is not a date of this series.`, 'date')
      }
      const booking = await bookingOn(tx, id, body.date)
      let cancelledAppointmentId: string | null = null
      if (booking && booking.status !== 'cancelled') {
        /* The date was booked and the customer is not coming: the booking is
         * called off, because a booking nobody will honour is worse than no
         * booking, and the series records the date as skipped so the gap on
         * the board has an explanation. */
        const [cancelled] = await tx
          .update(appointments)
          .set({ status: 'cancelled', updatedBy: principal.userId, updatedAt: new Date() })
          .where(eq(appointments.id, booking.id))
          .returning({ id: appointments.id })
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
          ...metaOf(request),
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
        ...metaOf(request),
      })
      return { date: body.date, status: 'skipped', cancelledAppointmentId }
    })
  })

  /* -------------------------------------------------------- cancel one date */
  app.post('/appointment-series/:id/occurrences/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parseBody(occurrenceDateBody, request.body, 'Expected { date, reason? }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const series = await loadSeries(tx, id)
      const dates = datesOf(series)
      if (!dates.includes(body.date)) {
        throw ruleViolated(`${body.date} is not a date of this series.`, 'date')
      }
      const booking = await bookingOn(tx, id, body.date)
      if (!booking) {
        throw conflict(`There is no booking on ${body.date} to cancel.`)
      }
      if (booking.status === 'cancelled') {
        throw conflict(`The booking on ${body.date} is already cancelled.`)
      }
      const [cancelled] = await tx
        .update(appointments)
        .set({ status: 'cancelled', updatedBy: principal.userId, updatedAt: new Date() })
        .where(eq(appointments.id, booking.id))
        .returning({ id: appointments.id })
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
        ...metaOf(request),
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'appointment_series',
        entityId: id,
        after: { cancelled: body.date },
        reason: body.reason ?? 'occurrence cancelled',
        ...metaOf(request),
      })
      return { date: body.date, status: 'cancelled', cancelledAppointmentId: booking.id }
    })
  })

  /* ------------------------------------------------------------ end a series */
  app.post('/appointment-series/:id/end', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parseBody(endSeriesBody, request.body, 'Expected { endDate }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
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
      const [ended] = await tx
        .update(appointmentSeries)
        .set({
          endDate: body.endDate,
          status: 'ended',
          updatedBy: principal.userId,
          updatedAt: new Date(),
        })
        .where(eq(appointmentSeries.id, id))
        .returning()
      if (!ended) throw conflict('This series changed since you loaded it.')

      /* The bookings after the new last date are called off: a customer who
       * turns up for a date the series promised deserves a booking, not a
       * series. */
      const later = await tx
        .select({ id: appointments.id, scheduledDate: appointments.scheduledDate, status: appointments.status })
        .from(appointments)
        .where(
          and(
            eq(appointments.seriesId, id),
            gt(appointments.scheduledDate, body.endDate),
            isNull(appointments.deletedAt),
          ),
        )
      const cancelled: string[] = []
      for (const row of later) {
        if (row.status === 'cancelled' || row.status === 'completed' || row.status === 'no-show') continue
        await tx
          .update(appointments)
          .set({ status: 'cancelled', updatedBy: principal.userId, updatedAt: new Date() })
          .where(eq(appointments.id, row.id))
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
        ...metaOf(request),
      })
      return { id, endDate: body.endDate, status: 'ended', cancelled }
    })
  })
}
