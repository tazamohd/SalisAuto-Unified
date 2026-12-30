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
 *
 *  The rules live in `modules/org-settings/org-settings.service.ts` and the
 *  queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import {
  IF_MATCH_VERSION_HEADER,
  ORG_SETTING_FIELDS,
  SERVER_OWNED_KEYS,
  branchSettingsPatch,
  orgSettingsPatch,
} from '@salis/contract'
import type { z } from 'zod'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as orgSettings from '../modules/org-settings/org-settings.service'
import { assertOwnBranch, orgWide, type Row } from '../modules/org-settings/org-settings.service'

const MODULE = 'settings'

export interface OrgSettingsDeps {
  db: Database
}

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

export function registerOrgSettingsRoutes(app: FastifyInstance, deps: OrgSettingsDeps): void {
  /* The shell read. Ungated, like `/organization` and `/security/summary`:
   * business hours and a contact phone are what every staff member of the org
   * needs, not an administrative disclosure. Resolution is whole-field —
   * branch value, else org value, else null — and each field says which. */
  app.get('/org-settings/effective', async (request) => {
    const principal = principalOf(request)
    if (OUTSIDE_SCOPES.includes(principal.scope)) {
      throw forbidden({
        en: 'Organization settings are read by staff of the organization.',
        ar: 'إعدادات المنشأة متاحة لموظفيها فقط.',
      })
    }
    const query = (request.query ?? {}) as { branchId?: unknown }
    const asked = typeof query.branchId === 'string' && query.branchId !== '' ? query.branchId : null
    const branchId = asked ?? principal.branchId
    if (branchId !== null) assertOwnBranch(principal, branchId)

    return withTenant(deps.db, principal, (tx) => orgSettings.effective(tx, principal, asked, branchId))
  })

  /* The admin read: the org row and every override the caller may see. RLS
   * narrows a manager to the org row plus their own branch's override. */
  app.get('/org-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { org, overrides } = await withTenant(deps.db, principal, (tx) => orgSettings.adminView(tx, principal))
    return { org: org ? present(org) : null, branches: overrides.map(present) }
  })

  app.patch('/org-settings/org', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    if (!orgWide(principal)) throw forbidden({
      en: 'Organization-wide settings are changed by an owner.',
      ar: 'لا يغيّر إعدادات المنشأة كلها إلا المالك.',
    })
    rejectServerOwnedKeys(request.body)
    const values = parsePatch(orgSettingsPatch, request.body)
    const claimed = claimedVersion(request.headers[IF_MATCH_VERSION_HEADER], request.body)

    const result = await withTenant(deps.db, principal, (tx) =>
      orgSettings.saveOrgDefaults(tx, principal, values as Record<string, unknown>, claimed, metaOf(request)),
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

    const result = await withTenant(deps.db, principal, (tx) =>
      orgSettings.saveBranchOverride(
        tx,
        principal,
        branchId,
        values as Record<string, unknown>,
        claimed,
        metaOf(request),
      ),
    )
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

    await withTenant(deps.db, principal, (tx) =>
      orgSettings.revertBranch(tx, principal, branchId, claimed, metaOf(request)),
    )
    reply.code(204)
    return null
  })
}
