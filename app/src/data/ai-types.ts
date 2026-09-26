/** The AI platform as the API presents it (BLK-013 wave 2, pack AI).
 *
 *  Declared here rather than in `repository.ts` so the row shapes, the report
 *  shapes and the transcribed catalogs read as one piece. The data layer does
 *  not depend on `@salis/contract` (see `useCollection.ts`), so the trigger
 *  catalog and the two transition tables below are copied from
 *  `packages/contract/src/entities/ai.ts` — and
 *  `server/tests/ai-platform.test.ts` fails if the copies drift. The server is
 *  the rule (it refuses anything else); these are what the forms and buttons
 *  read so they only offer what it will accept.
 *
 *  There is no AI provider integrated anywhere in this system. Nothing below
 *  describes a model's output except `mock`-flagged text from the test
 *  transport, which every screen labels as such. */

export interface AiMeta {
  _id?: string
  _version?: number
  _createdAt?: string
  _updatedAt?: string
}

/* ------------------------------------------------------------------ prompts */

export type AiPromptStatus = 'draft' | 'published' | 'archived'
export const AI_PROMPT_TRANSITIONS: Readonly<Record<AiPromptStatus, readonly AiPromptStatus[]>> = {
  draft: ['published', 'archived'],
  published: ['archived'],
  archived: [],
}
export const AI_PROMPT_CATEGORIES = ['operations', 'workshop', 'customers', 'finance', 'inventory', 'other'] as const
export type AiPromptCategory = (typeof AI_PROMPT_CATEGORIES)[number]

export interface AiPromptRow extends AiMeta {
  /** The family code, shared by every version of one prompt. */
  code: string
  versionNo: number
  title: string
  category: AiPromptCategory
  body: string
  description: string | null
  status: AiPromptStatus
  basedOnId: string | null
  publishedAt: string | null
  publishedBy: string | null
  archivedAt: string | null
}

/* --------------------------------------------------------- automation rules */

export type AutomationFieldType = 'string' | 'number'

/** Every event the server's engine is wired to, and the fields each carries. */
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
} as const satisfies Record<string, { raisedBy: string; fields: Record<string, AutomationFieldType> }>

export type AutomationTrigger = keyof typeof AUTOMATION_TRIGGERS
export const AUTOMATION_TRIGGER_IDS = Object.keys(AUTOMATION_TRIGGERS) as AutomationTrigger[]

export type AutomationOp = 'eq' | 'neq' | 'in' | 'contains' | 'gt' | 'gte' | 'lt' | 'lte'
export const OPS_BY_TYPE: Readonly<Record<AutomationFieldType, readonly AutomationOp[]>> = {
  string: ['eq', 'neq', 'in', 'contains'],
  number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'],
}

export function triggerFields(trigger: string): Readonly<Record<string, AutomationFieldType>> {
  return (AUTOMATION_TRIGGERS as Record<string, { fields: Record<string, AutomationFieldType> }>)[trigger]?.fields ?? {}
}

export interface AutomationCondition {
  field: string
  op: AutomationOp
  value: string | number | string[]
}

export type CrmTaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type NotificationSeverity = 'info' | 'warning' | 'critical'
export type NotificationCategory = 'job' | 'appointment' | 'invoice' | 'stock' | 'system'

export type AutomationAction =
  | {
      type: 'create_crm_task'
      title: string
      priority: CrmTaskPriority
      dueInDays?: number | null
      assignedTo?: string | null
    }
  | {
      type: 'create_notification'
      title: string
      message: string
      severity: NotificationSeverity
      category: NotificationCategory
    }

export type AutomationRuleStatus = 'draft' | 'enabled' | 'disabled' | 'archived'
export const AUTOMATION_RULE_TRANSITIONS: Readonly<Record<AutomationRuleStatus, readonly AutomationRuleStatus[]>> = {
  draft: ['enabled', 'archived'],
  enabled: ['disabled'],
  disabled: ['enabled', 'archived'],
  archived: [],
}
/** The definition changes only in these states; the server refuses otherwise. */
export const AUTOMATION_RULE_EDITABLE: readonly AutomationRuleStatus[] = ['draft', 'disabled']
export const MAX_AUTOMATION_CONDITIONS = 10
export const MAX_AUTOMATION_ACTIONS = 10

export interface AutomationRuleRow extends AiMeta {
  code: string
  name: string
  description: string | null
  trigger: AutomationTrigger
  conditions: AutomationCondition[]
  actions: AutomationAction[]
  status: AutomationRuleStatus
  enabledAt: string | null
  archivedAt: string | null
}

