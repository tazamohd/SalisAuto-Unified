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
 *
 *  The rules live in `modules/appointment-series/appointment-series.service.ts`
 *  and the queries in its `appointment-series.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { appointmentSeriesCreate, endSeriesBody, occurrenceDateBody } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { parseBody, requireStaff } from './crm-loyalty-common'
import * as seriesService from '../modules/appointment-series/appointment-series.service'

export interface AppointmentSeriesDeps {
  db: Database
}

export function registerAppointmentSeriesRoutes(app: FastifyInstance, deps: AppointmentSeriesDeps): void {
  /* ------------------------------------------------------------ book a series */
  app.post('/appointment-series', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'c')
    requireStaff(principal)
    const body = parseBody(appointmentSeriesCreate, request.body, 'Invalid recurring booking.')

    /* The dates are worked out (and an impossible range refused) before any
     * transaction opens. */
    const plan = seriesService.planSeries(body)

    const result = await withTenant(deps.db, principal, (tx) =>
      seriesService.bookSeries(tx, principal, body, plan, metaOf(request)),
    )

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

    const { series, occurrences } = await withTenant(deps.db, principal, (tx) =>
      seriesService.seriesOccurrences(tx, id),
    )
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

  /* --------------------------------------------------------- skip one date */
  app.post('/appointment-series/:id/occurrences/skip', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parseBody(occurrenceDateBody, request.body, 'Expected { date, reason? }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) =>
      seriesService.skipOccurrence(tx, principal, id, body, metaOf(request)),
    )
  })

  /* -------------------------------------------------------- cancel one date */
  app.post('/appointment-series/:id/occurrences/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parseBody(occurrenceDateBody, request.body, 'Expected { date, reason? }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) =>
      seriesService.cancelOccurrence(tx, principal, id, body, metaOf(request)),
    )
  })

  /* ------------------------------------------------------------ end a series */
  app.post('/appointment-series/:id/end', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parseBody(endSeriesBody, request.body, 'Expected { endDate }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) => seriesService.endSeries(tx, principal, id, body, metaOf(request)))
  })
}
