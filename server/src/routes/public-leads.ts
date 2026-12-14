/** CAP-WEBSITE (Area 4): the staff side of the public marketing intake.
 *
 *  `POST /public/leads` is the only public write in the product: an anonymous
 *  visitor's message lands in `public_leads` and stops there. Until this file
 *  existed, **nothing read that table** — no route, no collection, no screen —
 *  so a lead captured on the marketing site never reached the CRM pipeline and
 *  never reached a person. This is that missing half:
 *
 *  - `GET /crm/public-leads` and `GET /crm/public-leads/:id` read the intake,
 *    behind the CRM module's view grant and inside the caller's tenant
 *    transaction, so row-level security decides which rows exist: a lead of
 *    another organization is **404**, never 403, because a 403 would confirm
 *    that it exists.
 *  - `POST /crm/public-leads/:id/promote` turns a triaged intake into a CRM
 *    `leads` row — the pipeline the sales team actually works — and records
 *    the link on the intake, which is what makes a replay a no-op.
 *
 *  Two refusals are deliberate:
 *
 *  1. **No consent, no promotion.** The intake records the visitor's agreement
 *     (`consent_given`, `consent_at`). A row without it cannot be promoted:
 *     the pipeline is an outreach surface, and working a contact that never
 *     agreed to be contacted is exactly the thing the consent capture is for.
 *     Rows that predate the consent column carry no agreement and are refused
 *     rather than assumed.
 *  2. **Twice is not twice.** The promotion is idempotent: the second call
 *     returns the lead the first one made, with 200 and `alreadyPromoted`,
 *     instead of creating a duplicate in the pipeline. The row is locked for
 *     the length of the transaction, so two concurrent calls cannot both pass
 *     the "not yet promoted" check.
 *
 *  Every promotion writes an audit row inside the same transaction as the
 *  change it records, filed under the organization that owns the intake (a
 *  platform operator's promotion belongs to the tenant, not to the operator's
 *  home tenant).
 */
import type { FastifyInstance } from 'fastify'
import { writeAudit } from '../audit/audit'
import { notePlatformRead } from '../audit/platform-reads'
import { publicLeads } from '../db/schema'
import { withTenant } from '../db/tenant'
import { metaOf, parseListQuery, principalOf } from '../http/context'
import { notFound, ruleViolated } from '../http/errors'
import { findOne, listRows } from '../query'
import { collectionByKey, type CollectionDef } from '../registry'
import { requirePermission } from '../security/permissions'
import { findLead, insertLeadFromIntake, loadIntake, markIntakePromoted } from '../services/public-leads-service'
import { meta } from '../present'
import { presentRow, type RouteDeps } from './collections'

/** The CRM lead collection, for the shape the promotion answers with. */
function leadDef() {
  const def = collectionByKey('leads')
  if (!def) throw new Error('collection "leads" is not registered')
  return def
}

function isoOrNull(value: Date | string | null | undefined): string | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** The intake as the staff side reads it.
 *
 *  Deliberately **not** a registry collection: `public_leads` is written by
 *  one unauthenticated route, has no generic writer and no screen of its own,
 *  so putting it in the registry would hand it a write surface it should not
 *  have. The read path still runs through `listRows` and `findOne`, so the
 *  soft-delete filter, the pagination envelope, the count ceiling, the search
 *  escaping and the cross-tenant 404 are the same ones every collection gets
 *  — this file adds the two things the intake needs and the registry does not
 *  model: the consent it carries and the CRM lead it was promoted into. */
const publicLeadDef: CollectionDef = {
  key: 'publicLeads',
  path: 'crm/public-leads',
  table: publicLeads,
  module: 'crm',
  entity: 'public_lead',
  search: ['name', 'email', 'phone', 'company'],
  sortable: ['createdAt', 'name', 'status'],
  filterable: ['status'],
  defaultSort: { column: 'createdAt', dir: 'desc' },
  present: (row) => ({
    ...meta(row as { id: string; version: number; createdAt: Date; updatedAt: Date }),
    name: row.name,
    email: row.email ?? '',
    phone: row.phone ?? '',
    company: row.company ?? '',
    message: row.message ?? '',
    source: row.source ?? '',
    status: row.status,
    /** Whether the visitor agreed to be contacted, and when. */
    consent: row.consentGiven === true,
    consentAt: isoOrNull(row.consentAt as Date | string | null | undefined),
    /** The CRM lead this intake became, when it has been promoted. */
    promotedLeadId: row.promotedLeadId ?? null,
    promotedAt: isoOrNull(row.promotedAt as Date | string | null | undefined),
  }),
}

