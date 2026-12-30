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
 *
 *  The admin rules (settings, templates, outputs log, automation) live in
 *  `modules/ai-assistant/ai-assistant.service.ts` and their queries in
 *  `ai-assistant.repository.ts`; the model-facing engines stay in `src/ai/`.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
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
} from '@salis/contract'
import { z } from 'zod'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest } from '../http/errors'
import { granted, requirePermission } from '../security/permissions'
import { confirmAction, createThread, listThreads, readThread, rejectAction, runTurn } from '../ai/assistant'
import type { AutomationEngine } from '../ai/automation'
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
import type { ApiCaller } from '../ai/tools'
import * as aiAssistant from '../modules/ai-assistant/ai-assistant.service'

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

export function registerAiRoutes(app: FastifyInstance, deps: AiRouteDeps): void {
  const modelRateLimit = {
    config: { rateLimit: { max: deps.config.rateLimitPerMinute, timeWindow: '1 minute' } },
  }
  const assistantDeps = { db: deps.db, config: deps.config, model: deps.model }

  /* ─────────────────────────────────────────────────────────── settings */

  app.get('/ai/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    return withTenant(deps.db, principal, (tx) => aiAssistant.settings(tx, principal, deps.config))
  })

  app.put('/ai/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'e')
    const input = parse(aiSettingsUpdate, request.body, 'settings')
    return withTenant(deps.db, principal, (tx) => aiAssistant.updateSettings(tx, principal, deps.config, input, metaOf(request)))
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
    const data = await withTenant(deps.db, principal, (tx) => aiAssistant.templates(tx, principal))
    return { data: mayReadBody ? data : data.map(({ body: _body, ...rest }) => rest) }
  })

  app.post('/ai/templates', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'c')
    const input = parse(aiTemplateCreate, request.body, 'template')
    const created = await withTenant(deps.db, principal, (tx) =>
      aiAssistant.createTemplate(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return created
  })

  /* ──────────────────────────────────────────────────────────── outputs */

  app.get('/ai/outputs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'v')
    const query = parse(z.object({ surface: aiSurface.optional() }), request.query, 'query')
    const rows = await withTenant(deps.db, principal, (tx) => aiAssistant.outputs(tx, principal, query.surface))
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
    return withTenant(deps.db, principal, (tx) => recommendParts(tx, principal, query.jobCardId as string))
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
    return { data: await withTenant(deps.db, principal, (tx) => listAssessments(tx, principal, query.jobCardId)) }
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
    return { data: await withTenant(deps.db, principal, (tx) => aiAssistant.rules(tx, principal)) }
  })

  app.post('/ai/automation/rules', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'c')
    const input = parse(automationRuleCreate, request.body, 'rule')
    const created = await withTenant(deps.db, principal, (tx) =>
      aiAssistant.createRule(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return created
  })

  app.patch('/ai/automation/rules/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'e')
    const { id } = parse(idParam, request.params, 'id')
    const input = parse(automationRuleToggle, request.body, 'rule')
    return withTenant(deps.db, principal, (tx) =>
      aiAssistant.toggleRule(tx, principal, id, input.enabled, metaOf(request)),
    )
  })

  app.delete('/ai/automation/rules/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'd')
    const { id } = parse(idParam, request.params, 'id')
    await withTenant(deps.db, principal, (tx) => aiAssistant.deleteRule(tx, principal, id, metaOf(request)))
    reply.code(204)
  })

  app.post('/ai/automation/rules/:id/test', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'e')
    const { id } = parse(idParam, request.params, 'id')
    const input = parse(automationTestRequest, request.body, 'test')
    return withTenant(deps.db, principal, (tx) => aiAssistant.testRule(tx, principal, id, input.payload))
  })

  app.get('/ai/automation/runs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'v')
    return { data: await withTenant(deps.db, principal, (tx) => aiAssistant.runs(tx, principal)) }
  })
}
