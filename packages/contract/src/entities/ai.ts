/** The AI platform (BLK-013 wave 2, pack AI) — what these screens can own
 *  while no AI provider is integrated anywhere in this system.
 *
 *  There is no language or vision model behind any route. The provider seam
 *  (`server/src/integrations/ai.ts`) follows the OBD bridge's idiom exactly:
 *  `AI_TRANSPORT=unconfigured` (the default) refuses with a 503 naming what is
 *  missing, and `mock` returns deterministic text labelled as a mock on every
 *  response, for tests only. Nothing here fabricates an answer, a score or an
 *  assessment.
 *
 *  What *is* real, and therefore has an entity below:
 *
 *  - **Prompt library** — versioned prompt records moved through
 *    `draft → published → archived` by `AI_PROMPT_TRANSITIONS`. A family of
 *    versions shares one code; publishing a version archives the family's
 *    previously published one, so a family has at most one live version.
 *  - **Automation rules** — a trigger from `AUTOMATION_TRIGGERS`, conditions
 *    over that trigger's own fields, and actions the system genuinely performs
 *    (create a CRM task, create a notification). The definition is validated
 *    against the catalog here and again by the server writer; the evaluation
 *    engine is `evaluateAutomationConditions` + `renderAutomationTemplate`,
 *    pure functions the server runs inside the triggering transaction.
 *  - **Model settings** — the organization's provider/model configuration.
 *    The API key is write-only: it is encrypted at rest and no response ever
 *    carries it or any part of it, only whether one is set.
 *  - **Conversation messages** — the transcript of a conversation that went
 *    through the seam. With no provider there are none to record, and the
 *    screens say so.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import { crmTaskPriority } from './crm'
import { notificationCategory, notificationSeverity } from './notification'
import { transitionAllowed, type TransitionTable } from './compliance'

/* ================================================================= prompts */

/** A classification a person picks when filing a prompt. */
export const aiPromptCategory = z.enum(['operations', 'workshop', 'customers', 'finance', 'inventory', 'other'])
export type AiPromptCategory = z.infer<typeof aiPromptCategory>

export const aiPromptStatus = z.enum(['draft', 'published', 'archived'])
export type AiPromptStatus = z.infer<typeof aiPromptStatus>

/** A draft is edited and then published or abandoned; a published version is
 *  retired by archiving it (or by publishing a newer version of the same
 *  prompt, which archives it for you). Archived is final — to revive a prompt,
 *  start a new version from it, so the history keeps what was live when. */
export const AI_PROMPT_TRANSITIONS: TransitionTable<AiPromptStatus> = {
  draft: ['published', 'archived'],
  published: ['archived'],
  archived: [],
}

export function canTransitionAiPrompt(from: AiPromptStatus, to: AiPromptStatus): boolean {
  return transitionAllowed(AI_PROMPT_TRANSITIONS, from, to)
}

export const aiPromptCreate = z.object({
  title: nonEmpty.max(160),
  category: aiPromptCategory.optional(),
  /** The prompt text itself. */
  body: nonEmpty.max(8000),
  /** What it is for, in a sentence. */
  description: z.string().max(500).optional(),
  /** Start a new version of an existing prompt: the id of any version of it.
   *  The new version is a draft carrying the family's code and the next version
   *  number; the fields above are its content. */
  basedOn: z.string().min(1).max(64).optional(),
})
export type AiPromptCreate = z.infer<typeof aiPromptCreate>

/** Content can change only while a version is a draft — a published version is
 *  what people ran, and editing it in place would rewrite that. */
export const aiPromptUpdate = z.object({
  title: nonEmpty.max(160).optional(),
  category: aiPromptCategory.optional(),
  body: nonEmpty.max(8000).optional(),
  description: z.string().max(500).nullable().optional(),
  status: aiPromptStatus.optional(),
})
export type AiPromptUpdate = z.infer<typeof aiPromptUpdate>

/* ========================================================== automation rules */

export type AutomationFieldType = 'string' | 'number'

export interface AutomationTriggerDef {
  /** Where in the system the event is raised — named so a reader can check it. */
  raisedBy: string
  /** The event's fields: what conditions may test and templates may quote. */
  fields: Readonly<Record<string, AutomationFieldType>>
}

