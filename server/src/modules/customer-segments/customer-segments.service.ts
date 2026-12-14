/** Customer segments' rules (V5-SEG): saving a segment's name and criteria,
 *  counting who matches, paging the members, and the consented audience.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns rows or the computed figures; the route presents them.
 *  Saved segments are read and written in `customer-segments.repository.ts`;
 *  who matches is computed by `crm/segments.ts`. The grants (`crm:v/c/e/d/x`)
 *  are checked by the route; the "why" is written at the top of
 *  `routes/customer-segments.ts`.
 */
import { ulid } from 'ulid'
import {
  describeSegment,
  segmentCriteria,
  type CustomerNotificationChannel,
  type SegmentAudience,
  type SegmentCriteria,
  type SegmentMembersPage,
  type SegmentPreview,
  type SegmentUpsert,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { audience, countMembers, listMembers, reachableCounts } from '../../crm/segments'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated, versionConflict } from '../../http/errors'
import * as repo from './customer-segments.repository'
import type { SegmentRow } from './customer-segments.repository'

export type { SegmentRow } from './customer-segments.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** How many members a preview or a segment's live read shows by name. */
const SAMPLE_SIZE = 10

async function load(tx: Tx, orgId: string, id: string): Promise<SegmentRow> {
  const row = await repo.findSegment(tx, orgId, id)
  if (!row) throw notFound('Segment')
  return row
}

/** The stored criteria of a segment, or a 422 saying it has none. */
function criteriaOf(row: SegmentRow): SegmentCriteria {
  const stored = segmentCriteria.safeParse(row.criteria)
  if (!stored.success) {
    throw ruleViolated('This segment has typed-in rules but no criteria, so nothing can be computed. Edit it and choose criteria.', 'criteria')
  }
  return stored.data
}

async function assertNameFree(tx: Tx, orgId: string, name: string, exceptId?: string): Promise<void> {
  const rows = await repo.listSegmentNames(tx, orgId)
  const taken = rows.some((r) => r.id !== exceptId && r.name.trim().toLowerCase() === name.trim().toLowerCase())
  if (taken) throw conflict(`A segment named "${name}" already exists.`)
}

/** The count, the reachable counts and a first page of names, in one go. */
async function liveFigures(tx: Tx, orgId: string, criteria: SegmentCriteria): Promise<SegmentPreview> {
  const [count, reachable, sample] = await Promise.all([
    countMembers(tx, orgId, criteria),
    reachableCounts(tx, orgId, criteria),
    listMembers(tx, orgId, criteria, { limit: SAMPLE_SIZE, offset: 0 }),
  ])
  return { count, reachable, sample }
}

/* ──────────────────────────────────────────────────────────────── reads */

export function listSegments(tx: Tx, principal: Principal): Promise<SegmentRow[]> {
  return repo.listSegments(tx, principal.orgId)
}

/** Evaluates criteria without saving anything. */
export function preview(tx: Tx, principal: Principal, criteria: SegmentCriteria): Promise<SegmentPreview> {
  return liveFigures(tx, principal.orgId, criteria)
}

/** One segment, with live figures when it has criteria (a legacy row has none
 *  and gets `live: null`). */
export async function getSegment(
  tx: Tx,
  principal: Principal,
  id: string,
): Promise<{ row: SegmentRow; live: SegmentPreview | null }> {
  const row = await load(tx, principal.orgId, id)
  const stored = segmentCriteria.safeParse(row.criteria)
  if (!stored.success) return { row, live: null }
  return { row, live: await liveFigures(tx, principal.orgId, stored.data) }
}

export async function members(
  tx: Tx,
  principal: Principal,
  id: string,
  page: number,
  pageSize: number,
): Promise<SegmentMembersPage> {
  const criteria = criteriaOf(await load(tx, principal.orgId, id))
  const [total, rows] = await Promise.all([
    countMembers(tx, principal.orgId, criteria),
    listMembers(tx, principal.orgId, criteria, { limit: pageSize, offset: (page - 1) * pageSize }),
  ])
  return { total, page, pageSize, rows }
}

/* ──────────────────────────────────────────────────────────────── writes */

/** Saves a new segment, counted at once. */
export async function createSegment(
  tx: Tx,
  principal: Principal,
  input: SegmentUpsert,
  meta: AuditMeta = {},
): Promise<SegmentRow> {
  await assertNameFree(tx, principal.orgId, input.name)
  const count = await countMembers(tx, principal.orgId, input.criteria)
  const created = await repo.insertSegment(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
    name: input.name.trim(),
    criteria: input.criteria,
    rules: null,
    memberCount: count,
    countedAt: new Date(),
  })
  if (!created) throw notFound('Segment')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'segment',
    entityId: created.id,
    after: { name: created.name, criteria: input.criteria, summary: describeSegment(input.criteria).en, memberCount: count },
    ...meta,
  })
  return created
}

/** Replaces the name and criteria at the expected version, and re-counts. */
export async function replaceSegment(
  tx: Tx,
  principal: Principal,
  id: string,
  input: SegmentUpsert,
  meta: AuditMeta = {},
): Promise<SegmentRow> {
  const before = await load(tx, principal.orgId, id)
  if (input.expectedVersion !== before.version) throw versionConflict()
  await assertNameFree(tx, principal.orgId, input.name, id)
  const count = await countMembers(tx, principal.orgId, input.criteria)
  const updated = await repo.updateSegmentAtVersion(tx, id, before.version, {
    name: input.name.trim(),
    criteria: input.criteria,
    rules: null,
    memberCount: count,
    countedAt: new Date(),
    updatedBy: principal.userId,
  })
  if (!updated) throw versionConflict()
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'segment',
    entityId: id,
    before: { name: before.name, criteria: before.criteria, rules: before.rules, memberCount: before.memberCount },
    after: { name: updated.name, criteria: input.criteria, summary: describeSegment(input.criteria).en, memberCount: count },
    ...meta,
  })
  return updated
}

export async function deleteSegment(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}): Promise<void> {
  const before = await load(tx, principal.orgId, id)
  await repo.softDeleteSegment(tx, id, principal.userId)
  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: 'segment',
    entityId: id,
    before: { name: before.name, criteria: before.criteria },
    ...meta,
  })
}

/** Re-takes the stored count. */
export async function refreshSegment(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}): Promise<SegmentRow> {
  const before = await load(tx, principal.orgId, id)
  const count = await countMembers(tx, principal.orgId, criteriaOf(before))
  const updated = await repo.updateSegment(tx, id, { memberCount: count, countedAt: new Date(), updatedBy: principal.userId })
  if (!updated) throw notFound('Segment')
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'segment',
    entityId: id,
    after: { command: 'refresh', memberCount: count, previous: before.memberCount },
    ...meta,
  })
  return updated
}

/** Who may be marketed to on `channel`, with addresses. It carries contact
 *  details in bulk, so every read is audited. */
export async function audienceOf(
  tx: Tx,
  principal: Principal,
  id: string,
  channel: CustomerNotificationChannel,
  meta: AuditMeta = {},
): Promise<SegmentAudience> {
  const criteria = criteriaOf(await load(tx, principal.orgId, id))
  const result = await audience(tx, principal.orgId, criteria, channel)
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'segment',
    entityId: id,
    after: { command: 'audience', channel, matched: result.matched, consented: result.consented, truncated: result.truncated },
    ...meta,
  })
  return result
}
