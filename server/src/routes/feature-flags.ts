/** The signed-in organization's feature toggles — `feature_flags` (drizzle/0089).
 *
 *    GET /feature-flags    { flags: { [featureKey]: boolean } }
 *
 *  Any signed-in principal may read it: a service advisor confined to one
 *  branch still has to know whether the barcode scanner exists, and the table's
 *  own `r_branch` policy (which admits a null branch) is what makes that true.
 *  A customer-portal principal or a supplier reads an empty map, because RLS
 *  returns them no rows — not because this handler special-cases them.
 *
 *  Only keys that have a row appear. An absent key means *not configured*, and
 *  the client leaves the feature as it already behaves; it is never read as
 *  "off". The read is the client's view; the refusal is `registerFeatureGate`
 *  below, which stops requests to a feature that is switched off.
 *
 *  The admin surface is what writes them:
 *
 *    GET    /admin/feature-flags        every flag with its source and config
 *    PUT    /admin/feature-flags/:key   set one flag, as an `override`
 *    DELETE /admin/feature-flags/:key   remove it: back to *not configured*
 *
 *  Gated on the static matrix (`requireStaticPermission`), as
 *  `access-policy.ts` is and for the same reason: gating on the effective
 *  matrix would let a per-user `admin` grant buy the power to flip flags.
 *  Deleting a flag is not turning it off — it returns the feature to the
 *  behaviour it had before anyone configured it. The gate reads the table on
 *  every request, so a write takes effect immediately; a signed-in client only
 *  re-reads the flags when it next loads its session. */
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import { featureFlags } from '../db/schema'
import { systemPrincipal, withTenant } from '../db/tenant'
import { badRequest, forbidden, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requireStaticPermission } from '../security/permissions'
import type { Database } from '../db/client'

const MODULE = 'admin'

/** A key is looked up by exact string, so it is not trimmed or case-folded for
 *  the caller; one that would not survive 0089's "trimmed, non-empty" CHECK is
 *  refused up front. The character set is tighter than the table's, on
 *  purpose: every key in use is a camelCase word. */
const flagKey = z.string().regex(/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/, 'Not a valid feature key.')

const flagPut = z.object({
  enabled: z.boolean(),
  config: z.record(z.string(), z.unknown()).nullable().optional(),
})

/** API path prefixes that belong to a switchable feature, mirrored on the
 *  client as `SCREEN_FEATURE` in `app/src/data/rbac.ts`. A prefix matches the
 *  path itself and anything beneath it, not a longer sibling. */
export const FEATURE_ROUTES: readonly { prefix: string; feature: string }[] = [
  { prefix: '/ai/assistant', feature: 'aiChatbot' },
  { prefix: '/parts-network', feature: 'partsMarketplace' },
  { prefix: '/portal/customer', feature: 'customerPortal' },
]

/** The feature a request path belongs to, or null. `path` is relative to the
 *  API prefix and carries no query string. */
export function featureForPath(path: string): string | null {
  const hit = FEATURE_ROUTES.find((r) => path === r.prefix || path.startsWith(`${r.prefix}/`))
  return hit?.feature ?? null
}

/** Refuses requests to a feature the organization has switched off.
 *
 *  Register this **before** the routes it covers: a Fastify hook only applies
 *  to routes added to the scope after it. Only a stored `false` refuses; no
 *  row means *not configured* and the request goes through untouched, which is
 *  also what happens to a public route that carries no principal.
 *
 *  The flag is read under the organization's own context rather than the
 *  caller's. `feature_flags` is not readable by a customer-portal principal or
 *  a supplier (RLS returns them nothing), and reading as the caller would make
 *  the customer portal's gate silently fail open for the one audience it
 *  exists for. The organization id comes from the verified principal, never
 *  from the request. */
export function registerFeatureGate(app: FastifyInstance, deps: { db: Database }, apiPrefix: string): void {
  app.addHook('preHandler', async (request) => {
    const principal = request.principal
    if (!principal) return
    const path = (request.url.split('?')[0] ?? '').replace(apiPrefix, '')
    const feature = featureForPath(path)
    if (!feature) return

    const reader = systemPrincipal(principal.orgId, principal.userId)
    const [row] = await withTenant(deps.db, reader, (tx) =>
      tx
        .select({ enabled: featureFlags.enabled })
        .from(featureFlags)
        .where(
          and(
            eq(featureFlags.orgId, principal.orgId),
            eq(featureFlags.featureKey, feature),
            isNull(featureFlags.deletedAt),
          ),
        )
        .limit(1),
    )
    if (row && row.enabled === false) {
      throw forbidden('This feature is not enabled for your organization.')
    }
  })
}

