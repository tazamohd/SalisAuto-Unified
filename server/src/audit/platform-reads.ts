/** Platform reads through ordinary tenant endpoints are audited (DEF-010).
 *
 *  A tenant principal's reads are not audited: RLS confines them to the
 *  reader's own organization, and the log would be every screen load. A
 *  `superadmin` read is the exception worth recording — its `platform` scope
 *  is the single hole in the tenant boundary (`isolation.test.ts` documents
 *  it), so "which platform operator looked at our customers, and when" is a
 *  question every tenant is entitled to have answered from its own log.
 *
 *  How:
 *
 *   - The generic collection routes know exactly which rows they returned, and
 *     call `notePlatformRead` with the raw rows (which carry `orgId`).
 *   - Any other GET that names a record (`/invoices/:id/lines`,
 *     `/credit-notes/:id`, `/:path/:id/history`, …) is attributed by looking the
 *     `:id` up in the table of the collection its path belongs to.
 *   - A GET that returns neither — an aggregate such as `/invoices/summary` —
 *     is filed under the actor's own org, marked `attribution: 'actor_org'`.
 *     It carries only the route and the query parameter names, never another tenant's
 *     identifiers, so it cannot leak one into the home org's log.
 *
 *  One `read` row is written per organization whose rows were returned, under
 *  that organization, carrying only that organization's ids. It is written in
 *  `onSend`, before the response leaves: a platform read that cannot be
 *  audited fails (the hook's error becomes the response) rather than being
 *  served unrecorded.
 *
 *  `/auth/*` (the actor's own session and profile) and `/public/*` are not
 *  tenant endpoints and are not recorded; `/platform/*` writes its own
 *  NULL-org platform rows (`platform.ts`) and is not recorded twice.
 *  Non-GET requests are writes, which `writeAudit` records under the target
 *  org itself (`target.ts`).
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { metaOf } from '../http/context'
import { writeAudit } from './audit'
import { entityForRoute, lookupEntityTenants } from './target'

/** Ids listed per organization in one audit row. A page is at most 200 rows
 *  (the contract's ceiling), so this only trims an export-sized read; the
 *  count is always exact. */
const MAX_IDS_PER_ROW = 200

interface OrgReads {
  branchIds: Set<string | null>
  ids: string[]
  count: number
}

interface PlatformReadTrail {
  entity?: string
  byOrg: Map<string, OrgReads>
  /** Set by a route that audits its own read (the CSV export writes its own
   *  `export` rows), so the hook does not record the same act twice. */
  recorded: boolean
}

declare module 'fastify' {
  interface FastifyRequest {
    platformReads?: PlatformReadTrail
  }
}

const API_PREFIX = '/api/v1/'

function isTenantRead(request: FastifyRequest, principal: Principal | undefined): boolean {
  if (!principal || principal.scope !== 'platform') return false
  /* HEAD runs the GET handler too (Fastify exposes it for every GET). */
  if (request.method !== 'GET' && request.method !== 'HEAD') return false
  const url = request.routeOptions.url ?? ''
  if (!url.startsWith(API_PREFIX)) return false
  /* `/platform/*` audits itself (pack Q, `platform.ts`: NULL-org rows). */
  return !['auth/', 'public/', 'platform/'].some((prefix) => url.startsWith(`${API_PREFIX}${prefix}`))
}

function trailOf(request: FastifyRequest): PlatformReadTrail | undefined {
  if (!isTenantRead(request, request.principal)) return undefined
  request.platformReads ??= { byOrg: new Map(), recorded: false }
  return request.platformReads
}

/** Records the raw rows a platform read returned. A no-op for everyone else,
 *  so the collection routes call it unconditionally. */
export function notePlatformRead(
  request: FastifyRequest,
  entity: string,
  rows: readonly Record<string, unknown>[],
): void {
  const trail = trailOf(request)
  if (!trail) return
  trail.entity = entity
  for (const row of rows) {
    const orgId = typeof row.orgId === 'string' ? row.orgId : null
    if (!orgId) continue
    let reads = trail.byOrg.get(orgId)
    if (!reads) {
      reads = { branchIds: new Set(), ids: [], count: 0 }
      trail.byOrg.set(orgId, reads)
    }
    reads.count += 1
    reads.branchIds.add(typeof row.branchId === 'string' ? row.branchId : null)
    if (typeof row.id === 'string' && reads.ids.length < MAX_IDS_PER_ROW) reads.ids.push(row.id)
  }
}

/** Marks this request's read as already audited by its route. */
export function markPlatformReadRecorded(request: FastifyRequest): void {
  const trail = trailOf(request)
  if (trail) trail.recorded = true
}

export function registerPlatformReadAudit(app: FastifyInstance, db: Database): void {
  app.addHook('onSend', async (request, reply, payload) => {
    const principal = request.principal
    if (!principal || !isTenantRead(request, principal)) return payload
    if (reply.statusCode >= 400) return payload
    const trail = trailOf(request)
    if (!trail || trail.recorded) return payload

    const route = request.routeOptions.url ?? request.url
    const params = (request.params ?? {}) as Record<string, unknown>
    const recordId = typeof params.id === 'string' ? params.id : null
    const entity = entityForRoute(route)
    /* The names of the query parameters, never their values: a search term
     * or filter can name another tenant's record (a phone number, an id), and
     * this row goes to every org whose rows the read returned. */
    const base = {
      route: `${request.method} ${route}`,
      queryKeys: Object.keys((request.query ?? {}) as Record<string, unknown>).sort(),
    }

    await withTenant(db, principal, async (tx) => {
      if (trail.byOrg.size > 0) {
        for (const [orgId, reads] of trail.byOrg) {
          const branches = [...reads.branchIds]
          await writeAudit(tx, {
            actor: principal,
            action: 'read',
            entity: trail.entity ?? entity ?? route.replace(API_PREFIX, '').slice(0, 64),
            entityId: reads.count === 1 ? (reads.ids[0] ?? null) : null,
            orgId,
            branchId: branches.length === 1 ? (branches[0] ?? null) : null,
            after: { ...base, rowCount: reads.count, ids: reads.ids },
            ...metaOf(request),
          })
        }
        return
      }

      if (recordId && entity) {
        /* An id names one row. A business code is unique only within an org,
         * so a code several tenants share is filed with each of them — each
         * already has that code in its own books — rather than guessed. */
        const owners = await lookupEntityTenants(tx, entity, recordId)
        for (const owner of owners) {
          await writeAudit(tx, {
            actor: principal,
            action: 'read',
            entity,
            entityId: recordId,
            orgId: owner.orgId,
            branchId: owner.branchId,
            after: owners.length > 1 ? { ...base, attribution: 'ambiguous_code' } : base,
            ...metaOf(request),
          })
        }
        if (owners.length > 0) return
      }

      /* An aggregate, or a record this lookup cannot place: the actor's own
       * org, with nothing in it but the route and the query parameter names. */
      await writeAudit(tx, {
        actor: principal,
        action: 'read',
        entity: (entity ?? route.replace(API_PREFIX, '')).slice(0, 64),
        entityId: null,
        orgId: principal.orgId,
        branchId: principal.branchId,
        after: { ...base, attribution: 'actor_org' },
        ...metaOf(request),
      })
    })
    return payload
  })
}
