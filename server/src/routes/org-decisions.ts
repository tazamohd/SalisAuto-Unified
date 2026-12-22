/** `GET /org-decisions` · `PUT /org-decisions/:key` — the organization's own
 *  configuration (BLK-013 wave 2, `drizzle/0066_org_decisions.sql`).
 *
 *  The keys, their types, the module that governs each and the open decision
 *  it records live in `@salis/contract`'s `ORG_DECISIONS`. This route serves
 *  that catalog joined to what the organization has actually set:
 *
 *  - `GET` lists every key the caller may view (`<module>:v`), configured or
 *    not. An unset key comes back `configured: false, value: null` — never a
 *    default — so a screen can say "not configured yet" and name the decision.
 *  - `PUT` sets one key, checked against the key's own schema, and needs
 *    `<module>:e`. Audited with the before and after value.
 *
 *  Everything else reads a key through `readOrgDecision`
 *  (`services/org-decisions.ts`), which returns `null` when unset so the caller
 *  has to decide, visibly, what "not configured" means for the figure it is
 *  computing.
 *
 *  The rules live in `modules/org-decisions/org-decisions.service.ts` and the
 *  queries in `org-decisions.repository.ts`; this file is HTTP only. */
import type { FastifyInstance } from 'fastify'
import {
  ORG_DECISIONS,
  describeOrgDecisionInput,
  isOrgDecisionKey,
  orgDecisionPut,
  type OrgDecisionDef,
  type OrgDecisionKey,
  type OrgDecisionRow,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import * as orgDecisions from '../modules/org-decisions/org-decisions.service'
import type { StoredDecisionRow } from '../modules/org-decisions/org-decisions.service'
import { hasPermission, requirePermission } from '../security/permissions'

export interface OrgDecisionsDeps {
  db: Database
}

/** One catalog key as the API serves it. `editable` and `input` (BLK-013 wave
 *  2, pack AH) are for the settings editor: whether this caller holds
 *  `<module>:e`, and the typed input the key's own schema implies — so the
 *  editor offers a control only where the `PUT` would be accepted, and a key
 *  added to the catalog appears in it with no screen change. */
function present(
  key: OrgDecisionKey,
  row: StoredDecisionRow | undefined,
  principal?: Parameters<typeof hasPermission>[0],
): OrgDecisionRow & { editable: boolean; input: ReturnType<typeof describeOrgDecisionInput> } {
  const def = defOf(key)
  return {
    key,
    module: def.module,
    modules: governingModules(def),
    decision: def.decision,
    description: def.description,
    configured: row !== undefined,
    value: row?.value ?? null,
    updatedAt: row ? new Date(row.updatedAt).toISOString() : null,
    version: row?.version ?? null,
    editable: principal ? governs(principal, def, 'e') : false,
    input: describeOrgDecisionInput(key, def.schema),
  }
}

/** One catalog key, read through the contract's shared definition type.
 *
 *  The catalog is `as const`, so a key's optional fields belong only to the
 *  members that declare them: reading `alsoModules` off the union of the
 *  catalog would ask every key to have it. The shared type is where those
 *  fields are optional, so one key is read through it. */
function defOf(key: OrgDecisionKey): OrgDecisionDef {
  return ORG_DECISIONS[key]
}

/** The modules whose grants open a key: the one that governs it, and any
 *  other whose grant opens it as well. */
function governingModules(def: OrgDecisionDef): string[] {
  return [def.module, ...(def.alsoModules ?? [])]
}

/** Whether this caller holds the grant that opens a key, on any of the
 *  modules that govern it. */
function governs(
  principal: Parameters<typeof hasPermission>[0],
  def: OrgDecisionDef,
  action: 'v' | 'e',
): boolean {
  return governingModules(def).some((module) => hasPermission(principal, module, action))
}

/** The refusal for a caller who holds no grant on any of the modules that
 *  govern the key. */
function requireGovernance(
  principal: Parameters<typeof hasPermission>[0],
  def: OrgDecisionDef,
  action: 'v' | 'e',
): void {
  if (governs(principal, def, action)) return
  /* The refusal comes from the same guard every other permission failure
   * uses, so it reads the same as the rest of the API. */
  requirePermission(principal, def.module, action)
}

export function registerOrgDecisionsRoutes(app: FastifyInstance, deps: OrgDecisionsDeps): void {
  app.get('/org-decisions', async (request) => {
    const principal = principalOf(request)
    const visible = (Object.keys(ORG_DECISIONS) as OrgDecisionKey[]).filter((key) =>
      governs(principal, defOf(key), 'v'),
    )
    if (visible.length === 0) requirePermission(principal, 'settings', 'v')

    const byKey = await withTenant(deps.db, principal, (tx) => orgDecisions.storedDecisionsByKey(tx, principal))
    return { rows: visible.map((key) => present(key, byKey.get(key), principal)) }
  })

  app.put<{ Params: { key: string } }>('/org-decisions/:key', async (request) => {
    const principal = principalOf(request)
    const { key } = request.params
    if (!isOrgDecisionKey(key)) throw notFound('Setting')
    const def = defOf(key)
    requireGovernance(principal, def, 'e')

    const body = orgDecisionPut.safeParse(request.body)
    const parsed = body.success ? def.schema.safeParse(body.data.value) : body
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? `Invalid value for ${key}.`, 'value')
    }
    const value = parsed.data as unknown

    const row = await withTenant(deps.db, principal, async (tx) => {
      /* D-002 names one of the organization's existing payment terms: the id
       * must be an active term this organization keeps, not an arbitrary
       * ULID and not a term another organization owns. */
      if (key === 'finance.defaultPaymentTermsDays') {
        const exists = await orgDecisions.paymentTermExists(tx, principal.orgId, value as string)
        if (!exists) throw badRequest('Choose one of the payment terms this organization keeps.', 'value')
      }
      return orgDecisions.setDecision(tx, principal, key, value, metaOf(request))
    })
    return present(key, row, principal)
  })

  /** Returns a key to "not configured" (BLK-013 wave 2, pack AH); the why is
   *  at `orgDecisions.clearDecision`. */
  app.delete<{ Params: { key: string } }>('/org-decisions/:key', async (request) => {
    const principal = principalOf(request)
    const { key } = request.params
    if (!isOrgDecisionKey(key)) throw notFound('Setting')
    requireGovernance(principal, defOf(key), 'e')

    await withTenant(deps.db, principal, (tx) => orgDecisions.clearDecision(tx, principal, key, metaOf(request)))
    return present(key, undefined, principal)
  })
}
