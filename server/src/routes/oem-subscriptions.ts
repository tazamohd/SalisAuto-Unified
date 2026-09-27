/** OEM Software Subscriptions (BLK-013) — the commercial terms of the OEM
 *  diagnostic tools in `oem_tools`.
 *
 *    GET   /integrations/oem-subscriptions/summary   totals (§A10)       settings:v
 *    POST  /integrations/oem-subscriptions           add a tool          settings:c
 *    PATCH /integrations/oem-subscriptions/:id       set its terms       settings:e
 *
 *  **Reuse, not duplication.** `oem_tools` already backs OEM Integrations
 *  (PRODUCTION_READY) and is served read-only by the `oemTools` collection;
 *  `drizzle/0043` added the terms to it as nullable columns. `expires_on` is
 *  the renewal date — writing `renewsOn` sets it and clears `expires_label`
 *  (the design's em-dash placeholder), so OEM Integrations shows the same real
 *  date this screen does rather than a second answer. The generic collection
 *  stays read-only: brand, tool, protocol and connection status are that
 *  screen's, and a generic PATCH would let this one rewrite them.
 *
 *  Gated on `settings`, the module `oemTools` already carries (owner/superadmin
 *  `vcedax`, manager `ve`, test). Nothing is widened.
 *
 *  **Counted only where recorded.** A tool with no seats recorded is not a tool
 *  with zero seats: `seats`/`seatsInUse`/`annualCost` sum over the tools that
 *  carry the figure, and `*Recorded` says how many that is.
 */
import { eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import type { z } from 'zod'
import { oemSubscriptionUpdate, oemToolCreate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { oemTools } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { findOne } from '../query'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'settings'

/** "Expiring soon" — the window the screen names. */
export const EXPIRING_WITHIN_DAYS = 30

function toolsDef() {
  const def = collectionByKey('oemTools')
  if (!def) throw new Error('collection "oemTools" is not registered')
  return def
}

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data as z.infer<T>
}

export function registerOemSubscriptionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/integrations/oem-subscriptions/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{
        tools: number
        with_terms: number
        active: number
        expiring: number
        expired: number
        seats: number | null
        seats_recorded: number
        seats_in_use: number | null
        seats_in_use_recorded: number
        annual_cost: number | string | null
        cost_recorded: number
      }>(
        tx,
        sql`
          select
            count(*)::int as tools,
            count(*) filter (where ${oemTools.subscriptionStatus} is not null)::int as with_terms,
            count(*) filter (where ${oemTools.subscriptionStatus} in ('active','trial'))::int as active,
            count(*) filter (where ${oemTools.subscriptionStatus} in ('active','trial')
                               and ${oemTools.expiresOn} is not null
                               and ${oemTools.expiresOn} >= (now() at time zone 'Asia/Riyadh')::date
                               and ${oemTools.expiresOn} <= (now() at time zone 'Asia/Riyadh')::date + ${EXPIRING_WITHIN_DAYS}::int)::int as expiring,
            count(*) filter (where ${oemTools.subscriptionStatus} = 'expired'
                               or (${oemTools.subscriptionStatus} in ('active','trial')
                                   and ${oemTools.expiresOn} < (now() at time zone 'Asia/Riyadh')::date))::int as expired,
            sum(${oemTools.seats})::int as seats,
            count(${oemTools.seats})::int as seats_recorded,
            sum(${oemTools.seatsInUse})::int as seats_in_use,
            count(${oemTools.seatsInUse})::int as seats_in_use_recorded,
            sum(${oemTools.annualCostHalalas}) filter (where ${oemTools.subscriptionStatus} in ('active','trial'))::bigint as annual_cost,
            count(${oemTools.annualCostHalalas}) filter (where ${oemTools.subscriptionStatus} in ('active','trial'))::int as cost_recorded
          from ${oemTools}
          where ${oemTools.deletedAt} is null
        `,
      )
      return {
        tools: totals?.tools ?? 0,
        withTerms: totals?.with_terms ?? 0,
        active: totals?.active ?? 0,
        expiringSoon: totals?.expiring ?? 0,
        expiringWithinDays: EXPIRING_WITHIN_DAYS,
        expired: totals?.expired ?? 0,
        /* Null when no tool records the figure — "not recorded", not zero. */
        seats: totals?.seats_recorded ? totals.seats : null,
        seatsRecorded: totals?.seats_recorded ?? 0,
        seatsInUse: totals?.seats_in_use_recorded ? totals.seats_in_use : null,
        seatsInUseRecorded: totals?.seats_in_use_recorded ?? 0,
        annualCostHalalas: totals?.cost_recorded ? Number(totals.annual_cost) : null,
        annualCostRecorded: totals?.cost_recorded ?? 0,
      }
    })
  })

  app.post('/integrations/oem-subscriptions', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parse(oemToolCreate, request.body)
    const created = await withTenant(deps.db, principal, async (tx) => {
      const id = ulid()
      const [row] = await tx
        .insert(oemTools)
        .values({
          id,
          orgId: principal.orgId,
          branchId: null,
          brand: input.brand,
          tool: input.tool,
          protocol: input.protocol ?? null,
          /* Nothing has connected it: the connection status is OEM
           * Integrations' to move, not this screen's. */
          status: 'available',
          seats: input.seats ?? null,
          seatsInUse: input.seatsInUse ?? null,
          annualCostHalalas: input.annualCostHalalas ?? null,
          subscriptionStatus: input.subscriptionStatus ?? null,
          expiresOn: input.renewsOn ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('OEM tool')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'oem_tool',
        entityId: id,
        after: row as unknown as Record<string, unknown>,
        ...metaOf(request),
      })
      return presentRow(toolsDef(), principal, row as unknown as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.patch('/integrations/oem-subscriptions/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parse(oemSubscriptionUpdate, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* Under the caller's RLS: another tenant's tool is a 404. */
      const before = await findOne(tx, toolsDef(), id)
      const values: Record<string, unknown> = { updatedBy: principal.userId }
      if ('seats' in input) values.seats = input.seats
      if ('seatsInUse' in input) values.seatsInUse = input.seatsInUse
      if ('annualCostHalalas' in input) values.annualCostHalalas = input.annualCostHalalas
      if ('subscriptionStatus' in input) values.subscriptionStatus = input.subscriptionStatus
      if ('renewsOn' in input) {
        values.expiresOn = input.renewsOn
        values.expiresLabel = null
      }
      /* The merged row must still fit — seats in use against the seats the
       * tool already records. A 422 here, not a CHECK-violation 500. */
      const seats = 'seats' in values ? (values.seats as number | null) : (before.seats as number | null)
      const inUse = 'seatsInUse' in values ? (values.seatsInUse as number | null) : (before.seatsInUse as number | null)
      if (seats != null && inUse != null && inUse > seats) {
        throw ruleViolated('Seats in use cannot exceed the seats licensed.', 'seatsInUse')
      }

      const [after] = await tx
        .update(oemTools)
        .set(values)
        .where(eq(oemTools.id, String(before.id)))
        .returning()
      if (!after) throw notFound('OEM tool')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'oem_tool',
        entityId: String(before.id),
        before,
        after: after as unknown as Record<string, unknown>,
        ...metaOf(request),
      })
      return presentRow(toolsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })
}