export function registerPublicLeadRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ------------------------------------------------------------- the inbox */
  app.get('/crm/public-leads', async (request) => {
    const principal = principalOf(request)
    /* Reading the marketing inbox is a CRM act: whoever may see the pipeline
     * may see the leads that feed it. The refusal names the role, so the
     * caller learns what to ask for rather than only that it failed. */
    requirePermission(principal, 'crm', 'v')
    const query = parseListQuery(request.query)
    /* Soft-deleted rows are visible to whoever may delete, not to whoever may
     * merely view — the same rule the generic collection route applies. */
    if (query.includeDeleted) requirePermission(principal, 'crm', 'd')

    return withTenant(deps.db, principal, async (tx) => {
      const result = await listRows(tx, publicLeadDef, query)
      /* DEF-010: a platform read is audited per organization it returned. */
      notePlatformRead(request, publicLeadDef.entity, result.rows)
      return {
        rows: result.rows.map((row) => presentRow(publicLeadDef, principal, row)),
        page: result.page,
      }
    })
  })

  app.get('/crm/public-leads/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* `findOne` 404s a row of another tenant: RLS makes it invisible, and
       * a 403 would confirm that it exists. */
      const row = await findOne(tx, publicLeadDef, id)
      notePlatformRead(request, publicLeadDef.entity, [row])
      return presentRow(publicLeadDef, principal, row)
    })
  })

  /* --------------------------------------------------------- the promotion */
  app.post('/crm/public-leads/:id/promote', async (request, reply) => {
    const principal = principalOf(request)
    /* Promotion creates a CRM lead and edits the intake, so it needs both
     * grants — checked before the body is read, so an under-privileged caller
     * learns nothing about the shape. */
    requirePermission(principal, 'crm', 'c')
    requirePermission(principal, 'crm', 'e')

    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* Lock the intake for the length of the transaction, so two concurrent
       * promotions cannot both pass the "not yet promoted" check. */
      const intake = await loadIntake(tx, id, { forUpdate: true })

      /* Idempotent: a lead already promoted returns the CRM lead it became
       * rather than creating a second one — a replay is a no-op, not a 409. */
      if (intake.promotedLeadId) {
        const existing = await findLead(tx, intake.promotedLeadId)
        if (existing) {
          return {
            status: 200,
            body: {
              lead: presentRow(leadDef(), principal, existing as Record<string, unknown>),
              alreadyPromoted: true,
            },
          }
        }
        /* The CRM lead was removed after the promotion. The link stays, so the
         * intake is not promoted a second time into a second pipeline row. */
        throw ruleViolated(
          'This lead was already promoted into the CRM pipeline, and the CRM lead it points at has since been removed.',
          'id',
        )
      }

      /* A lead may only be worked once the visitor's agreement is on the
       * record. */
      if (!intake.consentGiven) {
        throw ruleViolated(
          'This submission carries no recorded consent to be contacted, so it cannot be promoted into the pipeline.',
          'consent',
        )
      }

      const created = await insertLeadFromIntake(tx, intake, principal)
      if (!created) throw notFound('Lead')
      const leadId = created.id

      const updated = await markIntakePromoted(tx, intake.id, leadId, principal)

      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'public_lead',
        entityId: intake.id,
        before: { status: intake.status, promotedLeadId: null },
        after: { status: updated?.status ?? 'promoted', promotedLeadId: leadId },
        reason: 'promoted into the CRM lead pipeline',
        source: 'api',
        /* Filed under the organization that owns the intake (DEF-010). */
        orgId: intake.orgId,
        branchId: intake.branchId,
        ...metaOf(request),
      })

      return {
        status: 201,
        body: {
          lead: presentRow(leadDef(), principal, created as Record<string, unknown>),
          alreadyPromoted: false,
        },
      }
    })

    reply.code(result.status)
    return result.body
  })
}
