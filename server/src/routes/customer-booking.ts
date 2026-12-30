/** A customer booking their own visit (BOARD-063): HTTP.
 *
 *    GET  /customer-app/booking          the services, days and branch to choose from
 *    GET  /customer-app/booking/slots    the times on one day, for the services picked
 *    POST /customer-app/bookings         ask for the visit; 201, or 200 with the one they already have
 *
 *  Who may call: `portalcustomer:v`, the letter `appointments` asks for (`v` to
 *  look, `c` to book) and the `self` scope, with a linked customer record. Staff
 *  are refused with 403: they book on `/appointments`, for whoever is in front
 *  of them. A car that is not the caller's own is a 404.
 *
 *  What a booking may contain, and why the answers name no bay and no other
 *  booking, is in `modules/customer-booking/customer-booking.service.ts`. */
import type { FastifyInstance } from 'fastify'
import {
  customerBookingCreate,
  customerBookingSlotsQuery,
  type CustomerBookingMade,
  type CustomerBookingOptions,
  type CustomerBookingSlots,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import type { Env } from '../env'
import { badRequest, forbidden, issueField } from '../http/errors'
import { NOT_LINKED_TO_CUSTOMER } from '../http/refusals'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as customerBooking from '../modules/customer-booking/customer-booking.service'

export interface CustomerBookingDeps {
  db: Database
  env: Pick<Env, 'VAT_RATE_BPS'>
}

/** The caller's own customer id, once they may book here. */
function requireBooker(principal: Principal, action: 'v' | 'c'): string {
  requirePermission(principal, 'portalcustomer', 'v')
  requirePermission(principal, 'appointments', action)
  if (principal.scope !== 'self') {
    throw forbidden({
      en: 'This is where a customer books their own visit. Staff book from the appointments screen.',
      ar: 'هنا يحجز العميل زيارته بنفسه. يحجز الموظفون من شاشة المواعيد.',
    })
  }
  if (!principal.customerId) throw forbidden(NOT_LINKED_TO_CUSTOMER)
  return principal.customerId
}

export function registerCustomerBookingRoutes(app: FastifyInstance, deps: CustomerBookingDeps): void {
  app.get('/customer-app/booking', async (request): Promise<CustomerBookingOptions> => {
    const principal = principalOf(request)
    const customerId = requireBooker(principal, 'v')
    return withTenant(deps.db, principal, (tx) =>
      customerBooking.bookingOptions(tx, principal, customerId, deps.env.VAT_RATE_BPS),
    )
  })

  app.get('/customer-app/booking/slots', async (request): Promise<CustomerBookingSlots> => {
    const principal = principalOf(request)
    requireBooker(principal, 'v')
    const query = customerBookingSlotsQuery.safeParse(request.query)
    if (!query.success) {
      const issue = query.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid query.', issueField(issue))
    }
    return withTenant(deps.db, principal, (tx) =>
      customerBooking.bookingSlots(tx, principal, query.data.date, query.data.serviceIds),
    )
  })

  app.post('/customer-app/bookings', async (request, reply): Promise<CustomerBookingMade> => {
    const principal = principalOf(request)
    const customerId = requireBooker(principal, 'c')
    const body = customerBookingCreate.safeParse(request.body ?? {})
    if (!body.success) {
      const issue = body.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid booking.', issueField(issue))
    }
    /* `appointment.created` reaches the automation outbox through the `onSend`
     * hook (`ai/triggers.ts`), as every portal write's event does. */
    const { booking, created } = await withTenant(deps.db, principal, (tx) =>
      customerBooking.bookVisit(tx, principal, customerId, body.data, metaOf(request)),
    )
    /* 200 when they already had it: only the 201 is an `appointment.created`. */
    reply.code(created ? 201 : 200)
    return booking
  })
}
