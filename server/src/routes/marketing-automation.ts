/** Marketing automation: rules, the audience each one resolves to, and a log
 *  of every run (BLK-013 wave 2, pack AG).
 *
 *  `Marketing-Automation` showed an honest gap naming a collection that did
 *  not exist. Two tables back it now (`drizzle/0044_crm_loyalty.sql`):
 *  `marketing_automation_rules` (trigger, its one parameter, channel,
 *  template, enabled) and `marketing_automation_runs` (append-only: what a run
 *  matched, what the transport accepted, and what it said).
 *
 *  **A run resolves a real audience, from columns that exist.**
 *
 *    inactive_days N   customers whose `last_visit_at` is more than N days ago
 *    after_visit N     customers whose last visit fell on the day N days ago
 *                      (the workshop's calendar day, Asia/Riyadh)
 *    service_due N     customers owning a vehicle whose `last_service_at` is
 *                      more than N days ago
 *    birthday          NOT resolvable: no table records a date of birth. A
 *                      birthday rule can be written, and running it is logged
 *                      as `unsupported_trigger` and answered 422 — never
 *                      pretended to have matched nobody.
 *
 *  A customer with no recorded visit is in no `inactive_days`/`after_visit`
 *  audience: an unknown visit date is unknown, not "long ago".
 *
 *  **Dispatch is A1 messaging (`integrations/messaging.ts`)**, one
 *  `kind: 'message'` dispatch per recipient, capped at `DISPATCH_CAP` per run
 *  (`matched` still reports the whole audience). Unconfigured — the default —
 *  refuses on the first message: the run is logged `refused_unconfigured` and
 *  the request answers 503 naming the missing settings. The mock transport
 *  logs `sent_mock` and flags the run `mock: true`. No status anywhere is
 *  `delivered`: this deployment cannot observe a delivery, and `accepted` — the
 *  status a live adapter would produce — means the provider took the request.
 *
 *  Nothing runs on a timer. There is no scheduler in this deployment, so a rule
 *  runs when staff run it; the screen says so rather than implying an engine.
 *
 *  RBAC: `crm` — view `v`, create a rule `c`, edit or run one `e` (a run
 *  sends messages, the same grant `POST /crm/campaigns/:id/send` requires).
 *
 *  The rules live in `modules/marketing-automation/marketing-automation.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { marketingAutomationRuleCreate, marketingAutomationRuleUpdate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { ApiError } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { IntegrationConfig } from '../integrations/config'
import type { MessagingTransport } from '../integrations/messaging'
import { iso, messagingState, messagingUnavailable, num, parseBody } from './crm-loyalty-common'
import * as automation from '../modules/marketing-automation/marketing-automation.service'
import type { RuleRow, RunRow } from '../modules/marketing-automation/marketing-automation.service'

export interface MarketingAutomationDeps {
  db: Database
  messaging: MessagingTransport
  config: IntegrationConfig
}

function presentRule(row: RuleRow) {
  return {
    id: row.id,
    name: row.name,
    trigger: row.trigger,
    triggerDays: row.triggerDays ?? null,
    channel: row.channel,
    template: row.template,
    enabled: row.enabled,
    version: row.version,
    createdAt: iso(row.createdAt) ?? '',
    updatedAt: iso(row.updatedAt) ?? '',
  }
}

function presentRun(row: RunRow) {
  return {
    id: row.id,
    ruleId: row.ruleId,
    status: row.status,
    matched: row.matched,
    dispatched: row.dispatched,
    mock: row.mock,
    detail: row.detail ?? null,
    createdAt: iso(row.createdAt) ?? '',
    createdBy: row.createdBy ?? null,
  }
}

export function registerMarketingAutomationRoutes(app: FastifyInstance, deps: MarketingAutomationDeps): void {
  app.get('/crm/automation/rules', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const { rules, lastRuns } = await withTenant(deps.db, principal, (tx) => automation.listRules(tx))
    return {
      messaging: messagingState(deps.config, deps.messaging),
      /* Nothing runs a rule on a timer in this deployment. */
      scheduler: false,
      rules: rules.map((rule) => {
        const run = lastRuns.get(rule.id)
        return {
          ...presentRule(rule),
          runs: num(run?.runs),
          lastRunStatus: run?.status ?? null,
          lastRunAt: iso(run?.created_at),
        }
      }),
    }
  })

  app.post('/crm/automation/rules', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const input = parseBody(marketingAutomationRuleCreate, request.body, 'Invalid automation rule.')
    const created = await withTenant(deps.db, principal, (tx) =>
      automation.createRule(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return presentRule(created)
  })

  app.patch('/crm/automation/rules/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const input = parseBody(marketingAutomationRuleUpdate, request.body, 'Invalid automation rule change.')
    const { id } = request.params as { id: string }
    const updated = await withTenant(deps.db, principal, (tx) =>
      automation.updateRule(tx, principal, id, input, metaOf(request)),
    )
    return presentRule(updated)
  })

  app.get('/crm/automation/runs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const ruleId = String((request.query as { ruleId?: unknown }).ruleId ?? '').trim()
    const found = await withTenant(deps.db, principal, (tx) => automation.listRuns(tx, ruleId))
    return { rows: found.map(presentRun) }
  })

  app.post('/crm/automation/rules/:id/run', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const { id } = request.params as { id: string }

    const outcome = await withTenant(deps.db, principal, (tx) =>
      automation.runRule(tx, principal, id, deps.messaging, request.log, metaOf(request)),
    )

    /* The run is logged either way; these answers come after it committed. */
    if (outcome.kind === 'unavailable') return messagingUnavailable(reply, request, outcome.error)
    if (outcome.kind === 'unsupported') {
      throw new ApiError('rule_violated', outcome.run.detail ?? 'This trigger cannot be resolved.')
    }
    if (outcome.kind === 'failed') {
      return reply.code(503).send({
        error: {
          code: 'external_dependency_unavailable',
          message: outcome.run.detail ?? 'The messaging transport failed.',
          requestId: request.id,
        },
      })
    }
    return presentRun(outcome.run)
  })
}