export interface AutomationActionResult {
  type: AutomationAction['type']
  recordId: string
  collection: string
}

export interface AutomationRunRow extends AiMeta {
  ruleId: string
  ruleCode: string
  ruleName: string
  trigger: string
  eventRef: string | null
  eventFields: Record<string, string | number | null>
  status: 'succeeded' | 'failed'
  results: AutomationActionResult[]
  error: string | null
  ranAt: string
}

/** `GET /ai/automation/summary` — readable by `ai:v` (D-182). */
export interface AutomationSummary {
  rules: {
    total: number
    draft: number
    enabled: number
    disabled: number
    archived: number
    enabledByTrigger: { trigger: string; rules: number }[]
  }
  runs: { total: number; succeeded: number; failed: number; lastRunAt: string | null }
  recent: {
    _id: string
    ruleCode: string
    ruleName: string
    trigger: string
    eventRef: string | null
    status: 'succeeded' | 'failed'
    actions: string[]
    error: string | null
    ranAt: string
  }[]
}

/* ------------------------------------------------------------- the seam */

export interface AiStatus {
  provider: {
    id: string
    configured: boolean
    transport: string
    requires: readonly string[]
    state: string
    dependency: string
  }
  secretStorage: { configured: boolean; requires: readonly string[] }
}

export interface AiModelSettings {
  configured: boolean
  providerName: string | null
  modelName: string | null
  endpointUrl: string | null
  temperatureHundredths: number | null
  maxOutputTokens: number | null
  systemPrompt: string | null
  /** Whether a key is stored. The key itself is never returned. */
  apiKeySet: boolean
  apiKeyUpdatedAt: string | null
  updatedAt: string | null
  _version: number | null
}

export interface AiModelSettingsPut {
  providerName?: string | null
  modelName?: string | null
  endpointUrl?: string | null
  temperatureHundredths?: number | null
  maxOutputTokens?: number | null
  systemPrompt?: string | null
  apiKey?: string
  clearApiKey?: true
}

export type AiConversationChannel = 'assistant' | 'chatbot_assistant' | 'chatbot_preview'

export interface AiMessage {
  _id: string
  role: 'user' | 'assistant'
  content: string
  mock: boolean
  provider: string | null
  model: string | null
  promptId: string | null
  createdAt: string
}

export interface AiConversationRow extends AiMeta {
  title: string
  user: string
  msgs: number
  date: string
  tokens: string
  channel?: AiConversationChannel
}

export interface AiTranscript {
  conversation: AiConversationRow
  messages: AiMessage[]
  transcriptRecorded: boolean
}

export interface AiChatResult {
  conversation: AiConversationRow
  messages: AiMessage[]
  mock: boolean
}

/* ------------------------------------------------------- rule-based review */

export type FraudCheckId =
  | 'duplicate_payment_reference'
  | 'payments_exceed_invoice'
  | 'payment_on_cancelled_invoice'
  | 'discount_above_threshold'
  | 'cash_payment_above_threshold'

export interface FraudCheck {
  id: FraudCheckId
  rule: string
  configured: boolean
  decision?: string
  thresholdBps?: number | null
  thresholdHalalas?: number | null
  flags: Record<string, string | number | string[] | null>[]
}

export interface FraudReview {
  method: 'rule_based'
  machineLearning: false
  checks: FraudCheck[]
  notCheckable: { id: string; reason: string }[]
}

/* ------------------------------------------------ service advisor, damage */

export interface ServiceAdvisorContext {
  vehicle: {
    _id: string
    plate: string
    makeModel: string
    ownerName: string | null
    mileageKm: number
    lastServiceAt: string | null
  }
  jobs: {
    code: string
    service: string
    stage: string
    status: string
    priority: string
    complaint: string | null
    createdAt: string
  }[]
  declined: {
    description: string
    reasonCategory: string
    safetySeverity: string
    valueHalalas: number
    status: string
    followUpDate: string | null
    declinedAt: string
  }[]
  serviceDue: {
    intervalConfigured: boolean
    intervalDays: number | null
    decision: string
    lastServiceRecorded: boolean
    dueDate: string | null
    overdue: boolean
  }
}

export interface DamageContext {
  job: { _id: string; code: string; vehicleLabel: string; customerName: string; stage: string }
  findings: {
    _id: string
    category: string
    item: string
    severity: string
    customerNote: string | null
    createdAt: string
    photos: number
    videos: number
  }[]
  mediaTotal: number
}

/** What a model-backed call returns when the (test-only) mock answered. With
 *  no provider the call is a 503 and none of this exists. */
export interface AiOutput {
  mock: boolean
  provider: string
  model: string | null
}