/** Every event the engine is wired to. Each one is raised by a real write path
 *  (named in `raisedBy`), inside that write's transaction — an entry here with
 *  no hook would be a rule that can never fire. */
export const AUTOMATION_TRIGGERS = {
  'job.created': {
    raisedBy: 'POST /jobs, POST /appointments/:id/job-card',
    fields: { code: 'string', service: 'string', priority: 'string', customerName: 'string', vehicleLabel: 'string' },
  },
  'job.stage_changed': {
    raisedBy: 'POST /jobs/:id/transition',
    fields: { code: 'string', from: 'string', to: 'string', priority: 'string', customerName: 'string', vehicleLabel: 'string' },
  },
  'customer.created': {
    raisedBy: 'POST /customers',
    fields: { name: 'string', type: 'string', phone: 'string' },
  },
  'appointment.created': {
    raisedBy: 'POST /appointments',
    fields: { customerName: 'string', plate: 'string', serviceLabel: 'string', bay: 'string', scheduledDate: 'string' },
  },
  'invoice.issued': {
    raisedBy: 'POST /invoices/:id/issue',
    fields: { code: 'string', customerName: 'string', totalHalalas: 'number' },
  },
} as const satisfies Record<string, AutomationTriggerDef>

export type AutomationTrigger = keyof typeof AUTOMATION_TRIGGERS
export const automationTrigger = z.enum(
  Object.keys(AUTOMATION_TRIGGERS) as [AutomationTrigger, ...AutomationTrigger[]],
)

/** String fields compare as text; number fields numerically. `in` takes a list. */
export const automationOp = z.enum(['eq', 'neq', 'in', 'contains', 'gt', 'gte', 'lt', 'lte'])
export type AutomationOp = z.infer<typeof automationOp>

const OPS_BY_TYPE: Readonly<Record<AutomationFieldType, readonly AutomationOp[]>> = {
  string: ['eq', 'neq', 'in', 'contains'],
  number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'],
}

export function opsForFieldType(type: AutomationFieldType): readonly AutomationOp[] {
  return OPS_BY_TYPE[type]
}

export const automationCondition = z
  .object({
    field: z.string().min(1).max(64),
    op: automationOp,
    value: z.union([z.string().max(200), z.number().finite(), z.array(z.string().max(200)).min(1).max(20)]),
  })
  .strict()
export type AutomationCondition = z.infer<typeof automationCondition>

/** The two things a rule can make happen. Both are rows this system already
 *  owns and shows elsewhere (CRM Tasks, the notification centre). `title` and
 *  `message` may quote the event's fields as `{{field}}`. */
export const automationAction = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('create_crm_task'),
      title: nonEmpty.max(300),
      priority: crmTaskPriority,
      /** Days after the event the task falls due; omitted, the task has no due
       *  date. A value the rule's author sets, never a default. */
      dueInDays: z.number().int().min(0).max(365).nullable().optional(),
      assignedTo: z.string().max(200).nullable().optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('create_notification'),
      title: nonEmpty.max(200),
      message: nonEmpty.max(2000),
      severity: notificationSeverity,
      category: notificationCategory,
    })
    .strict(),
])
export type AutomationAction = z.infer<typeof automationAction>
export type AutomationActionType = AutomationAction['type']

export const automationRuleStatus = z.enum(['draft', 'enabled', 'disabled', 'archived'])
export type AutomationRuleStatus = z.infer<typeof automationRuleStatus>

/** A rule is written as a draft, enabled, and paused/resumed as often as
 *  needed; it is archived from draft or from paused — never straight from
 *  enabled, so retiring a live rule is two deliberate steps. */
export const AUTOMATION_RULE_TRANSITIONS: TransitionTable<AutomationRuleStatus> = {
  draft: ['enabled', 'archived'],
  enabled: ['disabled'],
  disabled: ['enabled', 'archived'],
  archived: [],
}

export function canTransitionAutomationRule(from: AutomationRuleStatus, to: AutomationRuleStatus): boolean {
  return transitionAllowed(AUTOMATION_RULE_TRANSITIONS, from, to)
}

/** The statuses in which a rule's definition may change. An enabled rule is
 *  disabled first, so every run in the log ran the definition it names. */
export const AUTOMATION_RULE_EDITABLE: readonly AutomationRuleStatus[] = ['draft', 'disabled']

