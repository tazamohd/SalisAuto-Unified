/** The AI platform's bespoke routes (BLK-013 wave 2, pack AI).
 *
 *  Everything that needs a model goes through the provider seam
 *  (`integrations/ai.ts`). With no provider configured those routes answer 503
 *  `external_dependency_unavailable` naming what is missing, and record
 *  nothing: no one-sided conversation, no stored guess. Everything else here
 *  reads or writes what is genuinely recorded:
 *
 *   GET  /ai/status                              ai:v      the seam's state
 *   GET  /ai/model-settings                      aiadmin:v the org's config, no secret
 *   PUT  /ai/model-settings                      aiadmin:e set config; API key write-only
 *   GET  /ai/conversations/:id/messages          ai:v      a recorded transcript
 *   POST /ai/chat                                ai:c      send → seam (503 unconfigured)
 *   GET  /ai/automation/summary                  ai:v      rule counts + recent runs (D-182)
 *   GET  /ai/fraud/review                        ai:v + invoices:v + payments:v
 *                                                          rule-based checks, not ML
 *   GET  /ai/service-advisor/vehicles/:id        ai:v + jobcards:v + vehicles:v
 *                                                          recorded context only
 *   POST /ai/service-advisor/vehicles/:id/recommend ai:c   → seam
 *   GET  /ai/damage/jobs/:id                     ai:v + jobcards:v  recorded findings
 *   POST /ai/damage/jobs/:id/assess              ai:c      → seam (needs a vision model)
 *
 *  `aiadmin` vs `ai`: model settings are the platform's configuration, so a
 *  Branch Manager — who holds `ai:vce` to *use* the assistant — gets a 403
 *  here. That separation is the reason `aiadmin` exists.
 */
