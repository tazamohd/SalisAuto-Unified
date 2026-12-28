/** Service bays — the board and the bay assignment (BLK-013 wave 2 · pack AC).
 *
 *  `Service-Bay-Dashboard` was a zero-stat kit. Bays now exist
 *  (`service_bays`), and the question the board answers — which bay holds
 *  which car, and who is working on it — is read from the job cards
 *  themselves: `job_cards.bay_id` on a job in a stage that holds a car.
 *  Occupancy is therefore never recorded on the bay, so the board cannot say
 *  "free" while a car sits in it.
 *
 *  **What a scoped reader cannot know, and the board says so.** A technician
 *  reads job cards under the `own` scope: RLS shows them only the jobs they are
 *  assigned. A bay held by a colleague's job is invisible to them, so reporting
 *  it "free" would be a claim RLS makes impossible to check. For `own` and
 *  `assigned` principals a bay with no visible job is reported `unknown`, not
 *  `free`. (The database still refuses a second job into an occupied bay for
 *  everyone — `job_cards_live_bay_idx` is enforced beneath RLS.)
 *
 *  Gated on `jobcards` — the module the workshop floor lives under. Reading the
 *  board is `v`; moving a car into or out of a bay is `e`, and the desk's to
 *  do: a technician holds `e` for the work on their own cards and is refused.
 *
 *  The rules live in `modules/service-bays/service-bays.service.ts` and the
 *  queries in `service-bays.repository.ts`; this file is the HTTP half.
 */
import type { FastifyInstance } from 'fastify'
import { jobBayAssignBody } from '@salis/contract'
import { withTenant } from '../../db/tenant'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import { def, parseBody } from './shared'
import { assertMayMoveCar } from '../../modules/workshop/own-work'
import * as serviceBays from '../../modules/service-bays/service-bays.service'

export function registerServiceBayRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop/bays/board', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, (tx) => serviceBays.bayBoard(tx, principal))
  })

  /** `PUT /jobs/:id/bay` — `{ bayId }` moves the car into a bay, `{ bayId: null }`
   *  takes it out. */
  app.put('/jobs/:id/bay', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    assertMayMoveCar(principal)
    const body = parseBody(jobBayAssignBody, request.body, 'Expected { bayId }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await serviceBays.assignJobBay(tx, principal, id, body.bayId, metaOf(request))
      const jobs = def('jobs')
      const row = after as Record<string, unknown>
      /* The collection's own read, so the answer names the bay it is now in. */
      const [read] = jobs.augment ? await jobs.augment(tx, [row]) : [row]
      return { ...(presentRow(jobs, principal, read as Record<string, unknown>) as object), bayId: after.bayId }
    })
  })
}
