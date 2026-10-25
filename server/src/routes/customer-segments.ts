/** Saved customer segments (V5-SEG) — structured, computed audiences.
 *
 *    GET    /crm/customer-segments                 the saved segments (crm:v)
 *    GET    /crm/customer-segments/:id             one, with live counts (crm:v)
 *    POST   /crm/customer-segments                 create; counted at once (crm:c)
 *    PUT    /crm/customer-segments/:id             replace name + criteria (crm:e)
 *    DELETE /crm/customer-segments/:id             soft delete (crm:d)
 *    POST   /crm/customer-segments/preview         evaluate criteria, save nothing (crm:v)
 *    GET    /crm/customer-segments/:id/members     who matches, paged (crm:v)
 *    POST   /crm/customer-segments/:id/refresh     re-take the stored count (crm:e)
 *    GET    /crm/customer-segments/:id/audience    who may be marketed to on a
 *                                                  channel, with addresses (crm:x)
 *
 *  The table is the existing `segments` (a design fixture until now: a typed
 *  free-text rule and a typed count). A legacy row has no `criteria`; it is
 *  listed, labelled as not computed, and becomes real when saved with criteria.
 *
 *  **Consent is applied in the audience, and said so.** Members are whoever
 *  matches the filters. The audience is the subset a workshop may market to on a
 *  channel under PDPL: newest consent a grant, marketing not switched off. It
 *  carries phone numbers and e-mail addresses in bulk, so it needs the export
 *  grant (`crm:x`), is capped, and is audited.
 *
 *  **This does not send anything.** Dispatching a campaign to an audience is a
 *  separate decision about messaging providers; nothing here calls one.
 */
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { and, asc, eq, isNull } from 'drizzle-orm'
import {
  customerNotificationChannel,
  describeSegment,
  SEGMENT_PAGE_MAX,
  segmentCriteria,
  segmentPreviewBody,
  segmentUpsert,
  type SegmentCriteria,
  type SegmentMembersPage,
  type SegmentPreview,
  type SegmentView,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { audience, countMembers, listMembers, reachableCounts } from '../crm/segments'
import { segments } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated, versionConflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'crm'
const SAMPLE_SIZE = 10

type Row = typeof segments.$inferSelect

function parse<T>(
  schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: Array<string | number> }> } } },
  body: unknown,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

function present(row: Row): SegmentView {
  const stored = segmentCriteria.safeParse(row.criteria)
  const criteria = stored.success ? stored.data : null
  return {
    id: row.id,
    name: row.name,
    criteria,
    legacyRules: criteria ? null : row.rules,
    memberCount: row.memberCount,
    countedAt: row.countedAt ? row.countedAt.toISOString() : null,
    version: row.version,
    summary: criteria ? describeSegment(criteria) : null,
  }
}

