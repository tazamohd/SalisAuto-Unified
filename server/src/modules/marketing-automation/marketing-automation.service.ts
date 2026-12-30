/** Marketing automation rules: writing a rule, and running one — resolving
 *  its audience, checking each recipient's marketing consent, dispatching
 *  through A1 messaging and logging the run.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them and turns a run's
 *  outcome into the HTTP answer. Queries live in
 *  `marketing-automation.repository.ts`. The route has already checked the
 *  `crm` grant before any of this runs. The "why" of the audiences and of
 *  dispatch is written at the top of `routes/marketing-automation.ts`.
 */
import { ulid } from 'ulid'
import type { FastifyBaseLogger } from 'fastify'
import {
  renderAutomationTemplate,
  type MarketingAutomationRuleCreate,
  type MarketingAutomationRuleUpdate,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound } from '../../http/errors'
import { MessagingUnavailable, type MessagingChannel, type MessagingTransport } from '../../integrations/messaging'
import { partitionRecipientsInTx, type ContactChannel } from '../../notifications/customer-preferences'
import * as repo from './marketing-automation.repository'
import type { LastRunRow, Recipient, RuleRow, RunRow } from './marketing-automation.repository'

export type { LastRunRow, RuleRow, RunRow } from './marketing-automation.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The most messages one run dispatches. `matched` still counts everyone. */
export const DISPATCH_CAP = 200

const RULES_LIMIT = 200
const RUNS_LIMIT = 100

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

export type RunOutcome =
  | { kind: 'ok'; run: RunRow }
  | { kind: 'unavailable'; run: RunRow; error: MessagingUnavailable }
  | { kind: 'unsupported'; run: RunRow }
  | { kind: 'failed'; run: RunRow }

async function loadRule(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<RuleRow> {
  const row = await repo.findRule(tx, id, options)
  if (!row) throw notFound('Automation rule')
  return row
}

/** The audience a rule resolves to, under the caller's RLS: `matched` over
 *  everyone, `recipients` the first `DISPATCH_CAP` of them. Null for a trigger
 *  with nothing to resolve against. */
async function resolveAudience(tx: Tx, rule: RuleRow): Promise<{ matched: number; recipients: Recipient[] } | null> {
  const found = await repo.resolveAudience(tx, rule.trigger, rule.triggerDays ?? 0, DISPATCH_CAP)
  if (!found) return null
  return { matched: num(found.matched), recipients: found.recipients }
}

/* ──────────────────────────────────────────────────────────────── rules */

/** Every live rule, newest first, with the newest run of each by rule id. */
export async function listRules(tx: Tx): Promise<{ rules: RuleRow[]; lastRuns: Map<string, LastRunRow> }> {
  const rules = await repo.listRules(tx, RULES_LIMIT)
  const last = await repo.lastRunPerRule(tx)
  return { rules, lastRuns: new Map(last.map((row) => [row.rule_id, row])) }
}

export async function createRule(
  tx: Tx,
  principal: Principal,
  input: MarketingAutomationRuleCreate,
  meta: AuditMeta = {},
): Promise<RuleRow> {
  const row = await repo.insertRule(tx, {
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
  if (!row) throw notFound('Automation rule')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'automation_rule',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

export async function updateRule(
  tx: Tx,
  principal: Principal,
  id: string,
  input: MarketingAutomationRuleUpdate,
  meta: AuditMeta = {},
): Promise<RuleRow> {
  const rule = await loadRule(tx, id, { forUpdate: true })
  if (input.triggerDays !== undefined && rule.trigger === 'birthday') {
    throw conflict('A birthday rule takes no number of days.')
  }
  const updated = await repo.updateRule(tx, rule.id, {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.triggerDays !== undefined ? { triggerDays: input.triggerDays } : {}),
    ...(input.channel !== undefined ? { channel: input.channel } : {}),
    ...(input.template !== undefined ? { template: input.template } : {}),
    ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
    updatedBy: principal.userId,
  })
  if (!updated) throw notFound('Automation rule')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'automation_rule',
    entityId: rule.id,
    before: rule,
    after: updated,
    ...meta,
  })
  return updated
}

/* ───────────────────────────────────────────────────────────────── runs */

export function listRuns(tx: Tx, ruleId: string): Promise<RunRow[]> {
  return repo.listRuns(tx, ruleId, RUNS_LIMIT)
}

/** Runs a rule once and logs the run. Every outcome is logged before it is
 *  returned, so the route answers an error only after the log committed. */
export async function runRule(
  tx: Tx,
  principal: Principal,
  id: string,
  messaging: MessagingTransport,
  log: FastifyBaseLogger,
  meta: AuditMeta = {},
): Promise<RunOutcome> {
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
    const run = await repo.insertRun(tx, {
      id: runId,
      orgId: principal.orgId,
      ruleId: rule.id,
      ...values,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    if (!run) throw notFound('Automation run')
    await writeAudit(tx, {
      actor: principal,
      action: 'command',
      entity: 'automation_rule',
      entityId: rule.id,
      after: { command: 'run', runId, status: values.status, matched: values.matched, dispatched: values.dispatched, mock: values.mock },
      ...meta,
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
      const result = await messaging.dispatch({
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
      log.error({ err: error, ruleId: rule.id }, 'automation dispatch failed')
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
}
