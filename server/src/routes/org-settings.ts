/** Organization and branch settings (BLK-013, pack P) — `org_settings`
 *  (drizzle/0035), read and written by `Settings.tsx` / `AdvancedSettings.tsx`.
 *
 *    GET    /org-settings/effective?branchId=   the shell read (any staff)
 *    GET    /org-settings                       the admin read (settings:v)
 *    PATCH  /org-settings/org                   upsert the org defaults
 *    PATCH  /org-settings/branches/:branchId    upsert a branch override
 *    DELETE /org-settings/branches/:branchId    revert a branch to org defaults
 *
 *  **Why not the generic collection router.** Four ways it would get this
 *  table wrong:
 *  1. its `POST` stamps `branchId = principal.branchId` (`tenantColumns`), so
 *     an owner whose token carries the main branch would create a *branch*
 *     override when they meant the org default;
 *  2. its `POST` needs `settings:c`, which a manager lacks, so a manager could
 *     never create their own branch's override;
 *  3. its `PATCH` would let a branch-scoped manager edit the org row, because
 *     `r_branch` must admit `branch_id IS NULL` for reads;
 *  4. registering it drags in seed-fidelity fixtures for a table with no seed.
 *  `dashboard-widgets.ts`, `subscription.ts` and `organization.ts` take the
 *  same route for the same class of reason. So this file does authorise →
 *  withTenant → validate → upsert (version predicate) → audit → present
 *  itself, and `branchId` is always set explicitly, never from the token.
 *
 *  **Who writes what (product decisions D1/D2).** The org row is changed only
 *  by an org-wide scope (owner, superadmin, test) holding `settings:e`; a
 *  manager (branch scope, `settings:ve`) edits only their own branch's
 *  override. The RESTRICTIVE `r_org_row_write_*` policies hold the same line
 *  at the database, so a route bug cannot widen it. A branch override carries
 *  only phone / hours / notification toggles — invoice text, locale and
 *  display prefixes belong to the legal entity (`branchSettingsPatch` is
 *  `.strict()`, and a CHECK backs it).
 *
 *  **Optimistic concurrency (D6).** `if-match-version`, the header every
 *  collection write uses. Stricter than the collections route on purpose: an
 *  update or delete of an *existing* row with no claimed version is a 409, not
 *  a silent fall-back to the current version, because these screens save a
 *  whole form and a missing header there is exactly a lost update. Creating
 *  the first row needs no header (or `0`); two racing first saves meet the
 *  partial unique index and the loser gets 409.
 *
 *  **Deliberately not here.**
 *  - The VAT rate: deployment configuration (`routes/organization.ts`). A row
 *    here would be a tax control the pricing rule ignores.
 *  - Security toggles (2FA, session timeout, audit on/off): enforced by auth
 *    deployment config; audit is always on. `/security/summary` shows them.
 *  - Display prefixes are labels only. Nothing here reads or writes
 *    `document_sequences`, a stored code or a ZATCA-stamped number.
 *  - No consumer reads the notification toggles, invoice text, hours or
 *    locale defaults yet (D3). They are recorded preferences, and the screens
 *    say so; wiring the print template, the messaging transport and the
 *    language default to them is follow-up work that changes tested
 *    behaviour elsewhere.
 *  - No lifecycle: the table has no status column, so no LIFECYCLES entry.
 *
 *  **Superadmin.** Its scope is `platform`, which `p_tenant` admits across
 *  every org. Every query below therefore also pins `org_id` to the caller's
 *  own org — here the WHERE clause is load-bearing for *intent* (a superadmin
 *  editing their own org's settings), while RLS remains the boundary for
 *  everyone else.
 */
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import {
  BRANCH_SETTING_FIELDS,
  IF_MATCH_VERSION_HEADER,
  ORG_SETTING_FIELDS,
  SERVER_OWNED_KEYS,
  branchSettingsPatch,
  orgSettingsPatch,
  type SettingSource,
} from '@salis/contract'
import type { z } from 'zod'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { branches, orgSettings } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, versionConflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

const MODULE = 'settings'
const ENTITY = 'org_setting'

export interface OrgSettingsDeps {
  db: Database
}

type Row = typeof orgSettings.$inferSelect

/** The scopes `r_branch` narrows to one branch. Everything else — `all`,
 *  `org`, `platform` — is org-wide. */
const BRANCH_SCOPES: readonly string[] = ['branch', 'own', 'self', 'assigned', 'external']
const orgWide = (p: Principal) => !BRANCH_SCOPES.includes(p.scope)

/** Customer and supplier logins are not "the org": refused outright rather
 *  than answered with an empty "unset" that reads like a real configuration. */
const OUTSIDE_SCOPES: readonly string[] = ['self', 'external']