export const MAX_AUTOMATION_CONDITIONS = 10
export const MAX_AUTOMATION_ACTIONS = 10

const TEMPLATE_FIELD = /\{\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}\}/g

/** The problems with a rule definition, checked against the trigger catalog:
 *  conditions may only test the trigger's fields with operators that suit the
 *  field's type, and templates may only quote the trigger's fields. Empty when
 *  the definition is sound. Shared by the contract schema and the server
 *  writer (which re-checks the merged definition on every edit). */
export function automationDefinitionIssues(
  trigger: string,
  conditions: readonly AutomationCondition[],
  actions: readonly AutomationAction[],
): { path: (string | number)[]; message: string }[] {
  const issues: { path: (string | number)[]; message: string }[] = []
  const def = (AUTOMATION_TRIGGERS as Record<string, AutomationTriggerDef>)[trigger]
  if (!def) return [{ path: ['trigger'], message: `"${trigger}" is not a trigger this system raises.` }]
  const fields = def.fields
  conditions.forEach((condition, index) => {
    const type = fields[condition.field]
    if (!type) {
      issues.push({ path: ['conditions', index, 'field'], message: `"${condition.field}" is not a field of ${trigger}.` })
      return
    }
    if (!OPS_BY_TYPE[type].includes(condition.op)) {
      issues.push({ path: ['conditions', index, 'op'], message: `"${condition.op}" does not apply to the ${type} field "${condition.field}".` })
      return
    }
    const value = condition.value
    if (condition.op === 'in') {
      if (!Array.isArray(value)) issues.push({ path: ['conditions', index, 'value'], message: '"in" takes a list of values.' })
    } else if (type === 'number') {
      if (typeof value !== 'number') issues.push({ path: ['conditions', index, 'value'], message: `"${condition.field}" is a number.` })
    } else if (typeof value !== 'string') {
      issues.push({ path: ['conditions', index, 'value'], message: `"${condition.field}" takes a single text value.` })
    }
  })
  actions.forEach((action, index) => {
    const texts = action.type === 'create_crm_task' ? { title: action.title } : { title: action.title, message: action.message }
    for (const [key, text] of Object.entries(texts)) {
      for (const match of text.matchAll(TEMPLATE_FIELD)) {
        const name = match[1] as string
        if (!fields[name]) {
          issues.push({ path: ['actions', index, key], message: `{{${name}}} is not a field of ${trigger}.` })
        }
      }
    }
  })
  return issues
}

const ruleDefinition = {
  name: nonEmpty.max(160),
  description: z.string().max(1000).optional(),
  trigger: automationTrigger,
  conditions: z.array(automationCondition).max(MAX_AUTOMATION_CONDITIONS).default([]),
  actions: z.array(automationAction).min(1, 'a rule needs at least one action').max(MAX_AUTOMATION_ACTIONS),
}

export const automationRuleCreate = z
  .object(ruleDefinition)
  .superRefine((value, ctx) => {
    for (const issue of automationDefinitionIssues(value.trigger, value.conditions, value.actions)) {
      ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message })
    }
  })
export type AutomationRuleCreate = z.infer<typeof automationRuleCreate>

/** Partial: the writer merges the patch with the stored definition and checks
 *  the result with `automationDefinitionIssues`, since a new trigger can make
 *  an unchanged condition invalid. */
export const automationRuleUpdate = z.object({
  name: nonEmpty.max(160).optional(),
  description: z.string().max(1000).nullable().optional(),
  trigger: automationTrigger.optional(),
  conditions: z.array(automationCondition).max(MAX_AUTOMATION_CONDITIONS).optional(),
  actions: z.array(automationAction).min(1).max(MAX_AUTOMATION_ACTIONS).optional(),
  status: automationRuleStatus.optional(),
})
export type AutomationRuleUpdate = z.infer<typeof automationRuleUpdate>

export type AutomationEventFields = Readonly<Record<string, string | number | null | undefined>>

/** Whether an event satisfies every condition (they are ANDed; no conditions
 *  means every event of the trigger matches). A field the event does not carry
 *  satisfies nothing but `neq`. Text comparison ignores case and surrounding
 *  space, so `QC` and `qc` are the same stage. */
