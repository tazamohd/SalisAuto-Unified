/** The assistant: one conversational surface, tools that act as the user,
 *  and a confirm step between every drafted write and the database.
 *
 *  A turn runs the manual tool loop (the claude-api reference's "manual
 *  agentic loop") rather than the SDK's tool runner, because the loop needs
 *  two things the runner does not own: every draft tool must *stop short* of
 *  executing and become a pending action, and the whole turn — the user's
 *  message, the reply, the output row and any drafts — must land in one
 *  transaction or not at all.
 *
 *  Nothing is persisted until the model has finished. A provider failure
 *  half-way through a turn leaves no orphan message and no orphan draft; the
 *  caller gets the 503 and the text is still in their composer.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type {
  AiLocale,
  AssistantMessage,
  AssistantThread,
  AssistantThreadDetail,
  PendingAction,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { aiMessages, aiOutputs, aiPendingActions, aiThreads } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import type { RequestMeta } from '../http/context'
import { conflict, forbidden, notFound } from '../http/errors'
import type { AiConfig } from './config'
import { minimise } from './minimise'
import type { BetaMessage, BetaMessageParam, ModelClient } from './model-client'
import { textOf } from './model-client'
import { assertModelCallAllowed, recordUsage } from './settings'
import { SAFETY_RULES, resolveTemplate } from './templates'
import { TOOL_BY_NAME, mayExecute, toolDefinitions, type ApiCaller, type DraftTool, type ReadTool } from './tools'

/** Model round-trips per user message. A turn that needs more is a turn that
 *  has lost the plot; it ends with what it has. */
export const MAX_TOOL_ITERATIONS = 6
const HISTORY_MESSAGES = 20
const MAX_RESPONSE_TOKENS = 4096
const TOOL_RESULT_CHARS = 12_000

export interface AssistantDeps {
  db: Database
  config: AiConfig
  model: ModelClient
}

type ThreadRow = typeof aiThreads.$inferSelect
type MessageRow = typeof aiMessages.$inferSelect
type ActionRow = typeof aiPendingActions.$inferSelect

export function presentThread(row: ThreadRow): AssistantThread {
  return {
    id: row.id,
    title: row.title,
    locale: row.locale as AiLocale,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function presentAction(row: ActionRow): PendingAction {
  return {
    id: row.id,
    threadId: row.threadId,
    tool: row.tool,
    method: row.method as PendingAction['method'],
    path: row.path,
    body: row.body,
    summary: row.summary,
    status: row.status as PendingAction['status'],
    resultStatus: row.resultStatus,
    resultRef: row.resultRef,
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }
}

function presentMessage(
  row: MessageRow,
  output: { templateId: string; model: string } | undefined,
): AssistantMessage {
  return {
    id: row.id,
    role: row.role as AssistantMessage['role'],
    content: row.content,
    outputId: row.outputId,
    aiGenerated: row.role === 'assistant',
    templateId: output?.templateId ?? null,
    model: output?.model ?? null,
    createdAt: row.createdAt.toISOString(),
  }
}

export async function createThread(
  db: Database,
  principal: Principal,
  input: { title?: string; locale: AiLocale },
): Promise<AssistantThread> {
  return withTenant(db, principal, async (tx) => {
    const [row] = await tx
      .insert(aiThreads)
      .values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: principal.branchId,
        userId: principal.userId,
        title: input.title?.trim() || (input.locale === 'ar' ? 'محادثة جديدة' : 'New conversation'),
        locale: input.locale,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      } as never)
      .returning()
    return presentThread(row as ThreadRow)
  })
}

export async function listThreads(db: Database, principal: Principal): Promise<AssistantThread[]> {
  return withTenant(db, principal, async (tx) => {
    const rows = await tx
      .select()
      .from(aiThreads)
      .where(and(eq(aiThreads.userId, principal.userId), isNull(aiThreads.deletedAt)))
      .orderBy(desc(aiThreads.updatedAt))
      .limit(50)
    return rows.map(presentThread)
  })
}