async function load(tx: Tx, orgId: string, id: string): Promise<Row> {
  const [row] = await tx
    .select()
    .from(segments)
    .where(and(eq(segments.id, id), eq(segments.orgId, orgId), isNull(segments.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Segment')
  return row
}

/** The stored criteria of a segment, or a 422 saying it has none. */
function criteriaOf(row: Row): SegmentCriteria {
  const stored = segmentCriteria.safeParse(row.criteria)
  if (!stored.success) {
    throw ruleViolated('This segment has typed-in rules but no criteria, so nothing can be computed. Edit it and choose criteria.', 'criteria')
  }
  return stored.data
}

async function assertNameFree(tx: Tx, orgId: string, name: string, exceptId?: string): Promise<void> {
  const rows = await tx
    .select({ id: segments.id, name: segments.name })
    .from(segments)
    .where(and(eq(segments.orgId, orgId), isNull(segments.deletedAt)))
  const taken = rows.some((r) => r.id !== exceptId && r.name.trim().toLowerCase() === name.trim().toLowerCase())
  if (taken) throw conflict(`A segment named "${name}" already exists.`)
}

export function registerCustomerSegmentRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/crm/customer-segments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx
        .select()
        .from(segments)
        .where(and(eq(segments.orgId, principal.orgId), isNull(segments.deletedAt)))
        .orderBy(asc(segments.createdAt), asc(segments.id)),
    )
    return { rows: rows.map(present) }
  })

  app.post('/crm/customer-segments/preview', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { criteria } = parse(segmentPreviewBody, request.body)
    return withTenant(deps.db, principal, async (tx): Promise<SegmentPreview> => {
      const [count, reachable, sample] = await Promise.all([
        countMembers(tx, principal.orgId, criteria),
        reachableCounts(tx, principal.orgId, criteria),
        listMembers(tx, principal.orgId, criteria, { limit: SAMPLE_SIZE, offset: 0 }),
      ])
      return { count, reachable, sample }
    })
  })

  app.get('/crm/customer-segments/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await load(tx, principal.orgId, id)
      const view = present(row)
      if (!view.criteria) return { segment: view, live: null }
      const [count, reachable, sample] = await Promise.all([
        countMembers(tx, principal.orgId, view.criteria),
        reachableCounts(tx, principal.orgId, view.criteria),
        listMembers(tx, principal.orgId, view.criteria, { limit: SAMPLE_SIZE, offset: 0 }),
      ])
      return { segment: view, live: { count, reachable, sample } satisfies SegmentPreview }
    })
  })

  app.post('/crm/customer-segments', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parse(segmentUpsert, request.body)
    if (input.expectedVersion !== undefined) throw badRequest('A new segment has no version to expect.', 'expectedVersion')

    const row = await withTenant(deps.db, principal, async (tx) => {
      await assertNameFree(tx, principal.orgId, input.name)
      const count = await countMembers(tx, principal.orgId, input.criteria)
      const [created] = await tx
        .insert(segments)
        .values({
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
        .returning()
      if (!created) throw notFound('Segment')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'segment',
        entityId: created.id,
        after: { name: created.name, criteria: input.criteria, summary: describeSegment(input.criteria).en, memberCount: count },
        ...metaOf(request),
      })
      return created
    })
    reply.code(201)
    return present(row)
  })

  app.put('/crm/customer-segments/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    const input = parse(segmentUpsert, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const before = await load(tx, principal.orgId, id)
      if (input.expectedVersion !== before.version) throw versionConflict()
      await assertNameFree(tx, principal.orgId, input.name, id)
      const count = await countMembers(tx, principal.orgId, input.criteria)
      const [updated] = await tx
        .update(segments)
        .set({
          name: input.name.trim(),
          criteria: input.criteria,
          rules: null,
          memberCount: count,
          countedAt: new Date(),
          updatedBy: principal.userId,
        })
        .where(and(eq(segments.id, id), eq(segments.version, before.version)))
        .returning()
      if (!updated) throw versionConflict()
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'segment',
        entityId: id,
        before: { name: before.name, criteria: before.criteria, rules: before.rules, memberCount: before.memberCount },
        after: { name: updated.name, criteria: input.criteria, summary: describeSegment(input.criteria).en, memberCount: count },
        ...metaOf(request),
      })
      return present(updated)
    })
  })

  app.delete('/crm/customer-segments/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'd')
    const { id } = request.params as { id: string }
    await withTenant(deps.db, principal, async (tx) => {
      const before = await load(tx, principal.orgId, id)
      await tx.update(segments).set({ deletedAt: new Date(), updatedBy: principal.userId }).where(eq(segments.id, id))
      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'segment',
        entityId: id,
        before: { name: before.name, criteria: before.criteria },
        ...metaOf(request),
      })
    })
    reply.code(204)
    return null
  })

  app.get('/crm/customer-segments/:id/members', async (request): Promise<SegmentMembersPage> => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    const query = (request.query ?? {}) as { page?: string; pageSize?: string }
    const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1)
    const pageSize = Math.min(SEGMENT_PAGE_MAX, Math.max(1, Number.parseInt(query.pageSize ?? '25', 10) || 25))
    return withTenant(deps.db, principal, async (tx) => {
      const criteria = criteriaOf(await load(tx, principal.orgId, id))
      const [total, rows] = await Promise.all([
        countMembers(tx, principal.orgId, criteria),
        listMembers(tx, principal.orgId, criteria, { limit: pageSize, offset: (page - 1) * pageSize }),
      ])
      return { total, page, pageSize, rows }
    })
  })

  app.post('/crm/customer-segments/:id/refresh', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const before = await load(tx, principal.orgId, id)
      const count = await countMembers(tx, principal.orgId, criteriaOf(before))
      const [updated] = await tx
        .update(segments)
        .set({ memberCount: count, countedAt: new Date(), updatedBy: principal.userId })
        .where(eq(segments.id, id))
        .returning()
      if (!updated) throw notFound('Segment')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'segment',
        entityId: id,
        after: { command: 'refresh', memberCount: count, previous: before.memberCount },
        ...metaOf(request),
      })
      return present(updated)
    })
  })

  app.get('/crm/customer-segments/:id/audience', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'x')
    const { id } = request.params as { id: string }
    const channelParsed = customerNotificationChannel.safeParse((request.query as { channel?: string } | undefined)?.channel)
    if (!channelParsed.success) throw badRequest('Choose a channel: email, sms or whatsapp.', 'channel')
    const channel = channelParsed.data

    return withTenant(deps.db, principal, async (tx) => {
      const criteria = criteriaOf(await load(tx, principal.orgId, id))
      const result = await audience(tx, principal.orgId, criteria, channel)
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'segment',
        entityId: id,
        after: { command: 'audience', channel, matched: result.matched, consented: result.consented, truncated: result.truncated },
        ...metaOf(request),
      })
      return result
    })
  })
}