export function evaluateAutomationConditions(
  conditions: readonly AutomationCondition[],
  fields: AutomationEventFields,
): boolean {
  return conditions.every((condition) => {
    const actual = fields[condition.field]
    if (actual === null || actual === undefined) return condition.op === 'neq'
    const text = (v: unknown) => String(v).trim().toLowerCase()
    switch (condition.op) {
      case 'eq':
        return typeof actual === 'number' ? actual === Number(condition.value) : text(actual) === text(condition.value)
      case 'neq':
        return typeof actual === 'number' ? actual !== Number(condition.value) : text(actual) !== text(condition.value)
      case 'in':
        return Array.isArray(condition.value) && condition.value.some((v) => text(v) === text(actual))
      case 'contains':
        return text(actual).includes(text(condition.value))
      case 'gt':
        return typeof actual === 'number' && actual > Number(condition.value)
      case 'gte':
        return typeof actual === 'number' && actual >= Number(condition.value)
      case 'lt':
        return typeof actual === 'number' && actual < Number(condition.value)
      case 'lte':
        return typeof actual === 'number' && actual <= Number(condition.value)
      default:
        return false
    }
  })
}

/** `{{field}}` → the event's value, verbatim. A field the event lacks renders
 *  empty. No expressions, no code: substitution only. */
export function renderAutomationTemplate(template: string, fields: AutomationEventFields): string {
  return template.replace(TEMPLATE_FIELD, (_, name: string) => {
    const value = fields[name]
    return value === null || value === undefined ? '' : String(value)
  })
}

/** How one run went: every action's outcome is recorded, and the run failed
 *  as a whole when any action failed (the actions are rolled back together). */
export const automationRunStatus = z.enum(['succeeded', 'failed'])
export type AutomationRunStatus = z.infer<typeof automationRunStatus>

/* ============================================================ model settings */

/** `PUT /ai/model-settings`. Every field optional, so a screen can change one
 *  thing. The API key is write-only: send `apiKey` to set or replace it and
 *  `clearApiKey: true` to remove it; no response ever returns it. Temperature
 *  is an integer in hundredths (0.70 is 70) so no float crosses the boundary. */
export const aiModelSettingsPut = z
  .object({
    providerName: z.string().trim().min(1).max(80).nullable().optional(),
    modelName: z.string().trim().min(1).max(120).nullable().optional(),
    endpointUrl: z
      .string()
      .trim()
      .max(300)
      .url()
      .refine((url) => url.startsWith('https://'), 'the endpoint must be https')
      .nullable()
      .optional(),
    temperatureHundredths: z.number().int().min(0).max(200).nullable().optional(),
    maxOutputTokens: z.number().int().min(1).max(200_000).nullable().optional(),
    systemPrompt: z.string().max(8000).nullable().optional(),
    apiKey: z.string().min(8).max(500).optional(),
    clearApiKey: z.literal(true).optional(),
  })
  .strict()
  .refine((v) => !(v.apiKey !== undefined && v.clearApiKey), {
    message: 'Send either apiKey or clearApiKey, not both.',
    path: ['clearApiKey'],
  })
export type AiModelSettingsPut = z.infer<typeof aiModelSettingsPut>

/* ============================================================ conversations */

/** Which screen a conversation belongs to. `chatbot_preview` is the staff
 *  preview of the customer chatbot: no customer-facing chat channel exists, so
 *  nothing a customer typed is ever in this table. */
export const aiConversationChannel = z.enum(['assistant', 'chatbot_assistant', 'chatbot_preview'])
export type AiConversationChannel = z.infer<typeof aiConversationChannel>

export const aiChatSend = z
  .object({
    /** Continue this conversation; omitted, a new one is started. */
    conversationId: z.string().min(1).max(64).optional(),
    channel: aiConversationChannel,
    content: nonEmpty.max(4000),
    /** A published prompt from the library to run with the message. */
    promptId: z.string().min(1).max(64).optional(),
  })
  .strict()
export type AiChatSend = z.infer<typeof aiChatSend>

/* ========================================================== rule-based review */

/** The rule-based transaction checks (ML-Fraud-Detection). Not machine
 *  learning: each is a named rule over recorded data, and the screen says so. */
export const FRAUD_CHECKS = [
  'duplicate_payment_reference',
  'payments_exceed_invoice',
  'payment_on_cancelled_invoice',
  'discount_above_threshold',
  'cash_payment_above_threshold',
] as const
export type FraudCheckId = (typeof FRAUD_CHECKS)[number]
