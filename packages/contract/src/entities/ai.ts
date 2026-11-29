/** The AI platform contract (batch 8: AI1–AI3).
 *
 *  Three rules shape every schema here, and each is a rule from
 *  `docs/AI_GOVERNANCE.md` rather than a preference:
 *
 *  - **Off by default, on only with consent.** `aiSettingsUpdate` refuses
 *    `enabled: true` unless the same request carries the PDPL opt-in and the
 *    sub-processor acknowledgement; the database repeats the rule as a CHECK.
 *  - **A model drafts; a person commits.** Nothing in this file lets a model
 *    output become a write. The assistant's writes arrive as pending actions a
 *    human confirms; the automation engine's actions are limited to three
 *    low-risk verbs; a damage assessment is an advisory draft, never an
 *    estimate.
 *  - **Every output is labelled.** A row that came from a model carries the
 *    template id and model that produced it and `aiGenerated: true`.
 */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'

export const aiLocale = z.enum(['ar', 'en'])
export type AiLocale = z.infer<typeof aiLocale>

/* ---------------------------------------------------------------- settings */

export const aiSettingsUpdate = z
  .object({
    enabled: z.boolean(),
    /** The org's explicit PDPL opt-in to sending minimised workshop data to
     *  the recorded sub-processor. Required whenever `enabled` is true. */
    pdplOptIn: z.boolean().optional(),
    /** The admin acknowledges the sub-processor the server names in
     *  `GET /ai/settings` (`subProcessor`, `subProcessorRegion`). */
    subProcessorAcknowledged: z.boolean().optional(),
    monthlyTokenBudget: z.number().int().min(0).max(100_000_000).optional(),
    automationEnabled: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.enabled && !(value.pdplOptIn && value.subProcessorAcknowledged)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pdplOptIn'],
        message: 'Turning AI on needs the PDPL opt-in and the sub-processor acknowledgement.',
      })
    }
  })
export type AiSettingsUpdate = z.infer<typeof aiSettingsUpdate>

export interface AiSettings {
  enabled: boolean
  pdplOptIn: boolean
  consentAt: string | null
  consentBy: string | null
  subProcessor: string
  subProcessorRegion: string
  model: string
  monthlyTokenBudget: number
  tokensUsedThisMonth: number
  automationEnabled: boolean
  /** False when the deployment has no provider key: every model call answers
   *  503 whatever `enabled` says. */
  providerConfigured: boolean
}

/* --------------------------------------------------------------- templates */

export const aiTemplateKey = z.enum(['assistant.system', 'explain.recommendation'])
export type AiTemplateKey = z.infer<typeof aiTemplateKey>

export const aiTemplateCreate = z.object({
  templateKey: aiTemplateKey,
  locale: aiLocale,
  title: nonEmpty.max(200),
  body: nonEmpty.max(8000),
})
export type AiTemplateCreate = z.infer<typeof aiTemplateCreate>

export interface AiTemplate {
  /** `builtin/<key>/<locale>/v<n>` or the org row's ULID. */
  id: string
  templateKey: AiTemplateKey
  locale: AiLocale
  version: number
  title: string
  /** The prompt text. OMITTED by `GET /ai/templates` for a role without
   *  `aiadmin:v` (L5/P0-4): the body is the product's instruction set, not a
   *  catalogue fact, so non-Owner roles get the catalogue without the text. */
  body?: string
  builtin: boolean
  /** True for the version a new model call would use. */
  active: boolean
  createdAt: string | null
}

/* ---------------------------------------------------------------- outputs */

export const aiSurface = z.enum(['assistant', 'explain', 'damage'])
export type AiSurface = z.infer<typeof aiSurface>

export interface AiOutput {
  id: string
  surface: AiSurface
  subjectRef: string | null
  templateId: string
  model: string
  locale: AiLocale
  content: string
  stopReason: string | null
  inputTokens: number
  outputTokens: number
  aiGenerated: true
  userId: string
  createdAt: string
}

/* --------------------------------------------------------------- assistant */

export const assistantThreadCreate = z.object({
  title: z.string().trim().max(200).optional(),
  locale: aiLocale.default('en'),
})
export type AssistantThreadCreate = z.infer<typeof assistantThreadCreate>

export const assistantMessageCreate = z.object({
  content: nonEmpty.max(4000),
})
export type AssistantMessageCreate = z.infer<typeof assistantMessageCreate>

export const pendingActionStatus = z.enum(['pending', 'confirmed', 'rejected', 'failed'])
export type PendingActionStatus = z.infer<typeof pendingActionStatus>

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** Set on every assistant message: the output row holding its template id
   *  and model. */
  outputId: string | null
  aiGenerated: boolean
  templateId: string | null
  model: string | null
  createdAt: string
}

export interface PendingAction {
  id: string
  threadId: string
  tool: string
  method: 'POST' | 'PUT' | 'PATCH'
  path: string
  body: unknown
  summary: string
  status: PendingActionStatus
  resultStatus: number | null
  resultRef: string | null
  decidedAt: string | null
  createdAt: string
}

export interface AssistantThread {
  id: string
  title: string
  locale: AiLocale
  createdAt: string
  updatedAt: string
}

export interface AssistantThreadDetail extends AssistantThread {
  messages: AssistantMessage[]
  actions: PendingAction[]
}

/* ----------------------------------------------------- recommenders (AI2) */

/** What kind of deterministic result an explanation is asked for. The model
 *  receives the computed result and explains it; it never recomputes it. */