import { and, asc, desc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { aiChatSend, aiModelSettingsPut } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import {
  aiMessages,
  aiModelSettings,
  aiPrompts,
  automationRules,
  automationRuns,
  conversations,
  declinedJobs,
  inspectionFindings,
  inspectionMedia,
  jobCards,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findOne } from '../query'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { AiProviderUnavailable, aiStatus, type AiMessageIn, type AiProvider } from '../integrations/ai'
import { SecretStorageUnavailable, sealSecret } from '../integrations/ai-secrets'
import type { IntegrationConfig } from '../integrations/config'
import { readOrgDecision } from './org-decisions'
import { presentRow, type RouteDeps } from './collections'

export interface AiRouteDeps extends RouteDeps {
  provider: AiProvider
  config: IntegrationConfig
  /** The 32-byte key API keys are sealed under; null when unconfigured. */
  secretsKey: Buffer | null
}

function def(key: string) {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

function isoDay(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

/** The same 503 envelope the OBD bridge and the messaging transport use. */
function unavailable(reply: FastifyReply, request: FastifyRequest, error: AiProviderUnavailable | SecretStorageUnavailable) {
  request.log.warn({ path: request.url, requires: error.requires }, error.message)
  const message = error instanceof AiProviderUnavailable ? `${error.message} ${error.detail}` : error.message
  return reply.code(503).send({
    error: { code: 'external_dependency_unavailable', message, requestId: request.id },
  })
}

function isUnavailable(error: unknown): error is AiProviderUnavailable | SecretStorageUnavailable {
  return error instanceof AiProviderUnavailable || error instanceof SecretStorageUnavailable
}

/* ------------------------------------------------------------ model settings */

/** Every column but the ciphertext, which is never selected into a response:
 *  `apiKeySet` is computed in SQL so the sealed value never reaches this
 *  process on a read. */
async function loadSettings(tx: Tx) {
  const [row] = await tx
    .select({
      id: aiModelSettings.id,
      version: aiModelSettings.version,
      providerName: aiModelSettings.providerName,
      modelName: aiModelSettings.modelName,
      endpointUrl: aiModelSettings.endpointUrl,
      temperatureHundredths: aiModelSettings.temperatureHundredths,
      maxOutputTokens: aiModelSettings.maxOutputTokens,
      systemPrompt: aiModelSettings.systemPrompt,
      apiKeySet: sql<boolean>`${aiModelSettings.apiKeyCiphertext} is not null`,
      apiKeyUpdatedAt: aiModelSettings.apiKeyUpdatedAt,
      updatedAt: aiModelSettings.updatedAt,
    })
    .from(aiModelSettings)
    .where(isNull(aiModelSettings.deletedAt))
    .limit(1)
  return row ?? null
}

type SettingsRow = NonNullable<Awaited<ReturnType<typeof loadSettings>>>

function presentSettings(row: SettingsRow | null) {
  return {
    /** False until someone saves settings. Nothing below is a default. */
    configured: row !== null,
    providerName: row?.providerName ?? null,
    modelName: row?.modelName ?? null,
    endpointUrl: row?.endpointUrl ?? null,
    temperatureHundredths: row?.temperatureHundredths ?? null,
    maxOutputTokens: row?.maxOutputTokens ?? null,
    systemPrompt: row?.systemPrompt ?? null,
    apiKeySet: Boolean(row?.apiKeySet),
    apiKeyUpdatedAt: iso(row?.apiKeyUpdatedAt),
    updatedAt: iso(row?.updatedAt),
    _version: row?.version ?? null,
  }
}

/* ------------------------------------------------------------- conversations */

function presentMessage(row: typeof aiMessages.$inferSelect) {
  return {
    _id: row.id,
    role: row.role,
    content: row.content,
    mock: row.mock,
    provider: row.provider ?? null,
    model: row.model ?? null,
    promptId: row.promptId ?? null,
    createdAt: iso(row.createdAt),
  }
}

async function loadConversation(tx: Tx, id: string) {
  const [row] = await tx
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), isNull(conversations.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Conversation')
  return row
}

/** The provider settings a completion request carries. */
function completionSettings(row: SettingsRow | null) {
  return {
    modelName: row?.modelName ?? null,
    temperatureHundredths: row?.temperatureHundredths ?? null,
    maxOutputTokens: row?.maxOutputTokens ?? null,
  }
}

/* --------------------------------------------------------- service advisor */

async function serviceAdvisorContext(tx: Tx, principal: Principal, vehicleRef: string) {
  const vehicle = await findOne(tx, def('vehicles'), vehicleRef)
  const vehicleId = String(vehicle.id)

  const jobs = await tx
    .select({
      code: jobCards.code,
      service: jobCards.service,
      stage: jobCards.stage,
      status: jobCards.status,
      priority: jobCards.priority,
      complaint: jobCards.complaint,
      createdAt: jobCards.createdAt,
    })
    .from(jobCards)
    .where(and(eq(jobCards.vehicleId, vehicleId), isNull(jobCards.deletedAt)))
    .orderBy(desc(jobCards.createdAt))
    .limit(50)

  const declined = await tx
    .select({
      description: declinedJobs.description,
      reasonCategory: declinedJobs.reasonCategory,
      safetySeverity: declinedJobs.safetySeverity,
      valueHalalas: declinedJobs.valueHalalas,
      status: declinedJobs.status,
      followUpDate: declinedJobs.followUpDate,
      declinedAt: declinedJobs.declinedAt,
    })
    .from(declinedJobs)
    .where(and(eq(declinedJobs.vehicleId, vehicleId), isNull(declinedJobs.deletedAt)))
    .orderBy(desc(declinedJobs.declinedAt))
    .limit(50)

  /* Service due is derived, never guessed: the vehicle's own last recorded
   * service plus the organization's configured interval (D-050, the key the
   * customer portal's reminders already read). Either missing, no due date. */
  const intervalDays = await readOrgDecision(tx, principal.orgId, 'portal.serviceIntervalDays')
  const lastServiceAt = vehicle.lastServiceAt ? new Date(vehicle.lastServiceAt as string | Date) : null
  let dueDate: string | null = null
  if (lastServiceAt && typeof intervalDays === 'number') {
    const due = new Date(lastServiceAt)
    due.setUTCDate(due.getUTCDate() + intervalDays)
    dueDate = due.toISOString().slice(0, 10)
  }
  const today = new Date().toISOString().slice(0, 10)

  return {
    vehicle: {
      _id: vehicleId,
      plate: String(vehicle.plate),
      makeModel: String(vehicle.makeModel),
      ownerName: (vehicle.ownerName as string | null) ?? null,
      mileageKm: num(vehicle.mileageKm as number),
      lastServiceAt: iso(lastServiceAt),
    },
    jobs: jobs.map((j) => ({ ...j, createdAt: iso(j.createdAt) })),
    declined: declined.map((d) => ({
      ...d,
      valueHalalas: num(d.valueHalalas),
      followUpDate: isoDay(d.followUpDate),
      declinedAt: iso(d.declinedAt),
    })),
    serviceDue: {
      intervalConfigured: typeof intervalDays === 'number',
      intervalDays: typeof intervalDays === 'number' ? intervalDays : null,
      decision: 'D-050',
      lastServiceRecorded: lastServiceAt !== null,
      dueDate,
      overdue: dueDate !== null && dueDate < today,
    },
  }
}

/* ------------------------------------------------------------------ damage */

async function damageContext(tx: Tx, jobRef: string) {
  const job = await findOne(tx, def('jobs'), jobRef)
  const jobId = String(job.id)
  const findings = await tx
    .select({
      id: inspectionFindings.id,
      category: inspectionFindings.category,
      item: inspectionFindings.item,
      severity: inspectionFindings.severity,
      customerNote: inspectionFindings.customerNote,
      createdAt: inspectionFindings.createdAt,
    })
    .from(inspectionFindings)
    .where(and(eq(inspectionFindings.jobCardId, jobId), isNull(inspectionFindings.deletedAt)))
    .orderBy(asc(inspectionFindings.createdAt))
  const media = await rows<{ finding_id: string; kind: string; n: number }>(
    tx,
    sql`
      select ${inspectionMedia.findingId} as finding_id, ${inspectionMedia.kind} as kind, count(*)::int as n
      from ${inspectionMedia}
      where ${inspectionMedia.jobCardId} = ${jobId} and ${inspectionMedia.deletedAt} is null
      group by 1, 2
    `,
  )
  const byFinding = new Map<string, { photos: number; videos: number }>()
  for (const m of media) {
    const entry = byFinding.get(m.finding_id) ?? { photos: 0, videos: 0 }
    if (m.kind === 'video') entry.videos += num(m.n)
    else entry.photos += num(m.n)
    byFinding.set(m.finding_id, entry)
  }
  const presented = findings.map((f) => ({
    _id: f.id,
    category: f.category,
    item: f.item,
    severity: f.severity,
    customerNote: f.customerNote ?? null,
    createdAt: iso(f.createdAt),
    photos: byFinding.get(f.id)?.photos ?? 0,
    videos: byFinding.get(f.id)?.videos ?? 0,
  }))
  return {
    job: {
      _id: jobId,
      code: String(job.code),
      vehicleLabel: String(job.vehicleLabel),
      customerName: String(job.customerName),
      stage: String(job.stage),
    },
    findings: presented,
    mediaTotal: presented.reduce((sum, f) => sum + f.photos + f.videos, 0),
  }
}

/* =================================================================== routes */

export function registerAiRoutes(app: FastifyInstance, deps: AiRouteDeps): void {
  app.get('/ai/status', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    return {
      provider: aiStatus(deps.config, deps.provider),
      secretStorage: { configured: deps.secretsKey !== null, requires: ['AI_SECRETS_KEY'] },
    }
  })

  /* ------------------------------------------------------ model settings */
  app.get('/ai/model-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'v')
    return withTenant(deps.db, principal, async (tx) => presentSettings(await loadSettings(tx)))
  })

  app.put('/ai/model-settings', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'aiadmin', 'e')
    const parsed = aiModelSettingsPut.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid settings.', issue?.path.join('.'))
    }
    const { apiKey, clearApiKey, ...fields } = parsed.data

    let sealed: string | undefined
    try {
      if (apiKey !== undefined) sealed = sealSecret(deps.secretsKey, apiKey)
    } catch (error) {
      if (isUnavailable(error)) return unavailable(reply, request, error)
      throw error
    }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadSettings(tx)
      const values: Record<string, unknown> = { ...fields, updatedBy: principal.userId }
      if (sealed !== undefined) {
        values.apiKeyCiphertext = sealed
        values.apiKeyUpdatedAt = new Date()
      } else if (clearApiKey) {
        values.apiKeyCiphertext = null
        values.apiKeyUpdatedAt = new Date()
      }
      if (before) {
        await tx.update(aiModelSettings).set(values as never).where(eq(aiModelSettings.id, before.id))
      } else {
        await tx.insert(aiModelSettings).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          ...values,
          createdBy: principal.userId,
        } as never)
      }
      const after = await loadSettings(tx)
      /* The audit row records *that* the key changed, never the key or its
       * ciphertext — the presented shapes carry neither. */
      await writeAudit(tx, {
        actor: principal,
        action: before ? 'update' : 'create',
        entity: 'ai_model_settings',
        entityId: after?.id ?? null,
        before: before ? presentSettings(before) : null,
        after: {
          ...presentSettings(after),
          apiKey: sealed !== undefined ? 'set' : clearApiKey ? 'cleared' : 'unchanged',
        },
        ...metaOf(request),
      })
      return presentSettings(after)
    })
  })

  /* ------------------------------------------------------- conversations */
  app.get('/ai/conversations/:id/messages', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const conversation = await loadConversation(tx, id)
      const messages = await tx
        .select()
        .from(aiMessages)
        .where(and(eq(aiMessages.conversationId, conversation.id), isNull(aiMessages.deletedAt)))
        .orderBy(asc(aiMessages.createdAt), asc(aiMessages.id))
      return {
        conversation: presentRow(def('conversations'), principal, conversation as Record<string, unknown>),
        messages: messages.map(presentMessage),
        /* A conversation that predates the transcript table carries a message
         * count and no messages. Said, not hidden. */
        transcriptRecorded: messages.length > 0,
      }
    })
  })

  app.post('/ai/chat', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'c')
    const parsed = aiChatSend.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid message.', issue?.path.join('.'))
    }
    const body = parsed.data

    try {
      const result = await withTenant(deps.db, principal, async (tx) => {
        const existing = body.conversationId ? await loadConversation(tx, body.conversationId) : null
        if (existing && existing.channel !== body.channel) {
          throw ruleViolated('That conversation belongs to a different assistant.', 'conversationId')
        }
        let promptBody: string | null = null
        let promptId: string | null = null
        if (body.promptId) {
          const [prompt] = await tx
            .select({ id: aiPrompts.id, body: aiPrompts.body, status: aiPrompts.status })
            .from(aiPrompts)
            .where(and(eq(aiPrompts.id, body.promptId), isNull(aiPrompts.deletedAt)))
            .limit(1)
          if (!prompt) throw notFound('Prompt')
          if (prompt.status !== 'published') throw ruleViolated('Only a published prompt can be run.', 'promptId')
          promptBody = prompt.body
          promptId = prompt.id
        }
        const settings = await loadSettings(tx)
        const history = existing
          ? await tx
              .select({ role: aiMessages.role, content: aiMessages.content })
              .from(aiMessages)
              .where(and(eq(aiMessages.conversationId, existing.id), isNull(aiMessages.deletedAt)))
              .orderBy(desc(aiMessages.createdAt))
              .limit(20)
          : []

        const messages: AiMessageIn[] = []
        if (settings?.systemPrompt) messages.push({ role: 'system', content: settings.systemPrompt })
        if (promptBody) messages.push({ role: 'system', content: promptBody })
        for (const h of history.reverse()) messages.push({ role: h.role as 'user' | 'assistant', content: h.content })
        messages.push({ role: 'user', content: body.content })

        /* The seam first: if it refuses, this throws before anything is
         * written, and the transaction records nothing. */
        const completion = await deps.provider.complete({
          purpose: body.channel,
          messages,
          settings: completionSettings(settings),
        })

        const today = new Date().toISOString().slice(0, 10)
        let conversation = existing
        if (!conversation) {
          const [created] = await tx
            .insert(conversations)
            .values({
              id: ulid(),
              orgId: principal.orgId,
              branchId: principal.branchId,
              title: body.content.length > 80 ? `${body.content.slice(0, 79)}…` : body.content,
              userName: principal.name ?? null,
              userId: principal.userId,
              channel: body.channel,
              messageCount: 0,
              conversationDate: today,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })
            .returning()
          conversation = created!
        }
        const common = {
          orgId: principal.orgId,
          branchId: conversation.branchId,
          conversationId: conversation.id,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        }
        const inserted = await tx
          .insert(aiMessages)
          .values([
            { id: ulid(), ...common, role: 'user', content: body.content, mock: false, promptId },
            {
              id: ulid(),
              ...common,
              role: 'assistant',
              content: completion.content,
              mock: completion.mock,
              provider: completion.provider,
              model: completion.model,
              promptId,
            },
          ])
          .returning()
        const [updated] = await tx
          .update(conversations)
          .set({
            messageCount: sql`${conversations.messageCount} + 2`,
            conversationDate: today,
            updatedBy: principal.userId,
          })
          .where(eq(conversations.id, conversation.id))
          .returning()
        await writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'conversation',
          entityId: conversation.id,
          after: { channel: body.channel, messages: 2, mock: completion.mock, provider: completion.provider },
          ...metaOf(request),
        })
        return {
          conversation: presentRow(def('conversations'), principal, updated as Record<string, unknown>),
          messages: inserted
            .sort((a, b) => (a.role === b.role ? 0 : a.role === 'user' ? -1 : 1))
            .map(presentMessage),
          mock: completion.mock,
        }
      })
      reply.code(201)
      return result
    } catch (error) {
      if (isUnavailable(error)) return unavailable(reply, request, error)
      throw error
    }
  })

  /* ---------------------------------------------------------- automation */
  /* D-182: the AI Automation overview is readable by `ai:v` — the people the
   * automations create tasks and notifications for may see that they ran and
   * how they went. The definitions themselves (conditions, actions) stay
   * behind `aiadmin`. */
  app.get('/ai/automation/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const ruleStatuses = await rows<{ status: string; n: number }>(
        tx,
        sql`select ${automationRules.status} as status, count(*)::int as n from ${automationRules}
            where ${automationRules.deletedAt} is null group by 1 order by 1`,
      )
      const byTrigger = await rows<{ trigger: string; n: number }>(
        tx,
        sql`select ${automationRules.trigger} as trigger, count(*)::int as n from ${automationRules}
            where ${automationRules.deletedAt} is null and ${automationRules.status} = 'enabled' group by 1 order by 1`,
      )
      const runStatuses = await rows<{ status: string; n: number; last: Date | string | null }>(
        tx,
        sql`select ${automationRuns.status} as status, count(*)::int as n, max(${automationRuns.ranAt}) as last
            from ${automationRuns} where ${automationRuns.deletedAt} is null group by 1`,
      )
      const recent = await tx
        .select({
          id: automationRuns.id,
          ruleCode: automationRuns.ruleCode,
          ruleName: automationRuns.ruleName,
          trigger: automationRuns.trigger,
          eventRef: automationRuns.eventRef,
          status: automationRuns.status,
          results: automationRuns.results,
          error: automationRuns.error,
          ranAt: automationRuns.ranAt,
        })
        .from(automationRuns)
        .where(isNull(automationRuns.deletedAt))
        .orderBy(desc(automationRuns.ranAt))
        .limit(20)

      const count = (list: { status: string; n: number }[], status: string) =>
        num(list.find((r) => r.status === status)?.n)
      const lastRun = runStatuses.map((r) => iso(r.last)).filter((v): v is string => v !== null).sort().pop() ?? null
      return {
        rules: {
          total: ruleStatuses.reduce((sum, r) => sum + num(r.n), 0),
          draft: count(ruleStatuses, 'draft'),
          enabled: count(ruleStatuses, 'enabled'),
          disabled: count(ruleStatuses, 'disabled'),
          archived: count(ruleStatuses, 'archived'),
          enabledByTrigger: byTrigger.map((r) => ({ trigger: r.trigger, rules: num(r.n) })),
        },
        runs: {
          total: runStatuses.reduce((sum, r) => sum + num(r.n), 0),
          succeeded: count(runStatuses, 'succeeded'),
          failed: count(runStatuses, 'failed'),
          lastRunAt: lastRun,
        },
        recent: recent.map((r) => ({
          _id: r.id,
          ruleCode: r.ruleCode,
          ruleName: r.ruleName,
          trigger: r.trigger,
          eventRef: r.eventRef ?? null,
          status: r.status,
          actions: Array.isArray(r.results) ? (r.results as { type: string }[]).map((x) => x.type) : [],
          error: r.error ?? null,
          ranAt: iso(r.ranAt),
        })),
      }
    })
  })

  /* -------------------------------------------------------- fraud review */
  /* Rule-based, not machine learning: there is no trained model in this
   * system. Each check is a named rule over recorded invoices and payments,
   * and the response carries the rule text so the screen can show it. The two
   * thresholded checks run only when their ORG_DECISIONS key is set (D-180,
   * D-181); unset, the check reports `configured: false` and flags nothing. */
  app.get('/ai/fraud/review', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    requirePermission(principal, 'invoices', 'v')
    requirePermission(principal, 'payments', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const discountBps = await readOrgDecision(tx, principal.orgId, 'fraud.discountReviewBps')
      const cashHalalas = await readOrgDecision(tx, principal.orgId, 'fraud.cashPaymentReviewHalalas')

      const duplicates = await rows<{ reference: string; payments: number; amount: string | number; invoices: string[] | null }>(
        tx,
        sql`
          select min(btrim(p.reference)) as reference, count(*)::int as payments,
                 coalesce(sum(p.amount_halalas), 0)::bigint as amount,
                 array_remove(array_agg(distinct i.code), null) as invoices
          from payments p
          left join invoices i on i.id = p.invoice_id
          where p.deleted_at is null and p.reference is not null and btrim(p.reference) <> ''
          group by lower(btrim(p.reference))
          having count(*) > 1
          order by 2 desc, 1
          limit 100
        `,
      )
      const overpaid = await rows<{ code: string; customer_name: string; total: string | number; paid: string | number }>(
        tx,
        sql`
          select i.code, i.customer_name, i.total_halalas as total, sum(p.amount_halalas)::bigint as paid
          from invoices i
          join payments p on p.invoice_id = i.id and p.deleted_at is null
          where i.deleted_at is null
          group by i.id, i.code, i.customer_name, i.total_halalas
          having sum(p.amount_halalas) > i.total_halalas
          order by i.code
          limit 100
        `,
      )
      const cancelledPaid = await rows<{ code: string; customer_name: string; payments: number; paid: string | number }>(
        tx,
        sql`
          select i.code, i.customer_name, count(p.id)::int as payments, coalesce(sum(p.amount_halalas), 0)::bigint as paid
          from invoices i
          join payments p on p.invoice_id = i.id and p.deleted_at is null
          where i.deleted_at is null and i.status = 'cancelled'
          group by i.id, i.code, i.customer_name
          order by i.code
          limit 100
        `,
      )
      const discounts =
        typeof discountBps === 'number'
          ? await rows<{ code: string; customer_name: string; subtotal: string | number; discount: string | number }>(
              tx,
              sql`
                select code, customer_name, subtotal_halalas as subtotal, discount_halalas as discount
                from invoices
                where deleted_at is null and status <> 'cancelled' and subtotal_halalas > 0
                  and discount_halalas * 10000 > ${discountBps}::bigint * subtotal_halalas
                order by code
                limit 100
              `,
            )
          : []
      const cash =
        typeof cashHalalas === 'number'
          ? await rows<{ id: string; amount: string | number; paid_on: string | Date; reference: string | null; code: string | null }>(
              tx,
              sql`
                select p.id, p.amount_halalas as amount, p.paid_on, p.reference, i.code
                from payments p
                left join invoices i on i.id = p.invoice_id
                where p.deleted_at is null and lower(p.method) = 'cash' and p.amount_halalas > ${cashHalalas}::bigint
                order by p.paid_on desc
                limit 100
              `,
            )
          : []

      return {
        method: 'rule_based',
        machineLearning: false,
        checks: [
          {
            id: 'duplicate_payment_reference',
            rule: 'Two or more payments carry the same reference (compared ignoring case and surrounding spaces).',
            configured: true,
            flags: duplicates.map((d) => ({
              reference: d.reference,
              payments: num(d.payments),
              amountHalalas: num(d.amount),
              invoiceCodes: d.invoices ?? [],
            })),
          },
          {
            id: 'payments_exceed_invoice',
            rule: 'The payments recorded against an invoice add up to more than its total.',
            configured: true,
            flags: overpaid.map((o) => ({
              invoiceCode: o.code,
              customerName: o.customer_name,
              totalHalalas: num(o.total),
              paidHalalas: num(o.paid),
              excessHalalas: num(o.paid) - num(o.total),
            })),
          },
          {
            id: 'payment_on_cancelled_invoice',
            rule: 'A cancelled invoice has payments recorded against it.',
            configured: true,
            flags: cancelledPaid.map((c) => ({
              invoiceCode: c.code,
              customerName: c.customer_name,
              payments: num(c.payments),
              paidHalalas: num(c.paid),
            })),
          },
          {
            id: 'discount_above_threshold',
            rule: 'An invoice (other than a cancelled one) carries a discount above the configured share of its subtotal.',
            configured: typeof discountBps === 'number',
            decision: 'D-180',
            thresholdBps: typeof discountBps === 'number' ? discountBps : null,
            flags: discounts.map((d) => ({
              invoiceCode: d.code,
              customerName: d.customer_name,
              subtotalHalalas: num(d.subtotal),
              discountHalalas: num(d.discount),
            })),
          },
          {
            id: 'cash_payment_above_threshold',
            rule: 'A single cash payment is above the configured amount.',
            configured: typeof cashHalalas === 'number',
            decision: 'D-181',
            thresholdHalalas: typeof cashHalalas === 'number' ? cashHalalas : null,
            flags: cash.map((c) => ({
              paymentId: c.id,
              invoiceCode: c.code ?? null,
              amountHalalas: num(c.amount),
              paidOn: isoDay(c.paid_on),
              reference: c.reference ?? null,
            })),
          },
        ],
        /* What the design wanted and nothing records. */
        notCheckable: [
          {
            id: 'refund_above_invoice',
            reason: 'No refund is recorded anywhere in this system — a payment is always positive — so there is nothing to compare.',
          },
          {
            id: 'void_after_close',
            reason: 'An invoice records when it was issued but not when it was cancelled, so a cancellation after the period closed cannot be told apart.',
          },
        ],
      }
    })
  })

  /* ----------------------------------------------------- service advisor */
  app.get('/ai/service-advisor/vehicles/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    requirePermission(principal, 'jobcards', 'v')
    requirePermission(principal, 'vehicles', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => serviceAdvisorContext(tx, principal, id))
  })

  app.post('/ai/service-advisor/vehicles/:id/recommend', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'c')
    requirePermission(principal, 'jobcards', 'v')
    requirePermission(principal, 'vehicles', 'v')
    const { id } = request.params as { id: string }
    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const context = await serviceAdvisorContext(tx, principal, id)
        const settings = await loadSettings(tx)
        const completion = await deps.provider.complete({
          purpose: 'service_advisor',
          messages: [
            ...(settings?.systemPrompt ? [{ role: 'system' as const, content: settings.systemPrompt }] : []),
            { role: 'user', content: `Recommend next services for this vehicle from its recorded history: ${JSON.stringify(context)}` },
          ],
          settings: completionSettings(settings),
        })
        /* Not persisted: a recommendation is advice to the person reading it,
         * and a mock one must never become a record. */
        return { recommendation: completion.content, mock: completion.mock, provider: completion.provider, model: completion.model }
      })
    } catch (error) {
      if (isUnavailable(error)) return unavailable(reply, request, error)
      throw error
    }
  })

  /* ------------------------------------------------------ damage assessment */
  app.get('/ai/damage/jobs/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => damageContext(tx, id))
  })

  app.post('/ai/damage/jobs/:id/assess', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'c')
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    try {
      return await withTenant(deps.db, principal, async (tx) => {
        const context = await damageContext(tx, id)
        const completion = await deps.provider.assessDamage({
          jobCode: context.job.code,
          findings: context.findings.map((f) => ({ category: f.category, item: f.item, severity: f.severity, note: f.customerNote })),
          mediaCount: context.mediaTotal,
        })
        return { assessment: completion.content, mock: completion.mock, provider: completion.provider, model: completion.model }
      })
    } catch (error) {
      if (isUnavailable(error)) return unavailable(reply, request, error)
      throw error
    }
  })
}
