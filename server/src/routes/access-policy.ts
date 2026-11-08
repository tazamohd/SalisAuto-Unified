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
 */
import { and, desc, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  ACTIVE_ACCESS_MODELS,
  INACTIVE_ACCESS_MODEL_MESSAGE,
  accessModel as accessModelEnum,
  branchConfinement as branchConfinementEnum,
  isAccessModelActive,
  rbacActions,
  rbacModule,
  DEFAULT_ACCESS_POLICY,
} from '@salis/contract'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import { orgAccessPolicy, userAccessGrants, users } from '../db/schema'
import { withTenant } from '../db/tenant'
import { ApiError, badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requireStaticPermission } from '../security/permissions'
import { invalidateAccessPolicy, invalidateUserGrants } from '../security/user-access'
import type { Database } from '../db/client'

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
    return withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select()
        .from(orgAccessPolicy)
        .where(and(eq(orgAccessPolicy.orgId, principal.orgId), isNull(orgAccessPolicy.deletedAt)))
        .limit(1)
      const stored = row ? accessModelEnum.safeParse(row.accessModel) : null
      const storedModel = stored?.success ? stored.data : DEFAULT_ACCESS_POLICY.accessModel
      return {
        policy: row
          ? {
              accessModel: isAccessModelActive(storedModel) ? storedModel : DEFAULT_ACCESS_POLICY.accessModel,
              branchConfinement: row.branchConfinement,
            }
          : { ...DEFAULT_ACCESS_POLICY },
        /* Said plainly, because "no row" and "the defaults" are the same
         * answer and an administrator deciding whether to change something
         * should know which one they are looking at. */
        configured: !!row,
        activeAccessModels: [...ACTIVE_ACCESS_MODELS],
      }
    })
  })

  app.patch('/admin/access-policy', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'e')
    const body = parse(policyPatch, request.body)
    if (body.accessModel !== undefined && !isAccessModelActive(body.accessModel)) {
      throw new ApiError('rule_violated', INACTIVE_ACCESS_MODEL_MESSAGE.en, {
        field: 'accessModel',
        messages: INACTIVE_ACCESS_MODEL_MESSAGE,
      })
    }

    const result = await withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(orgAccessPolicy)
        .where(and(eq(orgAccessPolicy.orgId, principal.orgId), isNull(orgAccessPolicy.deletedAt)))
        .limit(1)

      const before = existing
        ? { accessModel: existing.accessModel, branchConfinement: existing.branchConfinement }
        : { ...DEFAULT_ACCESS_POLICY }
      /* A confinement-only change on a row that still names an inactive model
       * brings the row in line with what is in force, so the audit entry's
       * `after` is the policy the tenant actually runs. */
      const storedModel = accessModelEnum.safeParse(before.accessModel)
      const modelInForce =
        storedModel.success && isAccessModelActive(storedModel.data)
          ? storedModel.data
          : DEFAULT_ACCESS_POLICY.accessModel
      const after = {
        accessModel: body.accessModel ?? modelInForce,
        branchConfinement: body.branchConfinement ?? before.branchConfinement,
      }

      const id = existing?.id ?? ulid()
      if (existing) {
        await tx
          .update(orgAccessPolicy)
          .set({ ...after, updatedAt: new Date(), updatedBy: principal.userId })
          .where(eq(orgAccessPolicy.id, existing.id))
      } else {
        await tx.insert(orgAccessPolicy).values({
          id,
          orgId: principal.orgId,
          /* Organization configuration, not a branch's: explicit null, never
           * the token's branch. */
          branchId: null,
          ...after,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'org_access_policy',
        entityId: id,
        before,
        after,
        ...metaOf(request),
      })
      return after
    })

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

    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({
          id: userAccessGrants.id,
          userId: userAccessGrants.userId,
          module: userAccessGrants.module,
          actions: userAccessGrants.actions,
          reason: userAccessGrants.reason,
          updatedAt: userAccessGrants.updatedAt,
          userName: users.name,
          userRole: users.role,
        })
        .from(userAccessGrants)
        .leftJoin(users, eq(users.id, userAccessGrants.userId))
        .where(
          userId
            ? and(
                eq(userAccessGrants.orgId, principal.orgId),
                eq(userAccessGrants.userId, userId),
                isNull(userAccessGrants.deletedAt),
              )
            : and(eq(userAccessGrants.orgId, principal.orgId), isNull(userAccessGrants.deletedAt)),
        )
        .orderBy(desc(userAccessGrants.updatedAt))
      return { grants: rows }
    })
  })

  app.put('/admin/user-access-grants', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'e')
    const body = parse(grantPut, request.body)

    const outcome = await withTenant(deps.db, principal, async (tx) => {
      /* The target must be a live user of this organization. Checked rather
       * than assumed: a grant written against an id from another tenant would
       * sit in this org's table doing nothing, and would read to an auditor as
       * access somebody was given. */
      const [target] = await tx
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(and(eq(users.id, body.userId), eq(users.orgId, principal.orgId), isNull(users.deletedAt)))
        .limit(1)
      if (!target) throw notFound('No such user in this organization.')

      const [existing] = await tx
        .select()
        .from(userAccessGrants)
        .where(
          and(
            eq(userAccessGrants.orgId, principal.orgId),
            eq(userAccessGrants.userId, body.userId),
            eq(userAccessGrants.module, body.module),
            isNull(userAccessGrants.deletedAt),
          ),
        )
        .limit(1)

      const id = existing?.id ?? ulid()
      const before = existing ? { actions: existing.actions, reason: existing.reason } : null
      const after = { actions: body.actions, reason: body.reason ?? null }

      if (existing) {
        await tx
          .update(userAccessGrants)
          .set({ ...after, updatedAt: new Date(), updatedBy: principal.userId })
          .where(eq(userAccessGrants.id, existing.id))
      } else {
        await tx.insert(userAccessGrants).values({
          id,
          orgId: principal.orgId,
          branchId: null,
          userId: body.userId,
          module: body.module,
          ...after,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }

      await writeAudit(tx, {
        actor: principal,
        action: existing ? 'update' : 'create',
        entity: 'user_access_grant',
        entityId: id,
        before,
        after: { ...after, userId: body.userId, module: body.module, targetRole: target.role },
        ...metaOf(request),
      })
      return { id, created: !existing }
    })

    invalidateUserGrants(principal.orgId, body.userId)
    reply.code(outcome.created ? 201 : 200)
    return { id: outcome.id, userId: body.userId, module: body.module, actions: body.actions }
  })

  app.delete('/admin/user-access-grants/:id', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'd')
    const { id } = request.params as { id: string }

    const userId = await withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(userAccessGrants)
        .where(
          and(
            eq(userAccessGrants.id, id),
            eq(userAccessGrants.orgId, principal.orgId),
            isNull(userAccessGrants.deletedAt),
          ),
        )
        .limit(1)
      if (!existing) throw notFound('No such access grant.')

      await tx
        .update(userAccessGrants)
        .set({ deletedAt: new Date(), updatedAt: new Date(), updatedBy: principal.userId })
        .where(eq(userAccessGrants.id, id))

      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'user_access_grant',
        entityId: id,
        before: { userId: existing.userId, module: existing.module, actions: existing.actions },
        /* Withdrawing a grant is not the same as granting nothing: under
         * `role_user` the user falls back to their role, under `assigned` they
         * lose the module. The audit entry records the withdrawal; what it
         * means is the policy's business, not this row's. */
        after: null,
        ...metaOf(request),
      })
      return existing.userId
    })

    invalidateUserGrants(principal.orgId, userId)
    return reply.code(204).send()
  })
}