export async function readThread(db: Database, principal: Principal, threadId: string): Promise<AssistantThreadDetail> {
  return withTenant(db, principal, async (tx) => {
    /* `r_owner` already hides another user's thread; the explicit user
     * predicate is the planner's, and a second defence. Either way the answer
     * for a thread that is not yours is 404. */
    const [thread] = await tx
      .select()
      .from(aiThreads)
      .where(and(eq(aiThreads.id, threadId), eq(aiThreads.userId, principal.userId), isNull(aiThreads.deletedAt)))
      .limit(1)
    if (!thread) throw notFound('Conversation')

    const messages = await tx
      .select()
      .from(aiMessages)
      .where(eq(aiMessages.threadId, thread.id))
      .orderBy(asc(aiMessages.createdAt), asc(aiMessages.id))
    const outputIds = messages.flatMap((m) => (m.outputId ? [m.outputId] : []))
    const outputs =
      outputIds.length > 0
        ? await tx
            .select({ id: aiOutputs.id, templateId: aiOutputs.templateId, model: aiOutputs.model })
            .from(aiOutputs)
            .where(inArray(aiOutputs.id, outputIds))
        : []
    const byId = new Map(outputs.map((o) => [o.id, o]))
    const actions = await tx
      .select()
      .from(aiPendingActions)
      .where(eq(aiPendingActions.threadId, thread.id))
      .orderBy(asc(aiPendingActions.createdAt), asc(aiPendingActions.id))

    return {
      ...presentThread(thread),
      messages: messages.map((m) => presentMessage(m, m.outputId ? byId.get(m.outputId) : undefined)),
      actions: actions.map(presentAction),
    }
  })
}

interface DraftedAction {
  id: string
  tool: string
  method: 'POST' | 'PUT' | 'PATCH'
  path: string
  body: unknown
  summary: string
}

interface ToolOutcome {
  content: string
  isError: boolean
}

function describeStatus(status: number): string {
  if (status === 404) return 'Not found, or not visible to this user.'
  if (status === 403) return 'Forbidden: this user’s role may not read that.'
  if (status === 401) return 'The user’s session is not valid.'
  return `The request failed with HTTP ${status}.`
}

async function runReadTool(tool: ReadTool, rawInput: unknown, caller: ApiCaller): Promise<ToolOutcome> {
  const parsed = tool.parse.safeParse(rawInput ?? {})
  if (!parsed.success) {
    return { content: `Invalid input: ${parsed.error.issues[0]?.message ?? 'bad input'}`, isError: true }
  }
  const result = await caller.get(tool.path(parsed.data as never))
  if (result.status < 200 || result.status >= 300) {
    return { content: describeStatus(result.status), isError: true }
  }
  const text = JSON.stringify(minimise(result.body))
  return {
    content: text.length > TOOL_RESULT_CHARS ? `${text.slice(0, TOOL_RESULT_CHARS)}…(truncated)` : text,
    isError: false,
  }
}

function runDraftTool(tool: DraftTool, rawInput: unknown, drafts: DraftedAction[]): ToolOutcome {
  const parsed = tool.parse.safeParse(rawInput ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return {
      content: `The draft is invalid (${issue?.path.join('.') || 'input'}: ${issue?.message ?? 'bad input'}). Fix it and try again.`,
      isError: true,
    }
  }
  const request = tool.build(parsed.data as never)
  if (!mayExecute(tool.name, request.method, request.path)) {
    return { content: 'That change cannot be drafted by the assistant.', isError: true }
  }
  const id = ulid()
  drafts.push({ id, tool: tool.name, ...request })
  return {
    content: `Draft recorded as pending action ${id}: ${request.summary} Nothing has been saved. The user must press Confirm in the app for it to happen.`,
    isError: false,
  }
}

const REFUSAL: Record<AiLocale, string> = {
  en: 'I can’t help with that request.',
  ar: 'لا يمكنني المساعدة في هذا الطلب.',
}
const EMPTY_REPLY: Record<AiLocale, string> = {
  en: 'I could not produce an answer for that. Please rephrase or try again.',
  ar: 'لم أتمكن من تقديم إجابة. يرجى إعادة الصياغة أو المحاولة مرة أخرى.',
}

function tokensOf(message: BetaMessage): { input: number; output: number } {
  const usage = message.usage
  return {
    input:
      (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0),
    output: usage.output_tokens ?? 0,
  }
}

export interface TurnResult {
  thread: AssistantThreadDetail
}