export const recommendationKind = z.enum([
  'parts',
  'assignment',
  'schedule',
  'maintenance',
  'diagnostics',
  'inventory',
  'damage',
])
export type RecommendationKind = z.infer<typeof recommendationKind>

export const explainRequest = z.object({
  kind: recommendationKind,
  /** The id the recommendation was computed for (job card, vehicle, date…). */
  subjectRef: z.string().max(64).optional(),
  locale: aiLocale.default('en'),
  /** The deterministic result, exactly as the recommender returned it. */
  result: z.record(z.string(), z.unknown()),
})
export type ExplainRequest = z.infer<typeof explainRequest>

/* ------------------------------------------------------ automation (AI3) */

export const automationEvent = z.enum([
  'job.created',
  'job.stage_changed',
  'appointment.created',
  'estimate.created',
  'part.low_stock',
])
export type AutomationEvent = z.infer<typeof automationEvent>

export const automationOperator = z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'contains'])

export const automationCondition = z.object({
  field: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/, 'a field name').max(48),
  op: automationOperator,
  value: z.union([z.string().max(200), z.number(), z.boolean(), z.array(z.string().max(200)).max(50)]),
})
export type AutomationCondition = z.infer<typeof automationCondition>

/** The only three things an automation may do. Money, stock and state moves
 *  are absent by construction, and the database CHECK repeats the list. */
export const automationAction = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('notify'),
    actionParams: z.object({
      title: nonEmpty.max(200),
      message: nonEmpty.max(1000),
      severity: z.enum(['info', 'warning', 'critical']).default('info'),
    }),
  }),
  z.object({
    action: z.literal('assign'),
    /** A fixed technician, or the deterministic recommender's first pick. */
    actionParams: z.union([
      z.object({ techId: ulid }),
      z.object({ strategy: z.literal('recommended') }),
    ]),
  }),
  z.object({
    action: z.literal('create_draft'),
    /** A draft is a row a human still has to submit: a `draft` requisition
     *  or a `todo` CRM task. Neither moves money or stock. */
    actionParams: z.union([
      z.object({ kind: z.literal('requisition') }),
      z.object({ kind: z.literal('crm_task'), title: nonEmpty.max(300) }),
    ]),
  }),
])

export const automationRuleCreate = z
  .object({
    name: nonEmpty.max(200),
    event: automationEvent,
    conditions: z.array(automationCondition).max(10).default([]),
    enabled: z.boolean().default(false),
  })
  .and(automationAction)
export type AutomationRuleCreate = z.infer<typeof automationRuleCreate>

export const automationRuleToggle = z.object({ enabled: z.boolean() })

export const automationTestRequest = z.object({
  payload: z.record(z.string(), z.unknown()),
})

export interface AutomationRule {
  id: string
  name: string
  event: AutomationEvent
  conditions: AutomationCondition[]
  action: 'notify' | 'assign' | 'create_draft'
  actionParams: Record<string, unknown>
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export interface AutomationRun {
  id: string
  ruleId: string
  event: AutomationEvent
  subjectRef: string | null
  action: string
  outcome: 'done' | 'skipped' | 'failed' | 'killed' | 'dry_run'
  detail: string | null
  createdAt: string
}

/* ---------------------------------------------------- damage (AI3, advisory) */

export const damageZone = z.enum([
  'front_bumper',
  'rear_bumper',
  'hood',
  'trunk',
  'roof',
  'front_left_fender',
  'front_right_fender',
  'rear_left_quarter',
  'rear_right_quarter',
  'left_front_door',
  'right_front_door',
  'left_rear_door',
  'right_rear_door',
  'windshield',
  'headlight',
  'taillight',
  'side_mirror',
])
export type DamageZone = z.infer<typeof damageZone>

export const damageType = z.enum(['scratch', 'dent', 'crack', 'broken', 'paint'])
export const damageSeverity = z.enum(['minor', 'moderate', 'severe'])

export const damageObservation = z.object({
  zone: damageZone,
  type: damageType,
  severity: damageSeverity,
})
export type DamageObservation = z.infer<typeof damageObservation>

export const damageAssessmentCreate = z.object({
  jobCardId: ulid.optional(),
  vehicleId: ulid.optional(),
  observations: z.array(damageObservation).min(1).max(40),
})
export type DamageAssessmentCreate = z.infer<typeof damageAssessmentCreate>

export interface DamageDraftLine {
  zone: DamageZone
  operation: 'refinish' | 'repair' | 'replace'
  description: string
  descriptionAr: string
  kind: 'part' | 'labour'
  qty: number
  labourMinutes: number
  /** Catalog lookups only — a price is copied from the part row, never
   *  computed or totalled here. */
  partSku: string | null
  unitPriceHalalas: number | null
}

export interface DamageAssessment {
  id: string
  jobCardId: string | null
  vehicleId: string | null
  observations: DamageObservation[]
  draft: { lines: DamageDraftLine[]; advisory: true; basis: string }
  labourMinutes: number
  status: 'advisory' | 'discarded'
  createdAt: string
}

/* ------------------------------------------------------ prediction window */

export const predictionQuery = z.object({
  vehicleId: ulid.optional(),
  jobCardId: ulid.optional(),
  date: isoDate.optional(),
  horizonDays: z.coerce.number().int().min(7).max(180).optional(),
})
export type PredictionQuery = z.infer<typeof predictionQuery>