function present(row: Row) {
  const values: Record<string, unknown> = {}
  for (const field of ORG_SETTING_FIELDS) values[field] = (row as Record<string, unknown>)[field] ?? null
  return {
    _id: row.id,
    _version: row.version,
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    branchId: row.branchId,
    ...values,
    updatedAt: new Date(row.updatedAt).toISOString(),
    updatedBy: row.updatedBy,
  }
}

/** Same reading as `collections.ts`'s `expectedVersion` (kept local rather
 *  than exported from there): the header wins, `_version` in the body is the
 *  fallback, and anything else is "no claim". */
function claimedVersion(headerValue: unknown, body: unknown): number | null {
  const fromHeader = typeof headerValue === 'string' ? Number(headerValue) : Number.NaN
  if (Number.isInteger(fromHeader)) return fromHeader
  const candidate = (body as Record<string, unknown> | undefined)?._version
  if (typeof candidate === 'number' && Number.isInteger(candidate)) return candidate
  return null
}

/** `_version` is the one server-owned key a client may send, as its claim. */
function rejectServerOwnedKeys(body: unknown): void {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return
  for (const key of Object.keys(body as Record<string, unknown>)) {
    if (key === '_version') continue
    if ((SERVER_OWNED_KEYS as readonly string[]).includes(key)) {
      throw badRequest(`"${key}" is set by the server and cannot be sent.`, key)
    }
  }
}

function parsePatch<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const raw = { ...((body ?? {}) as Record<string, unknown>) }
  delete raw._version
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid settings.', issue?.path.join('.') || undefined)
  }
  return parsed.data
}

/** A 23505 anywhere down the cause chain (drizzle wraps the driver error). */
function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth++) {
    if ((current as { code?: unknown }).code === '23505') return true
    current = (current as { cause?: unknown }).cause
  }
  return false
}

async function liveRow(tx: Tx, orgId: string, branchId: string | null, lock = false): Promise<Row | undefined> {
  const query = tx
    .select()
    .from(orgSettings)
    .where(
      and(
        eq(orgSettings.orgId, orgId),
        branchId === null ? isNull(orgSettings.branchId) : eq(orgSettings.branchId, branchId),
        isNull(orgSettings.deletedAt),
      ),
    )
    .limit(1)
  const [row] = lock ? await query.for('update') : await query
  return row
}

/** The branch exists in the caller's org and is visible to them. Missing and
 *  another tenant's are the same answer: 404. */
async function assertBranch(tx: Tx, orgId: string, branchId: string): Promise<void> {
  const [found] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, branchId), eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .limit(1)
  if (!found) throw notFound('Branch')
}

/** A branch-scoped principal acts on its own branch only. */
function assertOwnBranch(principal: Principal, branchId: string): void {
  if (!orgWide(principal) && branchId !== principal.branchId) {
    throw forbidden('A branch-scoped role changes only its own branch settings.')
  }
}

/** Create-or-update one settings row under the version rules above. */
async function upsert(
  tx: Tx,
  request: FastifyRequest,
  principal: Principal,
  branchId: string | null,
  values: Record<string, unknown>,
  claimed: number | null,
): Promise<{ row: Row; created: boolean }> {
  const before = await liveRow(tx, principal.orgId, branchId, true)

  if (!before) {
    if (claimed !== null && claimed !== 0) throw versionConflict('These settings no longer exist — reload them.')
    let created: Row | undefined
    try {
      ;[created] = await tx
        .insert(orgSettings)
        .values({
          ...values,
          id: ulid(),
          orgId: principal.orgId,
          branchId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as typeof orgSettings.$inferInsert)
        .returning()
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('Settings were saved by someone else a moment ago. Reload them.')
      throw error
    }
    if (!created) throw badRequest('Could not save the settings.')
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: ENTITY,
      entityId: created.id,
      after: created as Record<string, unknown>,
      ...metaOf(request),
    })
    return { row: created, created: true }
  }

  if (claimed === null) throw versionConflict('Reload the settings before saving.')
  const [after] = await tx
    .update(orgSettings)
    .set({ ...values, updatedBy: principal.userId })
    .where(and(eq(orgSettings.id, before.id), eq(orgSettings.version, claimed)))
    .returning()
  if (!after) throw versionConflict()
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: after.id,
    before: before as Record<string, unknown>,
    after: after as Record<string, unknown>,
    ...metaOf(request),
  })
  return { row: after, created: false }
}