export async function runTurn(
  deps: AssistantDeps,
  principal: Principal,
  caller: ApiCaller,
  threadId: string,
  content: string,
  meta: RequestMeta,
): Promise<TurnResult> {
  /* Read phase: thread, gate, template, history. */
  const prepared = await withTenant(deps.db, principal, async (tx) => {
    const [thread] = await tx
      .select()
      .from(aiThreads)
      .where(and(eq(aiThreads.id, threadId), eq(aiThreads.userId, principal.userId), isNull(aiThreads.deletedAt)))
      .limit(1)
    if (!thread) throw notFound('Conversation')
    const budget = await assertModelCallAllowed(tx, principal.orgId, deps.config, deps.model.configured)
    const locale = thread.locale as AiLocale
    const template = await resolveTemplate(tx, principal.orgId, 'assistant.system', locale)
    const history = await tx
      .select({ role: aiMessages.role, content: aiMessages.content })
      .from(aiMessages)
      .where(eq(aiMessages.threadId, thread.id))
      .orderBy(desc(aiMessages.createdAt), desc(aiMessages.id))
      .limit(HISTORY_MESSAGES)
    return { thread, budget, locale, template, history: history.reverse() }
  })

  const { locale, template } = prepared
  const system = `${template.body}\n\n${SAFETY_RULES}`
  const messages: BetaMessageParam[] = [
    ...prepared.history.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    { role: 'user', content },
  ]

  const drafts: DraftedAction[] = []
  let inputTokens = 0
  let outputTokens = 0
  let reply = ''
  let stopReason: string | null = null
  let servedModel = deps.config.model
  const tools = toolDefinitions()

  for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration += 1) {
    const remaining = prepared.budget.remaining - inputTokens - outputTokens
    if (remaining <= 0) {
      stopReason = 'budget_exhausted'
      break
    }
    const response = await deps.model.send({
      model: deps.config.model,
      system,
      messages,
      tools,
      maxTokens: Math.max(256, Math.min(MAX_RESPONSE_TOKENS, remaining)),
    })
    const used = tokensOf(response)
    inputTokens += used.input
    outputTokens += used.output
    servedModel = response.model || servedModel
    stopReason = response.stop_reason ?? null

    if (response.stop_reason === 'refusal') {
      reply = REFUSAL[locale]
      break
    }
    if (response.stop_reason !== 'tool_use') {
      reply = textOf(response)
      break
    }

    /* Echo the assistant turn back unchanged — thinking blocks included, as
     * the reference requires for the same model — then answer every tool call
     * in one user message. */
    messages.push({ role: 'assistant', content: response.content as BetaMessageParam['content'] })
    const results: Extract<BetaMessageParam['content'], unknown[]> = []
    for (const block of response.content) {
      if (block.type !== 'tool_use') continue
      const tool = TOOL_BY_NAME.get(block.name)
      let outcome: ToolOutcome
      if (!tool) {
        outcome = {
          content:
            'No such tool. The assistant cannot approve, reject, pay, post, refund, void, move stock or change a workflow stage; the user must do that in the app.',
          isError: true,
        }
      } else if (tool.kind === 'read') {
        outcome = await runReadTool(tool, block.input, caller)
      } else {
        outcome = runDraftTool(tool, block.input, drafts)
      }
      results.push({ type: 'tool_result', tool_use_id: block.id, content: outcome.content, is_error: outcome.isError })
    }
    messages.push({ role: 'user', content: results })
    if (iteration === MAX_TOOL_ITERATIONS - 1) stopReason = 'max_iterations'
  }

  if (!reply) {
    const pending = drafts.length
    reply =
      pending > 0
        ? locale === 'ar'
          ? `أعددت ${pending} مسودة بانتظار تأكيدك.`
          : `I prepared ${pending} draft(s) awaiting your confirmation.`
        : EMPTY_REPLY[locale]
  }

  /* Write phase: the whole turn, atomically. */
  await withTenant(deps.db, principal, async (tx) => {
    const outputId = ulid()
    await tx.insert(aiOutputs).values({
      id: outputId,
      orgId: principal.orgId,
      branchId: principal.branchId,
      userId: principal.userId,
      surface: 'assistant',
      subjectRef: threadId,
      templateId: template.id,
      model: servedModel,
      locale,
      content: reply,
      stopReason,
      inputTokens,
      outputTokens,
      aiGenerated: true,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    } as never)
    await recordUsage(tx, principal.orgId, inputTokens + outputTokens)
    const userMessageId = ulid()
    await tx.insert(aiMessages).values([
      {
        id: userMessageId,
        orgId: principal.orgId,
        branchId: principal.branchId,
        threadId,
        userId: principal.userId,
        role: 'user',
        content,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      },
      {
        id: ulid(),
        orgId: principal.orgId,
        branchId: principal.branchId,
        threadId,
        userId: principal.userId,
        role: 'assistant',
        content: reply,
        outputId,
        createdBy: principal.userId,
        updatedBy: principal.userId,
        /* One millisecond after, so the pair always sorts user-then-reply. */
        createdAt: sql`now() + interval '1 millisecond'`,
      },
    ] as never)
    for (const draftAction of drafts) {
      await tx.insert(aiPendingActions).values({
        id: draftAction.id,
        orgId: principal.orgId,
        branchId: principal.branchId,
        userId: principal.userId,
        threadId,
        tool: draftAction.tool,
        method: draftAction.method,
        path: draftAction.path,
        body: draftAction.body,
        summary: draftAction.summary,
        status: 'pending',
        createdBy: principal.userId,
        updatedBy: principal.userId,
      } as never)
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'ai_pending_action',
        entityId: draftAction.id,
        after: { tool: draftAction.tool, method: draftAction.method, path: draftAction.path, outputId },
        ...meta,
      })
    }
    await tx.update(aiThreads).set({ updatedBy: principal.userId }).where(eq(aiThreads.id, threadId))
  })

  return { thread: await readThread(deps.db, principal, threadId) }
}

