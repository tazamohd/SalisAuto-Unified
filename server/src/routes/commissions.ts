/** Commission configuration and the monthly statement (CC-07).
 *
 *  Rules are written here, gated on `hr`. Commission lines are derived by
 *  `server/src/commissions.ts` (inside the invoice/job/credit-note transactions)
 *  and are exposed read-only: the statement is the per-employee net feed for a
 *  payroll run's allowances, never a client-supplied figure.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { commissionRuleCreate, commissionRuleUpdate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { commissionLines, commissionRules } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { count, meta, sarString } from '../present'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'hr'

function presentRule(row: typeof commissionRules.$inferSelect) {
  return {
    ...meta(row),
    name: row.name,
    earnerRole: row.earnerRole,
    scope: row.scope,
    service: row.service ?? null,
    cannedJobId: row.cannedJobId ?? null,
    employeeId: row.employeeId ?? null,
    type: row.type,
    rateBps: row.rateBps ?? null,
    fixedHalalas: row.fixedHalalas == null ? null : count(row.fixedHalalas),
    base: row.base,
    trigger: row.trigger,
    active: row.active,
  }
}

function validateRule(input: {
  scope: string
  service?: string | null
  cannedJobId?: string | null
  type: string
  rateBps?: number | null
  fixedHalalas?: number | null
}): void {
  if (input.scope === 'service' && !input.service) throw badRequest('A service rule must name a service.', 'service')
  if (input.scope === 'canned_job' && !input.cannedJobId) throw badRequest('A canned-job rule must name a canned job.', 'cannedJobId')
  if (input.scope === 'role' && (input.service || input.cannedJobId)) {
    throw badRequest('A role rule carries no service or canned job.', 'scope')
  }
  if (input.type === 'percentage' && input.rateBps == null) throw badRequest('A percentage rule needs rateBps.', 'rateBps')
  if (input.type === 'fixed' && input.fixedHalalas == null) throw badRequest('A fixed rule needs fixedHalalas.', 'fixedHalalas')
}

async function loadRule(tx: Tx, ref: string, forUpdate = false): Promise<typeof commissionRules.$inferSelect> {
  const base = tx
    .select()
    .from(commissionRules)
    .where(and(isNull(commissionRules.deletedAt), sql`(${commissionRules.id} = ${ref})`))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Commission rule')
  return row
}

export function registerCommissionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/commissions/rules', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(commissionRules)
        .where(isNull(commissionRules.deletedAt))
        .orderBy(commissionRules.createdAt)
      return { rows: rows.map(presentRule) }
    })
  })

  app.post('/commissions/rules', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = commissionRuleCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid commission rule.', issue?.path.join('.'))
    }
    const input = parsed.data
    validateRule(input)

    const created = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .insert(commissionRules)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          name: input.name,
          earnerRole: input.earnerRole,
          scope: input.scope,
          service: input.service ?? null,
          cannedJobId: input.cannedJobId ?? null,
          employeeId: input.employeeId ?? null,
          type: input.type,
          rateBps: input.rateBps ?? null,
          fixedHalalas: input.fixedHalalas ?? null,
          base: input.base,
          trigger: input.trigger,
          active: input.active,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Commission rule')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'commission_rule',
        entityId: row.id,
        after: row as Record<string, unknown>,
        ...metaOf(request),
      })
      return presentRule(row)
    })

    reply.code(201)
    return created
  })

  app.patch('/commissions/rules/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = commissionRuleUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid commission rule.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRule(tx, id, true)
      const merged = {
        scope: parsed.data.scope ?? before.scope,
        service: parsed.data.service !== undefined ? parsed.data.service : before.service,
        cannedJobId: parsed.data.cannedJobId !== undefined ? parsed.data.cannedJobId : before.cannedJobId,
        type: parsed.data.type ?? before.type,
        rateBps: parsed.data.rateBps !== undefined ? parsed.data.rateBps : before.rateBps,
        fixedHalalas: parsed.data.fixedHalalas !== undefined ? parsed.data.fixedHalalas : before.fixedHalalas,
      }
      validateRule(merged)

      const patch: Record<string, unknown> = { updatedBy: principal.userId }
      if (parsed.data.name !== undefined) patch.name = parsed.data.name
      if (parsed.data.earnerRole !== undefined) patch.earnerRole = parsed.data.earnerRole
      if (parsed.data.scope !== undefined) patch.scope = parsed.data.scope
      if (parsed.data.service !== undefined) patch.service = parsed.data.service ?? null
      if (parsed.data.cannedJobId !== undefined) patch.cannedJobId = parsed.data.cannedJobId ?? null
      if (parsed.data.employeeId !== undefined) patch.employeeId = parsed.data.employeeId ?? null
      if (parsed.data.type !== undefined) patch.type = parsed.data.type
      if (parsed.data.rateBps !== undefined) patch.rateBps = parsed.data.rateBps ?? null
      if (parsed.data.fixedHalalas !== undefined) patch.fixedHalalas = parsed.data.fixedHalalas ?? null
      if (parsed.data.base !== undefined) patch.base = parsed.data.base
      if (parsed.data.trigger !== undefined) patch.trigger = parsed.data.trigger
      if (parsed.data.active !== undefined) patch.active = parsed.data.active

      const [after] = await tx
        .update(commissionRules)
        .set(patch)
        .where(and(eq(commissionRules.id, before.id), eq(commissionRules.version, before.version)))
        .returning()
      if (!after) throw conflict('This commission rule changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'commission_rule',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
      return presentRule(after)
    })
  })

  /** The monthly statement: one row per employee, net commission for the
   *  period (accruals minus reversals). This is the figure an HR operator feeds
   *  into that period's payroll-line allowances. */
  app.get('/commissions/statement', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = request.query as { period?: string }
    if (!query.period || !/^\d{4}-\d{2}$/.test(query.period)) {
      throw badRequest('period is required as YYYY-MM.', 'period')
    }

    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({
          employeeId: commissionLines.employeeId,
          employeeName: commissionLines.employeeName,
          net: sql<string>`coalesce(sum(${commissionLines.amountHalalas}), 0)`,
        })
        .from(commissionLines)
        .where(
          and(
            eq(commissionLines.period, query.period as string),
            isNull(commissionLines.deletedAt),
          ),
        )
        .groupBy(commissionLines.employeeId, commissionLines.employeeName)
        .orderBy(commissionLines.employeeName)
      return {
        period: query.period,
        rows: rows.map((row) => ({
          employeeId: row.employeeId,
          employeeName: row.employeeName,
          amountHalalas: Number(row.net),
          amount: sarString(Number(row.net)),
        })),
      }
    })
  })
}
