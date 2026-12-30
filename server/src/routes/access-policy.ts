/** The access-policy admin surface — the tenant's switch, and per-user grants.
 *
 *      GET    /admin/access-policy              the model and confinement in force
 *      PATCH  /admin/access-policy              change either
 *      GET    /admin/user-access-grants         every grant, or one user's
 *      PUT    /admin/user-access-grants         set one user's module cell
 *      DELETE /admin/user-access-grants/:id     withdraw a grant
 *
 *  **Gated on the static matrix, never the effective one.** `admin` authority
 *  here is read from the shipped `PERMS` through `requireStaticPermission`,
 *  exactly as `routes/rbac-matrix.ts` is, and for a sharper version of the same
 *  reason. Were this gated on the effective matrix, a per-user grant of
 *  `admin` would buy the power to write per-user grants — the escalation would
 *  be a single request, and it would be self-funding. Static authority breaks
 *  that loop: the only way to become an administrator is to hold a role the
 *  shipped table calls one.
 *
 *  **Only an active access model may be chosen.** `ACTIVE_ACCESS_MODELS` in
 *  the contract is the switch (role-based access only, as of 2026-11-07).
 *  `PATCH` refuses any other model with 422 and the reason in both languages;
 *  `GET` reports the model *in force* — a row that still names an inactive
 *  model reads as the shipped default, exactly as the policy loader reads it
 *  for every request — plus the list of models the panel may offer.
 *
 *  **Writes are upserts on (user, module).** One cell per user per module is
 *  the whole data model; `PUT` is therefore the honest verb, and it revives a
 *  soft-deleted row rather than racing the partial unique index with an insert
 *  that is bound to lose.
 *
 *  Every write invalidates the caches in `security/user-access.ts` and writes
 *  an audit row naming the actor, the user whose access moved, and the before
 *  and after. A policy change invalidates every user's grants in the org, not
 *  just one: switching the model changes what every stored grant *means*.
 *
 *  The rules live in `modules/access-policy/access-policy.service.ts` and the
 *  queries in its repository; this file keeps the HTTP, the static gate and
 *  the cache invalidation after commit.
 */
import {
  ACTIVE_ACCESS_MODELS,
  accessModel as accessModelEnum,
  branchConfinement as branchConfinementEnum,
  rbacActions,
  rbacModule,
} from '@salis/contract'
import { z } from 'zod'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requireStaticPermission } from '../security/permissions'
import { invalidateAccessPolicy, invalidateUserGrants } from '../security/user-access'
import type { Database } from '../db/client'
import * as accessPolicy from '../modules/access-policy/access-policy.service'

const MODULE = 'admin'

const policyPatch = z
  .object({
    accessModel: accessModelEnum.optional(),
    branchConfinement: branchConfinementEnum.optional(),
  })
  .refine((v) => v.accessModel !== undefined || v.branchConfinement !== undefined, {
    message: 'Send at least one of accessModel or branchConfinement.',
  })

const grantPut = z.object({
  userId: z.string().trim().min(1).max(64),
  module: rbacModule,
  actions: rbacActions,
  reason: z.string().trim().max(500).optional(),
})

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data
}

export function registerAccessPolicyRoutes(app: import('fastify').FastifyInstance, deps: { db: Database }): void {
  app.get('/admin/access-policy', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => accessPolicy.readPolicy(tx, principal))
  })

  app.patch('/admin/access-policy', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'e')
    const body = parse(policyPatch, request.body)
    accessPolicy.assertAccessModelActive(body.accessModel)

    const result = await withTenant(deps.db, principal, (tx) =>
      accessPolicy.changePolicy(tx, principal, body, metaOf(request)),
    )

    invalidateAccessPolicy(principal.orgId)
    /* Org-wide: the model change rewrites what every stored grant means. */
    invalidateUserGrants(principal.orgId)
    return { policy: result, configured: true, activeAccessModels: [...ACTIVE_ACCESS_MODELS] }
  })

  app.get('/admin/user-access-grants', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as { userId?: unknown }
    const userId = typeof query.userId === 'string' && query.userId !== '' ? query.userId : null

    return withTenant(deps.db, principal, (tx) => accessPolicy.listGrants(tx, principal, userId))
  })

  app.put('/admin/user-access-grants', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'e')
    const body = parse(grantPut, request.body)

    const outcome = await withTenant(deps.db, principal, (tx) =>
      accessPolicy.setGrant(tx, principal, body, metaOf(request)),
    )

    invalidateUserGrants(principal.orgId, body.userId)
    reply.code(outcome.created ? 201 : 200)
    return { id: outcome.id, userId: body.userId, module: body.module, actions: body.actions }
  })

  app.delete('/admin/user-access-grants/:id', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'd')
    const { id } = request.params as { id: string }

    const userId = await withTenant(deps.db, principal, (tx) =>
      accessPolicy.withdrawGrant(tx, principal, id, metaOf(request)),
    )

    invalidateUserGrants(principal.orgId, userId)
    return reply.code(204).send()
  })
}
