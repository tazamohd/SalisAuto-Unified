/** The technician's own profile (BLK-013, pack T).
 *
 *    GET   /technician-profile/me   portaltech:v
 *    PATCH /technician-profile/me   portaltech:v + self-ownership
 *
 *  The same self-service shape as `PATCH /auth/me`: there is no id in the path,
 *  because the row is always the caller's own — the technician resolved from
 *  `technicians.user_id = principal.userId` under RLS — and `r_own`'s WITH
 *  CHECK on `technician_profiles` refuses anything else at the database. A
 *  technician can therefore neither read nor write a colleague's contact
 *  numbers through this route, whatever they send.
 *
 *  What is writable is the whitelist in `technicianProfileSelfUpdate` and
 *  nothing more: a phone and an emergency contact. It is `.strict()`, so a
 *  body naming `name`, `specialty`, `rating`, `branchId` or `userId` is a 400,
 *  not a silently dropped key. Name edits stay on `PATCH /auth/me` (users.name);
 *  specialty and rating belong to whoever manages the roster.
 *
 *  Deliberately not here: a manager/HR read of technicians' emergency
 *  contacts. There is no registry collection over `technician_profiles`, so no
 *  role other than the technician themselves reaches these fields yet; whether
 *  HR should is a product decision, and the answer is one collection away.
 *
 *  The session user's name and email are not repeated here: the screens
 *  already hold them from the session (`/auth/me`), and a second copy is a
 *  second owner of the same fact.
 *
 *  The rules live in `modules/technician-profile/technician-profile.service.ts`,
 *  the queries in its repository.
 */
import type { FastifyInstance } from 'fastify'
import { technicianProfileSelfUpdate } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as technicianProfile from '../modules/technician-profile/technician-profile.service'
import { presentProfile } from '../modules/technician-profile/technician-profile.service'

const MODULE = 'portaltech'

export function registerTechnicianProfileRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/technician-profile/me', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const technician = await technicianProfile.ownTechnician(tx, principal)
      if (!technician) return { linked: false, technician: null, profile: null }
      return {
        linked: true,
        technician: {
          id: technician.id,
          name: technician.name,
          specialty: technician.specialty ?? null,
          rating: technician.rating == null ? null : Number(technician.rating),
          activeJobs: await technicianProfile.ownOpenJobs(tx, technician.id),
        },
        profile: presentProfile(await technicianProfile.ownProfile(tx, technician.id)),
      }
    })
  })

  app.patch('/technician-profile/me', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const parsed = technicianProfileSelfUpdate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid profile update.', issue?.path.join('.') || undefined)
    }
    const input = parsed.data

    return withTenant(deps.db, principal, async (tx) =>
      presentProfile(await technicianProfile.updateOwnProfile(tx, principal, input, metaOf(request))),
    )
  })
}
