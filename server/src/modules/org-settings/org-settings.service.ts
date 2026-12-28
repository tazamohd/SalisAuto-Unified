/** Organization and branch settings rules (BLK-013, pack P): who may change
 *  which row, the effective-settings resolution, and the create-or-update and
 *  revert under the optimistic-concurrency rules (D6).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns rows; the route presents them. Queries live in
 *  `org-settings.repository.ts`. The `settings` grant is checked in the route
 *  before any of this runs; the "why" — including why this is not the generic
 *  collection router — is written at the top of `routes/org-settings.ts`.
 */
import { ulid } from 'ulid'
import { BRANCH_SETTING_FIELDS, ORG_SETTING_FIELDS, type BusinessHoursDay, type SettingSource } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { orgSettings } from '../../db/schema'
import { DEFAULT_ORG_TIMEZONE } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, forbidden, notFound, versionConflict } from '../../http/errors'
import * as repo from './org-settings.repository'
import type { Row } from './org-settings.repository'

export type { Row } from './org-settings.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'org_setting'

/** The scopes `r_branch` narrows to one branch. Everything else — `all`,
 *  `org`, `platform` — is org-wide. */
const BRANCH_SCOPES: readonly string[] = ['branch', 'own', 'self', 'assigned', 'external']
export const orgWide = (p: Principal) => !BRANCH_SCOPES.includes(p.scope)

/** A branch-scoped principal acts on its own branch only. */
export function assertOwnBranch(principal: Principal, branchId: string): void {
  if (!orgWide(principal) && branchId !== principal.branchId) {
    throw forbidden({
      en: 'A branch-scoped role changes only its own branch settings.',
      ar: 'دورك مرتبط بفرع واحد، لذا يمكنك تغيير إعدادات فرعك فقط.',
    })
  }
}

/** The branch exists in the caller's org and is visible to them. Missing and
 *  another tenant's are the same answer: 404. */
async function assertBranch(tx: Tx, orgId: string, branchId: string): Promise<void> {
  const found = await repo.findBranch(tx, orgId, branchId)
  if (!found) throw notFound('Branch')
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

/* ─────────────────────────────────────────────────────────────── reads */

/** Resolution is whole-field — branch value, else org value, else null — and
 *  each field says which. `asked` is the branch the caller named, checked to
 *  exist; `branchId` is that or the caller's own. */
export async function effective(
  tx: Tx,
  principal: Principal,
  asked: string | null,
  branchId: string | null,
): Promise<{ settings: Record<string, unknown>; sources: Record<string, SettingSource>; branchId: string | null }> {
  if (asked !== null) await assertBranch(tx, principal.orgId, asked)
  const org = await repo.liveRow(tx, principal.orgId, null)
  const branch = branchId !== null ? await repo.liveRow(tx, principal.orgId, branchId) : undefined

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
}

export interface BookingClock {
  /** The workshop's own day and minute of it, now. */
  today: string
  minute: number
  /** The branch's opening hours; null when none are recorded. */
  hours: BusinessHoursDay[] | null
}

/** When the caller's branch is open, and what time it is there, for a customer
 *  booking a visit.
 *
 *  A customer (`self` scope) may not read `org_settings` (`r_self`,
 *  drizzle/0035): the row also holds invoice wording and switches that are not
 *  theirs. Opening hours are, so this one read runs at organization scope, which
 *  `p_tenant` still confines to `app.org_id`, and only the hours and the clock
 *  leave it — the way `orgDayForCaller` answers with the day. The caller's scope
 *  is put back before this returns, and a failure in between aborts the
 *  transaction. Await it on its own, never beside another query on the same
 *  transaction. */
export async function bookingClockForCaller(tx: Tx, principal: Principal, now = new Date()): Promise<BookingClock> {
  await repo.setScope(tx, 'all')
  const { settings } = await effective(tx, principal, null, principal.branchId)
  await repo.setScope(tx, principal.scope)

  const timeZone = (settings.timezone as string | null) ?? DEFAULT_ORG_TIMEZONE
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? '00'
  return {
    today: `${part('year')}-${part('month')}-${part('day')}`,
    minute: Number(part('hour')) * 60 + Number(part('minute')),
    hours: settings.businessHours as BusinessHoursDay[] | null,
  }
}

/** The org row and every override the caller may see. RLS narrows a manager
 *  to the org row plus their own branch's override. */
export async function adminView(tx: Tx, principal: Principal): Promise<{ org: Row | undefined; overrides: Row[] }> {
  const org = await repo.liveRow(tx, principal.orgId, null)
  const overrides = await repo.listBranchOverrides(tx, principal.orgId)
  return { org, overrides }
}

/* ────────────────────────────────────────────────────────────── writes */

/** Create-or-update one settings row under the version rules: an update of an
 *  existing row with no claimed version is a 409, creating the first row needs
 *  no claim (or `0`), and two racing first saves meet the partial unique index
 *  and the loser gets 409. */
async function upsert(
  tx: Tx,
  principal: Principal,
  branchId: string | null,
  values: Record<string, unknown>,
  claimed: number | null,
  meta: AuditMeta,
): Promise<{ row: Row; created: boolean }> {
  const before = await repo.liveRow(tx, principal.orgId, branchId, true)

  if (!before) {
    if (claimed !== null && claimed !== 0) throw versionConflict('These settings no longer exist — reload them.')
    let created: Row | undefined
    try {
      created = await repo.insertRow(tx, {
        ...values,
        id: ulid(),
        orgId: principal.orgId,
        branchId,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      } as typeof orgSettings.$inferInsert)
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
      ...meta,
    })
    return { row: created, created: true }
  }

  if (claimed === null) throw versionConflict('Reload the settings before saving.')
  const after = await repo.updateRowAtVersion(tx, before.id, claimed, { ...values, updatedBy: principal.userId })
  if (!after) throw versionConflict()
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: after.id,
    before: before as Record<string, unknown>,
    after: after as Record<string, unknown>,
    ...meta,
  })
  return { row: after, created: false }
}

/** Upsert the org defaults. Only an org-wide scope may; the route has checked
 *  `settings:e` and `orgWide` before the transaction opened. */
export function saveOrgDefaults(
  tx: Tx,
  principal: Principal,
  values: Record<string, unknown>,
  claimed: number | null,
  meta: AuditMeta = {},
): Promise<{ row: Row; created: boolean }> {
  return upsert(tx, principal, null, values, claimed, meta)
}

/** Upsert one branch's override, once the branch is known to exist. */
export async function saveBranchOverride(
  tx: Tx,
  principal: Principal,
  branchId: string,
  values: Record<string, unknown>,
  claimed: number | null,
  meta: AuditMeta = {},
): Promise<{ row: Row; created: boolean }> {
  await assertBranch(tx, principal.orgId, branchId)
  return upsert(tx, principal, branchId, values, claimed, meta)
}

/** Revert a branch to the org defaults: a soft delete of its override. */
export async function revertBranch(
  tx: Tx,
  principal: Principal,
  branchId: string,
  claimed: number | null,
  meta: AuditMeta = {},
): Promise<void> {
  await assertBranch(tx, principal.orgId, branchId)
  const before = await repo.liveRow(tx, principal.orgId, branchId, true)
  if (!before) throw notFound('Branch settings')
  if (claimed === null) throw versionConflict('Reload the settings before reverting them.')
  const after = await repo.softDeleteRowAtVersion(tx, before.id, claimed, principal.userId)
  if (!after) throw versionConflict()
  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: ENTITY,
    entityId: before.id,
    before: before as Record<string, unknown>,
    ...meta,
  })
}