export function registerFeatureFlagRoutes(app: FastifyInstance, deps: { db: Database }): void {
  app.get('/feature-flags', async (request) => {
    const principal = principalOf(request)
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({ featureKey: featureFlags.featureKey, enabled: featureFlags.enabled })
        .from(featureFlags)
        .where(and(eq(featureFlags.orgId, principal.orgId), isNull(featureFlags.deletedAt)))
      return { flags: Object.fromEntries(rows.map((r) => [r.featureKey, r.enabled])) }
    })
  })
  app.get('/admin/feature-flags', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({
          featureKey: featureFlags.featureKey,
          enabled: featureFlags.enabled,
          source: featureFlags.source,
          config: featureFlags.config,
          updatedAt: featureFlags.updatedAt,
        })
        .from(featureFlags)
        .where(and(eq(featureFlags.orgId, principal.orgId), isNull(featureFlags.deletedAt)))
        .orderBy(asc(featureFlags.featureKey))
      return { flags: rows }
    })
  })

  app.put('/admin/feature-flags/:key', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'e')
    const keyParsed = flagKey.safeParse((request.params as { key: string }).key)
    if (!keyParsed.success) throw badRequest(keyParsed.error.issues[0]?.message ?? 'Invalid key.', 'key')
    const key = keyParsed.data
    const bodyParsed = flagPut.safeParse(request.body ?? {})
    if (!bodyParsed.success) {
      const issue = bodyParsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
    }
    const body = bodyParsed.data

    const outcome = await withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(featureFlags)
        .where(
          and(
            eq(featureFlags.orgId, principal.orgId),
            eq(featureFlags.featureKey, key),
            isNull(featureFlags.deletedAt),
          ),
        )
        .limit(1)

      const before = existing
        ? { enabled: existing.enabled, source: existing.source, config: existing.config }
        : null
      /* Sent config replaces; omitted config is left alone, so a toggle does
       * not wipe a feature's settings. */
      const config = body.config === undefined ? (existing?.config ?? null) : body.config
      /* Written by an administrator for this organization, so it is an
       * override whatever it was before — including a flag a plan implied. */
      const after = { enabled: body.enabled, source: 'override', config }

      const id = existing?.id ?? ulid()
      if (existing) {
        await tx
          .update(featureFlags)
          .set({ ...after, updatedAt: new Date(), updatedBy: principal.userId })
          .where(eq(featureFlags.id, existing.id))
      } else {
        await tx.insert(featureFlags).values({
          id,
          orgId: principal.orgId,
          /* A flag belongs to the organization, not a branch. */
          branchId: null,
          featureKey: key,
          ...after,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }

      await writeAudit(tx, {
        actor: principal,
        action: existing ? 'update' : 'create',
        entity: 'feature_flag',
        entityId: id,
        before,
        after: { ...after, featureKey: key },
        ...metaOf(request),
      })
      return { created: !existing }
    })

    reply.code(outcome.created ? 201 : 200)
    return { featureKey: key, enabled: body.enabled, source: 'override' }
  })

  app.delete('/admin/feature-flags/:key', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'd')
    const keyParsed = flagKey.safeParse((request.params as { key: string }).key)
    if (!keyParsed.success) throw badRequest(keyParsed.error.issues[0]?.message ?? 'Invalid key.', 'key')
    const key = keyParsed.data

    await withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(featureFlags)
        .where(
          and(
            eq(featureFlags.orgId, principal.orgId),
            eq(featureFlags.featureKey, key),
            isNull(featureFlags.deletedAt),
          ),
        )
        .limit(1)
      if (!existing) throw notFound('No such feature flag.')

      await tx
        .update(featureFlags)
        .set({ deletedAt: new Date(), updatedAt: new Date(), updatedBy: principal.userId })
        .where(eq(featureFlags.id, existing.id))

      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'feature_flag',
        entityId: existing.id,
        before: { featureKey: key, enabled: existing.enabled, source: existing.source, config: existing.config },
        after: null,
        ...metaOf(request),
      })
    })
    return reply.code(204).send()
  })
}
