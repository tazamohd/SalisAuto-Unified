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
 */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { marketingAutomationRuleCreate, marketingAutomationRuleUpdate, renderAutomationTemplate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { customers, marketingAutomationRules, marketingAutomationRuns, vehicles } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { ApiError, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { IntegrationConfig } from '../integrations/config'
import { MessagingUnavailable, type MessagingChannel, type MessagingTransport } from '../integrations/messaging'
import { partitionRecipientsInTx, type ContactChannel } from '../notify/customer-preferences'
import { iso, messagingState, messagingUnavailable, num, parseBody, rows } from './crm-loyalty-common'

export interface MarketingAutomationDeps {
  db: Database
  messaging: MessagingTransport
  config: IntegrationConfig
}

/** The most messages one run dispatches. `matched` still counts everyone. */
export const DISPATCH_CAP = 200

type RuleRow = typeof marketingAutomationRules.$inferSelect
type RunRow = typeof marketingAutomationRuns.$inferSelect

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

async function loadRule(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<RuleRow> {
  const base = tx
    .select()
    .from(marketingAutomationRules)
    .where(and(eq(marketingAutomationRules.id, id), isNull(marketingAutomationRules.deletedAt)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  const row = found[0]
  if (!row) throw notFound('Automation rule')
  return row
}

interface Recipient {
  id: string
  name: string
  phone: string
}

/** The audience a rule resolves to, under the caller's RLS: `matched` over
 *  everyone, `recipients` the first `DISPATCH_CAP` of them. Null for a trigger
 *  with nothing to resolve against. */
async function resolveAudience(tx: Tx, rule: RuleRow): Promise<{ matched: number; recipients: Recipient[] } | null> {
  const days = rule.triggerDays ?? 0
  let predicate
  switch (rule.trigger) {
    case 'inactive_days':
      predicate = sql`c.last_visit_at is not null and c.last_visit_at < now() - make_interval(days => ${days})`
      break
    case 'after_visit':
      predicate = sql`c.last_visit_at is not null
        and (c.last_visit_at at time zone 'Asia/Riyadh')::date
            = ((now() at time zone 'Asia/Riyadh')::date - ${days}::int)`
      break
    case 'service_due':
      predicate = sql`exists (
        select 1 from ${vehicles} v
         where v.customer_id = c.id and v.deleted_at is null
           and v.last_service_at is not null
           and v.last_service_at < now() - make_interval(days => ${days}))`
      break
    default:
      return null
  }
  const [count] = await rows<{ matched: number }>(
    tx,
    sql`select count(*)::int as matched from ${customers} c where c.deleted_at is null and ${predicate}`,
  )
  const recipients = await rows<Recipient>(
    tx,
    sql`select c.id, c.name, c.phone from ${customers} c
         where c.deleted_at is null and ${predicate}
         order by c.id
         limit ${DISPATCH_CAP}`,
  )
  return { matched: num(count?.matched), recipients }
}

type RunOutcome =
  | { kind: 'ok'; run: RunRow }
  | { kind: 'unavailable'; run: RunRow; error: MessagingUnavailable }
  | { kind: 'unsupported'; run: RunRow }
  | { kind: 'failed'; run: RunRow }

export function registerMarketingAutomationRoutes(app: FastifyInstance, deps: MarketingAutomationDeps): void {
  app.get('/crm/automation/rules', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const rules = await tx
        .select()
        .from(marketingAutomationRules)
        .where(isNull(marketingAutomationRules.deletedAt))
        .orderBy(desc(marketingAutomationRules.createdAt))
        .limit(200)
      const last = await rows<{ rule_id: string; status: string; created_at: string | Date; runs: number }>(
        tx,
        sql`
          select distinct on (rule_id) rule_id, status, created_at,
                 count(*) over (partition by rule_id)::int as runs
            from ${marketingAutomationRuns}
           order by rule_id, created_at desc, id desc
        `,
      )
      const byRule = new Map(last.map((row) => [row.rule_id, row]))
      return {
        messaging: messagingState(deps.config, deps.messaging),
        /* Nothing runs a rule on a timer in this deployment. */
        scheduler: false,
        rules: rules.map((rule) => {
          const run = byRule.get(rule.id)
          return {
            ...presentRule(rule),
            runs: num(run?.runs),
            lastRunStatus: run?.status ?? null,
            lastRunAt: iso(run?.created_at),
          }
        }),
      }
    })
  })

  app.post('/crm/automation/rules', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const input = parseBody(marketingAutomationRuleCreate, request.body, 'Invalid automation rule.')
    const created = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .insert(marketingAutomationRules)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          name: input.name,
          trigger: input.trigger,
          triggerDays: input.trigger === 'birthday' ? null : (input.triggerDays ?? null),
          channel: input.channel,
          template: input.template,
          enabled: input.enabled ?? true,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Automation rule')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'automation_rule',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRule(row)
    })
    reply.code(201)
    return created
  })

  app.patch('/crm/automation/rules/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const input = parseBody(marketingAutomationRuleUpdate, request.body, 'Invalid automation rule change.')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const rule = await loadRule(tx, id, { forUpdate: true })
      if (input.triggerDays !== undefined && rule.trigger === 'birthday') {
        throw conflict('A birthday rule takes no number of days.')
      }
      const [updated] = await tx
        .update(marketingAutomationRules)
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.triggerDays !== undefined ? { triggerDays: input.triggerDays } : {}),
          ...(input.channel !== undefined ? { channel: input.channel } : {}),
          ...(input.template !== undefined ? { template: input.template } : {}),
          ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
          updatedBy: principal.userId,
        })
        .where(eq(marketingAutomationRules.id, rule.id))
        .returning()
      if (!updated) throw notFound('Automation rule')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'automation_rule',
        entityId: rule.id,
        before: rule,
        after: updated,
        ...metaOf(request),
      })
      return presentRule(updated)
    })
  })

  app.get('/crm/automation/runs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const ruleId = String((request.query as { ruleId?: unknown }).ruleId ?? '').trim()
    return withTenant(deps.db, principal, async (tx) => {
      const found = await tx
        .select()
        .from(marketingAutomationRuns)
        .where(ruleId ? eq(marketingAutomationRuns.ruleId, ruleId) : undefined)
        .orderBy(desc(marketingAutomationRuns.createdAt), desc(marketingAutomationRuns.id))
        .limit(100)
      return { rows: found.map(presentRun) }
    })
  })

  app.post('/crm/automation/rules/:id/run', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const { id } = request.params as { id: string }

    const outcome = await withTenant(deps.db, principal, async (tx): Promise<RunOutcome> => {
      /* Locked, so two clicks on Run cannot dispatch the same audience twice
       * concurrently; the second waits and runs after the first is logged. */
      const rule = await loadRule(tx, id, { forUpdate: true })
      if (!rule.enabled) throw conflict('This rule is disabled; enable it before running it.')

      const runId = ulid()
      const record = async (values: {
        status: RunRow['status']
        matched: number
        dispatched: number
        mock: boolean
        detail: string
      }): Promise<RunRow> => {
        const [run] = await tx
          .insert(marketingAutomationRuns)
          .values({
            id: runId,
            orgId: principal.orgId,
            ruleId: rule.id,
            ...values,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!run) throw notFound('Automation run')
        await writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'automation_rule',
          entityId: rule.id,
          after: { command: 'run', runId, status: values.status, matched: values.matched, dispatched: values.dispatched, mock: values.mock },
          ...metaOf(request),
        })
        return run
      }

      const audience = await resolveAudience(tx, rule)
      if (!audience) {
        return {
          kind: 'unsupported',
          run: await record({
            status: 'unsupported_trigger',
            matched: 0,
            dispatched: 0,
            mock: false,
            detail: 'No customer record carries a date of birth, so a birthday audience cannot be resolved.',
          }),
        }
      }
      if (audience.matched === 0) {
        return {
          kind: 'ok',
          run: await record({ status: 'no_audience', matched: 0, dispatched: 0, mock: false, detail: 'No customer matched this rule.' }),
        }
      }

      let dispatched = 0
      let mock = true
      const cappedNote =
        audience.matched > audience.recipients.length
          ? ` ${audience.matched - audience.recipients.length} matched customers beyond the ${DISPATCH_CAP}-message cap were not messaged.`
          : ''

      /* MM-08: an opt-out is checked before every single dispatch, not once for
       * the audience — a run's audience is a query about visits, and a customer
       * who switches their preference off between the audience query and the
       * send must not be messaged. The partition is the same one the customer's
       * own portal screen writes: marketing needs a recorded consent grant, and
       * the newest decision wins, so a withdrawal is never shadowed by the grant
       * before it. */
      const { allowed, refused } = await partitionRecipientsInTx(tx, {
        customerIds: audience.recipients.map((recipient) => recipient.id),
        channel: rule.channel as ContactChannel,
        event: 'marketing',
      })
      const refusedNote =
        refused.size > 0
          ? ` ${refused.size} matched customer${refused.size === 1 ? '' : 's'} were not messaged because they have not consented to marketing on ${rule.channel}.`
          : ''

      for (const recipient of audience.recipients) {
        if (!allowed.has(recipient.id)) continue
        try {
          const result = await deps.messaging.dispatch({
            kind: 'message',
            channel: rule.channel as MessagingChannel,
            to: recipient.phone,
            body: renderAutomationTemplate(rule.template, { name: recipient.name }),
            reference: { entity: 'automation_run', id: runId },
          })
          dispatched += 1
          mock = mock && result.mock
        } catch (error) {
          if (error instanceof MessagingUnavailable) {
            return {
              kind: 'unavailable',
              error,
              run: await record({
                status: 'refused_unconfigured',
                matched: audience.matched,
                dispatched,
                mock: false,
                detail: `The messaging provider is not configured: ${error.requires.join(', ')}.`,
              }),
            }
          }
          request.log.error({ err: error, ruleId: rule.id }, 'automation dispatch failed')
          return {
            kind: 'failed',
            run: await record({
              status: 'failed',
              matched: audience.matched,
              dispatched,
              mock: false,
              detail: `The messaging transport failed after ${dispatched} of ${audience.recipients.length} messages.`,
            }),
          }
        }
      }
      /* An audience that was entirely opted out is a real outcome, not a
       * failure and not a silent success: nothing was sent because nobody had
       * consented, and the run says so. */
      if (dispatched === 0 && audience.recipients.length > 0) {
        return {
          kind: 'ok',
          run: await record({
            status: 'no_audience',
            matched: audience.matched,
            dispatched: 0,
            mock: false,
            detail: `No matched customer has consented to marketing on ${rule.channel}, so nothing was sent.${refusedNote}${cappedNote}`,
          }),
        }
      }
      return {
        kind: 'ok',
        run: await record({
          status: mock ? 'sent_mock' : 'accepted',
          matched: audience.matched,
          dispatched,
          mock,
          detail: mock
            ? `Mock transport: ${dispatched} messages simulated, none sent.${refusedNote}${cappedNote}`
            : `The provider accepted ${dispatched} messages; delivery is not observed.${refusedNote}${cappedNote}`,
        }),
      }
    })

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
