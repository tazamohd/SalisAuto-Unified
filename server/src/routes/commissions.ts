/** Commission configuration and the monthly statement (CC-07).
 *
 *  Rules are written here, gated on `hr`. Commission lines are derived by the
 *  accrual functions in `commissions.service.ts` (inside the invoice, job and
 *  credit-note transactions) and are exposed read-only: the statement is the per-employee net feed for a
 *  payroll run's allowances, never a client-supplied figure.
 *
 *  The rules live in `modules/commissions/commissions.service.ts` and the
 *  queries in `commissions.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import { commissionRuleCreate, commissionRuleUpdate, fieldHidden } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { count, meta, sarString } from '../present'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as commissions from '../modules/commissions/commissions.service'
import type { RuleRow } from '../modules/commissions/commissions.service'

const MODULE = 'hr'

/** A statement line is one person's pay, and so is the rate or the sum of a
 *  rule written for one employee: null for a role the salary rule hides. */
const payHidden = (principal: Principal) => fieldHidden('Employee salary', principal.role)

function presentRule(principal: Principal, row: RuleRow) {
  const hide = row.employeeId != null && payHidden(principal)
  return {
    ...meta(row),
    name: row.name,
    earnerRole: row.earnerRole,
    scope: row.scope,
    service: row.service ?? null,
    cannedJobId: row.cannedJobId ?? null,
    employeeId: row.employeeId ?? null,
    type: row.type,
    rateBps: hide ? null : (row.rateBps ?? null),
    fixedHalalas: hide || row.fixedHalalas == null ? null : count(row.fixedHalalas),
    base: row.base,
    trigger: row.trigger,
    active: row.active,
  }
}

export function registerCommissionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/commissions/rules', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const rows = await withTenant(deps.db, principal, (tx) => commissions.listRules(tx))
    return { rows: rows.map((row) => presentRule(principal, row)) }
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
    if (input.employeeId && payHidden(principal)) {
      throw forbidden('Your role cannot see salaries, so it cannot set one employee’s commission.', { en: 'Your role cannot see salaries, so it cannot set one employee’s commission.', ar: 'دورك لا يطّلع على الرواتب، لذا لا يمكنه تحديد عمولة موظف بعينه.' })
    }

    const row = await withTenant(deps.db, principal, (tx) =>
      commissions.createRule(tx, principal, input, metaOf(request)),
    )

    reply.code(201)
    return presentRule(principal, row)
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
    /* A rule can be moved onto or off one employee by a patch, so a role that
     * is not given pay changes no rule's amount or target; and nothing at all
     * on a rule that is one employee's, which `updateRule` refuses. */
    const { rateBps, fixedHalalas, employeeId, type } = parsed.data
    if (payHidden(principal) && [rateBps, fixedHalalas, employeeId, type].some((value) => value !== undefined)) {
      throw forbidden('Your role cannot see salaries, so it cannot change a commission amount.', { en: 'Your role cannot see salaries, so it cannot change a commission amount.', ar: 'دورك لا يطّلع على الرواتب، لذا لا يمكنه تغيير مبلغ العمولة.' })
    }

    const row = await withTenant(deps.db, principal, (tx) =>
      commissions.updateRule(tx, principal, id, parsed.data, metaOf(request), { payHidden: payHidden(principal) }),
    )
    return presentRule(principal, row)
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
    const period = query.period

    const rows = await withTenant(deps.db, principal, (tx) => commissions.statement(tx, period))
    return {
      period,
      rows: rows.map((row) => ({
        employeeId: row.employeeId,
        employeeName: row.employeeName,
        amountHalalas: payHidden(principal) ? null : row.net,
        amount: payHidden(principal) ? null : sarString(row.net),
      })),
    }
  })
}
