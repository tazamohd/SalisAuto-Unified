/** `GET /org-settings` · `PUT /org-settings/:key` — the organization's own
 *  configuration (BLK-013 wave 2, `drizzle/0029_org_settings.sql`).
 *
 *  The keys, their types, the module that governs each and the open decision
 *  it records live in `@salis/contract`'s `ORG_SETTINGS`. This route serves
 *  that catalog joined to what the organization has actually set:
 *
 *  - `GET` lists every key the caller may view (`<module>:v`), configured or
 *    not. An unset key comes back `configured: false, value: null` — never a
 *    default — so a screen can say "not configured yet" and name the decision.
 *  - `PUT` sets one key, checked against the key's own schema, and needs
 *    `<module>:e`. Audited with the before and after value.
 *
 *  Other routes read a key through `readOrgSetting`, which returns `null` when
 *  unset so the caller has to decide, visibly, what "not configured" means for
 *  the figure it is computing. */
import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  ORG_SETTINGS,
  describeOrgSettingInput,
  isOrgSettingKey,
  orgSettingPut,
  type OrgSettingKey,
  type OrgSettingRow,
  type OrgSettingValue,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { orgSettings } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'

export interface OrgSettingsDeps {
  db: Database
}

type StoredRow = typeof orgSettings.$inferSelect

/** One catalog key as the API serves it. `editable` and `input` (BLK-013 wave
 *  2, pack AH) are for the settings editor: whether this caller holds
 *  `<module>:e`, and the typed input the key's own schema implies — so the
 *  editor offers a control only where the `PUT` would be accepted, and a key
 *  added to the catalog appears in it with no screen change. */
function present(
  key: OrgSettingKey,
  row: StoredRow | undefined,
  principal?: Parameters<typeof hasPermission>[0],
): OrgSettingRow & { editable: boolean; input: ReturnType<typeof describeOrgSettingInput> } {
  const def = ORG_SETTINGS[key]
  return {
    key,
    module: def.module,
    decision: def.decision,
    description: def.description,
    configured: row !== undefined,
    value: row?.value ?? null,
    updatedAt: row ? new Date(row.updatedAt).toISOString() : null,
    version: row?.version ?? null,
    editable: principal ? hasPermission(principal, def.module, 'e') : false,
    input: describeOrgSettingInput(key, def.schema),
  }
}

/** The organization's value for `key`, or `null` when it has not set one.
 *  Runs inside the caller's tenant transaction, so RLS scopes it. A stored
 *  value that no longer satisfies the key's schema (the catalog tightened
 *  after it was written) also reads as `null` rather than as a value the
 *  current code would refuse to accept. */
export async function readOrgSetting<K extends OrgSettingKey>(
  tx: Tx,
  orgId: string,
  key: K,
): Promise<OrgSettingValue<K> | null> {
  const [row] = await tx
    .select({ value: orgSettings.value })
    .from(orgSettings)
    .where(and(eq(orgSettings.orgId, orgId), eq(orgSettings.key, key)))
    .limit(1)
  if (!row) return null
  const parsed = ORG_SETTINGS[key].schema.safeParse(row.value)
  return parsed.success ? (parsed.data as OrgSettingValue<K>) : null
}

export function registerOrgSettingsRoutes(app: FastifyInstance, deps: OrgSettingsDeps): void {
  app.get('/org-settings', async (request) => {
    const principal = principalOf(request)
    const visible = (Object.keys(ORG_SETTINGS) as OrgSettingKey[]).filter((key) =>
      hasPermission(principal, ORG_SETTINGS[key].module, 'v'),
    )
    if (visible.length === 0) requirePermission(principal, 'settings', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx.select().from(orgSettings).where(eq(orgSettings.orgId, principal.orgId))
      const byKey = new Map(rows.map((row) => [row.key, row]))
      return { rows: visible.map((key) => present(key, byKey.get(key), principal)) }
    })
  })

  app.put<{ Params: { key: string } }>('/org-settings/:key', async (request) => {
    const principal = principalOf(request)
    const { key } = request.params
    if (!isOrgSettingKey(key)) throw notFound('Setting')
    const def = ORG_SETTINGS[key]
    requirePermission(principal, def.module, 'e')

    const body = orgSettingPut.safeParse(request.body)
    const parsed = body.success ? def.schema.safeParse(body.data.value) : body
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? `Invalid value for ${key}.`, 'value')
    }
    const value = parsed.data as unknown

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(orgSettings)
        .where(and(eq(orgSettings.orgId, principal.orgId), eq(orgSettings.key, key)))
        .limit(1)

      const [row] = before
        ? await tx
            .update(orgSettings)
            .set({ value, updatedAt: new Date(), updatedBy: principal.userId })
            .where(eq(orgSettings.id, before.id))
            .returning()
        : await tx
            .insert(orgSettings)
            .values({
              id: ulid(),
              orgId: principal.orgId,
              key,
              value,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })
            .returning()
      if (!row) throw notFound('Setting')

      await writeAudit(tx, {
        actor: principal,
        action: before ? 'update' : 'create',
        entity: 'org_setting',
        entityId: row.id,
        before: before ? { key, value: before.value } : undefined,
        after: { key, value: row.value },
        ...metaOf(request),
      })
      return present(key, row, principal)
    })
  })

  /** Returns a key to "not configured" (BLK-013 wave 2, pack AH). A decision
   *  set by mistake has to be undoable without inventing a replacement value;
   *  deleting the row is the only honest undo, and every screen that reads the
   *  key falls back to its stated "not configured" behaviour. Audited with the
   *  value it removed. */
  app.delete<{ Params: { key: string } }>('/org-settings/:key', async (request) => {
    const principal = principalOf(request)
    const { key } = request.params
    if (!isOrgSettingKey(key)) throw notFound('Setting')
    requirePermission(principal, ORG_SETTINGS[key].module, 'e')

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .delete(orgSettings)
        .where(and(eq(orgSettings.orgId, principal.orgId), eq(orgSettings.key, key)))
        .returning()
      if (before) {
        await writeAudit(tx, {
          actor: principal,
          action: 'delete',
          entity: 'org_setting',
          entityId: before.id,
          before: { key, value: before.value },
          ...metaOf(request),
        })
      }
      return present(key, undefined, principal)
    })
  })
}
