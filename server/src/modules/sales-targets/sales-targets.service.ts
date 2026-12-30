/** Sales-target rules (V5-10): what counts as a sale, the period a target is
 *  measured over, the one-target-per-period rule, and the audited lifecycle —
 *  record, edit under the optimistic version lock, soft-delete.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the presented target or report. Queries live in
 *  `sales-targets.repository.ts`; the `invoices` grant is checked by the
 *  route.
 */
import { ulid } from 'ulid'
import type { SalesTargetCreate, SalesTargetUpdate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound } from '../../http/errors'
import { num } from '../finance/finance-statements.service'
import * as repo from './sales-targets.repository'
import type { SalesTargetRow } from './sales-targets.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The invoice statuses that are NOT a sale — the same exclusion the VAT
 *  return applies (`finance-reports.ts`). Named here so the rule is read, not
 *  implied, and echoed in the response. */
export const NON_SALE_STATUSES = ['draft', 'cancelled', 'pending_clearance', 'rejected'] as const

/** The tax time zone the revenue report reads dates in (`finance-reports.ts`,
 *  `TAX_TIME_ZONE`). Kept identical so a target's achievement lands an invoice
 *  in the same period the VAT return does. */
const TAX_TIME_ZONE = 'Asia/Riyadh'

function iso(value: Date | string | null): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

export interface Presented {
  id: string
  code: string
  periodStart: string
  periodEnd: string
  targetHalalas: number
  achievementHalalas: number
  varianceHalalas: number
  notes: string | null
  version: number
  createdAt: string | null
}

function present(row: SalesTargetRow, achievementHalalas: number): Presented {
  const target = num(row.targetHalalas)
  return {
    id: row.id,
    code: row.code,
    periodStart: String(row.periodStart),
    periodEnd: String(row.periodEnd),
    targetHalalas: target,
    achievementHalalas,
    varianceHalalas: achievementHalalas - target,
    notes: row.notes ?? null,
    version: row.version,
    createdAt: iso(row.createdAt),
  }
}

async function loadTarget(tx: Tx, ref: string, forUpdate = false): Promise<SalesTargetRow> {
  const row = await repo.findTarget(tx, ref, forUpdate)
  /* A target in another organization is invisible under RLS, so it is a 404 —
   * never a 403, which would confirm it exists. */
  if (!row) throw notFound('Sales target')
  return row
}

/** TGT-NNNN from the org's `document_sequences` counter, in the create's own
 *  transaction — the counter's row lock serialises two simultaneous creates
 *  so the second does not collide on `sales_targets_org_code_idx`. */
function nextCode(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'TGT', { yearly: false })
}

/** A second target for the same dates is refused before the unique index would
 *  turn it into a 500. */
async function assertNoTwin(
  tx: Tx,
  periodStart: string,
  periodEnd: string,
  exceptId: string | null,
): Promise<void> {
  const twin = await repo.findTwin(tx, periodStart, periodEnd, exceptId)
  if (twin) {
    throw conflict(`Sales target ${twin.code} already covers this period.`)
  }
}

/** The achievement for one period: the organisation's invoiced sales over it,
 *  by tax point, under the caller's RLS. One row, so a scalar. */
async function achievementFor(tx: Tx, periodStart: string, periodEnd: string): Promise<number> {
  return num(await repo.sumSales(tx, periodStart, periodEnd, NON_SALE_STATUSES, TAX_TIME_ZONE))
}

/** Every target, each with its achievement: the invoiced sales over the
 *  target's own period, by tax point, summed in SQL. The totals are summed
 *  here, over every target, never by the client over a page. */
export async function report(tx: Tx, principal: Principal) {
  const achieved = await repo.salesByTarget(tx, NON_SALE_STATUSES, TAX_TIME_ZONE)
  const achievedById = new Map(achieved.map((r) => [r.id, num(r.achieved)]))

  const list = await repo.listTargets(tx)

  const out = list.map((row) => present(row, achievedById.get(row.id) ?? 0))

  return {
    /* Invoices are read under RLS, so a branch-scoped caller's achievement
     * is its own branch's sales; an org/platform caller's is the whole org. */
    achievementScope: principal.scope === 'branch' ? 'branch' : 'organization',
    saleStatusesExcluded: NON_SALE_STATUSES,
    rows: out,
    totals: {
      count: out.length,
      targetHalalas: out.reduce((s, r) => s + r.targetHalalas, 0),
      achievementHalalas: out.reduce((s, r) => s + r.achievementHalalas, 0),
    },
  }
}

export async function createTarget(
  tx: Tx,
  principal: Principal,
  input: SalesTargetCreate,
  meta: AuditMeta = {},
): Promise<Presented> {
  await assertNoTwin(tx, input.periodStart, input.periodEnd, null)

  const row = await repo.insertTarget(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    code: await nextCode(tx),
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    targetHalalas: input.targetHalalas,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw new Error('sales target insert returned nothing')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'sales_target',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return present(row, await achievementFor(tx, input.periodStart, input.periodEnd))
}

export async function updateTarget(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: SalesTargetUpdate,
  meta: AuditMeta = {},
): Promise<Presented> {
  const before = await loadTarget(tx, ref, true)
  if (before.version !== input.version) {
    throw conflict('This sales target changed since you loaded it.')
  }
  const periodStart = input.periodStart ?? String(before.periodStart)
  const periodEnd = input.periodEnd ?? String(before.periodEnd)
  if (periodStart > periodEnd) {
    throw badRequest('The period must end on or after the day it starts.', 'periodEnd')
  }
  if (periodStart !== String(before.periodStart) || periodEnd !== String(before.periodEnd)) {
    await assertNoTwin(tx, periodStart, periodEnd, before.id)
  }

  const after = await repo.updateTarget(tx, before, {
    periodStart,
    periodEnd,
    ...(input.targetHalalas !== undefined ? { targetHalalas: input.targetHalalas } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This sales target changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'sales_target',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
  return present(after, await achievementFor(tx, periodStart, periodEnd))
}

/** A soft delete: the row stays for the audit trail, out of every read behind
 *  `deleted_at is null`. */
export async function deleteTarget(tx: Tx, principal: Principal, ref: string, meta: AuditMeta = {}): Promise<void> {
  const before = await loadTarget(tx, ref, true)
  const after = await repo.softDeleteTarget(tx, before, principal.userId)
  if (!after) throw conflict('This sales target changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: 'sales_target',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
}