export interface ConfirmResult {
  action: PendingAction
  result: unknown
}

/** Executes a drafted action as the person confirming it — who must be the
 *  person it was drafted for. The row is claimed (`pending` → `confirmed`)
 *  before the request is made, so a double click cannot write twice; the
 *  write itself carries the action id as its idempotency key as well. */
export async function confirmAction(
  db: Database,
  principal: Principal,
  caller: ApiCaller,
  actionId: string,
  meta: RequestMeta,
): Promise<ConfirmResult> {
  const claimed = await withTenant(db, principal, async (tx) => {
    const [row] = await tx
      .select()
      .from(aiPendingActions)
      .where(and(eq(aiPendingActions.id, actionId), eq(aiPendingActions.userId, principal.userId)))
      .for('update')
      .limit(1)
    if (!row) throw notFound('Drafted action')
    if (row.status !== 'pending') throw conflict(`This drafted action is already ${row.status}.`)
    if (!mayExecute(row.tool, row.method, row.path)) {
      await tx
        .update(aiPendingActions)
        .set({ status: 'failed', resultStatus: 403, decidedAt: new Date(), updatedBy: principal.userId })
        .where(eq(aiPendingActions.id, row.id))
      return { refused: true as const }
    }
    const [after] = await tx
      .update(aiPendingActions)
      .set({ status: 'confirmed', decidedAt: new Date(), updatedBy: principal.userId })
      .where(eq(aiPendingActions.id, row.id))
      .returning()
    await writeAudit(tx, {
      actor: principal,
      action: 'command',
      entity: 'ai_pending_action',
      entityId: row.id,
      before: { status: row.status },
      after: { status: 'confirmed', tool: row.tool, path: row.path },
      reason: 'Human confirmed an AI-drafted action.',
      ...meta,
    })
    return { refused: false as const, row: after as ActionRow }
  })
  /* Outside the transaction: the refusal must be recorded even though the
   * request then fails. */
  if (claimed.refused) throw forbidden({
    en: 'The assistant may not perform that action. Do it yourself in the app.',
    ar: 'لا يمكن للمساعد تنفيذ هذا الإجراء. نفّذه بنفسك في التطبيق.',
  })

  const row = claimed.row
  const response = await caller.send(row.method as 'POST' | 'PUT' | 'PATCH', row.path, row.body, row.id)
  const ok = response.status >= 200 && response.status < 300
  /* Presented rows carry the ULID as `_id` and often a human code as `id`. */
  const created = ok && response.body && typeof response.body === 'object' ? (response.body as Record<string, unknown>) : null
  const ref = created ? String(created._id ?? created.id ?? '').slice(0, 64) || null : null

  const final = await withTenant(db, principal, async (tx) => {
    const [after] = await tx
      .update(aiPendingActions)
      .set({
        status: ok ? 'confirmed' : 'failed',
        resultStatus: response.status,
        resultRef: ref,
        updatedBy: principal.userId,
      })
      .where(eq(aiPendingActions.id, row.id))
      .returning()
    /* Provenance (§3.4): the person is the actor on the business record's own
     * audit row, written by the endpoint that performed the write; this row
     * ties that record back to the AI draft it came from. */
    await writeAudit(tx, {
      actor: principal,
      action: 'command',
      entity: 'ai_pending_action',
      entityId: row.id,
      after: { resultStatus: response.status, resultRef: ref, provenance: `ai_pending_action:${row.id}` },
      ...meta,
    })
    return after as ActionRow
  })
  return { action: presentAction(final), result: response.body }
}

export async function rejectAction(
  db: Database,
  principal: Principal,
  actionId: string,
  meta: RequestMeta,
): Promise<PendingAction> {
  return withTenant(db, principal, async (tx) => {
    const [row] = await tx
      .select()
      .from(aiPendingActions)
      .where(and(eq(aiPendingActions.id, actionId), eq(aiPendingActions.userId, principal.userId)))
      .for('update')
      .limit(1)
    if (!row) throw notFound('Drafted action')
    if (row.status !== 'pending') throw conflict(`This drafted action is already ${row.status}.`)
    const [after] = await tx
      .update(aiPendingActions)
      .set({ status: 'rejected', decidedAt: new Date(), updatedBy: principal.userId })
      .where(eq(aiPendingActions.id, row.id))
      .returning()
    await writeAudit(tx, {
      actor: principal,
      action: 'reject',
      entity: 'ai_pending_action',
      entityId: row.id,
      before: { status: row.status },
      after: { status: 'rejected' },
      ...meta,
    })
    return presentAction(after as ActionRow)
  })
}
