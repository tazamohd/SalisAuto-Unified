/** Writers for the AI platform's two writable collections (BLK-013 wave 2,
 *  pack AI): the prompt library and the automation rules. Spread into
 *  `WRITERS`; the generic router supplies RBAC, tenant RLS, audit and
 *  optimistic concurrency, and what is specific to these two is here.
 *
 *  Prompts
 *   - A prompt starts as a draft (version 1 of a new family, or the next
 *     version of the family named by `basedOn`). Code and version number are
 *     the server's.
 *   - Content changes only in draft. A published version is what people ran.
 *   - Status moves follow `AI_PROMPT_TRANSITIONS`. Publishing stamps
 *     `publishedAt`/`publishedBy` and archives the family's previously
 *     published version first — the partial unique index would refuse two.
 *
 *  Automation rules
 *   - A rule starts as a draft; code is the server's; it is org-wide
 *     (`branch_id` NULL), so a branch-scoped principal whose write raises an
 *     event still sees the rule the event should fire.
 *   - The definition (trigger, conditions, actions) changes only while the
 *     rule is a draft or disabled, and the *merged* definition is re-checked
 *     against the trigger catalog on every edit.
 *   - Status moves follow `AUTOMATION_RULE_TRANSITIONS`; `enabledAt` and
 *     `archivedAt` are derived from the move.
 */
import { and, eq, isNull, max, ne } from 'drizzle-orm'
import {
  AI_PROMPT_TRANSITIONS,
  AUTOMATION_RULE_EDITABLE,
  AUTOMATION_RULE_TRANSITIONS,
  aiPromptCreate,
  aiPromptUpdate,
  automationDefinitionIssues,
  automationRuleCreate,
  automationRuleUpdate,
  transitionAllowed,
  type AutomationAction,
  type AutomationCondition,
  type AutomationRuleStatus,
  type TransitionTable,
} from '@salis/contract'
import { aiPrompts } from './db/schema'
import { randomCode } from './compliance-writers'
import { badRequest, notFound, ruleViolated } from './http/errors'
import type { Writer } from './writers'

function checkTransition<S extends string>(table: TransitionTable<S>, from: S, to: S, what: string): void {
  if (!(to in table)) throw ruleViolated(`"${to}" is not a ${what} status.`, 'status')
  if (!transitionAllowed(table, from, to)) throw ruleViolated(`A ${what} that is ${from} cannot move to ${to}.`, 'status')
}

function movingTo(input: Record<string, unknown>, existing: Record<string, unknown>): string | null {
  if (!('status' in input) || input.status === undefined) return null
  return input.status === existing.status ? null : String(input.status)
}

const PROMPT_CONTENT = ['title', 'category', 'body', 'description'] as const
const RULE_DEFINITION = ['trigger', 'conditions', 'actions'] as const

export const AI_WRITERS: Readonly<Record<string, Writer>> = {
  aiPrompts: {
    create: aiPromptCreate,
    update: aiPromptUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        const basedOn = value.basedOn as string | undefined
        delete value.basedOn
        value.status = 'draft'
        value.branchId = null
        value.category = value.category ?? 'other'
        if (basedOn) {
          const [source] = await ctx.tx
            .select({ id: aiPrompts.id, code: aiPrompts.code })
            .from(aiPrompts)
            .where(and(eq(aiPrompts.id, basedOn), isNull(aiPrompts.deletedAt)))
            .limit(1)
          if (!source) throw notFound('Prompt')
          const [top] = await ctx.tx
            .select({ n: max(aiPrompts.versionNo) })
            .from(aiPrompts)
            .where(eq(aiPrompts.code, source.code))
          value.code = source.code
          value.versionNo = Number(top?.n ?? 0) + 1
          value.basedOnId = source.id
        } else {
          value.code = randomCode('PRM')
          value.versionNo = 1
        }
        return value
      }

      if (existing.status !== 'draft' && PROMPT_CONTENT.some((k) => k in value && value[k] !== undefined)) {
        throw ruleViolated('Only a draft prompt can be edited. Start a new version from this one instead.', 'status')
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(AI_PROMPT_TRANSITIONS, existing.status as never, to as never, 'prompt')
        if (to === 'published') {
          /* Retire the family's live version first, so the one-published
           * index never sees two. */
          await ctx.tx
            .update(aiPrompts)
            .set({ status: 'archived', archivedAt: new Date(), updatedBy: ctx.principal.userId })
            .where(
              and(
                eq(aiPrompts.code, String(existing.code)),
                eq(aiPrompts.status, 'published'),
                ne(aiPrompts.id, String(existing.id)),
                isNull(aiPrompts.deletedAt),
              ),
            )
          value.publishedAt = new Date()
          value.publishedBy = ctx.principal.userId
        }
        if (to === 'archived') value.archivedAt = new Date()
      }
      return value
    },
  },

  automationRules: {
    create: automationRuleCreate,
    update: automationRuleUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.code = randomCode('AUT')
        value.status = 'draft'
        value.branchId = null
        return value
      }

      const status = existing.status as AutomationRuleStatus
      if (status === 'archived') throw ruleViolated('An archived rule cannot be changed.', 'status')
      const touchesDefinition = RULE_DEFINITION.some((k) => k in value && value[k] !== undefined)
      if (touchesDefinition) {
        if (!AUTOMATION_RULE_EDITABLE.includes(status)) {
          throw ruleViolated('Disable the rule before changing its trigger, conditions or actions.', 'status')
        }
        const trigger = String(value.trigger ?? existing.trigger)
        const conditions = (value.conditions ?? existing.conditions) as AutomationCondition[]
        const actions = (value.actions ?? existing.actions) as AutomationAction[]
        const issue = automationDefinitionIssues(trigger, conditions, actions)[0]
        if (issue) throw badRequest(issue.message, issue.path.join('.'))
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(AUTOMATION_RULE_TRANSITIONS, status, to as AutomationRuleStatus, 'automation rule')
        if (to === 'enabled') value.enabledAt = new Date()
        if (to === 'archived') value.archivedAt = new Date()
      }
      return value
    },
  },
}
