/** The AI platform's HTTP surface (batch 8).
 *
 *  Gates, all existing matrix cells — no RBAC grant was widened:
 *
 *  | Surface                           | Grant                          |
 *  |-----------------------------------|--------------------------------|
 *  | assistant, explain, settings read, templates read | `ai:v` (use)   |
 *  | settings write, templates, outputs log, automation | `aiadmin` (configure) |
 *  | parts recommendation              | `estimates:v`                  |
 *  | assignment, diagnostics, damage   | `jobcards:v` / `c` / `e`       |
 *  | scheduling                        | `appointments:v`               |
 *  | maintenance                       | `vehicles:v`                   |
 *  | inventory forecast                | `inventory:v`                  |
 *
 *  The two routes that call a model carry their own per-minute rate limit
 *  (`AI_RATE_LIMIT_PER_MINUTE`), tighter than the API's general budget,
 *  because a model call is a denial-of-wallet surface (§3.6).
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  aiSettingsUpdate,
  aiSurface,
  aiTemplateCreate,
  assistantMessageCreate,
  assistantThreadCreate,
  automationRuleCreate,
  automationRuleToggle,
  automationTestRequest,
  damageAssessmentCreate,
  explainRequest,
  predictionQuery,
  type AutomationRule,
  type AutomationRun,
} from '@salis/contract'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { aiOutputs, aiPromptTemplates, automationRules, automationRuns } from '../db/schema'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, notFound } from '../http/errors'
import { granted, requirePermission } from '../security/permissions'
import { confirmAction, createThread, listThreads, readThread, rejectAction, runTurn } from '../ai/assistant'
import { dryRun, type AutomationEngine } from '../ai/automation'
import type { AiConfig } from '../ai/config'
import { createAssessment, discardAssessment, listAssessments } from '../ai/damage'
import { explainResult, presentOutput } from '../ai/explain'
import type { ModelClient } from '../ai/model-client'
import {
  forecastStock,
  predictVehicleDiagnostics,
  predictVehicleMaintenance,
  recommendAssignment,
  recommendParts,
  recommendSchedule,
} from '../ai/recommend'
import { readSettings, updateSettings } from '../ai/settings'
import { listTemplates, nextTemplateVersion } from '../ai/templates'
import type { ApiCaller } from '../ai/tools'

export interface AiRouteDeps {
  db: Database
  config: AiConfig
  model: ModelClient
  automation: AutomationEngine
  /** The root instance, whose `inject` the assistant's tools call through. */
  root: FastifyInstance
}

function parse<T extends z.ZodTypeAny>(schema: T, value: unknown, what: string): z.infer<T> {
  const parsed = schema.safeParse(value ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? `Invalid ${what}.`, issue?.path.join('.') || undefined)
  }
  return parsed.data
}

/** The signed-in user's own API, for the assistant's tools. Their bearer
 *  token is forwarded unchanged, so every call is authorised as them. */
function callerFor(root: FastifyInstance, request: FastifyRequest): ApiCaller {
  const authorization = request.headers.authorization ?? ''
  const decode = (payload: string): unknown => {
    try {
      return payload ? JSON.parse(payload) : null
    } catch {
      return null
    }
  }
  return {
    async get(path) {
      const response = await root.inject({ method: 'GET', url: path, headers: { authorization } })
      return { status: response.statusCode, body: decode(response.payload) }
    },
    async send(method, path, body, idempotencyKey) {
      const response = await root.inject({
        method,
        url: path,
        headers: { authorization, 'content-type': 'application/json', 'idempotency-key': idempotencyKey },
        payload: JSON.stringify(body ?? {}),
      })
      return { status: response.statusCode, body: decode(response.payload) }
    },
  }
}

const idParam = z.object({ id: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'a ULID') })

type RuleRow = typeof automationRules.$inferSelect
type RunRow = typeof automationRuns.$inferSelect

