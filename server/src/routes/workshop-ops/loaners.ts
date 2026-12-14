/** Loaner vehicles — issuing, returning and the fleet summary
 *  (BLK-013 wave 2 · pack AC).
 *
 *  `Loaner-Vehicles` showed an honest GapCard naming `loanerVehicles`. The
 *  courtesy fleet is now a generic collection; a loan is written here, because
 *  both ends of it read and lock the car.
 *
 *  **No double-booking**, held twice:
 *   1. the issue route locks the car's row (`SELECT … FOR UPDATE`), so two
 *      counters issuing the same car serialise, and the second sees the first
 *      one's open agreement and is refused with a 409;
 *   2. `loaner_agreements_one_out_idx` (0029) makes a second open agreement for
 *      one car impossible in the database, whatever the application does.
 *
 *  **The odometer only runs forward.** Out-mileage and out-fuel are the car's
 *  recorded figures — what the last return handed back — not typed at issue.
 *  A return must read at least the out-mileage (422, and a CHECK in 0029), and
 *  it becomes the car's recorded mileage and fuel.
 *
 *  Absent, and named: a reservation calendar (a loan starts when the car is
 *  handed over; nothing books one ahead), and any charge for a loan.
 *
 *  Gated on `vehicles`: `c` to issue, `e` to return, `v` to read.
 *
 *  The rules live in `modules/loaners/loaners.service.ts`, the queries in
 *  `modules/loaners/loaners.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { loanerIssueBody, loanerReturnBody } from '@salis/contract'
import { withTenant } from '../../db/tenant'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import * as loaners from '../../modules/loaners/loaners.service'
import { def, parseBody } from './shared'

export function registerLoanerRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/loaners/agreements', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    const body = parseBody(loanerIssueBody, request.body, 'Invalid loan.')
    const window = loaners.loanWindow(body)

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await loaners.issueLoan(tx, principal, body, window, metaOf(request))
      return presentRow(def('loanerAgreements'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.post('/loaners/agreements/:id/return', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    const body = parseBody(loanerReturnBody, request.body, 'Expected { inMileageKm, inFuelEighths }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await loaners.returnLoan(tx, principal, id, body, metaOf(request))
      return presentRow(def('loanerAgreements'), principal, after as Record<string, unknown>)
    })
  })

  app.get('/loaners/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    return withTenant(deps.db, principal, (tx) => loaners.summary(tx))
  })
}
