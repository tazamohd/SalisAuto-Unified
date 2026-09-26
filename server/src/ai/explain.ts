/** "Explain this" — the only thing a model does on the recommender screens.
 *
 *  The recommenders and predictors (`./recommend.ts`, `./predict.ts`) are
 *  deterministic and statistical; they compute the answer. This asks a model
 *  to put that answer into words, in the org's language, and stores what it
 *  said with the template id and model. The model is handed the computed
 *  result and nothing else — no tools, no database — so it has no means to
 *  change the ranking it is explaining, and the prompt tells it not to try.
 */
import { ulid } from 'ulid'
import type { AiLocale, AiOutput, ExplainRequest } from '@salis/contract'
import type { Database } from '../db/client'
import { aiOutputs } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import type { AiConfig } from './config'
import { minimise } from './minimise'
import { textOf, type ModelClient } from './model-client'
import { assertModelCallAllowed, recordUsage } from './settings'
import { resolveTemplate } from './templates'

const MAX_EXPLAIN_TOKENS = 1024
const MAX_RESULT_CHARS = 20_000

const REFUSAL: Record<AiLocale, string> = {
  en: 'No explanation is available for this result.',
  ar: 'لا يتوفر شرح لهذه النتيجة.',
}

type OutputRow = typeof aiOutputs.$inferSelect

export function presentOutput(row: OutputRow): AiOutput {
  return {
    id: row.id,
    surface: row.surface as AiOutput['surface'],
    subjectRef: row.subjectRef,
    templateId: row.templateId,
    model: row.model,
    locale: row.locale as AiLocale,
    content: row.content,
    stopReason: row.stopReason,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    aiGenerated: true,
    userId: row.userId,
    createdAt: row.createdAt.toISOString(),
  }
}

export async function explainResult(
  deps: { db: Database; config: AiConfig; model: ModelClient },
  principal: Principal,
  input: ExplainRequest,
): Promise<AiOutput> {
  const prepared = await withTenant(deps.db, principal, async (tx) => ({
    budget: await assertModelCallAllowed(tx, principal.orgId, deps.config, deps.model.configured),
    template: await resolveTemplate(tx, principal.orgId, 'explain.recommendation', input.locale),
  }))

  const payload = JSON.stringify(minimise(input.result))
  const response = await deps.model.send({
    model: deps.config.model,
    system: prepared.template.body,
    messages: [
      {
        role: 'user',
        content: `Result kind: ${input.kind}\nComputed result (JSON):\n${payload.slice(0, MAX_RESULT_CHARS)}`,
      },
    ],
    maxTokens: Math.max(256, Math.min(MAX_EXPLAIN_TOKENS, prepared.budget.remaining)),
  })
  const content =
    response.stop_reason === 'refusal' ? REFUSAL[input.locale] : textOf(response) || REFUSAL[input.locale]
  const usage = response.usage
  const inputTokens =
    (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0)
  const outputTokens = usage.output_tokens ?? 0

  return withTenant(deps.db, principal, async (tx) => {
    await recordUsage(tx, principal.orgId, inputTokens + outputTokens)
    const [row] = await tx
      .insert(aiOutputs)
      .values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: principal.branchId,
        userId: principal.userId,
        surface: input.kind === 'damage' ? 'damage' : 'explain',
        subjectRef: input.subjectRef ?? input.kind,
        templateId: prepared.template.id,
        model: response.model || deps.config.model,
        locale: input.locale,
        content,
        stopReason: response.stop_reason ?? null,
        inputTokens,
        outputTokens,
        aiGenerated: true,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      } as never)
      .returning()
    return presentOutput(row as OutputRow)
  })
}