function presentRule(row: RuleRow): AutomationRule {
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

function presentRun(row: RunRow): AutomationRun {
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

export function registerAiRoutes(app: FastifyInstance, deps: AiRouteDeps): void {
  const modelRateLimit = {
    config: { rateLimit: { max: deps.config.rateLimitPerMinute, timeWindow: '1 minute' } },
  }
  const assistantDeps = { db: deps.db, config: deps.config, model: deps.model }

  /* ─────────────────────────────────────────────────────────── settings */

  app.get('/ai/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    return withTenant(deps.db, principal, (tx) => readSettings(tx, principal.orgId, deps.config))
  })

  app.put('/ai/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'e')
    const input = parse(aiSettingsUpdate, request.body, 'settings')
    return withTenant(deps.db, principal, async (tx) => {
      await updateSettings(tx, principal, deps.config, input, metaOf(request))
      return readSettings(tx, principal.orgId, deps.config)
    })
  })

  /* ────────────────────────────────────────────────────────── templates */

  app.get('/ai/templates', async (request) => {
    const principal = principalOf(request)
    /* Reading WHICH prompts shape your answers is part of using AI; authoring
     * one below is configuration and needs `aiadmin`. L5 (P0-4) draws the
     * line one field further in: titles, versions and badges are catalogue
     * facts, but the prompt BODY is the product's instruction set, and it
     * leaves the server only for a role that may configure the AI platform
     * (`aiadmin:v` — the owner, platform superadmin and the all-access test
     * account). Everyone else sees the catalogue, without the text. */
    requirePermission(principal, 'ai', 'v')
    const mayReadBody = granted('aiadmin', 'v', principal.role, principal.permissionMatrix)
    const data = await withTenant(deps.db, principal, (tx) => listTemplates(tx, principal.orgId))
    return { data: mayReadBody ? data : data.map(({ body: _body, ...rest }) => rest) }
  })

  app.post('/ai/templates', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'c')
    const input = parse(aiTemplateCreate, request.body, 'template')
    const created = await withTenant(deps.db, principal, async (tx) => {
      const version = await nextTemplateVersion(tx, principal.orgId, input.templateKey, input.locale)
      const id = ulid()
      const [row] = await tx
        .insert(aiPromptTemplates)
        .values({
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
        .returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'ai_prompt_template',
        entityId: id,
        after: row,
        ...metaOf(request),
      })
      return (await listTemplates(tx, principal.orgId)).find((t) => t.id === id)
    })
    reply.code(201)
    return created
  })

  /* ──────────────────────────────────────────────────────────── outputs */

  app.get('/ai/outputs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'v')
    const query = parse(z.object({ surface: aiSurface.optional() }), request.query, 'query')
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx
        .select()
        .from(aiOutputs)
        .where(and(eq(aiOutputs.orgId, principal.orgId), query.surface ? eq(aiOutputs.surface, query.surface) : undefined))
        .orderBy(desc(aiOutputs.createdAt), desc(aiOutputs.id))
        .limit(100),
    )
    return { data: rows.map(presentOutput) }
  })

  /* ────────────────────────────────────────────────────────── assistant */

  app.get('/ai/assistant/threads', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    return { data: await listThreads(deps.db, principal) }
  })

  app.post('/ai/assistant/threads', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    const input = parse(assistantThreadCreate, request.body, 'conversation')
    reply.code(201)
    return createThread(deps.db, principal, input)
  })

  app.get('/ai/assistant/threads/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    const { id } = parse(idParam, request.params, 'id')
    return readThread(deps.db, principal, id)
  })

  app.post('/ai/assistant/threads/:id/messages', modelRateLimit, async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    const { id } = parse(idParam, request.params, 'id')
    const input = parse(assistantMessageCreate, request.body, 'message')
    const result = await runTurn(assistantDeps, principal, callerFor(deps.root, request), id, input.content, metaOf(request))
    return result.thread
  })

  app.post('/ai/assistant/actions/:id/confirm', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    const { id } = parse(idParam, request.params, 'id')
    return confirmAction(deps.db, principal, callerFor(deps.root, request), id, metaOf(request))
  })

  app.post('/ai/assistant/actions/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    const { id } = parse(idParam, request.params, 'id')
    return rejectAction(deps.db, principal, id, metaOf(request))
  })

  /* ─────────────────────────────────────────── recommenders (AI2) */

  app.get('/ai/recommend/parts', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    const query = parse(predictionQuery, request.query, 'query')
    if (!query.jobCardId) throw badRequest('jobCardId is required.', 'jobCardId')
    return withTenant(deps.db, principal, (tx) => recommendParts(tx, query.jobCardId as string))
  })

  app.get('/ai/recommend/assignment', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const query = parse(predictionQuery, request.query, 'query')
    if (!query.jobCardId) throw badRequest('jobCardId is required.', 'jobCardId')
    return withTenant(deps.db, principal, (tx) => recommendAssignment(tx, query.jobCardId as string))
  })

  app.get('/ai/recommend/schedule', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    const query = parse(
      predictionQuery.extend({ durationMins: z.coerce.number().int().min(15).max(600).default(60) }),
      request.query,
      'query',
    )
    return withTenant(deps.db, principal, (tx) => recommendSchedule(tx, query.date, query.durationMins))
  })

  app.get('/ai/predict/maintenance', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    const query = parse(predictionQuery, request.query, 'query')
    if (!query.vehicleId) throw badRequest('vehicleId is required.', 'vehicleId')
    return withTenant(deps.db, principal, (tx) => predictVehicleMaintenance(tx, query.vehicleId as string))
  })

  app.get('/ai/predict/diagnostics', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const query = parse(predictionQuery, request.query, 'query')
    if (!query.vehicleId) throw badRequest('vehicleId is required.', 'vehicleId')
    return withTenant(deps.db, principal, (tx) => predictVehicleDiagnostics(tx, query.vehicleId as string))
  })

  app.get('/ai/predict/inventory', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'v')
    const query = parse(
      z.object({
        windowDays: z.coerce.number().int().min(14).max(365).default(90),
        leadTimeDays: z.coerce.number().int().min(1).max(90).default(7),
        horizonDays: z.coerce.number().int().min(7).max(180).default(30),
      }),
      request.query,
      'query',
    )
    return withTenant(deps.db, principal, (tx) => forecastStock(tx, query))
  })

  app.post('/ai/explain', modelRateLimit, async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    const input = parse(explainRequest, request.body, 'explanation request')
    reply.code(201)
    return explainResult(assistantDeps, principal, input)
  })

  /* ─────────────────────────────────────────── damage (AI3, advisory) */

  app.get('/ai/damage-assessments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const query = parse(predictionQuery, request.query, 'query')
    return { data: await withTenant(deps.db, principal, (tx) => listAssessments(tx, principal.orgId, query.jobCardId)) }
  })

  app.post('/ai/damage-assessments', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'c')
    const input = parse(damageAssessmentCreate, request.body, 'assessment')
    reply.code(201)
    return withTenant(deps.db, principal, (tx) => createAssessment(tx, principal, input, metaOf(request)))
  })

  app.post('/ai/damage-assessments/:id/discard', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id } = parse(idParam, request.params, 'id')
    return withTenant(deps.db, principal, (tx) => discardAssessment(tx, principal, id, metaOf(request)))
  })

  /* ───────────────────────────────────────────── automation (AI3) */

  app.get('/ai/automation/rules', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'v')
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx
        .select()
        .from(automationRules)
        .where(and(eq(automationRules.orgId, principal.orgId), isNull(automationRules.deletedAt)))
        .orderBy(automationRules.createdAt),
    )
    return { data: rows.map(presentRule) }
  })

  app.post('/ai/automation/rules', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'c')
    const input = parse(automationRuleCreate, request.body, 'rule')
    const created = await withTenant(deps.db, principal, async (tx) => {
      const id = ulid()
      const [row] = await tx
        .insert(automationRules)
        .values({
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
        .returning()
      await writeAudit(tx, { actor: principal, action: 'create', entity: 'automation_rule', entityId: id, after: row, ...metaOf(request) })
      return presentRule(row as RuleRow)
    })
    reply.code(201)
    return created
  })

  const loadRule = async (tx: Parameters<Parameters<typeof withTenant>[2]>[0], orgId: string, id: string): Promise<RuleRow> => {
    const [row] = await tx
      .select()
      .from(automationRules)
      .where(and(eq(automationRules.id, id), eq(automationRules.orgId, orgId), isNull(automationRules.deletedAt)))
      .limit(1)
    if (!row) throw notFound('Automation rule')
    return row
  }

  app.patch('/ai/automation/rules/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'e')
    const { id } = parse(idParam, request.params, 'id')
    const input = parse(automationRuleToggle, request.body, 'rule')
    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRule(tx, principal.orgId, id)
      const [after] = await tx
        .update(automationRules)
        .set({ enabled: input.enabled, updatedBy: principal.userId })
        .where(eq(automationRules.id, id))
        .returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'automation_rule',
        entityId: id,
        before: { enabled: before.enabled },
        after: { enabled: input.enabled },
        ...metaOf(request),
      })
      return presentRule(after as RuleRow)
    })
  })

  app.delete('/ai/automation/rules/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'd')
    const { id } = parse(idParam, request.params, 'id')
    await withTenant(deps.db, principal, async (tx) => {
      await loadRule(tx, principal.orgId, id)
      await tx
        .update(automationRules)
        .set({ deletedAt: new Date(), enabled: false, updatedBy: principal.userId })
        .where(eq(automationRules.id, id))
      await writeAudit(tx, { actor: principal, action: 'delete', entity: 'automation_rule', entityId: id, ...metaOf(request) })
    })
    reply.code(204)
  })

  app.post('/ai/automation/rules/:id/test', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'e')
    const { id } = parse(idParam, request.params, 'id')
    const input = parse(automationTestRequest, request.body, 'test')
    return withTenant(deps.db, principal, async (tx) => dryRun(tx, principal, await loadRule(tx, principal.orgId, id), input.payload))
  })

  app.get('/ai/automation/runs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'v')
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx
        .select()
        .from(automationRuns)
        .where(eq(automationRuns.orgId, principal.orgId))
        .orderBy(desc(automationRuns.createdAt), desc(automationRuns.id))
        .limit(100),
    )
    return { data: rows.map(presentRun) }
  })
}
