/** The AI platform's admin rules: the org's settings and prompt templates,
 *  the outputs log, and automation rules (create, toggle, delete, dry run)
 *  with their run log.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `ai-assistant.repository.ts`; the settings, template and automation
 *  engines it leans on live in `src/ai/`. The grants (`ai:v`, `aiadmin`) are
 *  checked by the route. Nothing here calls a model.
 */
import { ulid } from 'ulid'
import type { AiSettingsUpdate, AiTemplateCreate, AutomationRule, AutomationRuleCreate, AutomationRun } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import { dryRun as automationDryRun, type Payload } from '../../ai/automation'
import type { AiConfig } from '../../ai/config'
import { readSettings, updateSettings as writeSettings } from '../../ai/settings'
import { listTemplates, nextTemplateVersion } from '../../ai/templates'
import * as repo from './ai-assistant.repository'
import type { OutputRow, RuleRow, RunRow } from './ai-assistant.repository'

export type { OutputRow, RuleRow, RunRow } from './ai-assistant.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/* ─────────────────────────────────────────────────────────── presenters */

export function presentRule(row: RuleRow): AutomationRule {
  return {
    id: row.id,
    name: row.name,
    event: row.event as AutomationRule['event'],
    conditions: (row.conditions ?? []) as AutomationRule['conditions'],
    action: row.action as AutomationRule['action'],
    actionParams: (row.actionParams ?? {}) as Record<string, unknown>,
    enabled: row.enabled,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function presentRun(row: RunRow): AutomationRun {
  return {
    id: row.id,
    ruleId: row.ruleId,
    event: row.event as AutomationRun['event'],
    subjectRef: row.subjectRef,
    action: row.action,
    outcome: row.outcome as AutomationRun['outcome'],
    detail: row.detail,
    createdAt: row.createdAt.toISOString(),
  }
}

/* ──────────────────────────────────────────────────────────── settings */

export function settings(tx: Tx, principal: Principal, config: AiConfig) {
  return readSettings(tx, principal.orgId, config)
}

/** Writes the settings, then reads them back in the same transaction.
 *  `src/ai/settings` needs the full request meta, so it is not optional here. */
export async function updateSettings(
  tx: Tx,
  principal: Principal,
  config: AiConfig,
  input: AiSettingsUpdate,
  meta: RequestMeta,
) {
  await writeSettings(tx, principal, config, input, meta)
  return readSettings(tx, principal.orgId, config)
}

/* ─────────────────────────────────────────────────────────── templates */

export function templates(tx: Tx, principal: Principal) {
  return listTemplates(tx, principal.orgId)
}

/** A new org template takes the next version of its key and locale. */
export async function createTemplate(tx: Tx, principal: Principal, input: AiTemplateCreate, meta: AuditMeta = {}) {
  const version = await nextTemplateVersion(tx, principal.orgId, input.templateKey, input.locale)
  const id = ulid()
  const row = await repo.insertTemplate(tx, {
    id,
    orgId: principal.orgId,
    branchId: null,
    templateKey: input.templateKey,
    locale: input.locale,
    templateVersion: version,
    title: input.title,
    body: input.body,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as never)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'ai_prompt_template',
    entityId: id,
    after: row,
    ...meta,
  })
  return (await listTemplates(tx, principal.orgId)).find((t) => t.id === id)
}

/* ──────────────────────────────────────────────────────────── outputs */

export function outputs(tx: Tx, principal: Principal, surface: string | undefined): Promise<OutputRow[]> {
  return repo.listOutputs(tx, principal.orgId, surface)
}

/* ───────────────────────────────────────────────────────── automation */

export async function rules(tx: Tx, principal: Principal): Promise<AutomationRule[]> {
  return (await repo.listRules(tx, principal.orgId)).map(presentRule)
}

async function loadRule(tx: Tx, orgId: string, id: string): Promise<RuleRow> {
  const row = await repo.findRule(tx, orgId, id)
  if (!row) throw notFound('Automation rule')
  return row
}

export async function createRule(
  tx: Tx,
  principal: Principal,
  input: AutomationRuleCreate,
  meta: AuditMeta = {},
): Promise<AutomationRule> {
  const id = ulid()
  const row = await repo.insertRule(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    name: input.name,
    event: input.event,
    conditions: input.conditions,
    action: input.action,
    actionParams: input.actionParams,
    enabled: input.enabled,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as never)
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'automation_rule', entityId: id, after: row, ...meta })
  return presentRule(row as RuleRow)
}

export async function toggleRule(
  tx: Tx,
  principal: Principal,
  id: string,
  enabled: boolean,
  meta: AuditMeta = {},
): Promise<AutomationRule> {
  const before = await loadRule(tx, principal.orgId, id)
  const after = await repo.updateRule(tx, id, { enabled, updatedBy: principal.userId })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'automation_rule',
    entityId: id,
    before: { enabled: before.enabled },
    after: { enabled },
    ...meta,
  })
  return presentRule(after as RuleRow)
}

export async function deleteRule(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}): Promise<void> {
  await loadRule(tx, principal.orgId, id)
  await repo.softDeleteRule(tx, id, principal.userId)
  await writeAudit(tx, { actor: principal, action: 'delete', entity: 'automation_rule', entityId: id, ...meta })
}

/** Which of a rule's conditions hold against a sample payload; records a
 *  `dry_run` row and performs nothing. */
export async function testRule(tx: Tx, principal: Principal, id: string, payload: Payload) {
  return automationDryRun(tx, principal, await loadRule(tx, principal.orgId, id), payload)
}

export async function runs(tx: Tx, principal: Principal): Promise<AutomationRun[]> {
  return (await repo.listRuns(tx, principal.orgId)).map(presentRun)
}
