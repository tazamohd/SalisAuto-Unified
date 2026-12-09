/** Branch creation (CAP-PLATFORM) — `POST /branches`.
 *
 *  **Why a bespoke route and not the generic collection router.** The generic
 *  router owned `POST /branches`, and it got the tenancy wrong twice over:
 *
 *  1. its `tenantColumns` stamps `branch_id = principal.branchId` — the
 *     branch the caller is standing in — so a branch created through it
 *     belonged to another branch rather than to the organization;
 *  2. it gates creation on `dashboard:c`, a grant no operating role holds
 *     (`registry.ts`: "No operating role holds `dashboard:c`, so creating a
 *     branch is still an administration flow that does not exist yet"), so the
 *     only account that could reach it was the `test` one. That refusal was
 *     pinned as a fact by `tests/inventory-enforcement.test.ts` — "creating a
 *     branch is refused even to the owner" — which is the defect this route
 *     fixes.
 *
 *  The list, the read and the edit stay with the generic router: a branch's
 *  address, phone and pin are ordinary field writes, and `BranchForm` uses
 *  `PATCH /branches/:id` today. Only the create moves, and the generic
 *  router is told to skip it (`BESPOKE_CREATE` in `routes/collections.ts`) —
 *  Fastify refuses to boot on two handlers for one method and URL.
 *
 *  **What the body may say.** `branchCreate` from the contract: a name and
 *  the optional Arabic name, city, address, phone and pin. `orgId`,
 *  `branchId` and `isMain` are **refused**, not ignored: a body that tries
 *  to set them is asking to place the branch in another organization, to make
 *  it another branch's child, or to promote it. The server owns all three,
 *  and a refusal teaches the caller more than a silent strip.
 *
 *  **The tenancy columns.** `org_id` is the caller's organization.
 *  `branch_id` is the new branch's own id — the convention registration and
 *  the seed follow (`auth/service.ts`, `scripts/seed.ts`) — except for an
 *  organization's **first** branch, which is null: it belongs to the
 *  organization rather than to a branch of its own.
 *
 *  **One main branch.** A branch is the main one when the organization has
 *  none: the first branch of a new organization, and the first after a
 *  tenant's branches were all removed. Every later branch is created as an
 *  ordinary branch, so an organization never ends up with two main branches.
 *  The organization row is locked for the read, so two administrators
 *  creating a branch at the same moment cannot both decide they are creating
 *  the first one.
 *
 *  **Who may create one.** `admin:c` on the effective matrix — the same
 *  grant `POST /admin/staff` takes, and the grant the Branches screen
 *  gates its "Add Branch" button on — and an organization-wide scope. A
 *  branch-scoped role is refused: a branch is an organization-level fact,
 *  and the routes that change organization-level facts
 *  (`routes/org-settings.ts`) draw the same line.
 *
 *  **Nothing else changed.** The `branches` registry entry keeps its
 *  `dashboard:v` read semantics and its `dashboard:e` edit, the row is
 *  audited as `branch`, and the answer is presented exactly as
 *  `GET /branches` presents it, so the screen and the list cannot disagree
 *  about a row's shape.
 */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { SERVER_OWNED_KEYS, branchCreate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { branches, organizations } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow } from './collections'

const MODULE = 'admin'
const ENTITY = 'branch'

export interface BranchRoutesDeps {
  db: Database
}

/** The scopes `r_branch` narrows to one branch. Everything else — `all`,
 *  `org`, `platform` — is organization-wide. */
const BRANCH_SCOPES: readonly string[] = ['branch', 'own', 'self', 'assigned', 'external']

const orgWide = (principal: Principal): boolean => !BRANCH_SCOPES.includes(principal.scope)

/** The keys a create body may not carry. `SERVER_OWNED_KEYS` is the
 *  contract's own list (`orgId`, `branchId`, `id`, the audit columns);
 *  `isMain` is added here because which branch is the main one is this
 *  route's to decide, and a client that names it is guessing. */
const REFUSED_KEYS: readonly string[] = [...SERVER_OWNED_KEYS, 'isMain']

/** A body that tries to set a server-owned column is not a validation slip —
 *  it is an attempt to write a column the server owns, and it is refused
 *  rather than quietly stripped, so the caller learns. */
function refuseServerOwnedKeys(body: unknown): void {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return
  for (const key of Object.keys(body as Record<string, unknown>)) {
    if (REFUSED_KEYS.includes(key)) {
      throw badRequest(`"${key}" is set by the server and cannot be sent.`, key)
    }
  }
}

function parseCreate(body: unknown) {
  const parsed = branchCreate.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'The branch could not be created.', issue?.path.join('.') || undefined)
  }
  return parsed.data
}

/** An empty string is "not given", not "a blank value": the edit form sends
 *  null for a cleared field, and a create must not read differently. */
const orNull = (value: string | undefined): string | null => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

export function registerBranchRoutes(app: FastifyInstance, deps: BranchRoutesDeps): void {
  app.post('/branches', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    if (!orgWide(principal)) {
      throw forbidden('A branch is an organization-wide fact, so a branch-scoped role cannot create one.')
    }
    refuseServerOwnedKeys(request.body)
    const input = parseCreate(request.body)

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* Lock the organization row for the read below. Two administrators
       * creating a branch at the same moment must not both conclude they are
       * creating the organization's first — and therefore main — branch. */
      await tx
        .select({ id: organizations.id })
        .from(organizations)
        .where(eq(organizations.id, principal.orgId))
        .for('update')

      const existing = await tx
        .select({ id: branches.id, isMain: branches.isMain })
        .from(branches)
        .where(and(eq(branches.orgId, principal.orgId), isNull(branches.deletedAt)))

      const id = ulid()
      /* The organization's first branch belongs to the organization (null);
       * every other branch belongs to itself. */
      const branchId = existing.length === 0 ? null : id
      /* The main branch is the one the organization has while it has none, so
       * an organization never ends up with two of them. */
      const isMain = !existing.some((row) => row.isMain)

      const [row] = await tx
        .insert(branches)
        .values({
          id,
          orgId: principal.orgId,
          branchId,
          name: input.name,
          nameAr: orNull(input.nameAr),
          city: orNull(input.city),
          address: orNull(input.address),
          phone: orNull(input.phone),
          latMicro: input.latMicro ?? null,
          lngMicro: input.lngMicro ?? null,
          isMain,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw badRequest('The branch could not be created.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: ENTITY,
        entityId: row.id,
        after: row as unknown as Record<string, unknown>,
        ...metaOf(request),
      })
      return row
    })

    reply.code(201)
    const def = collectionByKey('branches')
    if (!def) throw new Error('collection "branches" is not registered')
    return presentRow(def, principal, created as unknown as Record<string, unknown>)
  })
}
