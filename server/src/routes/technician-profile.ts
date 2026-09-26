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
 */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { technicianProfileSelfUpdate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { technicianProfiles, technicians } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'portaltech'

async function ownTechnician(tx: Tx, principal: Principal) {
  const [row] = await tx
    .select()
    .from(technicians)
    .where(and(eq(technicians.userId, principal.userId), isNull(technicians.deletedAt)))
    .limit(1)
  return row ?? null
}

async function ownProfile(tx: Tx, technicianId: string) {
  const [row] = await tx
    .select()
    .from(technicianProfiles)
    .where(and(eq(technicianProfiles.technicianId, technicianId), isNull(technicianProfiles.deletedAt)))
    .limit(1)
  return row ?? null
}

function presentProfile(row: typeof technicianProfiles.$inferSelect | null) {
  if (!row) return null
  return {
    phone: row.phone ?? null,
    emergencyContactName: row.emergencyContactName ?? null,
    emergencyContactPhone: row.emergencyContactPhone ?? null,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function registerTechnicianProfileRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/technician-profile/me', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const technician = await ownTechnician(tx, principal)
      if (!technician) return { linked: false, technician: null, profile: null }
      return {
        linked: true,
        technician: {
          id: technician.id,
          name: technician.name,
          specialty: technician.specialty ?? null,
          rating: technician.rating == null ? null : Number(technician.rating),
          activeJobs: Number(technician.activeJobs ?? 0),
        },
        profile: presentProfile(await ownProfile(tx, technician.id)),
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

    return withTenant(deps.db, principal, async (tx) => {
      const technician = await ownTechnician(tx, principal)
      if (!technician) throw ruleViolated('This account is not linked to a technician record.', 'technician')
      const before = await ownProfile(tx, technician.id)
      /* Only the keys the body carried: an omitted field is left alone, an
       * explicit null clears it. */
      const values: Record<string, unknown> = {}
      for (const key of ['phone', 'emergencyContactName', 'emergencyContactPhone'] as const) {
        if (input[key] !== undefined) values[key] = input[key] === '' ? null : input[key]
      }
      let after: typeof technicianProfiles.$inferSelect | undefined
      if (before) {
        ;[after] = await tx
          .update(technicianProfiles)
          .set({ ...values, updatedBy: principal.userId } as never)
          .where(and(eq(technicianProfiles.id, before.id), eq(technicianProfiles.version, before.version)))
          .returning()
        if (!after) throw conflict('Your profile changed since it was loaded.')
      } else {
        ;[after] = await tx
          .insert(technicianProfiles)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            technicianId: technician.id,
            userId: principal.userId,
            ...values,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          } as never)
          .returning()
      }
      if (!after) throw conflict('Your profile could not be saved.')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'technician_profile',
        entityId: after.id,
        before: presentProfile(before),
        after: presentProfile(after),
        ...metaOf(request),
      })
      return presentProfile(after)
    })
  })
}