export function registerOrgSettingsRoutes(app: FastifyInstance, deps: OrgSettingsDeps): void {
  /* The shell read. Ungated, like `/organization` and `/security/summary`:
   * business hours and a contact phone are what every staff member of the org
   * needs, not an administrative disclosure. Resolution is whole-field —
   * branch value, else org value, else null — and each field says which. */
  app.get('/org-settings/effective', async (request) => {
    const principal = principalOf(request)
    if (OUTSIDE_SCOPES.includes(principal.scope)) {
      throw forbidden('Organization settings are read by staff of the organization.')
    }
    const query = (request.query ?? {}) as { branchId?: unknown }
    const asked = typeof query.branchId === 'string' && query.branchId !== '' ? query.branchId : null
    const branchId = asked ?? principal.branchId
    if (branchId !== null) assertOwnBranch(principal, branchId)

    return withTenant(deps.db, principal, async (tx) => {
      if (asked !== null) await assertBranch(tx, principal.orgId, asked)
      const org = await liveRow(tx, principal.orgId, null)
      const branch = branchId !== null ? await liveRow(tx, principal.orgId, branchId) : undefined

      const settings: Record<string, unknown> = {}
      const sources: Record<string, SettingSource> = {}
      const branchFields = new Set<string>(BRANCH_SETTING_FIELDS)
      for (const field of ORG_SETTING_FIELDS) {
        const fromBranch = branchFields.has(field) ? (branch as Record<string, unknown> | undefined)?.[field] : null
        const fromOrg = (org as Record<string, unknown> | undefined)?.[field]
        if (fromBranch !== null && fromBranch !== undefined) {
          settings[field] = fromBranch
          sources[field] = 'branch'
        } else if (fromOrg !== null && fromOrg !== undefined) {
          settings[field] = fromOrg
          sources[field] = 'org'
        } else {
          settings[field] = null
          sources[field] = 'unset'
        }
      }
      return { settings, sources, branchId }
    })
  })

  /* The admin read: the org row and every override the caller may see. RLS
   * narrows a manager to the org row plus their own branch's override. */
  app.get('/org-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const org = await liveRow(tx, principal.orgId, null)
      const overrides = await tx
        .select()
        .from(orgSettings)
        .where(
          and(
            eq(orgSettings.orgId, principal.orgId),
            isNotNull(orgSettings.branchId),
            isNull(orgSettings.deletedAt),
          ),
        )
        .orderBy(orgSettings.createdAt)
      return { org: org ? present(org) : null, branches: overrides.map(present) }
    })
  })

  app.patch('/org-settings/org', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    if (!orgWide(principal)) throw forbidden('Organization-wide settings are changed by an owner.')
    rejectServerOwnedKeys(request.body)
    const values = parsePatch(orgSettingsPatch, request.body)
    const claimed = claimedVersion(request.headers[IF_MATCH_VERSION_HEADER], request.body)

    const result = await withTenant(deps.db, principal, (tx) =>
      upsert(tx, request, principal, null, values as Record<string, unknown>, claimed),
    )
    reply.code(result.created ? 201 : 200)
    return present(result.row)
  })

  app.patch('/org-settings/branches/:branchId', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { branchId } = request.params as { branchId: string }
    assertOwnBranch(principal, branchId)
    rejectServerOwnedKeys(request.body)
    const values = parsePatch(branchSettingsPatch, request.body)
    const claimed = claimedVersion(request.headers[IF_MATCH_VERSION_HEADER], request.body)

    const result = await withTenant(deps.db, principal, async (tx) => {
      await assertBranch(tx, principal.orgId, branchId)
      return upsert(tx, request, principal, branchId, values as Record<string, unknown>, claimed)
    })
    reply.code(result.created ? 201 : 200)
    return present(result.row)
  })

  /* Revert a branch to the org defaults: a soft delete of its override. Gated
   * on `settings:e` — a configuration edit, not record deletion; a manager
   * holds only `ve` and reverting their own branch is theirs to do. */
  app.delete('/org-settings/branches/:branchId', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { branchId } = request.params as { branchId: string }
    assertOwnBranch(principal, branchId)
    const claimed = claimedVersion(request.headers[IF_MATCH_VERSION_HEADER], request.body)

    await withTenant(deps.db, principal, async (tx) => {
      await assertBranch(tx, principal.orgId, branchId)
      const before = await liveRow(tx, principal.orgId, branchId, true)
      if (!before) throw notFound('Branch settings')
      if (claimed === null) throw versionConflict('Reload the settings before reverting them.')
      const [after] = await tx
        .update(orgSettings)
        .set({ deletedAt: sql`now()`, updatedBy: principal.userId })
        .where(and(eq(orgSettings.id, before.id), eq(orgSettings.version, claimed)))
        .returning()
      if (!after) throw versionConflict()
      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: ENTITY,
        entityId: before.id,
        before: before as Record<string, unknown>,
        ...metaOf(request),
      })
    })
    reply.code(204)
    return null
  })
}
