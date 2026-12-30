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
 *
 *  The rules live in `modules/customer-segments/customer-segments.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import {
  customerNotificationChannel,
  describeSegment,
  SEGMENT_PAGE_MAX,
  segmentCriteria,
  segmentPreviewBody,
  segmentUpsert,
  type SegmentMembersPage,
  type SegmentView,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as segmentsService from '../modules/customer-segments/customer-segments.service'
import type { SegmentRow } from '../modules/customer-segments/customer-segments.service'

const MODULE = 'crm'

function parse<T>(
  schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } } },
  body: unknown,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

function present(row: SegmentRow): SegmentView {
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

export function registerCustomerSegmentRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/crm/customer-segments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const rows = await withTenant(deps.db, principal, (tx) => segmentsService.listSegments(tx, principal))
    return { rows: rows.map(present) }
  })

  app.post('/crm/customer-segments/preview', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { criteria } = parse(segmentPreviewBody, request.body)
    return withTenant(deps.db, principal, (tx) => segmentsService.preview(tx, principal, criteria))
  })

  app.get('/crm/customer-segments/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    const { row, live } = await withTenant(deps.db, principal, (tx) => segmentsService.getSegment(tx, principal, id))
    return { segment: present(row), live }
  })

  app.post('/crm/customer-segments', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parse(segmentUpsert, request.body)
    if (input.expectedVersion !== undefined) throw badRequest('A new segment has no version to expect.', 'expectedVersion')

    const row = await withTenant(deps.db, principal, (tx) =>
      segmentsService.createSegment(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return present(row)
  })

  app.put('/crm/customer-segments/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    const input = parse(segmentUpsert, request.body)

    const updated = await withTenant(deps.db, principal, (tx) =>
      segmentsService.replaceSegment(tx, principal, id, input, metaOf(request)),
    )
    return present(updated)
  })

  app.delete('/crm/customer-segments/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'd')
    const { id } = request.params as { id: string }
    await withTenant(deps.db, principal, (tx) => segmentsService.deleteSegment(tx, principal, id, metaOf(request)))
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
    return withTenant(deps.db, principal, (tx) => segmentsService.members(tx, principal, id, page, pageSize))
  })

  app.post('/crm/customer-segments/:id/refresh', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    const updated = await withTenant(deps.db, principal, (tx) =>
      segmentsService.refreshSegment(tx, principal, id, metaOf(request)),
    )
    return present(updated)
  })

  app.get('/crm/customer-segments/:id/audience', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'x')
    const { id } = request.params as { id: string }
    const channelParsed = customerNotificationChannel.safeParse((request.query as { channel?: string } | undefined)?.channel)
    if (!channelParsed.success) throw badRequest('Choose a channel: email, sms or whatsapp.', 'channel')
    const channel = channelParsed.data

    return withTenant(deps.db, principal, (tx) =>
      segmentsService.audienceOf(tx, principal, id, channel, metaOf(request)),
    )
  })
}
